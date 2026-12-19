import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { geneListApi } from '../../api/geneListApi';
import { saveText, toTsv } from './workbenchDownload';

// Map geometry (px): every chromosome to one scale, the longest MAP_HEIGHT tall
const MAP_HEIGHT = 560;
const TOP = 46;
const BOTTOM = 24;
const BAR_WIDTH = 12;
const LEFT = 16;
const LABEL_OFFSET = 26;
const LABEL_STEP = 13;
const FONT = '11px "Segoe UI", system-ui, -apple-system, sans-serif';
const CHAR_WIDTH = 6.6;
const MIN_COLUMN = 92;
const COLORS = { bar: '#dfe7ef', barEdge: '#5b7a99', tick: '#c0392b', leader: '#999', text: '#222', muted: '#666' };

const formatMb = (bp) => (bp >= 1e6 ? `${(bp / 1e6).toFixed(2)} Mb` : `${Math.round(bp / 1000)} kb`);

/**
 * Label positions for ticks at ys (sorted): each label as near its tick as
 * possible, LABEL_STEP apart, within [min, max]; null when they don't fit.
 */
const spreadLabels = (ys, min, max) => {
  if (ys.length * LABEL_STEP > max - min + LABEL_STEP) return null;
  const out = [];
  ys.forEach((y, i) => out.push(Math.max(y, min, i ? out[i - 1] + LABEL_STEP : min)));
  for (let i = out.length - 1; i >= 0; i--) {
    out[i] = Math.min(out[i], i === out.length - 1 ? max : out[i + 1] - LABEL_STEP);
  }
  return out;
};

/**
 * The Chromosome map tab of the Gene List Workbench: the organism's
 * chromosomes (or contigs) side by side to one scale, each list gene a tick
 * with its name (names pushed apart so they don't overlap; a chromosome with
 * more genes than fit shows ticks and a count), its position on hover and
 * its page on click. SVG, PNG and TSV downloads.
 */
function ChromosomeMapPanel({ genes, organism }) {
  const navigate = useNavigate();
  const svgRef = useRef(null);
  // The last response and the request it answers; loading while the current request differs
  const [result, setResult] = useState({ request: null, data: null, error: null });
  const [withGenesOnly, setWithGenesOnly] = useState(false);

  const request = useMemo(() => ({ genes, organismNo: organism.no }), [genes, organism.no]);

  useEffect(() => {
    let cancelled = false;
    geneListApi.getChromosomeMap(request.genes, request.organismNo)
      .then(data => { if (!cancelled) setResult({ request, data, error: null }); })
      .catch(err => {
        if (!cancelled) {
          setResult({ request, data: null,
            error: err.response?.data?.detail || err.message || 'Loading gene locations failed.' });
        }
      });
    return () => { cancelled = true; };
  }, [request]);

  // Chromosome names without the organism suffix (Ca22chr1A_C_albicans_SC5314 -> Ca22chr1A)
  const shortName = (name) => name.replace(new RegExp(`_${organism.abbrev}$`), '');

  const layout = useMemo(() => {
    const data = result.data;
    if (!data) return null;
    const byChromosome = new Map(data.chromosomes.map(c => [c.name, []]));
    data.genes.forEach(g => byChromosome.get(g.chromosome)?.push(g));
    const chromosomes = data.chromosomes.filter(c => !withGenesOnly || byChromosome.get(c.name).length);
    const longest = Math.max(1, ...chromosomes.map(c => c.length));
    const scale = MAP_HEIGHT / longest;
    let x = LEFT;
    const columns = chromosomes.map(c => {
      const placed = [...byChromosome.get(c.name)]
        .map(g => ({ ...g, y: TOP + ((g.start + g.end) / 2) * scale }))
        .sort((a, b) => a.y - b.y);
      const labels = spreadLabels(placed.map(g => g.y), TOP, TOP + MAP_HEIGHT);
      const labelWidth = labels ? Math.max(0, ...placed.map(g => g.name.length * CHAR_WIDTH)) : 0;
      const width = Math.max(MIN_COLUMN, BAR_WIDTH + LABEL_OFFSET + labelWidth + 18,
        shortName(c.name).length * CHAR_WIDTH + 8);
      const column = { ...c, x, height: c.length * scale, genes: placed, labels, width };
      x += width;
      return column;
    });
    return { columns, width: x + LEFT, height: TOP + MAP_HEIGHT + BOTTOM };
    // shortName depends only on organism.abbrev
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.data, withGenesOnly, organism.abbrev]);

  const svgText = () => new XMLSerializer().serializeToString(svgRef.current);

  const downloadSvg = () => saveText(svgText(), 'gene_list_chromosome_map.svg', 'image/svg+xml');

  const downloadPng = () => {
    const image = new Image();
    const url = window.URL.createObjectURL(new Blob([svgText()], { type: 'image/svg+xml' }));
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = layout.width * 2;
      canvas.height = layout.height * 2;
      const context = canvas.getContext('2d');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.scale(2, 2);
      context.drawImage(image, 0, 0);
      window.URL.revokeObjectURL(url);
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = 'gene_list_chromosome_map.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
    };
    image.src = url;
  };

  const downloadTsv = () => saveText(toTsv([
    ['Gene', 'Systematic name', 'Chromosome', 'Start', 'End', 'Strand'],
    ...result.data.genes.map(g => [g.name, g.systematic_name, g.chromosome, g.start, g.end, g.strand]),
  ]), 'gene_list_locations.tsv');

  const snapshotLink = (
    <Link to={`/genome-snapshot/${organism.abbrev}`} className="workbench-link">
      Genome Snapshot of <em>{organism.name}</em>
    </Link>
  );

  if (result.request !== request) return <div className="workbench-status">Loading gene locations...</div>;
  if (result.error) return <div className="workbench-error">{result.error}</div>;
  const data = result.data;

  return (
    <div className="workbench-chromosome-map">
      <div className="workbench-tab-actions">
        <span>
          {data.genes.length} genes placed on {new Set(data.genes.map(g => g.chromosome)).size} of
          {' '}{data.chromosomes.length} sequences
        </span>
        <label>
          <input type="checkbox" checked={withGenesOnly} onChange={(e) => setWithGenesOnly(e.target.checked)} />
          {' '}Only sequences with list genes
        </label>
        <button type="button" className="workbench-secondary-btn" onClick={downloadSvg}>SVG</button>
        <button type="button" className="workbench-secondary-btn" onClick={downloadPng}>PNG</button>
        <button type="button" className="workbench-secondary-btn" onClick={downloadTsv}>TSV</button>
        {snapshotLink}
      </div>
      <div className="workbench-map-scroll">
        <svg
          ref={svgRef}
          xmlns="http://www.w3.org/2000/svg"
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="img"
          aria-label="Chromosome map of the gene list"
          style={{ font: FONT }}
        >
          <rect x="0" y="0" width={layout.width} height={layout.height} fill="#ffffff" />
          {layout.columns.map(c => {
            const barX = c.x;
            return (
              <g key={c.name}>
                <text x={barX} y={TOP - 26} fill={COLORS.text} fontWeight="600">{shortName(c.name)}</text>
                <text x={barX} y={TOP - 12} fill={COLORS.muted}>
                  {formatMb(c.length)}{c.genes.length ? ` · ${c.genes.length}` : ''}
                </text>
                <rect x={barX} y={TOP} width={BAR_WIDTH} height={Math.max(c.height, 2)} rx="4"
                  fill={COLORS.bar} stroke={COLORS.barEdge} />
                {c.genes.map((g, i) => {
                  const title = `${g.name}${g.name !== g.systematic_name ? ` (${g.systematic_name})` : ''}: `
                    + `${shortName(g.chromosome)} ${g.start.toLocaleString()}-${g.end.toLocaleString()} (${g.strand})`;
                  const open = () => navigate(`/locus/${g.systematic_name}`);
                  return (
                    <g key={g.feature_no} onClick={open} style={{ cursor: 'pointer' }}>
                      <title>{title}</title>
                      <line x1={barX - 3} x2={barX + BAR_WIDTH + 3} y1={g.y} y2={g.y}
                        stroke={COLORS.tick} strokeWidth="2" />
                      {c.labels && (
                        <>
                          <polyline fill="none" stroke={COLORS.leader} strokeWidth="0.8"
                            points={`${barX + BAR_WIDTH + 3},${g.y} ${barX + LABEL_OFFSET - 6},${c.labels[i]}
                              ${barX + LABEL_OFFSET - 2},${c.labels[i]}`} />
                          <text x={barX + LABEL_OFFSET} y={c.labels[i] + 4} fill={COLORS.text} fontStyle="italic">
                            {g.name}
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}
                {!c.labels && (
                  <text x={barX + LABEL_OFFSET} y={TOP + 12} fill={COLORS.muted}>
                    {c.genes.length} genes
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      {data.unplaced.length > 0 && (
        <p className="workbench-hint">
          Not drawn (no current chromosomal location): {data.unplaced.join(', ')}.
        </p>
      )}
      <p className="workbench-hint">
        Physical map (current assembly coordinates). Sequences with at least 10 genes are drawn, plus any carrying
        a list gene. Hover over a gene for its coordinates; click it to open its page. A sequence with more list
        genes than fit their names shows ticks and a count.
      </p>
    </div>
  );
}

export default ChromosomeMapPanel;
