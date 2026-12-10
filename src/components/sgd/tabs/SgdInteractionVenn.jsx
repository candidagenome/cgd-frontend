import React from 'react';

/**
 * Physical/genetic interactor Venn diagram, as SGD draws it (js/venn.js
 * draw_venn_diagram on a 500x250 Kinetic canvas): circle radii and centre
 * distance come precomputed in locus.interaction_overview.
 */
function InteractionVenn({ overview }) {
  const genes = (overview.num_gen_interactors || 0) + (overview.num_phys_interactors || 0);
  if (genes === 0) return <p>0 Genetic and 0 Physical Interactors curated.</p>;
  const r = overview.gen_circle_size || 0;
  const s = overview.phys_circle_size || 0;
  const x = overview.circle_distance || 0;
  const zoom = 1 / Math.max(r, s);
  const m = x > 0 ? (x * x + s * s - r * r) / (2 * x) : 0;
  // Kinetic positions text by its top edge; SVG by its baseline.
  return (
    <svg viewBox="0 0 500 250" width="500" style={{ maxWidth: '100%' }} role="img"
      aria-label={`${overview.num_phys_interactors} physical and ${overview.num_gen_interactors} genetic interactors, ${overview.num_both_interactors} both`}>
      {s > 0 && (
        <>
          <circle cx={100} cy={150} r={100 * s * zoom} fill="#762A83" opacity={0.6} />
          <text x={70} y={125 - 100 * s * zoom + 18} fontSize={20} fontFamily="Calibri, sans-serif">Physical</text>
          <text x={90} y={125 - 100 * s * zoom + 35 + 13} fontSize={14} fontFamily="Calibri, sans-serif">
            {overview.num_phys_interactors}
          </text>
        </>
      )}
      {r > 0 && (
        <>
          <circle cx={100 + 100 * x * zoom} cy={150} r={100 * r * zoom} fill="#1B7837" opacity={0.6} />
          <text x={70 + 100 * x * zoom} y={125 - 100 * r * zoom + 18} fontSize={20} fontFamily="Calibri, sans-serif">Genetic</text>
          <text x={90 + 100 * x * zoom} y={125 - 100 * r * zoom + 35 + 13} fontSize={14} fontFamily="Calibri, sans-serif">
            {overview.num_gen_interactors}
          </text>
        </>
      )}
      {overview.num_both_interactors > 0 && (
        <text x={100 + 100 * m * zoom} y={145 + 13} fontSize={14} fontFamily="Calibri, sans-serif">
          {overview.num_both_interactors}
        </text>
      )}
    </svg>
  );
}


export default InteractionVenn;
