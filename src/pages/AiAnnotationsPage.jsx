import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import aiAnnotationApi from '../api/aiAnnotationApi';
import './AiAnnotationsPage.css';

if (!ModuleRegistry.__cgdRegistered) {
  ModuleRegistry.registerModules([AllCommunityModule]);
  ModuleRegistry.__cgdRegistered = true;
}

const fmtInt = (n) => (n ?? 0).toLocaleString();

// The AI system's name, linked to its public page when the set gives one
const MethodName = ({ set }) =>
  set.method_url ? (
    <a href={set.method_url} target="_blank" rel="noopener noreferrer">
      {set.method}
    </a>
  ) : (
    set.method
  );

// Curated descriptions mark species names with <i>...</i>: show those in italics and drop any other tag
const withItalics = (text) =>
  text
    ? text
        .split(/(<i>.*?<\/i>)/i)
        .map((part, i) =>
          /^<i>/i.test(part) ? <em key={i}>{part.slice(3, -4)}</em> : part.replace(/<[^>]*>/g, '')
        )
    : text;

const EXAMPLE_SEARCHES = ['transporter', 'adhesin', 'kinase', 'cell wall'];

const COLUMN_DEFS = [
  {
    headerName: 'Gene',
    field: 'feature_name',
    width: 140,
    cellRenderer: (p) => <Link to={`/locus/${p.value}`}>{p.value}</Link>,
  },
  { headerName: 'CGD name', field: 'gene_name', width: 110 },
  { headerName: 'AI-derived summary', field: 'annotation', flex: 2, minWidth: 300, wrapText: true, autoHeight: true },
  {
    headerName: 'CGD description (curated)',
    field: 'curated_description',
    flex: 1,
    minWidth: 220,
    wrapText: true,
    autoHeight: true,
    cellRenderer: (p) => withItalics(p.value),
  },
  {
    headerName: 'Confidence',
    field: 'confidence',
    width: 115,
    valueFormatter: (p) => (p.value === null || p.value === undefined ? '' : p.value.toFixed(2)),
    headerTooltip: 'Mean confidence of the claims behind the summary, from 0 to 1; higher is better',
  },
  { headerName: 'Claims', field: 'claim_count', width: 90, headerTooltip: 'Number of claims behind the summary' },
];

function SetGenes({ set }) {
  const [genes, setGenes] = useState(null);
  const [error, setError] = useState(null);
  const [pendingFilter, setPendingFilter] = useState('');
  const [filter, setFilter] = useState('');

  useEffect(() => {
    let cancelled = false;
    aiAnnotationApi
      .getGenes(set.set_id)
      .then((data) => !cancelled && setGenes(data))
      .catch(() => !cancelled && setError('Could not load the genes. Please try again later.'));
    return () => {
      cancelled = true;
    };
  }, [set.set_id]);

  const shown = useMemo(() => {
    if (!genes || !filter) return genes;
    const q = filter.toLowerCase();
    return genes.filter((g) =>
      [g.feature_name, g.gene_name, g.annotation, g.curated_description?.replace(/<[^>]*>/g, '')].some((v) => v && v.toLowerCase().includes(q))
    );
  }, [genes, filter]);

  if (error) return <div className="error">{error}</div>;
  if (!genes) return <div className="loading">Loading {fmtInt(set.gene_count)} genes...</div>;

  return (
    <>
      <form
        className="ai-annotations-filter"
        onSubmit={(e) => {
          e.preventDefault();
          setFilter(pendingFilter.trim());
        }}
      >
        <label htmlFor="ai-gene-filter">Filter genes:</label>
        <input
          id="ai-gene-filter"
          type="text"
          value={pendingFilter}
          onChange={(e) => setPendingFilter(e.target.value)}
          placeholder="Gene, name or text in either description"
        />
        <button type="submit" disabled={pendingFilter.trim() === filter}>
          Apply
        </button>
        {(filter || pendingFilter) && (
          <button
            type="button"
            className="ai-annotations-clear"
            title="Clear filter"
            onClick={() => {
              setPendingFilter('');
              setFilter('');
            }}
          >
            ×
          </button>
        )}
        <span className="ai-annotations-count">
          {filter ? `${fmtInt(shown.length)} of ${fmtInt(genes.length)} genes` : `${fmtInt(genes.length)} genes`}
        </span>
      </form>
      <div className="ag-theme-alpine ai-annotations-grid">
        <AgGridReact
          rowData={shown}
          columnDefs={COLUMN_DEFS}
          defaultColDef={{ sortable: true, resizable: true }}
          getRowId={(p) => p.data.feature_name}
          domLayout="autoHeight"
          pagination
          paginationPageSize={25}
          paginationPageSizeSelector={[25, 50, 100]}
          tooltipShowDelay={300}
          suppressCellFocus
          overlayNoRowsTemplate="No genes match."
        />
      </div>
    </>
  );
}

function SetCard({ set }) {
  return (
    <section className="ai-annotations-set">
      <h2>
        <em>{set.organism_name || set.organism_abbrev}</em>: <MethodName set={set} />
        {set.generated && <span className="ai-annotations-set-date"> ({set.generated})</span>}
      </h2>
      <ul className="ai-annotations-stats">
        <li>
          <strong>{fmtInt(set.gene_count)}</strong> genes with a summary
        </li>
        <li>
          <strong>{fmtInt(set.claim_count)}</strong> claims
        </li>
        <li>
          <strong>{fmtInt(set.evidence_count)}</strong> evidence items
        </li>
        {set.loaded && <li>Loaded into CGD {set.loaded}</li>}
      </ul>
      {set.superseded_by.length > 0 && (
        <p className="ai-annotations-note">
          Replaced by a newer set ({set.superseded_by.join(', ')}) for the genes both cover.
        </p>
      )}
      <h3>Downloads</h3>
      <ul className="ai-annotations-downloads">
        {set.downloads.map((d) => (
          <li key={d.url}>
            <a href={d.url}>{d.url.split('/').pop()}</a> &ndash; {d.label}, tab-delimited
          </li>
        ))}
      </ul>
      <h3>Genes</h3>
      <SetGenes set={set} />
    </section>
  );
}

function AiAnnotationsPage() {
  const navigate = useNavigate();
  const [sets, setSets] = useState(null);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    document.title = 'AI-Derived Gene Summaries | Candida Genome Database (CGD)';
    aiAnnotationApi
      .getSets()
      .then(setSets)
      .catch(() => setError('Could not load the AI-derived summaries. Please try again later.'));
  }, []);

  const search = (text) => {
    const params = new URLSearchParams({ query: text, search_field: 'ai_predictions' });
    navigate(`/search/text/results?${params.toString()}`);
  };

  return (
    <div className="ai-annotations-page">
      <h1>
        AI-Derived Gene Summaries <span className="ai-badge">AI-generated</span>
      </h1>

      <p>
        CGD displays gene function summaries generated by AI systems alongside, but separate from, its curated gene
        descriptions. Each summary is built from a set of claims (for example about homology, protein domains,
        function or localization), each with a confidence score and the evidence cited for it, such as sequence
        similarity to characterized proteins and protein domain matches. Confidence scores run from 0 to 1, and{' '}
        <strong>higher is better</strong>: a higher score means a claim is better supported by its evidence. The
        confidence given for a summary is the mean of its claims&rsquo; scores.
      </p>
      {sets?.length > 0 && (
        <p>
          At present, AI-derived summaries are available only for{' '}
          {[...new Set(sets.map((s) => s.organism_name || s.organism_abbrev))].map((name, i, all) => (
            <React.Fragment key={name}>
              {i > 0 && (i === all.length - 1 ? ' and ' : ', ')}
              <em>{name}</em>
            </React.Fragment>
          ))}
          . They were generated by an independent research group (the{' '}
          {[...new Map(sets.map((s) => [s.method, s])).values()].map((s, i, all) => (
            <React.Fragment key={s.method}>
              {i > 0 && (i === all.length - 1 ? ' and ' : ', ')}
              <MethodName set={s} />
            </React.Fragment>
          ))}{' '}
          project), not by CGD; summaries for other species
          will appear here if they become available.
        </p>
      )}
      <div className="ai-annotations-caution">
        <strong>These summaries are AI-generated.</strong> They are not curated CGD descriptions; the curated
        description of each gene is shown on its locus page and in the table below. Check the claims and evidence
        before relying on a summary.
      </div>

      <h2 className="ai-annotations-section">Where to find them</h2>
      <ul>
        <li>
          <strong>Locus pages:</strong> the Summary tab shows an &ldquo;AI-derived summary&rdquo; row under the
          curated Description, marked <span className="ai-badge">AI-generated</span>, with the claims and evidence on
          request. Example: <Link to="/locus/B9J08_000876">B9J08_000876</Link>.
        </li>
        <li>
          <strong>Search:</strong> Text Search has an &ldquo;AI-Derived Summaries&rdquo; category, kept apart from
          curated descriptions.
          <form
            className="ai-annotations-search"
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) search(query.trim());
            }}
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search AI-derived summaries"
              aria-label="Search AI-derived summaries"
            />
            <button type="submit" disabled={!query.trim()}>
              Search
            </button>
            <span className="ai-annotations-examples">
              e.g.{' '}
              {EXAMPLE_SEARCHES.map((term, i) => (
                <React.Fragment key={term}>
                  {i > 0 && ', '}
                  <button type="button" className="ai-annotations-link-button" onClick={() => search(term)}>
                    {term}
                  </button>
                </React.Fragment>
              ))}
            </span>
          </form>
        </li>
        <li>
          <strong>Downloads and the full list:</strong> below, for each set.
        </li>
      </ul>

      {error && <div className="error">{error}</div>}
      {!sets && !error && <div className="loading">Loading...</div>}
      {sets && sets.length === 0 && <p>No AI-derived summaries are loaded.</p>}
      {sets && sets.map((set) => <SetCard key={set.set_id} set={set} />)}
    </div>
  );
}

export default AiAnnotationsPage;
