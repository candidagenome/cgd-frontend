import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import WorkbenchGrid from './WorkbenchGrid';
import { WRAP } from './gridOptions';

const GENES_SHOWN = 8;

const formatP = (p) => (p === null || p === undefined ? '' : p < 0.001 ? p.toExponential(2) : p.toFixed(4));

const geneLabel = (g) => g.gene_name || g.systematic_name;

/** The enriched term's list genes: the first few, the rest on request */
function TermGenes({ genes }) {
  const [open, setOpen] = useState(false);
  const shown = open ? genes : genes.slice(0, GENES_SHOWN);
  return (
    <span className="workbench-term-genes">
      {shown.map((g, i) => (
        <React.Fragment key={g.feature_no}>
          {i > 0 && ', '}
          <Link to={`/locus/${g.systematic_name}`}>{geneLabel(g)}</Link>
        </React.Fragment>
      ))}
      {genes.length > GENES_SHOWN && (
        <button type="button" className="workbench-text-btn" onClick={() => setOpen(o => !o)}>
          {open ? 'fewer' : `+${genes.length - GENES_SHOWN} more`}
        </button>
      )}
    </span>
  );
}

const downloadTsv = (data, termHeader, filename) => {
  const header = [termHeader, 'Name', 'List genes', 'List size', 'Background genes', 'Background size',
    'Fold enrichment', 'P-value', 'FDR', 'Genes'];
  const rows = data.enriched_terms.map(t => [
    t.term_id, t.term_name, t.query_count, t.query_total, t.background_count, t.background_total,
    t.fold_enrichment, t.p_value, t.fdr ?? '', t.genes.map(geneLabel).join(','),
  ]);
  const text = [header, ...rows].map(r => r.join('\t')).join('\n');
  const url = window.URL.createObjectURL(new Blob([text], { type: 'text/tab-separated-values' }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

/**
 * Regulator or protein domain enrichment results for the Gene List Workbench:
 * one row per enriched term, with its list genes and a TSV download.
 */
function TermEnrichmentResults({ result, termHeader, termLink, noun, filename, annotated, testedRule, helpLink }) {
  const columns = useMemo(() => [
    { headerName: termHeader, field: 'term_name', flex: 2, minWidth: 220, ...WRAP,
      cellRenderer: (p) => termLink(p.data) },
    { headerName: 'List', field: 'query_count', width: 95, headerTooltip: 'List genes with the term / genes in the list',
      valueFormatter: (p) => `${p.data.query_count}/${p.data.query_total}` },
    { headerName: 'Background', field: 'background_count', width: 125,
      headerTooltip: 'Background genes with the term / background size',
      valueFormatter: (p) => `${p.data.background_count}/${p.data.background_total}` },
    { headerName: 'Fold', field: 'fold_enrichment', width: 90 },
    { headerName: 'P-value', field: 'p_value', width: 110, valueFormatter: (p) => formatP(p.value) },
    { headerName: 'FDR', field: 'fdr', width: 110, valueFormatter: (p) => formatP(p.value) },
    { headerName: 'Genes in the list', field: 'genes', flex: 3, minWidth: 260, sortable: false, ...WRAP,
      cellRenderer: (p) => <TermGenes genes={p.value} /> },
  ], [termHeader, termLink]);

  if (result.loading) return <div className="workbench-status">Testing {noun}s...</div>;
  if (result.error) return <div className="workbench-error">{result.error}</div>;
  const data = result.data;
  if (!data) return null;
  if (!data.success) return <div className="workbench-error">{data.error}</div>;

  const terms = data.enriched_terms;
  return (
    <div>
      <div className="workbench-tab-actions">
        <span>
          {data.query_genes_annotated} of {data.query_genes_found} genes in the list have {annotated}.
          {' '}{data.terms_tested} {noun}{data.terms_tested === 1 ? ' was' : 's were'} tested ({testedRule});
          {' '}{terms.length} {terms.length === 1 ? 'is' : 'are'} enriched.
          {' '}Background: {data.background_type === 'custom' ? 'your list of ' : ''}{data.background_size} genes.
          {helpLink && <>{' '}<Link to={helpLink} className="workbench-link">How is this calculated?</Link></>}
        </span>
        {terms.length > 0 && (
          <button type="button" className="workbench-secondary-btn" onClick={() => downloadTsv(data, termHeader, filename)}>
            Download TSV
          </button>
        )}
      </div>
      {data.warnings?.length > 0 && <p className="workbench-hint">{data.warnings.join('; ')}</p>}
      {terms.length === 0 ? (
        <div className="workbench-status">No {noun}s are significantly enriched at this cutoff.</div>
      ) : (
        <WorkbenchGrid rows={terms} columns={columns} getRowId={(p) => p.data.term_id} />
      )}
    </div>
  );
}

export default TermEnrichmentResults;
