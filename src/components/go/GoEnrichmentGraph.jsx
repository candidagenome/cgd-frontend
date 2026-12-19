import React, { useEffect, useRef } from 'react';
import cytoscape from 'cytoscape';
import './GoEnrichmentGraph.css';

// P-value color scheme for the graph (matching Perl/SGD style)
const PVALUE_COLORS = {
  level1: '#FFCC66',  // Orange/tan: <=1e-10
  level2: '#FFFF00',  // Yellow: 1e-10 to 1e-8
  level3: '#00FF00',  // Green: 1e-8 to 1e-6
  level4: '#00FFFF',  // Cyan: 1e-6 to 1e-4
  level5: '#6699FF',  // Blue: 1e-4 to 0.05
  level6: '#DDCCAA',  // Tan/beige: >0.05
  gene: '#B8D4E8',    // Light blue for gene nodes
  edge: '#333333',
  textDark: '#000000',
};

// Get color based on p-value (matching Perl thresholds)
const getPvalueColor = (pValue) => {
  if (pValue <= 1e-10) return PVALUE_COLORS.level1;
  if (pValue <= 1e-8) return PVALUE_COLORS.level2;
  if (pValue <= 1e-6) return PVALUE_COLORS.level3;
  if (pValue <= 1e-4) return PVALUE_COLORS.level4;
  if (pValue <= 0.05) return PVALUE_COLORS.level5;
  return PVALUE_COLORS.level6;
};


// Graph text: large enough to read when the whole graph is in view
const GRAPH_FONT = '14px "Segoe UI", system-ui, -apple-system, sans-serif';
const GRAPH_ITALIC_FONT = `italic ${GRAPH_FONT}`;
const TERM_TEXT_WIDTH = 170;
const GENE_TEXT_WIDTH = 220;
const LINE_HEIGHT = 18;
const NODE_PADDING = 8;
// Below this zoom the labels are too small to read: start there and let the user pan
const MIN_READABLE_ZOOM = 0.9;

let measureContext = null;
const textWidth = (text, font) => {
  if (!measureContext) measureContext = document.createElement('canvas').getContext('2d');
  measureContext.font = font;
  return measureContext.measureText(text).width;
};

// Word-wrap a label to maxWidth; returns the wrapped text and the box size that fits it
const wrapLabel = (text, font, maxWidth) => {
  const lines = [];
  text.split(' ').forEach((word) => {
    const last = lines[lines.length - 1];
    if (last !== undefined && textWidth(`${last} ${word}`, font) <= maxWidth) {
      lines[lines.length - 1] = `${last} ${word}`;
    } else {
      lines.push(word);
    }
  });
  const width = Math.max(...lines.map((line) => textWidth(line, font)));
  return {
    label: lines.join('\n'),
    width: Math.ceil(width) + 2 * NODE_PADDING,
    height: lines.length * LINE_HEIGHT + 2 * NODE_PADDING,
  };
};

const LAYER_GAP = 70;
const NODE_GAP = 24;

// Layered top-down layout, as Graphviz dot draws GO::View graphs: each node sits
// one layer below its lowest parent (so gene boxes end up under their terms),
// and nodes within a layer are reordered by the mean position of their
// neighbours to reduce edge crossings. Returns Cytoscape preset positions.
const layeredPositions = (nodes, edges) => {
  const parents = new Map(nodes.map((n) => [n.data.id, []]));
  const children = new Map(nodes.map((n) => [n.data.id, []]));
  edges.forEach(({ data }) => {
    parents.get(data.target).push(data.source);
    children.get(data.source).push(data.target);
  });

  const level = new Map();
  const levelOf = (id) => {
    if (!level.has(id)) {
      const ps = parents.get(id);
      level.set(id, ps.length ? 1 + Math.max(...ps.map(levelOf)) : 0);
    }
    return level.get(id);
  };
  const layers = [];
  nodes.forEach((n) => {
    const l = levelOf(n.data.id);
    (layers[l] = layers[l] || []).push(n.data.id);
  });

  const rank = new Map();
  const setRanks = (layer) => layer.forEach((id, i) => rank.set(id, (i + 0.5) / layer.length));
  layers.forEach(setRanks);
  const reorder = (layer, neighbours) => {
    const key = new Map(layer.map((id) => {
      const ns = neighbours.get(id);
      return [id, ns.length ? ns.reduce((sum, n) => sum + rank.get(n), 0) / ns.length : rank.get(id)];
    }));
    layer.sort((a, b) => key.get(a) - key.get(b));
    setRanks(layer);
  };
  for (let sweep = 0; sweep < 6; sweep++) {
    layers.slice(1).forEach((layer) => reorder(layer, parents));
    layers.slice(0, -1).reverse().forEach((layer) => reorder(layer, children));
  }

  const size = new Map(nodes.map((n) => [n.data.id, n.data]));
  const positions = {};
  let y = 0;
  layers.forEach((layer) => {
    const height = Math.max(...layer.map((id) => size.get(id).height));
    const total = layer.reduce((sum, id) => sum + size.get(id).width, 0) + NODE_GAP * (layer.length - 1);
    let x = -total / 2;
    layer.forEach((id) => {
      const { width } = size.get(id);
      positions[id] = { x: x + width / 2, y: y + height / 2 };
      x += width + NODE_GAP;
    });
    y += height + LAYER_GAP;
  });
  return positions;
};

// Gene names are italicized; systematic names (used when a gene has no name) are not
const isGeneName = (gene) => Boolean(gene.gene_name) && gene.gene_name !== gene.systematic_name;

// Show the whole graph if its labels stay readable; otherwise start at a
// readable zoom with the top of the graph (the root) in view
const fitGraph = (cy, whole = false) => {
  cy.fit(undefined, 30);
  if (whole || cy.zoom() >= MIN_READABLE_ZOOM) return;
  const box = cy.elements().boundingBox();
  cy.zoom(MIN_READABLE_ZOOM);
  cy.pan({
    x: cy.width() / 2 - ((box.x1 + box.x2) / 2) * MIN_READABLE_ZOOM,
    y: 30 - box.y1 * MIN_READABLE_ZOOM,
  });
};

/**
 * GO::View-style graph of a GO enrichment: the enriched terms (coloured by
 * p-value) with their ancestors, laid out top-down, and the genes in boxes
 * under the most specific enriched terms they are annotated to.
 * graphData is the /api/go-term-finder/graph response.
 */
function GoEnrichmentGraph({ graphData, footer = null, filename = 'go_enrichment_graph.png' }) {
  const containerRef = useRef(null);
  const cyRef = useRef(null);

  // Initialize Cytoscape graph
  useEffect(() => {
    if (!graphData || !containerRef.current) return undefined;

    // Clean up existing instance
    if (cyRef.current) {
      cyRef.current.destroy();
    }

    if (!graphData.nodes || graphData.nodes.length === 0) return undefined;

    const nodes = [];
    const edges = [];
    const geneToTerms = new Map(); // Track which terms each gene is directly annotated to

    // Build GO term nodes from API data
    graphData.nodes.forEach((node) => {
      nodes.push({
        data: {
          id: node.goid,
          ...wrapLabel(node.go_term, GRAPH_FONT, TERM_TEXT_WIDTH),
          goid: node.goid,
          nodeType: 'goterm',
          pValue: node.p_value,
          queryCount: node.query_count,
          isEnriched: node.is_enriched,
        },
      });

      // Track genes drawn with each enriched term: the backend gives each gene
      // only to the most specific enriched terms it is annotated to
      (node.graph_genes || []).forEach((gene) => {
        const geneName = gene.gene_name || gene.systematic_name;
        if (!geneToTerms.has(geneName)) {
          geneToTerms.set(geneName, { named: isGeneName(gene), termIds: [] });
        }
        geneToTerms.get(geneName).termIds.push(node.goid);
      });
    });

    // Add hierarchy edges from API
    if (graphData.edges) {
      graphData.edges.forEach((edge, idx) => {
        edges.push({
          data: {
            id: `hierarchy-${idx}`,
            source: edge.source,
            target: edge.target,
            edgeType: 'hierarchy',
            relationshipType: edge.relationship_type,
          },
        });
      });
    }

    // Group genes by their term associations to create gene cluster nodes;
    // named and systematic names go in separate boxes so only names are italic
    const termSetToGenes = new Map();
    geneToTerms.forEach(({ named, termIds }, geneName) => {
      const key = `${named}|${termIds.sort().join('|')}`;
      if (!termSetToGenes.has(key)) {
        termSetToGenes.set(key, { genes: [], termIds, named });
      }
      termSetToGenes.get(key).genes.push(geneName);
    });

    // Create gene cluster nodes and edges
    let geneNodeIdx = 0;
    termSetToGenes.forEach(({ genes, termIds, named }) => {
      const geneNodeId = `genes-${geneNodeIdx++}`;

      nodes.push({
        data: {
          id: geneNodeId,
          ...wrapLabel(genes.sort().join(' '), named ? GRAPH_ITALIC_FONT : GRAPH_FONT, GENE_TEXT_WIDTH),
          nodeType: 'gene',
          geneCount: genes.length,
          named,
        },
      });

      // Connect gene node to all its associated GO terms
      termIds.forEach((termId) => {
        edges.push({
          data: {
            id: `gene-edge-${geneNodeId}-${termId}`,
            source: termId,
            target: geneNodeId,
            edgeType: 'gene-annotation',
          },
        });
      });
    });

    const positions = layeredPositions(nodes, edges);

    // Create Cytoscape instance
    const cy = cytoscape({
      container: containerRef.current,
      elements: { nodes, edges },
      style: [
        {
          selector: 'node[nodeType="goterm"]',
          style: {
            'label': 'data(label)',
            'text-wrap': 'wrap',
            'text-max-width': `${TERM_TEXT_WIDTH + 10}px`,
            'font-size': '14px',
            'font-family': '"Segoe UI", system-ui, -apple-system, sans-serif',
            'line-height': LINE_HEIGHT / 14,
            'text-valign': 'center',
            'text-halign': 'center',
            'background-color': (ele) => {
              // Non-enriched terms (ancestors) get gray color
              if (!ele.data('isEnriched')) return PVALUE_COLORS.level6;
              return getPvalueColor(ele.data('pValue'));
            },
            'color': PVALUE_COLORS.textDark,
            'width': 'data(width)',
            'height': 'data(height)',
            'shape': 'roundrectangle',
            'border-width': '1px',
            'border-color': '#666',
            'cursor': 'pointer',
          },
        },
        {
          selector: 'node[nodeType="gene"]',
          style: {
            'label': 'data(label)',
            'text-wrap': 'wrap',
            'text-max-width': `${GENE_TEXT_WIDTH + 10}px`,
            'font-size': '14px',
            'font-family': '"Segoe UI", system-ui, -apple-system, sans-serif',
            'font-style': (ele) => (ele.data('named') ? 'italic' : 'normal'),
            'line-height': LINE_HEIGHT / 14,
            'text-valign': 'center',
            'text-halign': 'center',
            'background-color': PVALUE_COLORS.gene,
            'color': PVALUE_COLORS.textDark,
            'width': 'data(width)',
            'height': 'data(height)',
            // Square corners set gene boxes apart from the rounded GO term boxes
            'shape': 'rectangle',
            'border-width': '1px',
            'border-color': '#999',
          },
        },
        {
          selector: 'edge[edgeType="hierarchy"]',
          style: {
            'width': 1.5,
            'line-color': PVALUE_COLORS.edge,
            'curve-style': 'bezier',
            'target-arrow-shape': 'none',
          },
        },
        {
          selector: 'edge[edgeType="gene-annotation"]',
          style: {
            'width': 1,
            'line-color': '#999',
            'curve-style': 'bezier',
            'target-arrow-shape': 'none',
          },
        },
      ],
      layout: {
        name: 'preset',
        positions: (node) => positions[node.id()],
      },
      userZoomingEnabled: true,
      userPanningEnabled: true,
      minZoom: 0.1,
      maxZoom: 3,
    });

    // Click handler - navigate to GO term page in gotools tab
    cy.on('tap', 'node[nodeType="goterm"]', (evt) => {
      const goid = evt.target.data('goid');
      if (goid) {
        window.open(`/go/${goid}`, 'gotools');
      }
    });

    cyRef.current = cy;

    // Fit graph after layout, but not so far out that the labels are unreadable
    setTimeout(() => fitGraph(cy), 100);

    return () => {
      if (cyRef.current) {
        cyRef.current.destroy();
        cyRef.current = null;
      }
    };
  }, [graphData]);

  const downloadPng = () => {
    if (!cyRef.current) return;
    const link = document.createElement('a');
    link.href = cyRef.current.png({ full: true, scale: 2, bg: '#ffffff' });
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <>
      <div className="graph-controls">
        <button
          type="button"
          className="graph-control-btn"
          onClick={() => cyRef.current && fitGraph(cyRef.current, true)}
        >
          Show whole graph
        </button>
        <button
          type="button"
          className="graph-control-btn"
          onClick={() => cyRef.current && fitGraph(cyRef.current)}
        >
          Readable size
        </button>
        <button type="button" className="graph-control-btn" onClick={downloadPng}>
          Download PNG
        </button>
      </div>
      <div className="graph-container" ref={containerRef}></div>
      <div className="graph-footer">
        <div className="pvalue-legend">
          <span className="legend-item">
            <span className="legend-color" style={{ backgroundColor: PVALUE_COLORS.level1 }}></span>
            &lt;=1e-10
          </span>
          <span className="legend-item">
            <span className="legend-color" style={{ backgroundColor: PVALUE_COLORS.level2 }}></span>
            1e-10 to 1e-8
          </span>
          <span className="legend-item">
            <span className="legend-color" style={{ backgroundColor: PVALUE_COLORS.level3 }}></span>
            1e-8 to 1e-6
          </span>
          <span className="legend-item">
            <span className="legend-color" style={{ backgroundColor: PVALUE_COLORS.level4 }}></span>
            1e-6 to 1e-4
          </span>
          <span className="legend-item">
            <span className="legend-color" style={{ backgroundColor: PVALUE_COLORS.level5 }}></span>
            1e-4 to 0.05
          </span>
          <span className="legend-item">
            <span className="legend-color" style={{ backgroundColor: PVALUE_COLORS.level6 }}></span>
            &gt;0.05
          </span>
        </div>
        {footer}
      </div>
      <p className="graph-help">
        Click a GO term node to view its page. Scroll to zoom. Drag to pan.
      </p>
    </>
  );
}

export default GoEnrichmentGraph;
