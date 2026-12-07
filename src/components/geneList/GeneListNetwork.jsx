import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import cytoscape from 'cytoscape';
import { geneListApi } from '../../api/geneListApi';
import './GeneListNetwork.css';

// Connection types: label, colour, and whether they come from shared terms
// (physical / genetic / shared GO colours match the locus Interactions network)
const EDGE_TYPES = [
  { key: 'physical', label: 'Physical interaction', color: '#4caf50' },
  { key: 'genetic', label: 'Genetic interaction', color: '#9c27b0' },
  { key: 'regulation', label: 'Regulation', color: '#d62728' },
  { key: 'coexpression', label: 'Co-expression', color: '#1f77b4' },
  { key: 'shared_go', label: 'Shared GO terms', color: '#ff7f0e', term: true },
  { key: 'domain', label: 'Shared protein domain', color: '#17becf', term: true },
  { key: 'phenotype', label: 'Shared phenotypes', color: '#8c564b', term: true },
  { key: 'paper', label: 'Same paper', color: '#7f7f7f', term: true },
];
const COLOR = Object.fromEntries(EDGE_TYPES.map(t => [t.key, t.color]));
const LABEL = Object.fromEntries(EDGE_TYPES.map(t => [t.key, t.label]));
const DEFAULT_TYPES = ['physical', 'genetic', 'regulation', 'coexpression'];

const errorMessage = (err, fallback) => err.response?.data?.detail || err.message || fallback;

const termLink = (node) => {
  if (node.term_type === 'shared_go') return { to: `/go/${node.term_id}` };
  if (node.term_type === 'paper' && /^\d+$/.test(node.term_id)) return { to: `/reference/${node.term_id}` };
  if (node.term_type === 'domain') return { href: `https://www.ebi.ac.uk/interpro/entry/InterPro/${node.term_id}/` };
  return null;
};

const saveText = (text, filename, type) => {
  const url = window.URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

/** What a clicked gene, term or connection is, with links */
function Details({ item, nodes }) {
  if (!item) {
    return <p className="gln-hint">Click a gene, term or connection for details. Drag to rearrange; scroll to zoom.</p>;
  }
  if (item.group === 'edges') {
    const e = item.data;
    const name = (id) => nodes.get(id)?.name || id;
    return (
      <div>
        <strong>{LABEL[e.type]}</strong>: {name(e.source)} {e.directed ? '→' : '–'} {name(e.target)}
        {e.detail?.length > 0 && <ul>{e.detail.map(d => <li key={d}>{d}</li>)}</ul>}
      </div>
    );
  }
  const n = item.data;
  if (n.kind === 'term') {
    const link = termLink(n);
    return (
      <div>
        <strong>{LABEL[n.term_type]}</strong>:{' '}
        {link?.to ? <Link to={link.to}>{n.name}</Link>
          : link?.href ? <a href={link.href} target="_blank" rel="noopener noreferrer">{n.name}</a> : n.name}
        <div className="gln-hint">
          {n.term_id && n.term_type !== 'phenotype' && `${n.term_id} · `}
          {n.degree} genes in the list, {n.genome_genes} in the genome
        </div>
      </div>
    );
  }
  return (
    <div>
      <Link to={`/locus/${n.systematic_name}`}><strong>{n.name}</strong></Link>
      {n.name !== n.systematic_name && <span className="gln-hint"> {n.systematic_name}</span>}
      {!n.in_list && <span className="gln-hint"> (not in your list)</span>}
      {' · '}{n.degree} connection{n.degree === 1 ? '' : 's'}
      {n.headline && <div>{n.headline}</div>}
    </div>
  );
}

/**
 * Gene List Workbench network: the list genes and how they are connected,
 * drawn with Cytoscape. Options apply immediately.
 */
function GeneListNetwork({ genes, organismNo }) {
  const [edgeTypes, setEdgeTypes] = useState(DEFAULT_TYPES);
  const [evidence, setEvidence] = useState('binding');
  const [neighbors, setNeighbors] = useState(0);
  const [termNodes, setTermNodes] = useState(false);
  const [hideIsolated, setHideIsolated] = useState(true);
  // The last response and the request it answers; loading while the current request differs
  const [result, setResult] = useState({ request: null, data: null, error: null });
  const [selected, setSelected] = useState(null);
  const containerRef = useRef(null);
  const cyRef = useRef(null);

  const request = useMemo(() => ({
    genes,
    organism_no: organismNo,
    edge_types: edgeTypes,
    regulation_evidence: evidence,
    neighbors,
    term_nodes: termNodes,
  }), [genes, organismNo, edgeTypes, evidence, neighbors, termNodes]);

  useEffect(() => {
    if (request.edge_types.length === 0) return undefined;
    let cancelled = false;
    geneListApi.getNetwork(request)
      .then(data => { if (!cancelled) setResult({ request, data, error: null }); })
      .catch(err => {
        if (!cancelled) setResult({ request, data: null, error: errorMessage(err, 'Loading the network failed.') });
      });
    return () => { cancelled = true; };
  }, [request]);

  const noTypes = edgeTypes.length === 0;
  const loading = !noTypes && result.request !== request;
  const data = noTypes ? null : result.data;
  const nodesById = useMemo(() => new Map((data?.nodes || []).map(n => [n.id, n])), [data]);

  const elements = useMemo(() => {
    if (!data) return [];
    const maxWeight = {};
    data.edges.forEach(e => { maxWeight[e.type] = Math.max(maxWeight[e.type] || 0, e.weight); });
    const nodes = data.nodes.filter(n => !hideIsolated || n.degree > 0 || n.kind === 'term');
    const shown = new Set(nodes.map(n => n.id));
    return [
      ...nodes.map(n => ({
        group: 'nodes',
        data: {
          ...n,
          label: n.kind === 'term' ? (n.name.length > 28 ? `${n.name.slice(0, 26)}…` : n.name) : n.name,
          color: n.kind === 'term' ? COLOR[n.term_type] : n.in_list ? '#2c5f8a' : '#9e9e9e',
          size: n.kind === 'term' ? 16 : 18 + Math.min(n.degree, 14),
        },
      })),
      ...data.edges
        .filter(e => shown.has(e.source) && shown.has(e.target))
        .map((e, i) => ({
          group: 'edges',
          data: {
            ...e,
            id: `e${i}`,
            color: COLOR[e.type],
            width: 1 + 3 * (maxWeight[e.type] > 0 ? Math.max(e.weight, 0) / maxWeight[e.type] : 0),
          },
        })),
    ];
  }, [data, hideIsolated]);

  useEffect(() => {
    if (!containerRef.current || elements.length === 0) return undefined;
    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(color)',
            label: 'data(label)',
            'font-size': 10,
            color: '#1f2937',
            'text-valign': 'bottom',
            'text-margin-y': 3,
            width: 'data(size)',
            height: 'data(size)',
          },
        },
        { selector: 'node[?in_list]', style: { 'font-weight': 'bold' } },
        { selector: 'node[kind = "gene"][!in_list]', style: { shape: 'diamond' } },
        { selector: 'node[kind = "term"]', style: { shape: 'round-rectangle', 'font-size': 9, color: '#4b5563' } },
        {
          selector: 'edge',
          style: {
            'line-color': 'data(color)',
            'target-arrow-color': 'data(color)',
            width: 'data(width)',
            'curve-style': 'bezier',
            opacity: 0.6,
          },
        },
        { selector: 'edge[?directed]', style: { 'target-arrow-shape': 'triangle', 'arrow-scale': 0.8 } },
        { selector: 'edge[type = "coexpression"]', style: { 'line-style': 'dashed' } },
        { selector: ':selected', style: { 'border-width': 3, 'border-color': '#111827', opacity: 1 } },
      ],
      layout: {
        name: 'cose',
        animate: false,
        randomize: true,
        nodeRepulsion: 400000,
        idealEdgeLength: 110,
        edgeElasticity: 60,
        nodeOverlap: 20,
        gravity: 0.25,
        padding: 30,
        numIter: elements.length > 1500 ? 400 : 1000,
      },
      minZoom: 0.1,
      maxZoom: 4,
    });
    // a small network fits the canvas at a readable size, not blown up
    if (cy.zoom() > 1.2) {
      cy.zoom(1.2);
      cy.center();
    }
    cy.on('tap', 'node, edge', (evt) => setSelected({ elements, group: evt.target.group(), data: evt.target.data() }));
    cy.on('tap', (evt) => { if (evt.target === cy) setSelected(null); });
    cyRef.current = cy;
    return () => { cy.destroy(); cyRef.current = null; };
  }, [elements]);

  const toggleType = (key) => setEdgeTypes(prev => (prev.includes(key) ? prev.filter(t => t !== key) : [...prev, key]));

  const downloadEdges = () => {
    const name = (id) => nodesById.get(id);
    const rows = data.edges.map(e => [
      name(e.source)?.name, name(e.source)?.systematic_name || name(e.source)?.term_id, LABEL[e.type],
      e.directed ? 'directed' : '', name(e.target)?.name, name(e.target)?.systematic_name || name(e.target)?.term_id,
      e.weight, (e.detail || []).join('; '),
    ]);
    const header = ['Source', 'Source ID', 'Connection', 'Direction', 'Target', 'Target ID', 'Weight', 'Detail'];
    saveText([header, ...rows].map(r => r.map(v => (v ?? '')).join('\t')).join('\n'),
      'gene_list_network.tsv', 'text/tab-separated-values');
  };

  const downloadPng = () => {
    const uri = cyRef.current?.png({ full: true, scale: 2, bg: '#ffffff' });
    if (!uri) return;
    const link = document.createElement('a');
    link.href = uri;
    link.setAttribute('download', 'gene_list_network.png');
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const connected = data ? data.nodes.filter(n => n.kind === 'gene' && n.in_list && n.degree > 0).length : 0;

  return (
    <div className="gln">
      <div className="gln-controls">
        <fieldset>
          <legend>Connections</legend>
          {EDGE_TYPES.map(t => (
            <label key={t.key} className="gln-type">
              <input type="checkbox" checked={edgeTypes.includes(t.key)} onChange={() => toggleType(t.key)} />
              <span className="gln-swatch" style={{ background: t.color }} />
              {t.label}
            </label>
          ))}
        </fieldset>
        <div className="gln-options">
          <label>
            Regulation evidence
            <select value={evidence} onChange={(e) => setEvidence(e.target.value)}
              disabled={!edgeTypes.includes('regulation')}>
              <option value="binding">DNA binding</option>
              <option value="expression">Expression</option>
              <option value="any">Any</option>
            </select>
          </label>
          <label>
            Add genes outside the list
            <select value={neighbors} onChange={(e) => setNeighbors(parseInt(e.target.value, 10))}>
              {[0, 5, 10, 25, 50].map(n => <option key={n} value={n}>{n === 0 ? 'none' : `up to ${n}`}</option>)}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={termNodes} onChange={(e) => setTermNodes(e.target.checked)} />
            Draw shared terms as nodes
          </label>
          <label>
            <input type="checkbox" checked={hideIsolated} onChange={(e) => setHideIsolated(e.target.checked)} />
            Hide unconnected genes
          </label>
        </div>
      </div>

      {noTypes && <div className="workbench-error">Choose at least one kind of connection.</div>}
      {!noTypes && result.error && <div className="workbench-error">{result.error}</div>}
      {data && (
        <div className="workbench-tab-actions">
          <span>
            {connected} of {data.list_size} list genes connected by {data.edges.length} connections
            {data.neighbors_added > 0 && `; ${data.neighbors_added} genes outside the list added (diamonds)`}.
            {loading && ' Updating...'}
          </span>
          {data.edges.length > 0 && (
            <>
              <button type="button" className="workbench-secondary-btn" onClick={downloadEdges}>Download TSV</button>
              <button type="button" className="workbench-secondary-btn" onClick={downloadPng}>Download PNG</button>
            </>
          )}
        </div>
      )}
      {data?.notes?.length > 0 && <p className="gln-hint">{data.notes.join('; ')}.</p>}
      {!noTypes && !data && loading && <div className="workbench-status">Loading the network...</div>}

      <div className="gln-body">
        <div ref={containerRef} className="gln-canvas" aria-label="Gene list network" />
        <div className="gln-details"><Details item={selected?.elements === elements ? selected : null} nodes={nodesById} /></div>
      </div>
      {data && data.edges.length === 0 && !loading && (
        <div className="workbench-status">No connections of the selected kinds between these genes.</div>
      )}
      <p className="gln-hint">
        Co-expression: one gene is among the other&apos;s 50 most co-expressed genes across CGD&apos;s RNA-seq studies.
        Shared terms count only specific ones (GO terms and phenotypes with at most 100 genes, two shared;
        domains with at most 50 genes; papers about at most 20 genes).
        {' '}<Link to="/help/gene-list-workbench#network" className="workbench-link">How is the network built?</Link>
      </p>
    </div>
  );
}

export default GeneListNetwork;
