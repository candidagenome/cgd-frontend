import React, { useMemo, useState } from 'react';
import { downloadTsv } from './sgdUtils';

const PAGE_SIZES = [10, 25, 50, 100, -1];

/** Small download arrow used on SGD's download buttons (fa-download). */
export function DownloadIcon() {
  return (
    <svg className="sgd-icon" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <path d="M7 1h2v7.2l2.6-2.6 1.4 1.4L8 12 3 7l1.4-1.4L7 8.2zM2 13h12v2H2z" fill="currentColor" />
    </svg>
  );
}

/**
 * Table in the style of SGD's DataTables-on-Foundation tables: a tools bar
 * (page length + filter), sortable headers, striped rows, an info/pagination
 * footer, and a "Download (.txt)" button.
 *
 * columns: [{ header, render(row) -> node, text(row) -> string, sortValue?(row),
 *             width?, download?: false }]
 */
function SgdTable({
  columns,
  rows,
  emptyMessage = 'No data available.',
  defaultSort = null, // { index, dir: 'asc' | 'desc' }
  downloadName = null,
  pageSize: initialPageSize = 10,
  showTools = true, // false: no page-length/filter bar, info footer or paging (show all rows)
  sortable = true,
}) {
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState(defaultSort);
  const [pageSize, setPageSize] = useState(showTools ? initialPageSize : -1);
  const [page, setPage] = useState(0);

  const textOf = (col, row) => (col.text ? col.text(row) : '') ?? '';

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      columns.some((col) => String(textOf(col, row)).toLowerCase().includes(q))
    );
  }, [rows, columns, filter]);

  const sorted = useMemo(() => {
    if (!sort || !columns[sort.index]) return filtered;
    const col = columns[sort.index];
    const valueOf = col.sortValue || ((row) => String(textOf(col, row)).toLowerCase());
    const factor = sort.dir === 'desc' ? -1 : 1;
    return [...filtered].sort((a, b) => {
      const va = valueOf(a);
      const vb = valueOf(b);
      if (va === vb) return 0;
      if (va === '' || va == null) return 1;
      if (vb === '' || vb == null) return -1;
      return (va < vb ? -1 : 1) * factor;
    });
  }, [filtered, sort, columns]);

  const showAll = pageSize === -1;
  const pageCount = showAll ? 1 : Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const start = showAll ? 0 : currentPage * pageSize;
  const visible = showAll ? sorted : sorted.slice(start, start + pageSize);

  const toggleSort = (index) => {
    setSort((prev) => (
      prev && prev.index === index
        ? { index, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { index, dir: 'asc' }
    ));
  };

  const handleDownload = () => {
    const cols = columns.filter((c) => c.download !== false);
    downloadTsv(
      downloadName || 'sgd_table',
      cols.map((c) => (typeof c.header === 'string' ? c.header : c.downloadHeader || '')),
      sorted.map((row) => cols.map((c) => textOf(c, row)))
    );
  };

  // Compact page list: first, last, current +/- 2.
  const pages = [];
  for (let i = 0; i < pageCount; i += 1) {
    if (i === 0 || i === pageCount - 1 || Math.abs(i - currentPage) <= 2) pages.push(i);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }

  if (!rows || rows.length === 0) {
    return <p className="sgd-empty-table">{emptyMessage}</p>;
  }

  return (
    <div className="sgd-dt-wrapper">
      {showTools && <div className="dt-tools-head">
        <label className="dt-length">
          Show{' '}
          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>{n === -1 ? 'All' : n}</option>
            ))}
          </select>{' '}
          entries
        </label>
        <label className="dt-filter">
          Filter:{' '}
          <input
            type="search"
            value={filter}
            onChange={(e) => { setFilter(e.target.value); setPage(0); }}
          />
        </label>
      </div>}
      <div className="dt-scroll">
        <table className="sgd-datatable">
          <thead>
            <tr>
              {columns.map((col, i) => {
                const active = sort && sort.index === i;
                const cls = !sortable ? '' : active ? `sorting_${sort.dir}` : 'sorting';
                return (
                  <th
                    key={i}
                    className={cls}
                    style={col.width ? { width: col.width } : undefined}
                    onClick={sortable ? () => toggleSort(i) : undefined}
                  >
                    {col.header}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr className="odd">
                <td colSpan={columns.length} className="dataTables_empty">No matching records found</td>
              </tr>
            ) : visible.map((row, i) => (
              // SGD ids repeat across rows (e.g. one GO row per extension), so key by position too.
              <tr key={`${row?.id ?? ''}-${start + i}`} className={(start + i) % 2 === 0 ? 'odd' : 'even'}>
                {columns.map((col, j) => <td key={j}>{col.render ? col.render(row) : textOf(col, row)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showTools && <div className="dt-tools-foot">
        <div className="dataTables_info">
          Showing {sorted.length === 0 ? 0 : start + 1} to {start + visible.length} of {sorted.length} entries
          {sorted.length !== rows.length && ` (filtered from ${rows.length} total entries)`}
        </div>
        {pageCount > 1 && (
          <ul className="pagination">
            <li className={currentPage === 0 ? 'unavailable' : ''}>
              <button type="button" onClick={() => setPage(Math.max(0, currentPage - 1))}>&laquo; Previous</button>
            </li>
            {pages.map((p, i) => (p === '…' ? (
              <li key={`gap-${i}`} className="unavailable"><span>…</span></li>
            ) : (
              <li key={p} className={p === currentPage ? 'current' : ''}>
                <button type="button" onClick={() => setPage(p)}>{p + 1}</button>
              </li>
            )))}
            <li className={currentPage >= pageCount - 1 ? 'unavailable' : ''}>
              <button type="button" onClick={() => setPage(Math.min(pageCount - 1, currentPage + 1))}>Next &raquo;</button>
            </li>
          </ul>
        )}
      </div>}
      {downloadName && (
        <ul className="button-group radius sgd-table-buttons">
          <li>
            <button type="button" className="small button secondary" onClick={handleDownload}>
              <DownloadIcon /> Download (.txt)
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}

export default SgdTable;
