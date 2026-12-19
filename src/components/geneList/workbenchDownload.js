// Downloads made in the browser by the Gene List Workbench tabs

/** Save text as a file */
export const saveText = (text, filename, type = 'text/tab-separated-values') => {
  const url = window.URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

/** Rows (arrays of cells) as TSV: no tabs or line breaks inside a cell */
export const toTsv = (rows) => rows
  .map(row => row.map(cell => (cell === null || cell === undefined ? '' : String(cell).replace(/\s+/g, ' '))).join('\t'))
  .join('\n');

/** A list gene's display name: the gene name, else the systematic name */
export const geneLabel = (gene) => gene.gene_name || gene.systematic_name;
