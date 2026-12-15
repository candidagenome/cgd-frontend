import React, { useMemo, useState } from 'react';
import SgdTable, { DownloadIcon } from '../SgdTable';
import { downloadTsv, locusTitle, referenceText, SGD_SITE } from '../sgdUtils';
import { InfoDropdown, Loading, LoadError, ScHeading, SgdSection, SgdTabLayout } from '../SgdLayout';
import { useSgdData } from '../useSgdData';
import { SgdHtml, SgdLink, SgdReference } from '../sgdLinks';
import { BiblioRefs, ResourcesPanel } from './sgdTabHelpers';
import { downloadFasta, sequenceLines } from './sgdTabUtils';
import './SgdSequenceTab.css';

// Port of SGDFrontend templates/sequence_details.jinja2 and its React bundle
// (client/jsx/components/sequence/async_sequence_view.jsx, sequence_composite.jsx,
// sequence_toggler.jsx, history_table.jsx; models/sequence_details_model.jsx).

const SEQUENCE_TYPES = [
  ['genomic_dna', 'Genomic DNA', 'genomic.fsa'],
  ['1kb', 'Genomic DNA +/- 1kb', 'flanking.fsa'],
  ['coding_dna', 'Coding DNA', 'coding.fsa'],
  ['protein', 'Protein', 'protein.fsa'],
];

// Sub-feature colors (locus_format_helper.jsx subFeatureColorScale: d3
// category20 with CDS and INTRON overridden).
const CATEGORY20 = ['#696599', 'red', '#ff7f0e', '#ffbb78', '#2ca02c', '#98df8a', '#d62728', '#ff9896',
  '#9467bd', '#c5b0d5', '#8c564b', '#c49c94', '#e377c2', '#f7b6d2', '#7f7f7f', '#c7c7c7', '#bcbd22',
  '#dbdb8d', '#17becf', '#9edae5'];
const FEATURE_TYPES = ['CDS', 'INTRON', 'ARS', 'ARS CONSENSUS SEQUENCE', 'BINDING_SITE', 'CDEI', 'CDEII',
  'CDEIII', 'CENTROMERE', 'EXTERNAL_TRANSCRIBED_SPACER_REGION', 'FIVE_PRIME_UTR_INTRON', 'INSERTION',
  'INTERNAL_TRANSCRIBED_SPACER_REGION', 'LONG_TERMINAL_REPEAT', 'NON_TRANSCRIBED_REGION', 'NONCODING_EXON',
  'ORF', 'PLUS_1_TRANSLATIONAL_FRAMESHIFT', 'PSEUDOGENE', 'REPEAT_REGION', 'RRNA', 'SNORNA', 'SNRNA',
  'TELOMERIC_REPEAT', 'TRANSPOSABLE_ELEMENT_GENE', 'TRNA', 'W_REGION', 'X_ELEMENT_COMBINATORIAL_REPEATS',
  'X_ELEMENT_CORE_SEQUENCE', 'X_REGION', "Y'_ELEMENT", 'Y_REGION', 'Z1_REGION', 'Z2_REGION'];
function subFeatureColor(classType) {
  const i = FEATURE_TYPES.indexOf((classType || '').toUpperCase());
  return CATEGORY20[(i < 0 ? FEATURE_TYPES.length : i) % CATEGORY20.length];
}

/** "chrVI" style contig label for coordinates (sequence_details_model _formatTableData). */
function contigShortName(contig) {
  if (!contig) return '';
  if (contig.is_chromosome) {
    const num = /Mito/.test(contig.format_name) ? 'mt' : contig.format_name.split('_')[1];
    return `chr${num}`;
  }
  if (contig.format_name === '2-micron_plasmid') return 'chr2-micron';
  return contig.display_name;
}

/* ----- locus diagrams ----- */

const DIAGRAM_W = 900;
const LANE_H = 26;

/** Assign non-overlapping lanes per strand (sequence_neighbors_model _assignTracksToLocci). */
function assignLanes(items) {
  const lanes = { '+': [], '-': [] };
  return [...items].sort((a, b) => a.start - b.start).map((it) => {
    const strand = it.strand === '-' ? '-' : '+';
    const ends = lanes[strand];
    let lane = ends.findIndex((end) => end < it.start);
    if (lane < 0) { lane = ends.length; ends.push(it.end); } else { ends[lane] = it.end; }
    return { ...it, strand, lane };
  });
}

function GeneArrow({ x1, x2, y, strand, h = 16, className, children }) {
  const w = Math.max(2, x2 - x1);
  const head = Math.min(10, w / 2);
  const pts = strand === '-'
    ? [[x1, y + h / 2], [x1 + head, y], [x2, y], [x2, y + h], [x1 + head, y + h]]
    : [[x1, y], [x2 - head, y], [x2, y + h / 2], [x2 - head, y + h], [x1, y + h]];
  return (
    <g className={className}>
      <polygon points={pts.map((p) => p.join(',')).join(' ')} />
      {children}
    </g>
  );
}

function Axis({ min, max, x, y }) {
  const span = max - min;
  const raw = span / 6;
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) || mag;
  const ticks = [];
  for (let t = Math.ceil(min / step) * step; t <= max; t += step) ticks.push(t);
  return (
    <g className="sgd-axis">
      <line x1={x(min)} x2={x(max)} y1={y} y2={y} />
      {ticks.map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={y - 4} y2={y + 4} />
          <text x={x(t)} y={y + 16} textAnchor="middle">{t.toLocaleString()}</text>
        </g>
      ))}
    </g>
  );
}

/** Neighboring genes on both strands; the focus gene highlighted (LocusDiagram, showSubFeatures=false). */
function NeighborsDiagram({ neighbors, focusId, bounds }) {
  const genes = assignLanes(neighbors.map((n) => ({
    start: n.start, end: n.end, strand: n.strand, locus: n.locus,
  })));
  const [min, max] = bounds;
  const pad = 10;
  const x = (pos) => pad + ((pos - min) / Math.max(1, max - min)) * (DIAGRAM_W - 2 * pad);
  const watsonLanes = Math.max(1, ...genes.filter((g) => g.strand === '+').map((g) => g.lane + 1));
  const crickLanes = Math.max(1, ...genes.filter((g) => g.strand === '-').map((g) => g.lane + 1));
  const axisY = watsonLanes * LANE_H + 14;
  const height = axisY + 30 + crickLanes * LANE_H;
  return (
    <svg viewBox={`0 0 ${DIAGRAM_W} ${height}`} className="sgd-locus-diagram" role="img" aria-label="Genomic context">
      <text x={2} y={12} className="sgd-strand-label">Watson (+)</text>
      <text x={2} y={height - 4} className="sgd-strand-label">Crick (-)</text>
      {genes.map((g) => {
        const isFocus = g.locus.id === focusId;
        const y = g.strand === '+' ? axisY - 8 - (g.lane + 1) * LANE_H + 6 : axisY + 26 + g.lane * LANE_H;
        const x1 = x(Math.max(g.start, min));
        const x2 = x(Math.min(g.end, max));
        const label = g.locus.display_name;
        const fits = x2 - x1 > label.length * 7 + 12;
        return (
          <SgdLink key={`${g.locus.id}-${g.start}`} link={g.locus.link}>
            <GeneArrow x1={x1} x2={x2} y={y} strand={g.strand} className={`sgd-locus-node${isFocus ? ' focus' : ''}`}>
              <title>{`${label} (${g.locus.format_name}) ${g.start}..${g.end}${g.locus.headline ? ` - ${g.locus.headline}` : ''}`}</title>
              <text x={(x1 + x2) / 2} y={fits ? y + 12 : y - 3} textAnchor="middle" className={fits ? 'inside' : 'outside'}>
                {label}
              </text>
            </GeneArrow>
          </SgdLink>
        );
      })}
      <Axis min={min} max={max} x={x} y={axisY} />
    </svg>
  );
}

/** The focus gene drawn with its sub-features (CDS, intron, ...) (LocusDiagram, showSubFeatures=true). */
function SubFeatureDiagram({ record }) {
  const tags = record.tags || [];
  const min = record.start;
  const max = record.end;
  const pad = 10;
  const span = Math.max(1, max - min);
  const x = (pos) => pad + ((pos - min) / span) * (DIAGRAM_W - 2 * pad);
  const types = [...new Set(tags.map((t) => t.class_type))];
  return (
    <>
      <svg viewBox={`0 0 ${DIAGRAM_W} 72`} className="sgd-locus-diagram" role="img" aria-label="Sub-features">
        {tags.length === 0 ? (
          <GeneArrow x1={x(min)} x2={x(max)} y={10} strand={record.strand} className="sgd-locus-node focus" h={18} />
        ) : tags.map((t) => {
          const a = Math.min(t.chromosomal_start, t.chromosomal_end);
          const b = Math.max(t.chromosomal_start, t.chromosomal_end);
          return (
            <rect key={t.id} x={x(a)} y={10} width={Math.max(1.5, x(b) - x(a))} height={18} fill={subFeatureColor(t.class_type)}>
              <title>{`${t.display_name}: ${t.relative_start}..${t.relative_end} (${a}..${b})`}</title>
            </rect>
          );
        })}
        <Axis min={min} max={max} x={x} y={44} />
      </svg>
      {types.length > 0 && (
        <div className="sgd-legend">
          {types.map((type) => (
            <span key={type} className="sgd-legend-item">
              <span className="sgd-legend-swatch square" style={{ backgroundColor: subFeatureColor(type) }} />
              {type}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

/* ----- sequences ----- */

/** Numbered sequence; genomic sequences colored by sub-feature (sequence_toggler _getComplexSequenceNode). */
function SequenceText({ residues, tags, offset }) {
  const colorize = tags && tags.length > 1;
  const typeAt = (pos) => {
    for (let i = tags.length - 1; i >= 0; i -= 1) {
      if (pos >= tags[i].relative_start && pos <= tags[i].relative_end) return tags[i].class_type;
    }
    return null;
  };
  return (
    <pre className="sgd-sequence sgd-seq-text">
      {sequenceLines(residues).map((line) => (
        <div key={line.start}>
          <span className="sgd-seq-num">{line.label}</span>{' '}
          {colorize ? line.chunks.map((chunk, ci) => (
            <React.Fragment key={ci}>
              {ci > 0 && ' '}
              {chunk.split('').map((c, k) => {
                const type = typeAt(line.start + ci * 10 + k + 1 - offset);
                return type ? <span key={k} style={{ color: subFeatureColor(type) }}>{c}</span> : c;
              })}
            </React.Fragment>
          )) : line.chunks.join(' ')}
        </div>
      ))}
    </pre>
  );
}

/** Sequences of one strain: type selector, numbered sequence, FASTA download (SequenceToggler). */
function SequenceToggler({ locus, data, strainName, record, showSequence = true, showCustomRetrieval = false, title }) {
  const available = useMemo(() => SEQUENCE_TYPES.map(([key, name, suffix]) => {
    const entry = (data[key] || []).find((s) => s.strain?.display_name === strainName);
    return { key, name, suffix, entry };
  }), [data, strainName]);
  const firstKey = available.find((a) => a.entry?.residues)?.key || SEQUENCE_TYPES[0][0];
  const [activeKey, setActiveKey] = useState(firstKey);
  const active = available.find((a) => a.key === activeKey && a.entry?.residues) || available.find((a) => a.key === firstKey);
  const residues = active?.entry?.residues || '';

  const contig = record?.contig;
  const headerSuffix = {
    genomic_dna: contig ? `, ${contig.display_name}:${record.start}..${record.end}` : '',
    '1kb': contig ? `, ${contig.display_name}:${record.start}..${record.end}+/- 1kb` : '',
    coding_dna: '',
    protein: '',
  };
  const header = active?.entry?.header
    || `${locus.display_name} ${locus.format_name} SGDID:${locus.sgdid}${headerSuffix[active?.key] || ''}`;
  const filename = active?.entry?.filename
    || `${strainName}_${locus.format_name}_${locus.display_name}_${active?.suffix || 'sequence.fsa'}`;

  return (
    <div>
      {title && <h3>{title}</h3>}
      <select className="sgd-seq-select" value={active?.key || ''} onChange={(e) => setActiveKey(e.target.value)}>
        {available.map((a) => (
          <option key={a.key} value={a.key} disabled={!a.entry?.residues}>{a.name}</option>
        ))}
      </select>
      {showSequence && residues && (
        <SequenceText
          residues={residues}
          tags={active.key === 'genomic_dna' || active.key === '1kb' ? record?.tags || [] : []}
          offset={active.key === '1kb' ? 1000 : 0}
        />
      )}
      <ul className="button-group radius">
        <li>
          <button
            type="button"
            className="small button secondary"
            disabled={!residues}
            onClick={() => downloadFasta(filename, header, residues)}
          >
            <DownloadIcon /> Download Sequence (.fsa)
          </button>
        </li>
        {showCustomRetrieval && (
          <li>
            <a className="small button secondary" href={`${SGD_SITE}/seqTools?seqname=${encodeURIComponent(locus.format_name)}`} target="_blank" rel="noopener noreferrer">
              Custom Sequence Retrieval
            </a>
          </li>
        )}
      </ul>
    </div>
  );
}

/* ----- sub-feature table ----- */

function subFeatureColumns(contig, isMain) {
  const contigName = isMain ? contigShortName(contig) : contig?.display_name;
  return [
    { header: 'Feature', text: (t) => t.format_name || t.display_name },
    { header: 'Relative Coordinates', text: (t) => `${t.relative_start}..${t.relative_end}`, sortValue: (t) => t.relative_start },
    {
      header: 'Coordinates',
      render: (t) => <span><SgdLink link={contig?.link}>{contigName}</SgdLink>:{t.chromosomal_start}..{t.chromosomal_end}</span>,
      text: (t) => `${contigName}:${t.chromosomal_start}..${t.chromosomal_end}`,
      sortValue: (t) => Math.min(t.chromosomal_start, t.chromosomal_end),
    },
    { header: 'Coord. Version', text: (t) => (isMain ? t.coord_version || '' : '-') },
    { header: 'Seq. Version', text: (t) => (isMain ? t.seq_version || '' : '-') },
  ];
}

/* ----- sections ----- */

function LocationPanel({ locus, record, neighborsEntry }) {
  const contig = record.contig;
  const neighbors = neighborsEntry?.neighbors?.length ? neighborsEntry.neighbors : [
    { start: record.start, end: record.end, strand: record.strand, locus: record.locus || { id: locus.id, display_name: locus.display_name, format_name: locus.format_name, link: locus.link } },
  ];
  const bounds = neighborsEntry?.neighbors?.length
    ? [Math.min(...neighbors.map((n) => n.start)), Math.max(...neighbors.map((n) => n.end))]
    : [record.start - Math.round((record.end - record.start) * 0.5), record.end + Math.round((record.end - record.start) * 0.5)];
  return (
    <div className="panel sgd-viz">
      <h3 className="sequence-viz-label">
        {locus.display_name} Location: <SgdLink link={contig?.link}>{contig?.display_name}</SgdLink> {record.start}..{record.end}
      </h3>
      <NeighborsDiagram neighbors={neighbors} focusId={locus.id} bounds={bounds} />
    </div>
  );
}

function SubFeaturesPanel({ locus, record, isMain }) {
  const tags = record.tags || [];
  const columns = subFeatureColumns(record.contig, isMain);
  return (
    <div className="panel sgd-viz">
      <SubFeatureDiagram record={record} />
      <SgdTable
        columns={columns}
        rows={tags}
        pageSize={-1}
        emptyMessage={`No subfeatures for ${locus.display_name}.`}
        defaultSort={{ index: 1, dir: 'asc' }}
      />
      {tags.length > 0 && (
        <ul className="button-group radius">
          <li>
            <button
              type="button"
              className="small button secondary"
              onClick={() => downloadTsv(`${locus.display_name}_subfeatures`, columns.map((c) => c.header),
                tags.map((t) => columns.map((c) => c.text(t))))}
            >
              <DownloadIcon /> Download (.txt)
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}

function AlternativeStrains({ locus, data, neighbors }) {
  const strains = useMemo(() => (data.genomic_dna || [])
    .filter((s) => s.strain?.status === 'Alternative Reference')
    .sort((a, b) => a.strain.display_name.toLowerCase().localeCompare(b.strain.display_name.toLowerCase())), [data]);
  const [index, setIndex] = useState(0);
  if (strains.length === 0) return null;
  const record = strains[Math.min(index, strains.length - 1)];
  const name = record.strain.display_name;
  return (
    <section id="alternative" className="sgd-section">
      <h2>
        Alternative Reference Strains{' '}
        <InfoDropdown>
          Alternative Reference strains are major laboratory yeast strains with a substantial history of use and
          experimental results. These strains include W303, Sigma1278b, SK1, SEY6210, CEN.PK, D273-10B, JK9-3d,
          FL100, RM11-1a, and Y55.
        </InfoDropdown>
      </h2>
      <hr />
      <div className="sgd-strain-picker">
        <select value={index} onChange={(e) => setIndex(Number(e.target.value))}>
          {strains.map((s, i) => <option key={`${s.strain.format_name}-${s.contig?.format_name}`} value={i}>{s.strain.display_name}</option>)}
        </select>
        {record.strain.description && <span> {record.strain.description}</span>}
      </div>
      <LocationPanel locus={locus} record={record} neighborsEntry={neighbors?.[name]} />
      <div className="panel sgd-viz">
        <SequenceToggler key={name} locus={locus} data={data} strainName={name} record={record} title="Sequence" />
      </div>
    </section>
  );
}

function OtherStrains({ locus, data }) {
  const strains = useMemo(() => (data.genomic_dna || [])
    .filter((s) => s.strain?.status === 'Other')
    .sort((a, b) => a.strain.format_name.toLowerCase().localeCompare(b.strain.format_name.toLowerCase())), [data]);
  const [index, setIndex] = useState(0);
  if (strains.length === 0) return null;
  const record = strains[Math.min(index, strains.length - 1)];
  return (
    <section id="other" className="sgd-section">
      <h2>
        Other Strains{' '}
        <InfoDropdown>Other laboratory, industrial, and environmental isolates; sequences available via the Download button.</InfoDropdown>
      </h2>
      <hr />
      <div className="panel sgd-viz">
        <h3>
          Strains Available for Download{' '}
          <InfoDropdown>Select a strain using the pull-down in order to download its sequence as an .fsa file using the Download button located directly below.</InfoDropdown>
        </h3>
        <div className="sgd-strain-picker">
          <select value={index} onChange={(e) => setIndex(Number(e.target.value))}>
            {strains.map((s, i) => <option key={`${s.strain.format_name}-${s.contig?.format_name}`} value={i}>{s.strain.display_name}</option>)}
          </select>
          {record.strain.description && <span> {record.strain.description}</span>}
        </div>
        <SequenceToggler
          key={record.strain.format_name}
          locus={locus}
          data={data}
          strainName={record.strain.display_name}
          record={record}
          showSequence={false}
        />
      </div>
    </section>
  );
}

const HISTORY_COLUMNS = [
  { header: 'Date', text: (h) => h.date_created || '' },
  { header: 'Note', render: (h) => <SgdHtml html={h.note} />, text: (h) => (h.note || '').replace(/<[^>]*>/g, '') },
  {
    header: 'References',
    render: (h) => (h.references || []).map((r, i) => (
      <React.Fragment key={r.id || i}>{i > 0 && ', '}<SgdReference reference={r} /></React.Fragment>
    )),
    text: (h) => (h.references || []).map(referenceText).join(', '),
  },
];

/** SGD history_table.jsx: Date / Note / References. */
export function HistoryTable({ rows, downloadName }) {
  return <SgdTable columns={HISTORY_COLUMNS} rows={rows} pageSize={-1} downloadName={downloadName} emptyMessage="No history." />;
}

const RESOURCE_GROUPS = [
  ['LOCUS_SEQUENCE', null],
  ['LOCUS_SEQUENCE_S288C', 'S288C only'],
  ['LOCUS_SEQUENCE_OTHER_SPECIES', 'S288C vs. other species'],
  ['LOCUS_SEQUENCE_OTHER_STRAINS', 'S288C vs. other strains'],
];

function SequenceOverview({ locus }) {
  const q = locus.qualities || {};
  const aliases = (locus.aliases || []).filter((a) => a.category === 'Alias');
  return (
    <dl className="key-value">
      {aliases.length > 0 && (
        <>
          <dt>Aliases</dt>
          <dd>
            {aliases.map((a, i) => (
              <React.Fragment key={a.id}>{i > 0 && ', '}{a.display_name}<BiblioRefs locus={locus} references={a.references} /></React.Fragment>
            ))}
          </dd>
        </>
      )}
      <dt>Feature Type</dt>
      <dd>
        {locus.locus_type}
        <BiblioRefs locus={locus} references={q.feature_type?.references} />
        {locus.qualifier && `, ${locus.qualifier}`}
        <BiblioRefs locus={locus} references={q.qualifier?.references} />
      </dd>
      {locus.paralogs?.length > 0 && (
        <>
          <dt>Paralog</dt>
          <dd>
            {locus.paralogs.map((p, i) => (
              <React.Fragment key={p.child?.link || i}>
                {i > 0 && ', '}
                {p.child && <SgdLink link={p.child.link}>{p.child.display_name}</SgdLink>}
                <BiblioRefs locus={locus} references={p.references} />
              </React.Fragment>
            ))}
          </dd>
        </>
      )}
      {locus.URS_ID && (
        <>
          <dt>RNAcentral ID</dt>
          <dd><a href={`https://rnacentral.org/rna/${locus.URS_ID}/559292`} target="_blank" rel="noopener noreferrer">{locus.URS_ID}</a></dd>
        </>
      )}
      {locus.sequence_summary && (
        <>
          <dt>Summary</dt>
          <dd><SgdHtml html={locus.sequence_summary} /></dd>
        </>
      )}
    </dl>
  );
}

/**
 * Sequence block of the locus Summary (SGD summary_view.jsx: sequence
 * download menu + location diagram, no sequence text).
 */
export function SummarySequenceViz({ locus }) {
  const details = useSgdData(locus.sgdid, 'sequence_details');
  const neighbors = useSgdData(locus.sgdid, 'neighbor_sequence_details');
  const mainStrain = locus.main_strain || 'S288C';
  const data = details.data || {};
  const record = (data.genomic_dna || []).find(
    (s) => s.strain?.display_name === mainStrain || s.strain?.format_name === mainStrain
  );
  if (details.loading) return <Loading what="sequence" />;
  if (!record) return null;
  return (
    <>
      <SequenceToggler
        locus={locus}
        data={data}
        strainName={record.strain.display_name}
        record={record}
        showSequence={false}
      />
      <LocationPanel locus={locus} record={record} neighborsEntry={neighbors.data?.[mainStrain]} />
    </>
  );
}

function SgdSequenceTab({ locus }) {
  const details = useSgdData(locus.sgdid, 'sequence_details');
  const neighbors = useSgdData(locus.sgdid, 'neighbor_sequence_details');
  const mainStrain = locus.main_strain || 'S288C';
  const data = details.data || {};
  const mainRecord = (data.genomic_dna || []).find((s) => s.strain?.display_name === mainStrain || s.strain?.format_name === mainStrain);
  const hasAlt = (data.genomic_dna || []).some((s) => s.strain?.status === 'Alternative Reference');
  const hasOther = (data.genomic_dna || []).some((s) => s.strain?.status === 'Other');
  const hasVariants = locus.locus_type === 'ORF';
  const hasStructure = locus.URS_ID && locus.URS_ID.length > 10;
  const history = (locus.history || []).filter((h) => h.history_type === 'SEQUENCE');
  const isMain = mainStrain === 'S288C';
  const strainTitle = isMain ? 'Reference Strain: S288C' : `Strain: ${mainStrain}`;
  const showJBrowse = isMain && !['FLP1', 'RAF1', 'REP1', 'REP2'].includes(locus.display_name);

  const sections = [
    { id: 'overview', label: 'Sequence Overview' },
    { id: 'reference', label: strainTitle },
    hasStructure && { id: 'secondary_structure', label: 'Secondary Structure' },
    hasAlt && { id: 'alternative', label: 'Alternative Reference Strains' },
    hasVariants && { id: 'variants', label: 'Variants' },
    hasOther && { id: 'other', label: 'Other Strains' },
    { id: 'history', label: 'History' },
    { id: 'resources', label: 'Resources' },
  ];

  return (
    <SgdTabLayout locus={locus} sections={sections}>
      <SgdSection
        id="overview"
        level={1}
        title={<ScHeading>{`${locusTitle(locus)} Sequence`}</ScHeading>}
        helpLink={{ href: 'https://sites.google.com/view/yeastgenome-help/sequence-help', label: 'Sequence Help' }}
        info="Sequences and genome annotation information for Reference Strain S288C and a select set of Alternative References."
      >
        <SequenceOverview locus={locus} />
      </SgdSection>

      <SgdSection
        id="reference"
        title={strainTitle}
        info={isMain ? <span>The <i>S. cerevisiae</i> reference genome sequence is derived from laboratory strain S288C.</span> : null}
        aside={showJBrowse ? (
          <p className="details-link">
            View in:{' '}
            <a href={`https://jbrowse.yeastgenome.org/?loc=${encodeURIComponent(locus.format_name)}`} target="_blank" rel="noopener noreferrer">JBrowse</a>
          </p>
        ) : null}
      >
        {details.loading && <Loading what="sequence" />}
        <LoadError error={details.error} />
        {!details.loading && !mainRecord && !details.error && <p>No sequence available for {locus.display_name}.</p>}
        {mainRecord && (
          <>
            <LocationPanel locus={locus} record={mainRecord} neighborsEntry={neighbors.data?.[mainStrain]} />
            <SubFeaturesPanel locus={locus} record={mainRecord} isMain={isMain} />
            <div className="panel sgd-viz">
              <SequenceToggler
                locus={locus}
                data={data}
                strainName={mainRecord.strain.display_name}
                record={mainRecord}
                showCustomRetrieval
                title={`Sequence - ${mainStrain}`}
              />
            </div>
          </>
        )}
      </SgdSection>

      {hasStructure && (
        <SgdSection
          id="secondary_structure"
          title="Secondary Structure"
          info={<>Secondary structures are provided by <a href="https://rnacentral.org" target="_blank" rel="noopener noreferrer">RNAcentral</a> and were generated by R2DT.</>}
        >
          <div className="panel">
            <img
              className="sgd-rna-structure"
              src={`https://rnacentral.org/api/v1/rna/${locus.URS_ID}/2d/svg/`}
              alt={`Secondary structure of ${locus.display_name}`}
            />
          </div>
        </SgdSection>
      )}

      {hasAlt && <AlternativeStrains locus={locus} data={data} neighbors={neighbors.data} />}
      {hasVariants && (
        // SGD renders this with its own variant viewer (alignment service); link to it rather than re-host it.
        <SgdSection
          id="variants"
          title="Variants"
          info="Sequence variants of this gene across the S. cerevisiae strains aligned by SGD, shown in SGD's Variant Viewer."
        >
          <p>
            View {locus.display_name} sequence variants across strains in SGD&apos;s{' '}
            <a href={`${SGD_SITE}/locus/${locus.sgdid}/sequence#variants`} target="_blank" rel="noopener noreferrer">
              Variant Viewer
            </a>.
          </p>
        </SgdSection>
      )}
      {hasOther && <OtherStrains locus={locus} data={data} />}

      <SgdSection
        id="history"
        title="History"
        info="Documentation regarding nomenclature for this locus. May also contain notes and references for the mapping of this gene."
      >
        <SgdTable columns={HISTORY_COLUMNS} rows={history} pageSize={-1} emptyMessage="No history." />
      </SgdSection>

      <SgdSection id="resources" title="Resources">
        <ResourcesPanel urls={locus.urls} groups={RESOURCE_GROUPS} />
      </SgdSection>
    </SgdTabLayout>
  );
}

export default SgdSequenceTab;
