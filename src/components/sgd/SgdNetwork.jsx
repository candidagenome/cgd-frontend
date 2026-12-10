import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import cytoscape from 'cytoscape';
import { SGD_BASE_STYLE, asCyElements, resolveSgdLink } from './sgdUtils';
import { DownloadIcon } from './SgdTable';

// Force-directed layout spaced like SGD's arbor networks: repulsion and edge
// length grow with graph size so dense networks do not collapse into a clump.
function coseLayout(nodeCount) {
  const scale = Math.min(3, Math.max(1, nodeCount / 25));
  return {
    name: 'cose',
    animate: false,
    randomize: true,
    nodeRepulsion: () => 400000 * scale,
    idealEdgeLength: () => 70 * scale,
    nodeOverlap: 40,
    componentSpacing: 80,
    gravity: 0.3,
    numIter: 2500,
    padding: 20,
  };
}

function LegendSwatch({ color, shape, label }) {
  return (
    <span className="sgd-legend-item">
      <span
        className={`sgd-legend-swatch ${shape === 'square' ? 'square' : 'circle'}`}
        style={{ backgroundColor: color }}
      />
      {label}
    </span>
  );
}

/**
 * SGD-style network diagram.
 *
 * graph: { nodes, edges } (cytoscape elements, wrapped or bare)
 * style: extra cytoscape style rules appended to SGD_BASE_STYLE
 * slider: optional { label, min, max, value, selector(cutoff) -> cytoscape
 *         selector of the elements to keep }
 * legend: [{ color, shape: 'circle'|'square', label }]
 */
function SgdNetwork({ graph, style = [], slider = null, legend = [], height = 520, controls = null }) {
  const containerRef = useRef(null);
  const cyRef = useRef(null);
  const navigate = useNavigate();
  const [cutoff, setCutoff] = useState(slider ? slider.value : null);

  useEffect(() => {
    if (!containerRef.current || !graph) return undefined;
    const cy = cytoscape({
      container: containerRef.current,
      elements: {
        nodes: asCyElements(graph.nodes),
        edges: asCyElements(graph.edges),
      },
      style: [...SGD_BASE_STYLE, ...style],
      layout: coseLayout((graph.nodes || []).length),
      minZoom: 0.3,
      maxZoom: 2.5,
      userZoomingEnabled: false,
    });
    // Like SGD: wheel-zoom only after the user clicks into the diagram.
    const container = containerRef.current;
    const disableZoom = () => cy.userZoomingEnabled(false);
    cy.on('tap', () => cy.userZoomingEnabled(true));
    container.addEventListener('mouseleave', disableZoom);
    cy.on('tap', 'node', (evt) => {
      const resolved = resolveSgdLink(evt.target.data('link') || evt.target.data('href'));
      if (!resolved) return;
      if (resolved.internal) navigate(resolved.href);
      else window.open(resolved.href, '_blank', 'noopener');
    });
    cy.on('mouseover', 'node', () => { container.style.cursor = 'pointer'; });
    cy.on('mouseout', 'node', () => { container.style.cursor = 'default'; });
    cyRef.current = cy;
    return () => {
      container.removeEventListener('mouseleave', disableZoom);
      cy.destroy();
      cyRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !slider || cutoff == null) return;
    const keep = cy.elements(slider.selector(cutoff));
    cy.elements().not(keep).hide();
    keep.show();
    // Hide edges whose endpoints are hidden.
    cy.edges().forEach((e) => {
      if (e.source().hidden() || e.target().hidden()) e.hide();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cutoff, graph]);

  const recenter = () => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.layout(coseLayout(cy.nodes(':visible').length)).run();
    cy.fit(undefined, 20);
  };

  const downloadPng = () => {
    const cy = cyRef.current;
    if (!cy) return;
    const a = document.createElement('a');
    a.href = cy.png({ full: true, bg: '#ffffff', scale: 2 });
    a.download = 'sgd_network.png';
    a.click();
  };

  return (
    <div className="sgd-network">
      {controls}
      <div ref={containerRef} className="sgd-network-canvas" style={{ height }} />
      {legend.length > 0 && (
        <div className="sgd-legend">
          {legend.map((item) => <LegendSwatch key={item.label} {...item} />)}
          <span className="sgd-legend-date">Data from SGD</span>
        </div>
      )}
      {slider && (
        <div className="sgd-slider">
          <label>
            {slider.label || 'Cutoff'}: <strong>{cutoff}</strong>
            <input
              type="range"
              min={slider.min}
              max={slider.max}
              step={1}
              value={cutoff}
              onChange={(e) => setCutoff(Number(e.target.value))}
            />
          </label>
          <span className="sgd-slider-range">{slider.min} – {slider.max}</span>
        </div>
      )}
      <ul className="button-group radius sgd-table-buttons">
        <li><button type="button" className="small button secondary" onClick={recenter}>Reset</button></li>
        <li><button type="button" className="small button secondary" onClick={downloadPng}><DownloadIcon /> Download Network (.png)</button></li>
      </ul>
    </div>
  );
}

export default SgdNetwork;
