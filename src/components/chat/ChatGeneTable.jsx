import React, { useMemo, useState } from 'react';
import WorkbenchGrid from '../geneList/WorkbenchGrid';
import { saveText, toTsv } from '../geneList/workbenchDownload';

// Wrapped text sits in its own padded block: AG Grid sizes auto-height rows from the cell content, so the
// padding is counted and the last line is not clipped
const WrappedCell = ({ value }) => <div className="chat-table-wrap">{value}</div>;
const WRAPPED = { wrapText: true, autoHeight: true, cellRenderer: WrappedCell };

// GO evidence codes, spelled out on hover
const EVIDENCE_NAMES = {
  EXP: 'Inferred from Experiment', IDA: 'Inferred from Direct Assay', IPI: 'Inferred from Physical Interaction',
  IMP: 'Inferred from Mutant Phenotype', IGI: 'Inferred from Genetic Interaction',
  IEP: 'Inferred from Expression Pattern', ISS: 'Inferred from Sequence or Structural Similarity',
  ISO: 'Inferred from Sequence Orthology', ISA: 'Inferred from Sequence Alignment',
  ISM: 'Inferred from Sequence Model', IBA: 'Inferred from Biological aspect of Ancestor',
  RCA: 'Inferred from Reviewed Computational Analysis', IEA: 'Inferred from Electronic Annotation',
  TAS: 'Traceable Author Statement', NAS: 'Non-traceable Author Statement', IC: 'Inferred by Curator',
  ND: 'No biological Data available',
};

const EvidenceCell = ({ value }) => (
  <div className="chat-table-wrap">
    {(value || '').split(', ').filter(Boolean).map((code, i) => (
      <React.Fragment key={code}>
        {i > 0 && ', '}
        <abbr title={EVIDENCE_NAMES[code] || code}>{code}</abbr>
      </React.Fragment>
    ))}
  </div>
);

// One PMID per line, each linked to its CGD reference page; papers without a link stay as text
const PmidCell = ({ data, linkTarget }) => {
  const links = data.pmid_links || [];
  const linked = new Set(links.map(l => l.label));
  const rest = (data.pmids || '').split(', ').filter(p => p && !linked.has(p));
  return (
    <div className="chat-table-wrap">
      {links.map(l => <div key={l.label}><a href={l.link} target={linkTarget}>{l.label}</a></div>)}
      {rest.map(p => <div key={p}>{p}</div>)}
    </div>
  );
};

const fileName = (title) => `${title.replace(/[^\w]+/g, '_').replace(/^_|_$/g, '').slice(0, 80) || 'genes'}.tsv`;

/**
 * A gene list from the lookups behind a chat answer (e.g. the transcription factors that regulate EFG1):
 * a 10-rows-per-page table with locus links, a TSV download and a Gene List Workbench link. Links open in
 * the chat's shared link tab (linkTarget) so the conversation stays open.
 */
function ChatGeneTable({ table, linkTarget, initiallyOpen }) {
  const [open, setOpen] = useState(initiallyOpen);
  const [filter, setFilter] = useState('');

  const columns = useMemo(() => table.columns.map(({ field, header }) => {
    if (field === 'gene') {
      return {
        field, headerName: header, width: 145, pinned: 'left',  // fits a systematic name with its padding (C1_07220W_A)
        cellRenderer: ({ data }) => (data.link
          ? <a href={data.link} target={linkTarget}>{data.gene}</a>
          : data.gene),
      };
    }
    if (field === 'description') return { field, headerName: header, flex: 1, minWidth: 180, ...WRAPPED };
    if (field === 'systematic_name') return { field, headerName: header, width: 160 };
    if (field === 'go_evidence') {
      return { field, headerName: header, width: 100, wrapText: true, autoHeight: true, cellRenderer: EvidenceCell };
    }
    if (field === 'pmids') {
      return {
        field, headerName: header, width: 150, autoHeight: true,
        cellRenderer: ({ data }) => <PmidCell data={data} linkTarget={linkTarget} />,
      };
    }
    // Regulation tables: role ("activator and repressor"), evidence ("DNA binding, expression"), paper count;
    // conservation answers: the ortholog column ("C. parapsilosis ortholog")
    const width = { role: 120, evidence: 130, references: 80, ortholog: 190, antifungals: 220 }[field] || 160;
    return { field, headerName: header, width, ...WRAPPED };
  }), [table.columns, linkTarget]);

  const download = () => {
    const header = table.columns.map(c => c.header);
    const rows = table.rows.map(row => table.columns.map(c => row[c.field]));
    saveText(`${toTsv([header, ...rows])}\n`, fileName(table.title));
  };

  const partial = table.rows.length < table.total;

  return (
    <div className="chat-table">
      <button type="button" className="chat-table-toggle" onClick={() => setOpen(o => !o)} aria-expanded={open}>
        <span className="chat-table-caret">{open ? '▾' : '▸'}</span>
        {table.title}
        <span className="chat-table-count">
          {' '}({table.total.toLocaleString()} gene{table.total === 1 ? '' : 's'}
          {table.organism ? `, ${table.organism}` : ''})
        </span>
      </button>
      {open && (
        <>
          <div className="chat-table-tools">
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter this table"
              aria-label={`Filter ${table.title}`}
            />
            <button type="button" onClick={download}>Download TSV</button>
            {table.workbench && (
              <a className="chat-table-workbench" href={table.workbench} target={linkTarget}>
                Open in Gene List Workbench
              </a>
            )}
          </div>
          {partial && (
            <div className="chat-table-note">
              Showing the first {table.rows.length.toLocaleString()} of {table.total.toLocaleString()} genes
              {table.workbench ? '; the Gene List Workbench opens the whole list.' : '.'}
            </div>
          )}
          <WorkbenchGrid rows={table.rows} columns={columns} quickFilterText={filter} />
        </>
      )}
    </div>
  );
}

export default ChatGeneTable;
