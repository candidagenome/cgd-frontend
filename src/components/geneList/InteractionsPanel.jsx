import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { geneListApi } from '../../api/geneListApi';
import { saveText, toTsv } from './workbenchDownload';
import WorkbenchGrid from './WorkbenchGrid';
import { WRAP } from './gridOptions';

const KINDS = [['', 'Physical and genetic'], ['physical', 'Physical'], ['genetic', 'Genetic']];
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

const PartnerCell = ({ data }) => (
  <>
    <Link to={`/locus/${data.partner_systematic_name}`}>{data.partner}</Link>
    {data.partner_in_list && <span className="workbench-rel"> (in list)</span>}
  </>
);

const INTERACTION_COLUMNS = [
  { headerName: 'Gene', field: 'gene', width: 120,
    cellRenderer: (p) => <Link to={`/locus/${p.data.gene_systematic_name}`}>{p.value}</Link> },
  { headerName: 'Partner', field: 'partner', width: 150, cellRenderer: PartnerCell },
  { headerName: 'Kind', field: 'kind', width: 100 },
  { headerName: 'Experiment types', field: 'experiment_types', flex: 2, minWidth: 220, ...WRAP,
    valueFormatter: (p) => p.value.join(', ') },
  { headerName: 'Source', field: 'sources', width: 120, valueFormatter: (p) => p.value.join(', ') },
  { headerName: 'Records', field: 'records', width: 105, type: 'numericColumn' },
  { headerName: 'PubMed', field: 'pubmeds', flex: 1, minWidth: 180, sortable: false, ...WRAP,
    cellRenderer: (p) => <Pubmeds ids={p.value} /> },
];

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

  // Partners per gene; a gene's name shows only its interactions
  const countColumns = useMemo(() => [
    { headerName: 'Gene', field: 'gene', width: 140,
      cellRenderer: (p) => (
        <button type="button" className="workbench-text-btn" title="Show this gene's interactions"
          onClick={() => setGene(p.data.systematic_name)}>
          {p.value}
        </button>
      ) },
    { headerName: 'Physical partners', field: 'physical', width: 160, type: 'numericColumn' },
    { headerName: 'Genetic partners', field: 'genetic', width: 160, type: 'numericColumn' },
    { headerName: 'Both', field: 'both', width: 110, type: 'numericColumn' },
  ], []);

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

  return (
    <div className="workbench-interactions">
      <p>
        {withAny} of {data.genes.length} genes have interactions in CGD (BioGRID and CGD curation):
        {' '}{data.interactions.length} gene-partner pairs.
      </p>
      <details className="workbench-details">
        <summary>Partners per gene</summary>
        <WorkbenchGrid rows={data.genes} columns={countColumns} getRowId={(p) => String(p.data.gene_no)} />
      </details>

      <div className="workbench-tab-actions">
        <label htmlFor="workbench-int-kind" className="workbench-inline-label">
          Kind
          <select id="workbench-int-kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label htmlFor="workbench-int-gene" className="workbench-inline-label">
          Gene
          <select id="workbench-int-gene" value={gene} onChange={(e) => setGene(e.target.value)}>
            <option value="">All list genes</option>
            {data.genes.filter(g => g.physical || g.genetic).map(g => (
              <option key={g.gene_no} value={g.systematic_name}>{g.gene}</option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={inListOnly} onChange={(e) => setInListOnly(e.target.checked)} />
          {' '}Partners in the list only
        </label>
        <input type="search" className="workbench-filter-input" placeholder="Filter..." value={filter}
          onChange={(e) => setFilter(e.target.value)} aria-label="Filter interactions" />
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
        <WorkbenchGrid rows={rows} columns={INTERACTION_COLUMNS}
          getRowId={(p) => `${p.data.gene_no}-${p.data.partner_no}-${p.data.kind}`} />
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
