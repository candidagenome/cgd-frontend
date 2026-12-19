import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { geneListApi } from '../../api/geneListApi';
import { saveText, toTsv } from './workbenchDownload';

ModuleRegistry.registerModules([AllCommunityModule]);

const LIST_CELL_ITEMS = 3;

// A list-valued cell: the first few items, the count of the rest, all of them on hover
const ListCell = ({ value }) => {
  if (!value || value.length === 0) return <span className="workbench-none">-</span>;
  const shown = value.slice(0, LIST_CELL_ITEMS).join('; ');
  return (
    <span title={value.join('\n')}>
      {shown}
      {value.length > LIST_CELL_ITEMS && <span className="workbench-rel"> (+{value.length - LIST_CELL_ITEMS} more)</span>}
    </span>
  );
};

const GeneCell = ({ data }) => (
  data ? <Link to={`/locus/${data.systematic_name}`}>{data.gene_name || data.systematic_name}</Link> : null
);

const PartnerCount = ({ value }) => (value ? value : <span className="workbench-none">0</span>);

// Every column: key, header, group (for the column picker), default visibility, and how to show it.
// list: an array value, joined with '; ' in the TSV
const COLUMNS = [
  { key: 'systematic_name', header: 'Systematic name', group: 'Identifiers', shown: true },
  { key: 'assembly21_id', header: 'Assembly 21 ID', group: 'Identifiers', shown: true, albicansOnly: true },
  { key: 'aliases', header: 'Aliases', group: 'Identifiers', list: true },
  { key: 'feature_type', header: 'Feature type', group: 'Identifiers' },
  { key: 'qualifier', header: 'Qualifier', group: 'Identifiers', shown: true },
  { key: 'description', header: 'Description', group: 'Identifiers', shown: true, wide: true },
  { key: 'chromosome', header: 'Chromosome', group: 'Location' },
  { key: 'start', header: 'Start', group: 'Location', numeric: true },
  { key: 'end', header: 'End', group: 'Location', numeric: true },
  { key: 'strand', header: 'Strand', group: 'Location' },
  { key: 'go_process', header: 'GO process', group: 'Annotations', list: true, shown: true },
  { key: 'go_function', header: 'GO function', group: 'Annotations', list: true },
  { key: 'go_component', header: 'GO component', group: 'Annotations', list: true },
  { key: 'phenotypes', header: 'Phenotypes', group: 'Annotations', list: true },
  { key: 'domains', header: 'InterPro domains', group: 'Annotations', list: true, shown: true },
  { key: 'physical_partners', header: 'Physical partners', group: 'Connections', numeric: true, shown: true },
  { key: 'genetic_partners', header: 'Genetic partners', group: 'Connections', numeric: true, shown: true },
  { key: 'regulators', header: 'Regulators', group: 'Connections', list: true },
  { key: 'targets', header: 'Targets', group: 'Connections', numeric: true },
  { key: 'papers', header: 'Literature Guide papers', group: 'Connections', numeric: true, shown: true },
];
const GROUPS = [...new Set(COLUMNS.map(c => c.group))];

/**
 * The Genes tab of the Gene List Workbench: one row per list gene with the
 * columns the user picks, sortable and filterable, with a TSV download.
 */
function GeneTablePanel({ genes, organismNo, isAlbicans }) {
  // The last response and the request it answers; loading while the current request differs
  const [result, setResult] = useState({ request: null, data: null, error: null });
  const [shown, setShown] = useState(() => new Set(
    COLUMNS.filter(c => c.shown && (!c.albicansOnly || isAlbicans)).map(c => c.key)));
  const [filter, setFilter] = useState('');
  const [showPicker, setShowPicker] = useState(false);

  const request = useMemo(() => ({ genes, organismNo }), [genes, organismNo]);

  useEffect(() => {
    let cancelled = false;
    geneListApi.getGeneTable(request.genes, request.organismNo)
      .then(data => { if (!cancelled) setResult({ request, data, error: null }); })
      .catch(err => {
        if (!cancelled) {
          setResult({ request, data: null,
            error: err.response?.data?.detail || err.message || 'Loading the gene table failed.' });
        }
      });
    return () => { cancelled = true; };
  }, [request]);

  const columnDefs = useMemo(() => [
    { headerName: 'Gene', field: 'gene_name', cellRenderer: GeneCell, pinned: 'left', width: 120,
      valueGetter: p => p.data.gene_name || p.data.systematic_name },
    ...COLUMNS.filter(c => shown.has(c.key)).map(c => ({
      headerName: c.header,
      field: c.key,
      ...(c.list ? {
        cellRenderer: ListCell,
        // sort and filter on the joined text; the TSV gets every item
        getQuickFilterText: p => (p.value || []).join(' '),
        comparator: (a, b) => (a?.length || 0) - (b?.length || 0),
      } : {}),
      ...(c.numeric ? { type: 'numericColumn', width: 130 } : {}),
      ...(['physical_partners', 'genetic_partners'].includes(c.key) ? { cellRenderer: PartnerCount } : {}),
      ...(c.wide ? { flex: 2, minWidth: 260 } : c.list ? { flex: 1, minWidth: 200 } : {}),
    })),
  ], [shown]);

  const toggle = (key) => setShown(prev => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  const download = (all) => {
    const columns = COLUMNS.filter(c => all || shown.has(c.key));
    const rows = result.data.genes.map(g => [
      g.gene_name || '', ...columns.map(c => (c.list ? (g[c.key] || []).join('; ') : g[c.key])),
    ]);
    saveText(toTsv([['Gene', ...columns.map(c => c.header)], ...rows]),
      all ? 'gene_list_all_columns.tsv' : 'gene_list_genes.tsv');
  };

  if (result.request !== request) return <div className="workbench-status">Loading the genes...</div>;
  if (result.error) return <div className="workbench-error">{result.error}</div>;
  const rows = result.data.genes;

  return (
    <div className="workbench-gene-table">
      <div className="workbench-tab-actions">
        <span>{rows.length} genes</span>
        <input
          type="search"
          className="workbench-filter-input"
          placeholder="Filter rows..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          aria-label="Filter the gene table"
        />
        <button type="button" className="workbench-secondary-btn" onClick={() => setShowPicker(v => !v)}>
          {showPicker ? 'Hide columns' : 'Choose columns'}
        </button>
        <button type="button" className="workbench-secondary-btn" onClick={() => download(false)}>
          Download TSV
        </button>
        <button type="button" className="workbench-text-btn" onClick={() => download(true)}>
          all columns
        </button>
      </div>
      {showPicker && (
        <div className="workbench-column-picker">
          {GROUPS.map(group => (
            <fieldset key={group}>
              <legend>{group}</legend>
              {COLUMNS.filter(c => c.group === group && (!c.albicansOnly || isAlbicans)).map(c => (
                <label key={c.key}>
                  <input type="checkbox" checked={shown.has(c.key)} onChange={() => toggle(c.key)} />
                  {c.header}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
      )}
      <AgGridReact
        rowData={rows}
        columnDefs={columnDefs}
        defaultColDef={{ sortable: true, resizable: true, wrapText: false }}
        quickFilterText={filter}
        domLayout="autoHeight"
        enableCellTextSelection={true}
        suppressCellFocus={true}
        pagination={true}
        paginationPageSize={25}
        paginationPageSizeSelector={[10, 25, 50, 100, 500]}
        getRowId={(p) => String(p.data.feature_no)}
      />
      <p className="workbench-hint">
        Hover over a cell to see all its entries. Partner counts are distinct genes with a physical or genetic
        interaction; regulators and targets include any documented evidence (PathoYeastract and CGD curation).
      </p>
    </div>
  );
}

export default GeneTablePanel;
