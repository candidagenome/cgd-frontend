import { pluralize } from '../sgdUtils';

// Plain helpers shared by the Sequence, Protein and Homology tabs.

/**
 * SGD's numbered sequence layout: 10-residue chunks, 60 per line, line
 * numbers right-aligned (protein_details.js prep_sequence / sequence_toggler).
 * Returns an array of { label, chunks: [string] } lines.
 */
export function sequenceLines(residues, perLine = 60, perChunk = 10) {
  if (!residues) return [];
  const width = String(residues.length).length;
  const lines = [];
  for (let start = 0; start < residues.length; start += perLine) {
    const line = residues.slice(start, start + perLine);
    const chunks = [];
    for (let c = 0; c < line.length; c += perChunk) chunks.push(line.slice(c, c + perChunk));
    lines.push({ start, label: String(start + 1).padStart(width, ' '), chunks });
  }
  return lines;
}

/** Plain-text numbered sequence (for simple displays). */
export function formatSequence(residues) {
  return sequenceLines(residues).map((l) => `${l.label} ${l.chunks.join(' ')}`).join('\n');
}

/** Save a FASTA file: ">header" then 60-column residues. */
export function downloadFasta(filename, header, residues) {
  const body = (residues || '').match(/.{1,60}/g) || [];
  const text = `>${header}\n${body.join('\n')}\n`;
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** "N entries for M <noun>s" count label used throughout SGD (set_up_header). */
export function entriesLabel(rows, distinct, singular, plural) {
  return `${pluralize(rows, 'entry', 'entries')} for ${pluralize(distinct, singular, plural)}`;
}
