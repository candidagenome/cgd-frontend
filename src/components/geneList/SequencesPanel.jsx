import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import batchDownloadApi from '../../api/batchDownloadApi';
import patmatchApi from '../../api/patmatchApi';
import { geneLabel, saveText, toTsv } from './workbenchDownload';

const SEQUENCE_TYPES = [
  { value: 'genomic', label: 'Genomic DNA (start to stop, with introns)' },
  { value: 'genomic_flanking', label: 'Genomic DNA with flanking sequence' },
  { value: 'coding', label: 'Coding sequence (CDS)' },
  { value: 'protein', label: 'Protein' },
];
const MAX_FLANK = 10000;
// FASTA is shown on the page for lists up to this size; larger lists download it
const MAX_SHOWN_GENES = 200;

// PatMatch datasets made of genes, by the start of their dataset key
const LIST_DATASETS = [
  { prefix: 'orf_coding_', type: 'dna' },
  { prefix: 'orf_genomic_1000_', type: 'dna' },
  { prefix: 'orf_genomic_', type: 'dna' },
  { prefix: 'orf_trans_all_', type: 'protein' },
];
const MAX_HITS = 1000;

const errorText = (err, fallback) => err.response?.data?.detail || err.message || fallback;

// The organism's current-assembly gene datasets (C. albicans: Assembly 22)
const listDatasets = (datasets, abbrev) => LIST_DATASETS.flatMap(({ prefix, type }) => datasets
  .filter(d => d.pattern_type === type && d.name.startsWith(prefix)
    && (d.name === `${prefix}${abbrev}` || d.name === `${prefix}${abbrev}_A22`)
    // orf_genomic_ also prefixes orf_genomic_1000_
    && !(prefix === 'orf_genomic_' && d.name.startsWith('orf_genomic_1000_'))));

/** FASTA of the list genes, per-gene links to the sequence tools, and PatMatch over the list's genes */
function SequencesPanel({ geneSet, organism, onAnalyzeGenes }) {
  const genes = geneSet.found;
  const names = useMemo(() => genes.map(g => g.systematic_name), [genes]);

  const [seqType, setSeqType] = useState('genomic');
  const [flankLeft, setFlankLeft] = useState(1000);
  const [flankRight, setFlankRight] = useState(1000);
  // The FASTA shown belongs to the choices it was fetched for (key); other choices show none
  const [fasta, setFasta] = useState({ key: null, loading: false, text: null, error: null });
  const fastaKey = `${names.join(',')}|${seqType}|${flankLeft}|${flankRight}`;

  const [datasets, setDatasets] = useState(null);
  const [pattern, setPattern] = useState('');
  const [dataset, setDataset] = useState('');
  const [strand, setStrand] = useState('both');
  const [mismatches, setMismatches] = useState(0);
  const [hits, setHits] = useState({ loading: false, data: null, error: null });

  useEffect(() => {
    patmatchApi.getDatasets()
      .then(all => {
        const usable = listDatasets(all || [], organism.abbrev);
        setDatasets(usable);
        setDataset(prev => prev || usable[0]?.name || '');
      })
      .catch(() => setDatasets([]));
  }, [organism.abbrev]);

  const fetchFasta = async () => {
    const response = await batchDownloadApi.download({
      genes: names,
      organism: organism.abbrev,
      dataTypes: [seqType],
      flankLeft: seqType === 'genomic_flanking' ? Math.min(Math.max(0, flankLeft), MAX_FLANK) : 0,
      flankRight: seqType === 'genomic_flanking' ? Math.min(Math.max(0, flankRight), MAX_FLANK) : 0,
      compress: false,
    });
    return response.data.text();
  };

  const showFasta = async (download) => {
    const key = fastaKey;
    setFasta({ key, loading: true, text: null, error: null });
    try {
      const text = await fetchFasta();
      if (download) {
        saveText(text, `gene_list_${seqType}.fasta`, 'text/plain');
        setFasta({ key, loading: false, text: null, error: null });
      } else {
        setFasta({ key, loading: false, text, error: null });
      }
    } catch (err) {
      let message = errorText(err, 'Loading the sequences failed.');
      if (err.response?.data instanceof Blob) {
        try {
          message = JSON.parse(await err.response.data.text()).detail || message;
        } catch {
          // keep the generic message
        }
      }
      setFasta({ key, loading: false, text: null, error: message });
    }
  };
  const shownFasta = fasta.key === fastaKey ? fasta : { loading: fasta.loading, text: null, error: null };

  const chosenDataset = datasets?.find(d => d.name === dataset);
  const runPatmatch = async () => {
    setHits({ loading: true, data: null, error: null });
    try {
      const data = await patmatchApi.search({
        pattern: pattern.trim(),
        pattern_type: chosenDataset.pattern_type,
        dataset,
        strand: chosenDataset.pattern_type === 'dna' ? strand : 'both',
        max_mismatches: mismatches,
        max_insertions: 0,
        max_deletions: 0,
        max_results: MAX_HITS,
        feature_names: names,
      });
      setHits(data.success
        ? { loading: false, data: data.result, error: null }
        : { loading: false, data: null, error: data.error || 'Pattern search failed.' });
    } catch (err) {
      setHits({ loading: false, data: null, error: errorText(err, 'Pattern search failed.') });
    }
  };

  // The list genes with hits (a _B allele's hit counts for its gene)
  const hitGenes = useMemo(() => {
    if (!hits.data) return [];
    const base = (n) => n.toUpperCase().replace(/_[AB]$/, '');
    const hitBases = new Set(hits.data.hits.map(h => base(h.sequence_name)));
    return genes.filter(g => hitBases.has(base(g.systematic_name)));
  }, [hits.data, genes]);

  const downloadHits = () => {
    const rows = hits.data.hits.map(h => [h.sequence_name, h.gene_name, h.match_start, h.match_end, h.strand,
      h.matched_sequence, h.mismatches]);
    saveText(toTsv([['Sequence', 'Gene', 'Start', 'End', 'Strand', 'Match', 'Mismatches'], ...rows]),
      'gene_list_patmatch.tsv');
  };

  return (
    <div className="workbench-sequences">
      <h3 className="workbench-section-title">Sequences of the list</h3>
      <div className="workbench-tab-actions">
        <label htmlFor="workbench-seq-type" className="workbench-inline-label">
          Sequence
          <select id="workbench-seq-type" value={seqType} onChange={(e) => setSeqType(e.target.value)}>
            {SEQUENCE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>
        {seqType === 'genomic_flanking' && (
          <>
            <label htmlFor="workbench-flank-left" className="workbench-inline-label">
              Upstream bp
              <input id="workbench-flank-left" type="number" min="0" max={MAX_FLANK} value={flankLeft}
                className="workbench-number-input"
                onChange={(e) => setFlankLeft(parseInt(e.target.value, 10) || 0)} />
            </label>
            <label htmlFor="workbench-flank-right" className="workbench-inline-label">
              Downstream bp
              <input id="workbench-flank-right" type="number" min="0" max={MAX_FLANK} value={flankRight}
                className="workbench-number-input"
                onChange={(e) => setFlankRight(parseInt(e.target.value, 10) || 0)} />
            </label>
          </>
        )}
        {names.length <= MAX_SHOWN_GENES && (
          <button type="button" className="workbench-secondary-btn" onClick={() => showFasta(false)}
            disabled={fasta.loading}>
            Show FASTA
          </button>
        )}
        <button type="button" className="workbench-secondary-btn" onClick={() => showFasta(true)}
          disabled={fasta.loading}>
          Download FASTA
        </button>
      </div>
      {shownFasta.loading && <div className="workbench-status">Loading sequences...</div>}
      {shownFasta.error && <div className="workbench-error">{shownFasta.error}</div>}
      {shownFasta.text !== null && (
        <textarea className="workbench-fasta" readOnly value={shownFasta.text || 'No sequences for these genes.'}
          rows={14} aria-label="FASTA sequences" />
      )}

      <h3 className="workbench-section-title">Pattern matching in the list (PatMatch)</h3>
      <div className="workbench-tab-actions">
        <label htmlFor="workbench-pattern" className="workbench-inline-label">
          Pattern
          <input id="workbench-pattern" type="text" value={pattern} className="workbench-pattern-input"
            onChange={(e) => setPattern(e.target.value)} placeholder="e.g. TGACTCA or CAAATR" />
        </label>
        <label htmlFor="workbench-patmatch-dataset" className="workbench-inline-label">
          In
          <select id="workbench-patmatch-dataset" value={dataset} onChange={(e) => setDataset(e.target.value)}
            disabled={!datasets || datasets.length === 0}>
            {!datasets && <option value="">Loading...</option>}
            {datasets && datasets.length === 0 && <option value="">No gene datasets for this organism</option>}
            {(datasets || []).map(d => <option key={d.name} value={d.name}>{d.display_name}</option>)}
          </select>
        </label>
        {chosenDataset?.pattern_type === 'dna' && (
          <label htmlFor="workbench-patmatch-strand" className="workbench-inline-label">
            Strand
            <select id="workbench-patmatch-strand" value={strand} onChange={(e) => setStrand(e.target.value)}>
              <option value="both">Both</option>
              <option value="watson">Forward (sense)</option>
              <option value="crick">Reverse</option>
            </select>
          </label>
        )}
        <label htmlFor="workbench-patmatch-mm" className="workbench-inline-label">
          Mismatches
          <select id="workbench-patmatch-mm" value={mismatches}
            onChange={(e) => setMismatches(parseInt(e.target.value, 10))}>
            {[0, 1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <button type="button" className="workbench-secondary-btn" onClick={runPatmatch}
          disabled={hits.loading || !pattern.trim() || !chosenDataset}>
          {hits.loading ? 'Searching...' : 'Search the list'}
        </button>
        <Link to={`/patmatch?pattern=${encodeURIComponent(pattern.trim())}&ds=${encodeURIComponent(dataset)}`}
          className="workbench-link">
          Whole genome in PatMatch
        </Link>
      </div>
      <p className="workbench-hint">
        PatMatch syntax: IUPAC codes (e.g. R, Y, N; X for any amino acid), [ ] for one of several residues,
        and {'{m,n}'} for repeats. Only the sequences of the list genes are searched
        {organism.abbrev.startsWith('C_albicans') && ' (both alleles)'}.
      </p>
      {hits.error && <div className="workbench-error">{hits.error}</div>}
      {hits.data && (
        <>
          <div className="workbench-tab-actions">
            <span>
              {hits.data.total_hits} hits in {hitGenes.length} of {genes.length} genes
              ({hits.data.sequences_searched} sequences searched)
              {hits.data.total_hits > hits.data.hits.length && `; the first ${hits.data.hits.length} are listed`}.
            </span>
            {hits.data.hits.length > 0 && (
              <>
                <button type="button" className="workbench-secondary-btn" onClick={downloadHits}>
                  Download TSV
                </button>
                <button type="button" className="workbench-secondary-btn"
                  onClick={() => onAnalyzeGenes(hitGenes.map(g => g.systematic_name),
                    { label: `${pattern.trim()} (PatMatch)`, relation: 'matching the pattern', url: '/patmatch' })}>
                  Analyze the {hitGenes.length} genes with hits
                </button>
              </>
            )}
          </div>
          {hits.data.hits.length > 0 && (
            <div className="workbench-table-wrap workbench-scroll-table">
              <table className="workbench-ortholog-table">
                <thead>
                  <tr><th>Sequence</th><th>Gene</th><th>Position</th><th>Strand</th><th>Match</th></tr>
                </thead>
                <tbody>
                  {hits.data.hits.map(h => (
                    <tr key={`${h.sequence_name}-${h.match_start}-${h.strand}`}>
                      <td><Link to={`/locus/${h.sequence_name}`}>{h.sequence_name}</Link></td>
                      <td>{h.gene_name || ''}</td>
                      <td>{h.match_start}-{h.match_end}</td>
                      <td>{h.strand}</td>
                      <td className="workbench-sequence-cell">
                        <span className="workbench-context">{h.context_before}</span>
                        <strong>{h.matched_sequence}</strong>
                        <span className="workbench-context">{h.context_after}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <h3 className="workbench-section-title">Sequence tools for each gene</h3>
      <div className="workbench-table-wrap workbench-scroll-table">
        <table className="workbench-ortholog-table">
          <thead>
            <tr><th>Gene</th><th>Sequence tools</th></tr>
          </thead>
          <tbody>
            {genes.map(g => (
              <tr key={g.feature_no}>
                <td><Link to={`/locus/${g.systematic_name}`}>{geneLabel(g)}</Link></td>
                <td className="workbench-tool-links">
                  <Link to={`/seq-tools?type=gene&query=${encodeURIComponent(g.systematic_name)}`}>
                    Sequences and flanks
                  </Link>
                  <Link to={`/restriction-mapper?type=locus&locus=${encodeURIComponent(g.systematic_name)}`}>
                    Restriction map
                  </Link>
                  <Link to={`/webprimer?locus=${encodeURIComponent(g.systematic_name)}`}>Design primers</Link>
                  <Link to={`/blast?locus=${encodeURIComponent(g.systematic_name)}`}>BLAST</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default SequencesPanel;
