import React, { useState } from 'react';
import { goTermFinderApi } from '../../api/goTermFinderApi';
import GoEnrichmentGraph from '../go/GoEnrichmentGraph';

const ASPECTS = [['P', 'Biological process'], ['F', 'Molecular function'], ['C', 'Cellular component']];
// As GO Term Finder draws it: the best enriched terms, with every ancestor up to the root
const MAX_GRAPH_TERMS = 60;

/**
 * The GO Enrichment tab's graph: one GO aspect at a time, drawn on request
 * with the same settings as the tab's GO Term Finder run.
 */
function GoGraphPanel({ request }) {
  const [aspect, setAspect] = useState('P');
  const [graph, setGraph] = useState({ loading: false, data: null, error: null, aspect: null });

  const draw = async () => {
    setGraph({ loading: true, data: null, error: null, aspect });
    try {
      const data = await goTermFinderApi.getEnrichmentGraph({ ...request, ontology: aspect },
        { maxTerms: MAX_GRAPH_TERMS });
      setGraph({ loading: false, data, error: null, aspect });
    } catch (err) {
      setGraph({ loading: false, data: null, aspect,
        error: err.response?.data?.detail || err.message || 'Drawing the GO graph failed.' });
    }
  };

  const drawnName = ASPECTS.find(([a]) => a === graph.aspect)?.[1];
  return (
    <div className="workbench-go-graph">
      <div className="workbench-tab-actions">
        <label htmlFor="workbench-graph-aspect" className="workbench-inline-label">
          GO graph
          <select id="workbench-graph-aspect" value={aspect} onChange={(e) => setAspect(e.target.value)}>
            {ASPECTS.map(([a, label]) => <option key={a} value={a}>{label}</option>)}
          </select>
        </label>
        <button type="button" className="workbench-secondary-btn" onClick={draw} disabled={graph.loading}>
          {graph.loading ? 'Drawing...' : 'Draw graph'}
        </button>
      </div>
      {graph.error && <div className="workbench-error">{graph.error}</div>}
      {graph.data && (graph.data.nodes?.length ? (
        <div className="graph-section">
          <p className="graph-description">
            {drawnName}: the enriched terms coloured by p-value, with their ancestors; each gene (square box) is
            drawn under the most specific enriched terms it is annotated to.
            {graph.data.shown_enriched < graph.data.total_enriched
              && ` The ${graph.data.shown_enriched} most significant of ${graph.data.total_enriched} enriched terms are drawn.`}
          </p>
          <GoEnrichmentGraph graphData={graph.data} filename={`gene_list_go_graph_${graph.aspect}.png`} />
        </div>
      ) : (
        <div className="workbench-status">No {drawnName?.toLowerCase()} terms are enriched at this cutoff.</div>
      ))}
    </div>
  );
}

export default GoGraphPanel;
