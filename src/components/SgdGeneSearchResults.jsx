import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import sgdApi from '../api/sgdApi';
import { SGD_ORGANISM } from '../constants/organisms';
import './SgdGeneSearchResults.css';

const PAGE_SIZE = 10;

/**
 * S. cerevisiae S288C gene hits for a search query, from SGD's search (via the
 * CGD backend). Loaded independently of CGD's own search so a slow or
 * unavailable SGD never delays CGD results; renders nothing when SGD has no
 * gene hits or cannot be reached.
 */
function SgdGeneSearchResults({ query }) {
  const [state, setState] = useState({ query: null, results: [], total: 0, error: false });
  const [loadingMore, setLoadingMore] = useState(false);
  const q = (query || '').trim();

  useEffect(() => {
    if (!q) return undefined;
    let cancelled = false;
    sgdApi.search(q, PAGE_SIZE, 0)
      .then((data) => {
        if (!cancelled) setState({ query: q, results: data.results || [], total: data.total || 0, error: false });
      })
      .catch(() => {
        if (!cancelled) setState({ query: q, results: [], total: 0, error: true });
      });
    return () => { cancelled = true; };
  }, [q]);

  if (!q) return null;
  const loading = state.query !== q;
  if (!loading && (state.error || state.results.length === 0)) return null;

  const loadMore = () => {
    setLoadingMore(true);
    sgdApi.search(q, PAGE_SIZE, state.results.length)
      .then((data) => setState((prev) => (prev.query === q
        ? { ...prev, results: [...prev.results, ...(data.results || [])] }
        : prev)))
      .catch(() => {})
      .finally(() => setLoadingMore(false));
  };

  return (
    <section className="sgd-gene-search-results">
      <h2>
        <em>Saccharomyces cerevisiae</em> S288C genes
        {!loading && <span className="sgd-gene-search-count">{state.total}</span>}
      </h2>
      <p className="sgd-gene-search-source">
        Matching S. cerevisiae genes from the{' '}
        <a href="https://www.yeastgenome.org" target="_blank" rel="noopener noreferrer">Saccharomyces Genome Database (SGD)</a>.
        Gene pages open in CGD with SGD&apos;s data.
      </p>
      {loading ? (
        <p className="search-loading">Searching SGD…</p>
      ) : (
        <>
          <ul className="sgd-gene-search-list">
            {state.results.map((r) => (
              <li key={r.sgdid}>
                <div className="sgd-gene-search-name">
                  <Link to={r.link}>{r.name}</Link>
                  <span className="sgd-gene-search-organism">{SGD_ORGANISM}</span>
                  <a className="sgd-gene-search-external" href={r.sgd_url} target="_blank" rel="noopener noreferrer">
                    SGD:{r.sgdid} &#x2197;
                  </a>
                </div>
                {r.description && <div className="sgd-gene-search-desc">{r.description}</div>}
              </li>
            ))}
          </ul>
          {state.results.length < state.total && (
            <button type="button" className="sgd-gene-search-more" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? 'Loading…' : `Show more S. cerevisiae genes (${state.results.length} of ${state.total})`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

export default SgdGeneSearchResults;
