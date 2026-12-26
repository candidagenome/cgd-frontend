import React, { useState } from 'react';
import chatApi from '../../api/chatApi';

const ICON = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2,
  strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

const CopyIcon = () => (
  <svg {...ICON}><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
);
const ThumbUpIcon = () => (
  <svg {...ICON}>
    <path d="M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3z" />
    <path d="M7 11l4-8a2 2 0 0 1 2 2v4h5.5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.3 20H7" />
  </svg>
);
const ThumbDownIcon = () => (
  <svg {...ICON} style={{ transform: 'rotate(180deg)' }}>
    <path d="M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3z" />
    <path d="M7 11l4-8a2 2 0 0 1 2 2v4h5.5a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.3 20H7" />
  </svg>
);

/** An answer as plain text for the clipboard: link labels without their paths, no bold or italic markers. */
function plainText(markdown) {
  return markdown
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*\w])\*([^*\n]+)\*/g, '$1$2')
    .replace(/^(\s*)\* /gm, '$1- ');
}

/**
 * Copy, thumbs up and thumbs down under a chat answer. A thumbs down asks what was wrong (optional); the
 * rating is sent with the conversation, model and lookups so CGD can review it.
 */
function ChatAnswerActions({ answer, conversation, model, tools }) {
  const [copied, setCopied] = useState(false);
  const [rating, setRating] = useState(null); // 'up' | 'down' once chosen
  const [state, setState] = useState('idle'); // idle | asking (comment box open) | sending | sent | failed
  const [comment, setComment] = useState('');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plainText(answer));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const send = async (value, text) => {
    setState('sending');
    try {
      await chatApi.sendFeedback({
        rating: value, comment: text?.trim() || null, messages: conversation, model: model || null,
        tools_used: tools,
      });
      setState('sent');
    } catch {
      setState('failed');
    }
  };

  const rate = (value) => {
    if (state === 'sending' || state === 'sent') return;
    setRating(value);
    if (value === 'up') send('up');
    else setState('asking');
  };

  const done = state === 'sent';

  return (
    <div className="chat-actions">
      <div className="chat-actions-buttons">
        <button type="button" onClick={copy} title={copied ? 'Copied' : 'Copy answer'} aria-label="Copy answer">
          <CopyIcon />
        </button>
        {copied && <span className="chat-actions-note">Copied</span>}
        <button type="button" onClick={() => rate('up')} disabled={done && rating !== 'up'}
          className={rating === 'up' ? 'chat-actions-chosen' : ''} title="Good answer" aria-label="Good answer"
          aria-pressed={rating === 'up'}>
          <ThumbUpIcon />
        </button>
        <button type="button" onClick={() => rate('down')} disabled={done && rating !== 'down'}
          className={rating === 'down' ? 'chat-actions-chosen' : ''} title="Bad answer" aria-label="Bad answer"
          aria-pressed={rating === 'down'}>
          <ThumbDownIcon />
        </button>
        {done && <span className="chat-actions-note">Thanks for your feedback.</span>}
        {state === 'failed' && <span className="chat-actions-note">Your feedback could not be sent.</span>}
      </div>
      {(state === 'asking' || (state === 'sending' && rating === 'down')) && (
        <form className="chat-actions-comment" onSubmit={(e) => { e.preventDefault(); send('down', comment); }}>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="What was wrong or missing? (optional)"
            rows={2}
            maxLength={2000}
            aria-label="What was wrong or missing"
          />
          <div>
            <button type="submit" disabled={state === 'sending'}>Send</button>
            <button type="button" className="chat-actions-skip" disabled={state === 'sending'}
              onClick={() => send('down')}>
              Send without comment
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default ChatAnswerActions;
