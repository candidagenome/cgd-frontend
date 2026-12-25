import React, { useMemo, useState } from 'react';
import WorkbenchGrid from '../geneList/WorkbenchGrid';
import { saveText, toTsv } from '../geneList/workbenchDownload';

// Wrapped text sits in its own padded block: AG Grid sizes auto-height rows from the cell content, so the
// padding is counted and the last line is not clipped
const WrappedCell = ({ value }) => <div className="chat-table-wrap">{value}</div>;
const WRAPPED = { wrapText: true, autoHeight: true, cellRenderer: WrappedCell };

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
        field, headerName: header, width: 120, pinned: 'left',
        cellRenderer: ({ data }) => (data.link
          ? <a href={data.link} target={linkTarget}>{data.gene}</a>
          : data.gene),
      };
    }
    if (field === 'description') return { field, headerName: header, flex: 1, minWidth: 260, ...WRAPPED };
    if (field === 'systematic_name') return { field, headerName: header, width: 150 };
    if (field === 'pmids') return { field, headerName: header, width: 260, ...WRAPPED };
    return { field, headerName: header, width: field === 'references' || field === 'evidence' ? 115 : 160, ...WRAPPED };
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
