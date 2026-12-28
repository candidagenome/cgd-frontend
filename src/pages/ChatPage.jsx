import React, { useEffect, useRef, useState } from 'react';
import chatApi from '../api/chatApi';
import ChatAnswerActions from '../components/chat/ChatAnswerActions';
import ChatGeneTable from '../components/chat/ChatGeneTable';
import './ChatPage.css';

const EXAMPLES = [
  'What does ALS3 do in Candida albicans?',
  'Which Candida auris genes are involved in drug resistance?',
  'Which C. albicans genes are needed for hyphal growth?',
  'Which transcription factors regulate EFG1?',
];

const TOOL_LABELS = {
  search_cgd: 'searched CGD',
  find_genes: 'searched gene descriptions',
  genes_with_go_term: 'listed genes for a GO term',
  get_gene: 'gene summary',
  get_go_annotations: 'GO annotations',
  get_phenotypes: 'phenotypes',
  get_references: 'literature',
  get_interactions: 'interactions',
  get_regulation: 'regulation',
  get_orthologs: 'orthologs',
  get_go_term: 'GO term',
};

// Links in answers open in one shared tab, so the conversation stays open and clicking several links
// reuses that tab instead of piling up new ones.
const LINK_TARGET = 'cgd-chat-link';

// Inline Markdown the assistant uses: [text](link), **bold**, *italic*
const INLINE_RE = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;

function renderInline(text, keyPrefix) {
  const parts = [];
  let last = 0;
  let match;
  // Its own regex: bold and italic text is rendered again, for the links inside it
  const re = new RegExp(INLINE_RE.source, 'g');
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const key = `${keyPrefix}-${match.index}`;
    if (match[1]) {
      const href = match[2];
      // A bold link label ([**ALS3**](/locus/...)) is shown bold, without the asterisks
      const bold = match[1].match(/^\*\*(.+)\*\*$/);
      const label = bold ? <strong>{bold[1]}</strong> : match[1];
      // CGD pages: no rel=noopener, which would make the browser open a fresh tab every time
      parts.push(href.startsWith('/')
        ? <a key={key} href={href} target={LINK_TARGET}>{label}</a>
        : <a key={key} href={href} target={LINK_TARGET} rel="noopener noreferrer">{label}</a>);
    } else if (match[3]) {
      parts.push(<strong key={key}>{renderInline(match[3], key)}</strong>);
    } else {
      parts.push(<em key={key}>{renderInline(match[4], key)}</em>);
    }
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

const TABLE_ROW_RE = /^\|.*\|$/;
const TABLE_RULE_RE = /^\|[\s:|-]+\|$/;

/**
 * Paragraphs, "-" / "*" / "1." lists (indented items nest one level) and Markdown tables (| a | b | rows); everything is built as React
 * elements (no raw HTML).
 */
function Answer({ text }) {
  const blocks = [];
  let list = null;
  let table = null;
  let code = null; // lines between ``` fences (a FASTA sequence), shown as written
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (line.startsWith('```')) {
      if (code) code = null;
      else {
        code = { type: 'code', lines: [] };
        blocks.push(code);
      }
      list = null;
      table = null;
      return;
    }
    if (code) {
      code.lines.push(raw);
      return;
    }
    if (TABLE_ROW_RE.test(line)) {
      list = null;
      if (!table) {
        table = { type: 'table', rows: [] };
        blocks.push(table);
      }
      if (!TABLE_RULE_RE.test(line)) {
        table.rows.push(line.slice(1, -1).split('|').map((cell, j) => renderInline(cell.trim(), `t${i}-${j}`)));
      }
      return;
    }
    table = null;
    const item = line.match(/^(?:[-*]|\d+\.)\s+(.*)$/);
    if (item) {
      // An indented item (two or more spaces, or a tab) is a sub-item of the item above it
      const nested = /^(?: {2,}|\t)/.test(raw) && list && list.length > 0;
      if (!list) {
        list = [];
        blocks.push({ type: 'list', items: list });
      }
      const content = renderInline(item[1], `li${i}`);
      if (nested) list[list.length - 1].sub.push(content);
      else list.push({ content, sub: [] });
      return;
    }
    list = null;
    if (line) blocks.push({ type: 'p', content: renderInline(line.replace(/^#+\s*/, ''), `p${i}`) });
  });
  return blocks.map((b, i) => {
    if (b.type === 'list') {
      return (
        <ul key={i}>
          {b.items.map((it, j) => (
            <li key={j}>
              {it.content}
              {it.sub.length > 0 && <ul>{it.sub.map((sub, k) => <li key={k}>{sub}</li>)}</ul>}
            </li>
          ))}
        </ul>
      );
    }
    if (b.type === 'code') {
      if (!b.lines.some((l) => l.trim())) return null; // an empty block the answer left behind
      return <pre key={i} className="chat-sequence">{b.lines.join('\n')}</pre>;
    }
    if (b.type === 'table') {
      const [head, ...body] = b.rows;
      return (
        <table key={i} className="chat-md-table">
          {head && <thead><tr>{head.map((c, j) => <th key={j}>{c}</th>)}</tr></thead>}
          <tbody>{body.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
        </table>
      );
    }
    return <p key={i}>{b.content}</p>;
  });
}

// When the model provider is busy (its per-minute limit) the page waits and asks again on its own
const MAX_AUTO_RETRIES = 2;
const MAX_AUTO_WAIT_SECONDS = 90;

const PROVIDER_NAMES = {
  'api.groq.com': 'Groq',
  'generativelanguage.googleapis.com': 'Google (Gemini)',
  'openrouter.ai': 'OpenRouter',
  'api.openai.com': 'OpenAI',
};

function providerName(host) {
  // Bedrock's OpenAI-style endpoint is per region (bedrock-mantle.us-west-2.api.aws)
  if (/^bedrock-mantle\.[\w-]+\.api\.aws$/.test(host)) return 'Amazon Bedrock (AWS)';
  return PROVIDER_NAMES[host] || `an external AI service (${host})`;
}

// An answer goes back with its gene list (the first table's systematic names), so a follow-up such as "do any of
// these genes ..." can be answered for every gene in it
// The API takes messages of up to 4,000 characters; a long answer (a gene's full phenotype list) is sent back cut at
// a line break, which is all a follow-up needs (its gene list travels separately)
const MAX_MESSAGE_CHARS = 4000;

function shortened(content) {
  if (content.length <= MAX_MESSAGE_CHARS) return content;
  const cut = content.slice(0, MAX_MESSAGE_CHARS - 4);
  const end = cut.lastIndexOf('\n');
  return `${end > MAX_MESSAGE_CHARS / 2 ? cut.slice(0, end) : cut} ...`;
}

function toRequestMessage({ role, content: full, tables }) {
  const content = shortened(full);
  const table = role === 'assistant' ? tables?.[0] : null;
  if (!table) return { role, content };
  const genes = table.rows.map((r) => r.systematic_name).filter(Boolean).slice(0, 1000);
  return genes.length ? { role, content, genes, gene_list: (table.title || '').slice(0, 300) } : { role, content };
}

// An error response's message: FastAPI sends a string, or a list of validation errors (objects React cannot show)
function errorText(err) {
  const detail = err.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (err.response?.status === 422) return 'The question could not be sent. Please start a new conversation.';
  return 'The assistant did not answer. Please try again.';
}

function toolSummary(tools) {
  const seen = [];
  tools.forEach(({ name, arguments: args }) => {
    const subject = args.gene || args.goid || args.keywords || args.query || '';
    const label = `${TOOL_LABELS[name] || name}${subject ? `: ${subject}` : ''}${args.organism ? ` (${args.organism})` : ''}`;
    if (!seen.includes(label)) seen.push(label);
  });
  return seen;
}

function ChatPage() {
  const [status, setStatus] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState(null);
  const [waitLeft, setWaitLeft] = useState(0);
  const endRef = useRef(null);
  const stopWaiting = useRef(null);

  // Leaving the page ends a countdown
  useEffect(() => () => stopWaiting.current?.(), []);

  useEffect(() => {
    chatApi.getStatus().then(setStatus).catch(() => setStatus({ enabled: false }));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  useEffect(() => {
    if (!busy) return undefined;
    setElapsed(0);
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  /** Count down; resolves true when the wait is over, false when the user stops it. */
  const waitFor = (seconds) => new Promise((resolve) => {
    let left = seconds;
    setWaitLeft(left);
    const timer = setInterval(() => {
      left -= 1;
      setWaitLeft(Math.max(left, 0));
      if (left <= 0) finish(true);
    }, 1000);
    function finish(done) {
      clearInterval(timer);
      stopWaiting.current = null;
      setWaitLeft(0);
      resolve(done);
    }
    stopWaiting.current = () => finish(false);
  });

  const ask = async (question) => {
    const text = question.trim();
    if (!text || busy) return;
    const history = [...messages, { role: 'user', content: text }];
    setMessages(history);
    setInput('');
    setError(null);
    setBusy(true);
    try {
      for (let attempt = 0; ; attempt += 1) {
        try {
          const data = await chatApi.ask(history.map(toRequestMessage));
          setMessages([...history, {
            role: 'assistant', content: data.reply, tools: data.tools_used || [], sources: data.sources || [],
            tables: data.tables || [],
          }]);
          break;
        } catch (err) {
          const wait = err.response?.status === 429 ? err.response.data?.retry_after : null;
          if (!wait || wait > MAX_AUTO_WAIT_SECONDS || attempt >= MAX_AUTO_RETRIES) throw err;
          if (!(await waitFor(wait))) {
            throw new Error('stopped');
          }
        }
      }
    } catch (err) {
      setError(err.message === 'stopped'
        ? 'Stopped. Ask again when you are ready.'
        : errorText(err));
      setMessages(history.slice(0, -1));
      setInput(text);
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    ask(input);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      ask(input);
    }
  };

  return (
    <div className="chat-page">
      <h1>Ask CGD <span className="chat-badge">Beta</span></h1>
      <div className="chat-caution">
        Answers are written by an AI model from CGD data looked up for each question. They can still contain
        mistakes, so check the linked CGD pages before relying on them.
        {status?.provider && status.provider !== 'local' && (
          <>
            {' '}Your questions are sent to {providerName(status.provider)} to write the answers, so please do not
            include unpublished or confidential information.
          </>
        )}
        {' '}Ratings you give are kept with the conversation so CGD can improve the assistant.
        {status?.model && <span className="chat-model"> Model: {status.model}.</span>}
      </div>

      {status && !status.enabled && (
        <div className="chat-error">The assistant is not available on this server.</div>
      )}

      <div className="chat-log" aria-live="polite">
        {messages.length === 0 && (
          <div className="chat-examples">
            <p>Try a question:</p>
            {EXAMPLES.map((q) => (
              <button key={q} type="button" className="chat-example" onClick={() => ask(q)}
                disabled={busy || !status?.enabled}>
                {q}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`chat-message chat-${m.role}${m.tables?.length ? ' chat-with-tables' : ''}`}>
            {m.role === 'user' ? <p>{m.content}</p> : <Answer text={m.content} />}
            {m.tables?.length > 0 && (
              <div className="chat-tables">
                {m.tables.map((table, j) => (
                  <ChatGeneTable key={`${table.title}-${table.organism}`} table={table} linkTarget={LINK_TARGET}
                    initiallyOpen={j === 0} />
                ))}
              </div>
            )}
            {m.sources?.length > 0 ? (
              <div className="chat-tools">
                Sources:{' '}
                {m.sources.map((source, j) => (
                  <React.Fragment key={`${source.label}-${j}`}>
                    {j > 0 && ' · '}
                    {source.link ? <a href={source.link} target={LINK_TARGET}>{source.label}</a> : source.label}
                  </React.Fragment>
                ))}
              </div>
            ) : m.tools?.length > 0 && (
              <div className="chat-tools">Looked up: {toolSummary(m.tools).join('; ')}</div>
            )}
            {m.role === 'assistant' && (
              <ChatAnswerActions
                answer={m.content}
                conversation={messages.slice(0, i + 1).map(({ role, content }) => ({ role, content }))}
                model={status?.model}
                tools={m.tools || []}
              />
            )}
          </div>
        ))}
        {busy && (
          <div className="chat-message chat-assistant chat-thinking">
            {waitLeft > 0 ? (
              <>
                The AI model is busy; asking again in {waitLeft} s...{' '}
                <button type="button" className="chat-stop" onClick={() => stopWaiting.current?.()}>Stop</button>
              </>
            ) : `Looking up CGD data... ${elapsed}s`}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {error && <div className="chat-error">{error}</div>}

      <form className="chat-form" onSubmit={onSubmit}>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask about a Candida gene, GO term, phenotype or paper"
          rows={2}
          maxLength={2000}
          disabled={!status?.enabled}
        />
        <div className="chat-form-buttons">
          <button type="submit" disabled={busy || !input.trim() || !status?.enabled}>Ask</button>
          {messages.length > 0 && (
            <button type="button" className="chat-clear" onClick={() => { setMessages([]); setError(null); }}
              disabled={busy}>
              New conversation
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

export default ChatPage;
