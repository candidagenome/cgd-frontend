import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { goSlimMapperApi } from '../../api/goSlimMapperApi';
import { geneLabel, saveText, toTsv } from './workbenchDownload';

const ASPECTS = [['P', 'Biological process'], ['F', 'Molecular function'], ['C', 'Cellular component']];
const GENES_SHOWN = 10;

const errorText = (err, fallback) => err.response?.data?.detail || err.message || fallback;

function GeneLinks({ genes }) {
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

/**
 * The GO Slim tab of the Gene List Workbench (GO Slim Mapper on the list):
 * how many list genes each GO Slim term covers, annotated to it or a more
 * specific term, next to the genome's count, and the genes no term covers.
 */
function GoSlimPanel({ genes, organismNo, onHandOff }) {
  const [sets, setSets] = useState(null);
  const [setName, setSetName] = useState('');
  const [aspect, setAspect] = useState('P');
  const [setsError, setSetsError] = useState(null);
  // The last mapping and the request it answers; loading while the current request differs
  const [result, setResult] = useState({ request: null, data: null, error: null });

  useEffect(() => {
    goSlimMapperApi.getSlimSets()
      .then(data => {
        setSets(data);
        setSetName(prev => prev || data[0]?.go_set_name || '');
      })
      .catch(err => setSetsError(errorText(err, 'Loading GO Slim sets failed.')));
  }, []);

  const request = useMemo(() => (setName ? {
    genes, organism_no: organismNo, go_set_name: setName, go_aspect: aspect, genome_counts: true,
  } : null), [genes, organismNo, setName, aspect]);

  useEffect(() => {
    if (!request) return undefined;
    let cancelled = false;
    goSlimMapperApi.runAnalysis(request)
      .then(data => {
        if (cancelled) return;
        setResult(data.success
          ? { request, data: data.result, error: null }
          : { request, data: null, error: data.error || 'GO Slim mapping failed.' });
      })
      .catch(err => {
        if (!cancelled) setResult({ request, data: null, error: errorText(err, 'GO Slim mapping failed.') });
      });
    return () => { cancelled = true; };
  }, [request]);

  const loading = request !== null && result.request !== request;
  const data = loading ? null : result.data;
  const error = setsError || (loading ? null : result.error);
  const aspectName = ASPECTS.find(([a]) => a === aspect)[1];

  const download = () => {
    const header = ['GO ID', 'GO Slim term', 'List genes', 'List genes with GO (aspect)', 'List %',
      'Genome genes', 'Genome genes with GO (aspect)', 'Genome %', 'Genes'];
    const rows = data.mapped_terms.map(t => [
      t.goid, t.go_term, t.gene_count, t.total_genes, t.frequency_percent,
      t.genome_count ?? '', data.genome_total ?? '', t.genome_frequency_percent ?? '',
      t.genes.map(geneLabel).join(','),
    ]);
    if (data.other_genes.length) {
      rows.push(['', 'other (annotated, no slim term)', data.other_genes.length, '', '', '', '', '',
        data.other_genes.map(geneLabel).join(',')]);
    }
    if (data.not_annotated_genes.length) {
      rows.push(['', `not annotated (${aspectName})`, data.not_annotated_genes.length, '', '', '', '', '',
        data.not_annotated_genes.map(geneLabel).join(',')]);
    }
    saveText(toTsv([header, ...rows]), `gene_list_go_slim_${aspect}.tsv`);
  };

  return (
    <div className="workbench-go-slim">
      <div className="workbench-tab-actions">
        <label htmlFor="workbench-slim-set" className="workbench-inline-label">
          GO Slim
          <select id="workbench-slim-set" value={setName} onChange={(e) => setSetName(e.target.value)}
            disabled={!sets}>
            {!sets && <option value="">Loading...</option>}
            {(sets || []).map(s => <option key={s.go_set_name} value={s.go_set_name}>{s.go_set_name}</option>)}
          </select>
        </label>
        <label htmlFor="workbench-slim-aspect" className="workbench-inline-label">
          Aspect
          <select id="workbench-slim-aspect" value={aspect} onChange={(e) => setAspect(e.target.value)}>
            {ASPECTS.map(([a, label]) => <option key={a} value={a}>{label}</option>)}
          </select>
        </label>
        {data && (
          <button type="button" className="workbench-secondary-btn" onClick={download}>Download TSV</button>
        )}
        <Link to="/go-slim-mapper" className="workbench-link" onClick={onHandOff}>
          More options in GO Slim Mapper
        </Link>
      </div>

      {loading && <div className="workbench-status">Mapping the list to GO Slim terms...</div>}
      {error && <div className="workbench-error">{error}</div>}
      {data && (
        <>
          <p className="workbench-hint">
            {data.query_genes_with_go} of {data.query_genes_found} list genes have {aspectName.toLowerCase()}
            {' '}annotations{data.genome_total != null && `, as do ${data.genome_total} genes of the genome`}.
            A gene counts for a GO Slim term when it is annotated to the term or a more specific one, so it can
            count for several terms.
          </p>
          <div className="workbench-table-wrap">
            <table className="workbench-ortholog-table workbench-term-table">
              <thead>
                <tr>
                  <th>GO Slim term</th>
                  <th>List genes</th>
                  <th>Genome genes</th>
                  <th>Genes</th>
                </tr>
              </thead>
              <tbody>
                {data.mapped_terms.map(t => (
                  <tr key={t.goid}>
                    <td className="workbench-term-name">
                      <Link to={`/go/${t.goid}`}>{t.go_term}</Link>
                      <div className="workbench-go-id">{t.goid}</div>
                    </td>
                    <td>{t.gene_count} ({t.frequency_percent}%)</td>
                    <td>
                      {t.genome_count != null ? `${t.genome_count} (${t.genome_frequency_percent ?? 0}%)` : '-'}
                    </td>
                    <td><GeneLinks genes={t.genes} /></td>
                  </tr>
                ))}
                {data.other_genes.length > 0 && (
                  <tr>
                    <td className="workbench-term-name">
                      <em>other</em>
                      <div className="workbench-go-id">annotated, but to no term of this slim</div>
                    </td>
                    <td>{data.other_genes.length}</td>
                    <td />
                    <td><GeneLinks genes={data.other_genes} /></td>
                  </tr>
                )}
                {data.not_annotated_genes.length > 0 && (
                  <tr>
                    <td className="workbench-term-name">
                      <em>not annotated</em>
                      <div className="workbench-go-id">no {aspectName.toLowerCase()} annotation</div>
                    </td>
                    <td>{data.not_annotated_genes.length}</td>
                    <td />
                    <td><GeneLinks genes={data.not_annotated_genes} /></td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export default GoSlimPanel;
