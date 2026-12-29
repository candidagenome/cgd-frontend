/**
 * Gene Suggestion Sort Page
 *
 * Curators review CGD genes found in the full text of open-access papers
 * (scripts/reports/gene_fulltext_test.py) and mark each paper-gene pair:
 * - Y: a real gene-paper link worth adding
 * - N: noise
 * - ?: not sure
 *
 * Marks are saved as they are clicked and can be exported as a spreadsheet.
 * Nothing is written to the Lit Guide; links are still added there.
 */
import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getSets,
  getPapers,
  setDecision,
  setDecisions,
  setPaperNote,
  exportSet,
} from '../../api/geneSuggestionApi';

const PUBMED_URL = 'https://pubmed.ncbi.nlm.nih.gov';
const PMC_URL = 'https://pmc.ncbi.nlm.nih.gov/articles';
const PAPERS_PER_PAGE = 20;

const SPECIES_LABELS = {
  albicans: 'C. albicans',
  glabrata: 'C. glabrata',
  parapsilosis: 'C. parapsilosis',
  dubliniensis: 'C. dubliniensis',
  auris: 'C. auris',
  tropicalis: 'C. tropicalis',
};

const SECTION_LABELS = {
  TITLE: 'Title',
  ABSTRACT: 'Abstract',
  RESULTS: 'Results',
  FIG: 'Figures',
  TABLE: 'Tables',
  DISCUSS: 'Discussion',
  INTRO: 'Intro',
  METHODS: 'Methods',
  SUPPL: 'Suppl',
  OTHER: 'Other',
};

const DECISION_BUTTONS = [
  { value: 'Y', label: 'Y', title: 'Real gene-paper link worth adding' },
  { value: 'N', label: 'N', title: 'Noise' },
  { value: '?', label: '?', title: 'Not sure' },
];

const VIEWS = [
  { value: 'review', label: 'To review: suggested, not yet in Lit Guide' },
  { value: 'suggested', label: 'All suggested' },
  { value: 'all', label: 'All matches' },
];

const escapeHtml = (text) =>
  (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Regex matching any of the gene forms as a whole token, longest first. A form may be
 * followed by "Delta", the way CGD abstracts write deletions (efg1Delta/Delta).
 */
const buildGeneRegex = (genes) => {
  const forms = [...new Set(genes.flatMap((g) => g.forms || []))]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (forms.length === 0) return null;
  return new RegExp(`(?<![A-Za-z0-9])(${forms.map(escapeRegex).join('|')})(?!(?!Delta)[A-Za-z0-9])`, 'g');
};

/** Escape text and highlight gene forms. */
const highlight = (text, regex) => {
  const safe = escapeHtml(text);
  return regex ? safe.replace(regex, '<mark style="background-color:#ffff66;padding:0">$1</mark>') : safe;
};

const speciesLabel = (species) => SPECIES_LABELS[species] || species;

/** "Candida glabrata CBS138" -> "C. glabrata CBS138" */
const shortOrganism = (name) => (name || '').replace(/^([A-Z])[a-z]+ /, '$1. ');

function GeneSuggestionSortPage() {
  const { user } = useAuth();

  // Review sets
  const [sets, setSets] = useState([]);
  const [setName, setSetName] = useState('');

  // Filters
  const [view, setView] = useState('review');
  const [minScore, setMinScore] = useState('');
  const [decisionFilter, setDecisionFilter] = useState('any');
  const [species, setSpecies] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);

  // Data
  const [data, setData] = useState(null);
  const [notes, setNotes] = useState({});

  // UI state
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hideAbstracts, setHideAbstracts] = useState(false);
  const [saving, setSaving] = useState({});
  const [exporting, setExporting] = useState(false);
  const [savedNote, setSavedNote] = useState({});

  // Load the review sets once
  useEffect(() => {
    getSets()
      .then((result) => {
        setSets(result.sets);
        if (result.sets.length > 0) {
          setSetName(result.sets[result.sets.length - 1].name);
        } else {
          setLoading(false);
        }
      })
      .catch((err) => {
        setError(err.response?.data?.detail || err.message);
        setLoading(false);
      });
  }, []);

  const loadPapers = useCallback(async () => {
    if (!setName) return;
    setLoading(true);
    setError(null);
    try {
      const params = { view, decision: decisionFilter, offset, limit: PAPERS_PER_PAGE };
      if (minScore !== '') params.min_score = minScore;
      if (species) params.species = species;
      if (search) params.search = search;
      const result = await getPapers(setName, params);
      setData(result);
      setNotes(Object.fromEntries(result.papers.map((p) => [p.pmid, p.note || ''])));
      setSavedNote({});
    } catch (err) {
      setError(err.response?.data?.detail || err.message);
    } finally {
      setLoading(false);
    }
  }, [setName, view, minScore, decisionFilter, species, search, offset]);

  useEffect(() => {
    loadPapers();
  }, [loadPapers]);

  // Any filter change goes back to the first page
  const changeFilter = (setter) => (value) => {
    setter(value);
    setOffset(0);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setSearch(searchInput.trim());
    setOffset(0);
  };

  const clearFilters = () => {
    setView('review');
    setMinScore('');
    setDecisionFilter('any');
    setSpecies('');
    setSearchInput('');
    setSearch('');
    setOffset(0);
  };

  /** Apply marks locally: update the gene rows and the progress counts. */
  const applyMarks = (marks) => {
    setData((prev) => {
      if (!prev) return prev;
      const counts = { ...prev.counts };
      const byKey = Object.fromEntries(marks.map((m) => [`${m.pmid}:${m.feature_no}`, m]));
      const papers = prev.papers.map((paper) => ({
        ...paper,
        genes: paper.genes.map((gene) => {
          const mark = byKey[`${paper.pmid}:${gene.feature_no}`];
          if (!mark) return gene;
          counts[gene.decision || 'undecided'] -= 1;
          counts[mark.decision || 'undecided'] += 1;
          return {
            ...gene,
            decision: mark.decision,
            decided_by: mark.decision ? mark.decided_by : null,
          };
        }),
      }));
      return { ...prev, papers, counts };
    });
  };

  const handleDecision = async (paper, gene, value) => {
    const key = `${paper.pmid}:${gene.feature_no}`;
    const decision = gene.decision === value ? null : value; // clicking the current mark clears it
    const previous = { pmid: paper.pmid, feature_no: gene.feature_no, decision: gene.decision, decided_by: gene.decided_by };
    applyMarks([{ pmid: paper.pmid, feature_no: gene.feature_no, decision, decided_by: user?.userid }]);
    setSaving((prev) => ({ ...prev, [key]: true }));
    try {
      await setDecision(setName, paper.pmid, gene.feature_no, decision);
    } catch (err) {
      applyMarks([previous]);
      setError(`Could not save ${gene.gene_name || gene.feature_name} for PMID ${paper.pmid}: ${err.response?.data?.detail || err.message}`);
    } finally {
      setSaving((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleMarkRest = async (paper, value) => {
    const marks = paper.genes
      .filter((g) => !g.decision)
      .map((g) => ({ pmid: paper.pmid, feature_no: g.feature_no, decision: value }));
    if (marks.length === 0) return;
    applyMarks(marks.map((m) => ({ ...m, decided_by: user?.userid })));
    try {
      await setDecisions(setName, marks);
    } catch (err) {
      applyMarks(marks.map((m) => ({ ...m, decision: null })));
      setError(`Could not save marks for PMID ${paper.pmid}: ${err.response?.data?.detail || err.message}`);
    }
  };

  const handleNoteSave = async (paper) => {
    const note = notes[paper.pmid] || '';
    if (note === (paper.note || '')) return;
    try {
      await setPaperNote(setName, paper.pmid, note);
      setData((prev) => ({
        ...prev,
        papers: prev.papers.map((p) => (p.pmid === paper.pmid ? { ...p, note } : p)),
      }));
      setSavedNote((prev) => ({ ...prev, [paper.pmid]: true }));
    } catch (err) {
      setError(`Could not save the note for PMID ${paper.pmid}: ${err.response?.data?.detail || err.message}`);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await exportSet(setName);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gene_suggestions_${setName}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(`Export failed: ${err.response?.data?.detail || err.message}`);
    } finally {
      setExporting(false);
    }
  };

  const currentSet = sets.find((s) => s.name === setName);
  const threshold = data?.set?.threshold ?? currentSet?.threshold;
  const total = data?.total_papers || 0;
  const currentPage = Math.floor(offset / PAPERS_PER_PAGE) + 1;
  const totalPages = Math.ceil(total / PAPERS_PER_PAGE);

  const pagination = totalPages > 1 && (
    <div style={styles.pagination}>
      <button
        onClick={() => setOffset(Math.max(0, offset - PAPERS_PER_PAGE))}
        disabled={offset === 0}
        style={styles.pageButton}
      >
        &laquo; Previous
      </button>
      <span style={styles.pageInfo}>
        Page {currentPage} of {totalPages}
      </span>
      <button
        onClick={() => setOffset(offset + PAPERS_PER_PAGE)}
        disabled={offset + PAPERS_PER_PAGE >= total}
        style={styles.pageButton}
      >
        Next &raquo;
      </button>
    </div>
  );

  const renderCounts = (counts) => (
    <span style={styles.sectionCounts}>
      {Object.keys(SECTION_LABELS)
        .filter((s) => counts[s])
        .map((s) => (
          <span key={s} style={s === 'METHODS' ? styles.countBadgeMuted : styles.countBadge}>
            {SECTION_LABELS[s]} {counts[s]}
          </span>
        ))}
    </span>
  );

  const renderPaper = (paper) => {
    const regex = buildGeneRegex(paper.genes);
    const speciesCounts = paper.species_counts || {};
    const speciesTitle = ['TITLE', 'ABSTRACT', 'BODY']
      .map((g) => {
        const entries = Object.entries(speciesCounts[g] || {});
        return `${g.toLowerCase()}: ${entries.length ? entries.map(([s, n]) => `${speciesLabel(s)} ${n}`).join(', ') : 'none'}`;
      })
      .join('\n');
    const unmarked = paper.genes.filter((g) => !g.decision).length;
    const hidden = paper.total_genes - paper.genes.length;

    return (
      <div key={paper.pmid} style={styles.paperBlock}>
        {/* Title and links */}
        <div style={styles.paperTitle} dangerouslySetInnerHTML={{ __html: highlight(paper.title, regex) }} />
        <div style={styles.citation}>
          {paper.citation && <span>{paper.citation}</span>}
          &nbsp;&nbsp;
          <a href={`${PUBMED_URL}/${paper.pmid}`} target="_blank" rel="noopener noreferrer">
            PMID:{paper.pmid}
          </a>
          {paper.pmcid && (
            <>
              &nbsp;|&nbsp;
              <a href={`${PMC_URL}/${paper.pmcid}/`} target="_blank" rel="noopener noreferrer">
                {paper.pmcid} full text
              </a>
            </>
          )}
          {paper.reference_no && (
            <>
              &nbsp;|&nbsp;
              <a href={`/curation/litguide/${paper.reference_no}`} target="_blank" rel="noopener noreferrer">
                Lit Guide
              </a>
            </>
          )}
        </div>

        {/* Species decision */}
        <div style={styles.metaRow}>
          <span title={speciesTitle} style={styles.speciesTag}>
            Species: <i>{paper.species.map(speciesLabel).join(', ')}</i>
            <span style={styles.muted}> (from {paper.species_source})</span>
          </span>
          {paper.reviews_topic && <span style={styles.reviewTag}>Review</span>}
        </div>

        {/* Genes already linked in the Lit Guide */}
        <div style={styles.metaRow}>
          <span style={styles.metaLabel}>Already in Lit Guide:</span>{' '}
          {paper.linked_genes.length === 0 ? (
            <span style={styles.muted}>none</span>
          ) : (
            paper.linked_genes.map((g) => {
              const name = g.gene_name || g.feature_name;
              // the same name linked in two organisms (CDC14 in C. albicans and C. glabrata): say which
              const repeated = paper.linked_genes.filter((o) => (o.gene_name || o.feature_name) === name).length > 1;
              return (
                <span key={g.feature_no} style={styles.linkedChip} title={`${g.feature_name} (${g.organism_name})`}>
                  {name}
                  {repeated && <i> ({shortOrganism(g.organism_name)})</i>}
                </span>
              );
            })
          )}
        </div>

        {/* Abstract */}
        {!hideAbstracts && paper.abstract && (
          <blockquote style={styles.abstract} dangerouslySetInnerHTML={{ __html: highlight(paper.abstract, regex) }} />
        )}

        {/* Suggested genes */}
        <table style={styles.geneTable}>
          <thead>
            <tr>
              <th style={styles.th}>Mark</th>
              <th style={styles.th}>Gene</th>
              <th style={{ ...styles.th, textAlign: 'right' }}>Score</th>
              <th style={styles.th}>Mentions by section</th>
              <th style={styles.th}>Example</th>
            </tr>
          </thead>
          <tbody>
            {paper.genes.map((gene) => {
              const key = `${paper.pmid}:${gene.feature_no}`;
              return (
                <tr key={gene.feature_no} style={gene.decision ? styles.rowDecided[gene.decision] : undefined}>
                  <td style={styles.tdMark}>
                    {DECISION_BUTTONS.map((b) => (
                      <button
                        key={b.value}
                        type="button"
                        title={b.title}
                        onClick={() => handleDecision(paper, gene, b.value)}
                        disabled={!!saving[key]}
                        style={gene.decision === b.value ? styles.markButtonActive[b.value] : styles.markButton}
                      >
                        {b.label}
                      </button>
                    ))}
                    {gene.decided_by && <div style={styles.decidedBy}>{gene.decided_by}</div>}
                  </td>
                  <td style={styles.td}>
                    <a href={`/locus/${gene.feature_name}`} target="_blank" rel="noopener noreferrer" style={styles.geneLink}>
                      {gene.gene_name || gene.feature_name}
                    </a>
                    {gene.gene_name && <div style={styles.muted}>{gene.feature_name}</div>}
                    <div style={styles.muted}>
                      <i>{speciesLabel(gene.species)}</i>
                    </div>
                    <div>
                      {gene.linked && <span style={styles.flagLinked}>in Lit Guide</span>}
                      {gene.same_name_linked?.length > 0 && (
                        <span
                          style={styles.flagLinked}
                          title="The same name also matches this gene, which is already linked to the paper"
                        >
                          same name as linked {gene.same_name_linked.join(', ')}
                        </span>
                      )}
                      {gene.match_types.length === 1 && gene.match_types[0] === 'alias' && (
                        <span style={styles.flag} title={`Matched only as an alias: ${gene.forms.join(', ')}`}>
                          alias
                        </span>
                      )}
                      {gene.ambiguous && (
                        <span style={styles.flag} title="The name matches more than one gene in this species">
                          ambiguous
                        </span>
                      )}
                    </div>
                  </td>
                  <td style={{ ...styles.td, textAlign: 'right', fontWeight: gene.score >= threshold ? 'bold' : 'normal' }}>
                    {gene.score}
                  </td>
                  <td style={styles.td}>
                    {renderCounts(gene.counts)}
                    <div style={styles.muted}>as {gene.forms.join(', ')}</div>
                  </td>
                  <td style={styles.tdExample}>
                    <span style={styles.exampleSection}>{SECTION_LABELS[gene.example_section] || gene.example_section}:</span>{' '}
                    <span dangerouslySetInnerHTML={{ __html: highlight(gene.example_text, buildGeneRegex([gene])) }} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Paper actions */}
        <div style={styles.paperActions}>
          <button
            type="button"
            onClick={() => handleMarkRest(paper, 'N')}
            disabled={unmarked === 0}
            style={styles.smallButton}
            title="Mark every gene not yet marked in this paper as noise"
          >
            Mark {unmarked} unmarked as N
          </button>
          {hidden > 0 && (
            <span style={styles.muted}>
              {hidden} other match{hidden === 1 ? '' : 'es'} in this paper not shown with the current filters
            </span>
          )}
          <label style={styles.noteLabel}>
            Note:
            <input
              type="text"
              value={notes[paper.pmid] || ''}
              onChange={(e) => {
                setNotes((prev) => ({ ...prev, [paper.pmid]: e.target.value }));
                setSavedNote((prev) => ({ ...prev, [paper.pmid]: false }));
              }}
              onBlur={() => handleNoteSave(paper)}
              onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
              placeholder="e.g. paper is about another species"
              style={styles.noteInput}
            />
            {savedNote[paper.pmid] && <span style={styles.savedText}>saved</span>}
          </label>
        </div>
      </div>
    );
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Gene Suggestions from Full Text</h1>
        <div style={styles.userInfo}>
          <span>
            Curator: {user?.first_name} {user?.last_name}
          </span>
          <Link to="/curation" style={styles.link}>
            Return to Curator Central
          </Link>
        </div>
      </div>

      <p style={styles.intro}>
        CGD genes found in the open-access full text of each paper. Mark each gene <b>Y</b> (real gene&ndash;paper
        link), <b>N</b> (noise) or <b>?</b> (not sure); clicking a mark again clears it. Marks are saved as you click
        and go into the exported spreadsheet. <b>Nothing is added to the Lit Guide from this page.</b> Gene names
        found in the title and abstract are highlighted.
      </p>

      {error && (
        <div style={styles.error}>
          {error}{' '}
          <button onClick={() => setError(null)} style={styles.linkButton}>
            dismiss
          </button>
        </div>
      )}

      {sets.length === 0 && !loading ? (
        <div style={styles.empty}>No review sets on this server.</div>
      ) : (
        <>
          {/* Filters */}
          <div style={styles.controlBar}>
            {sets.length > 1 && (
              <label style={styles.control}>
                Review set
                <select value={setName} onChange={(e) => changeFilter(setSetName)(e.target.value)} style={styles.select}>
                  {sets.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label style={styles.control}>
              Show
              <select value={view} onChange={(e) => changeFilter(setView)(e.target.value)} style={styles.select}>
                {VIEWS.map((v) => (
                  <option key={v.value} value={v.value}>
                    {v.label}
                    {v.value !== 'all' && threshold != null ? ` (score ≥ ${threshold})` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label style={styles.control}>
              Min score
              <input
                type="number"
                min="0"
                step="0.5"
                value={minScore}
                placeholder={view === 'all' ? '0' : String(threshold ?? '')}
                onChange={(e) => changeFilter(setMinScore)(e.target.value)}
                style={styles.scoreInput}
              />
            </label>
            <label style={styles.control}>
              Marked
              <select
                value={decisionFilter}
                onChange={(e) => changeFilter(setDecisionFilter)(e.target.value)}
                style={styles.select}
              >
                <option value="any">Any</option>
                <option value="undecided">Not marked yet</option>
                <option value="Y">Y</option>
                <option value="N">N</option>
                <option value="?">?</option>
              </select>
            </label>
            <label style={styles.control}>
              Paper species
              <select value={species} onChange={(e) => changeFilter(setSpecies)(e.target.value)} style={styles.select}>
                <option value="">All</option>
                {Object.entries(SPECIES_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <form onSubmit={handleSearch} style={styles.control}>
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Gene, PMID or title word"
                style={styles.searchInput}
              />
              <button type="submit" style={styles.smallButton}>
                Search
              </button>
            </form>
            <button type="button" onClick={clearFilters} style={styles.linkButton}>
              Clear filters
            </button>
          </div>

          {/* Progress and page actions */}
          <div style={styles.summaryBar}>
            <span>
              {data && (
                <>
                  <b>{data.total_genes}</b> gene{data.total_genes === 1 ? '' : 's'} in <b>{total}</b> paper
                  {total === 1 ? '' : 's'}
                  {' · '}
                  <span style={styles.countY}>Y {data.counts.Y}</span>
                  {' · '}
                  <span style={styles.countN}>N {data.counts.N}</span>
                  {' · '}
                  <span style={styles.countQ}>? {data.counts['?']}</span>
                  {' · '}
                  not marked {data.counts.undecided}
                </>
              )}
            </span>
            <span style={styles.summaryActions}>
              <button
                onClick={() => setHideAbstracts(!hideAbstracts)}
                style={styles.linkButton}
              >
                {hideAbstracts ? 'Show abstracts' : 'Hide abstracts'}
              </button>
              <button onClick={handleExport} disabled={exporting || !setName} style={styles.exportButton}>
                {exporting ? 'Exporting...' : 'Export spreadsheet'}
              </button>
            </span>
          </div>

          {pagination}

          {loading ? (
            <div style={styles.loading}>Loading papers...</div>
          ) : !data || data.papers.length === 0 ? (
            <div style={styles.empty}>No papers match these filters.</div>
          ) : (
            <div>{data.papers.map(renderPaper)}</div>
          )}

          {!loading && pagination}
        </>
      )}
    </div>
  );
}

const markButtonBase = {
  width: '1.9rem',
  height: '1.7rem',
  marginRight: '0.2rem',
  border: '1px solid #bbb',
  borderRadius: '4px',
  backgroundColor: '#fff',
  cursor: 'pointer',
  fontWeight: 'bold',
  fontSize: '0.85rem',
  padding: 0,
};

const badgeBase = {
  display: 'inline-block',
  padding: '0 0.35rem',
  marginRight: '0.25rem',
  marginBottom: '0.15rem',
  borderRadius: '3px',
  fontSize: '0.75rem',
  whiteSpace: 'nowrap',
};

const styles = {
  container: {
    maxWidth: '1200px',
    margin: '1rem auto',
    padding: '1rem',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '0.75rem',
    paddingBottom: '0.5rem',
    borderBottom: '2px solid #333',
  },
  title: {
    margin: 0,
    fontSize: '1.5rem',
  },
  userInfo: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '0.25rem',
    fontSize: '0.9rem',
  },
  link: {
    color: '#0066cc',
  },
  intro: {
    fontSize: '0.9rem',
    lineHeight: '1.5',
    margin: '0 0 1rem 0',
    color: '#333',
  },
  error: {
    backgroundColor: '#ffebee',
    color: '#c62828',
    padding: '0.75rem',
    borderRadius: '4px',
    marginBottom: '1rem',
  },
  controlBar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.6rem',
    backgroundColor: '#f5f5f5',
    borderRadius: '4px',
    fontSize: '0.85rem',
  },
  control: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.35rem',
    margin: 0,
  },
  select: {
    padding: '0.25rem',
    border: '1px solid #ccc',
    borderRadius: '4px',
    fontSize: '0.85rem',
  },
  scoreInput: {
    width: '4.5rem',
    padding: '0.25rem',
    border: '1px solid #ccc',
    borderRadius: '4px',
  },
  searchInput: {
    width: '12rem',
    padding: '0.25rem 0.5rem',
    border: '1px solid #ccc',
    borderRadius: '4px',
  },
  summaryBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.5rem',
    margin: '0.75rem 0',
    fontSize: '0.9rem',
  },
  summaryActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  countY: { color: '#2e7d32', fontWeight: 'bold' },
  countN: { color: '#c62828', fontWeight: 'bold' },
  countQ: { color: '#ef6c00', fontWeight: 'bold' },
  exportButton: {
    padding: '0.4rem 1rem',
    backgroundColor: '#4CAF50',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.9rem',
  },
  linkButton: {
    background: 'none',
    border: 'none',
    color: '#0066cc',
    cursor: 'pointer',
    textDecoration: 'underline',
    fontSize: '0.85rem',
    padding: 0,
  },
  smallButton: {
    padding: '0.2rem 0.6rem',
    backgroundColor: '#666',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.8rem',
  },
  pagination: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '1rem',
    margin: '1rem 0',
  },
  pageButton: {
    padding: '0.5rem 1rem',
    border: '1px solid #ccc',
    borderRadius: '4px',
    backgroundColor: '#fff',
    cursor: 'pointer',
  },
  pageInfo: {
    fontSize: '0.9rem',
  },
  loading: {
    textAlign: 'center',
    padding: '2rem',
    color: '#666',
  },
  empty: {
    textAlign: 'center',
    padding: '2rem',
    color: '#666',
    backgroundColor: '#f5f5f5',
    borderRadius: '4px',
  },
  paperBlock: {
    borderTop: '1px solid #ccc',
    padding: '1rem 0 1.25rem 0',
  },
  paperTitle: {
    fontWeight: 'bold',
    fontSize: '1.02rem',
    lineHeight: '1.4',
    marginBottom: '0.25rem',
  },
  citation: {
    fontSize: '0.85rem',
    color: '#444',
    marginBottom: '0.4rem',
    lineHeight: '1.5',
  },
  metaRow: {
    fontSize: '0.85rem',
    marginBottom: '0.3rem',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '0.3rem',
  },
  metaLabel: {
    fontWeight: 'bold',
  },
  speciesTag: {
    cursor: 'help',
  },
  reviewTag: {
    ...badgeBase,
    backgroundColor: '#ede7f6',
    color: '#4527a0',
  },
  linkedChip: {
    ...badgeBase,
    backgroundColor: '#e3f2fd',
    color: '#0d47a1',
    fontSize: '0.8rem',
  },
  muted: {
    color: '#777',
    fontSize: '0.8rem',
  },
  abstract: {
    margin: '0.5rem 0 0.75rem 1.5rem',
    padding: '0.5rem 0.75rem',
    backgroundColor: '#fafafa',
    borderLeft: '3px solid #ccc',
    fontSize: '0.88rem',
    lineHeight: '1.5',
  },
  geneTable: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '0.85rem',
    backgroundColor: '#f7f7ff',
  },
  th: {
    textAlign: 'left',
    padding: '0.35rem 0.5rem',
    borderBottom: '2px solid #ccd',
    backgroundColor: '#e8e8ff',
    whiteSpace: 'nowrap',
  },
  td: {
    padding: '0.4rem 0.5rem',
    borderBottom: '1px solid #e0e0ee',
    verticalAlign: 'top',
  },
  tdMark: {
    padding: '0.4rem 0.5rem',
    borderBottom: '1px solid #e0e0ee',
    verticalAlign: 'top',
    whiteSpace: 'nowrap',
  },
  tdExample: {
    padding: '0.4rem 0.5rem',
    borderBottom: '1px solid #e0e0ee',
    verticalAlign: 'top',
    lineHeight: '1.45',
    minWidth: '22rem',
  },
  rowDecided: {
    Y: { backgroundColor: '#e8f5e9' },
    N: { backgroundColor: '#fdecea' },
    '?': { backgroundColor: '#fff4e5' },
  },
  markButton: markButtonBase,
  markButtonActive: {
    Y: { ...markButtonBase, backgroundColor: '#2e7d32', borderColor: '#2e7d32', color: '#fff' },
    N: { ...markButtonBase, backgroundColor: '#c62828', borderColor: '#c62828', color: '#fff' },
    '?': { ...markButtonBase, backgroundColor: '#ef6c00', borderColor: '#ef6c00', color: '#fff' },
  },
  decidedBy: {
    color: '#777',
    fontSize: '0.7rem',
    marginTop: '0.15rem',
  },
  geneLink: {
    fontWeight: 'bold',
    color: '#0066cc',
  },
  flag: {
    ...badgeBase,
    backgroundColor: '#fff3e0',
    color: '#e65100',
    cursor: 'help',
  },
  flagLinked: {
    ...badgeBase,
    backgroundColor: '#e3f2fd',
    color: '#0d47a1',
  },
  sectionCounts: {
    display: 'inline',
  },
  countBadge: {
    ...badgeBase,
    backgroundColor: '#e0e0e0',
    color: '#222',
  },
  countBadgeMuted: {
    ...badgeBase,
    backgroundColor: '#f2f2f2',
    color: '#888',
  },
  exampleSection: {
    fontWeight: 'bold',
    color: '#555',
  },
  paperActions: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '1rem',
    marginTop: '0.5rem',
    fontSize: '0.85rem',
  },
  noteLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.35rem',
    marginLeft: 'auto',
  },
  noteInput: {
    width: '22rem',
    padding: '0.25rem 0.5rem',
    border: '1px solid #ccc',
    borderRadius: '4px',
  },
  savedText: {
    color: '#2e7d32',
    fontSize: '0.8rem',
  },
};

export default GeneSuggestionSortPage;
