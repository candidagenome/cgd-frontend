import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { geneListApi } from '../../api/geneListApi';
import { saveText, toTsv } from './workbenchDownload';

const KINDS = [['', 'Physical and genetic'], ['physical', 'Physical'], ['genetic', 'Genetic']];
const PAGE_SIZE = 100;
const PUBMEDS_SHOWN = 3;

function Pubmeds({ ids }) {
  const [open, setOpen] = useState(false);
  if (ids.length === 0) return <span className="workbench-none">-</span>;
  const shown = open ? ids : ids.slice(0, PUBMEDS_SHOWN);
  return (
    <span>
      {shown.map((id, i) => (
        <React.Fragment key={id}>
          {i > 0 && ', '}
          <Link to={`/reference/${id}`}>{id}</Link>
        </React.Fragment>
      ))}
      {ids.length > PUBMEDS_SHOWN && (
        <button type="button" className="workbench-text-btn" onClick={() => setOpen(o => !o)}>
          {open ? 'fewer' : `+${ids.length - PUBMEDS_SHOWN} more`}
        </button>
      )}
    </span>
  );
}

/**
 * The Interactions tab of the Gene List Workbench: each list gene's partners,
 * one row per gene, partner and kind over every interaction record (BioGRID
 * and CGD curation), with partner counts per gene; the partners can be
 * analyzed as a new list.
 */
function InteractionsPanel({ genes, organismNo, onAnalyzeGenes }) {
  // The last response and the request it answers; loading while the current request differs
  const [result, setResult] = useState({ request: null, data: null, error: null });
  const [kind, setKind] = useState('');
  const [gene, setGene] = useState('');
  const [inListOnly, setInListOnly] = useState(false);
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(0);

  const request = useMemo(() => ({ genes, organismNo }), [genes, organismNo]);

  useEffect(() => {
    let cancelled = false;
    geneListApi.getInteractions(request.genes, request.organismNo)
      .then(data => { if (!cancelled) setResult({ request, data, error: null }); })
      .catch(err => {
        if (!cancelled) {
          setResult({ request, data: null,
            error: err.response?.data?.detail || err.message || 'Loading interactions failed.' });
        }
      });
    return () => { cancelled = true; };
  }, [request]);

  // A new filter starts at the first page
  const filtered = (set) => (value) => {
    set(value);
    setPage(0);
  };

  const rows = useMemo(() => {
    if (!result.data) return [];
    const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
    return result.data.interactions.filter(r => (!kind || r.kind === kind)
      && (!gene || r.gene_systematic_name === gene)
      && (!inListOnly || r.partner_in_list)
      && words.every(w => [r.gene, r.gene_systematic_name, r.partner, r.partner_systematic_name,
        ...r.experiment_types, ...r.sources].join(' ').toLowerCase().includes(w)));
  }, [result.data, kind, gene, inListOnly, filter]);

  // The partners of the shown rows, once each, as systematic names
  const partners = useMemo(() => [...new Set(rows.map(r => r.partner_systematic_name))], [rows]);

  if (result.request !== request) return <div className="workbench-status">Loading interactions...</div>;
  if (result.error) return <div className="workbench-error">{result.error}</div>;
  const data = result.data;
  const withAny = data.genes.filter(g => g.physical || g.genetic).length;

  const download = () => {
    const header = ['Gene', 'Gene systematic name', 'Partner', 'Partner systematic name', 'Partner in list',
      'Kind', 'Experiment types', 'Sources', 'Records', 'PubMed IDs'];
    saveText(toTsv([header, ...rows.map(r => [r.gene, r.gene_systematic_name, r.partner,
      r.partner_systematic_name, r.partner_in_list ? 'yes' : 'no', r.kind, r.experiment_types.join('; '),
      r.sources.join('; '), r.records, r.pubmeds.join(',')])]), 'gene_list_interactions.tsv');
  };

  const pageRows = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const pages = Math.ceil(rows.length / PAGE_SIZE);

  return (
    <div className="workbench-interactions">
      <p>
        {withAny} of {data.genes.length} genes have interactions in CGD (BioGRID and CGD curation):
        {' '}{data.interactions.length} gene-partner pairs.
      </p>
      <details className="workbench-details">
        <summary>Partners per gene</summary>
        <div className="workbench-table-wrap workbench-scroll-table">
          <table className="workbench-ortholog-table">
            <thead>
              <tr><th>Gene</th><th>Physical partners</th><th>Genetic partners</th><th>Both</th></tr>
            </thead>
            <tbody>
              {data.genes.map(g => (
                <tr key={g.gene_no}>
                  <td>
                    <button type="button" className="workbench-text-btn" title="Show this gene's interactions"
                      onClick={() => filtered(setGene)(g.systematic_name)}>
                      {g.gene}
                    </button>
                  </td>
                  <td>{g.physical}</td>
                  <td>{g.genetic}</td>
                  <td>{g.both}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <div className="workbench-tab-actions">
        <label htmlFor="workbench-int-kind" className="workbench-inline-label">
          Kind
          <select id="workbench-int-kind" value={kind} onChange={(e) => filtered(setKind)(e.target.value)}>
            {KINDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label htmlFor="workbench-int-gene" className="workbench-inline-label">
          Gene
          <select id="workbench-int-gene" value={gene} onChange={(e) => filtered(setGene)(e.target.value)}>
            <option value="">All list genes</option>
            {data.genes.filter(g => g.physical || g.genetic).map(g => (
              <option key={g.gene_no} value={g.systematic_name}>{g.gene}</option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={inListOnly} onChange={(e) => filtered(setInListOnly)(e.target.checked)} />
          {' '}Partners in the list only
        </label>
        <input type="search" className="workbench-filter-input" placeholder="Filter..." value={filter}
          onChange={(e) => filtered(setFilter)(e.target.value)} aria-label="Filter interactions" />
      </div>
      <div className="workbench-tab-actions">
        <span>{rows.length} rows, {partners.length} distinct partners</span>
        {rows.length > 0 && (
          <>
            <button type="button" className="workbench-secondary-btn" onClick={download}>Download TSV</button>
            <button type="button" className="workbench-secondary-btn"
              onClick={() => onAnalyzeGenes(partners, {
                label: 'interaction partners of the list', relation: 'that are', url: '/gene-list-workbench' })}>
              Analyze the {partners.length} partners
            </button>
          </>
        )}
      </div>

      {rows.length > 0 && (
        <div className="workbench-table-wrap">
          <table className="workbench-ortholog-table">
            <thead>
              <tr>
                <th>Gene</th><th>Partner</th><th>Kind</th><th>Experiment types</th><th>Source</th>
                <th>Records</th><th>PubMed</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map(r => (
                <tr key={`${r.gene_no}-${r.partner_no}-${r.kind}`}>
                  <td><Link to={`/locus/${r.gene_systematic_name}`}>{r.gene}</Link></td>
                  <td>
                    <Link to={`/locus/${r.partner_systematic_name}`}>{r.partner}</Link>
                    {r.partner_in_list && <span className="workbench-rel"> (in list)</span>}
                  </td>
                  <td>{r.kind}</td>
                  <td>{r.experiment_types.join(', ')}</td>
                  <td>{r.sources.join(', ')}</td>
                  <td>{r.records}</td>
                  <td><Pubmeds ids={r.pubmeds} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="workbench-tab-actions">
          <button type="button" className="workbench-text-btn" disabled={page === 0}
            onClick={() => setPage(p => p - 1)}>previous</button>
          <span>page {page + 1} of {pages}</span>
          <button type="button" className="workbench-text-btn" disabled={page + 1 >= pages}
            onClick={() => setPage(p => p + 1)}>next</button>
        </div>
      )}
      <p className="workbench-hint">
        Genetic interactions are those whose experiment type is genetic (e.g. synthetic lethality, dosage rescue,
        phenotypic enhancement or suppression); the rest are physical. The Network tab draws the interactions
        among the list genes.
      </p>
    </div>
  );
}

export default InteractionsPanel;
