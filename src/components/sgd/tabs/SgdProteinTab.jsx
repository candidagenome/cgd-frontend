import React, { useMemo, useState } from 'react';
import SgdTable, { DownloadIcon } from '../SgdTable';
import { downloadTsv, locusTitle } from '../sgdUtils';
import SgdNetwork from '../SgdNetwork';
import { Loading, LoadError, SgdSection, SgdTabLayout } from '../SgdLayout';
import { useSgdData } from '../useSgdData';
import { SgdHtml, SgdLink } from '../sgdLinks';
import { BiblioRefs, ResourcesPanel } from './sgdTabHelpers';
import { downloadFasta, entriesLabel, sequenceLines } from './sgdTabUtils';
import './SgdProteinTab.css';

// Port of SGDFrontend templates/protein_details.jinja2 + js/protein_details.js
// (row builders from js/evidence.js; domain chart from sgd_visualization's
// ProteinViewer, drawn here as SVG).

// Domain source colors (protein_details.js source_to_color).
const SOURCE_COLORS = {
  PANTHER: '#3366cc',
  Pfam: '#dc3912',
  Gene3D: '#ff9900',
  SUPERFAMILY: '#109618',
  TIGRFAM: '#990099',
  PIRSF: '#0099c6',
  SMART: '#dd4477',
  PRINTS: '#66aa00',
  ProDom: '#b82e2e',
  PROSITE: '#316395',
  CDD: '#682E21',
  MobiDBLite: '#4c33cc',
  '-': '#994499',
  SignalP: '#4c33cc',
  HAMAP: '#33cc99',
  Phobius: '#22aa99',
  TMHMM: '#651067',
};
const sourceColor = (name) => SOURCE_COLORS[name] || '#777777';

const DOMAIN_GRAPH_STYLE = [
  { selector: 'edge', style: { width: 2, opacity: 1, 'line-color': '#ccc', 'curve-style': 'haystack' } },
  { selector: "node[type='DOMAIN']", style: { shape: 'rectangle', 'text-outline-color': '#fff', color: '#888' } },
  ...Object.entries(SOURCE_COLORS).map(([source, color]) => ({
    selector: `node[type='DOMAIN'][source='${source}']`,
    style: { 'background-color': color },
  })),
];

/* ----- tables (evidence.js row builders) ----- */

const DOMAIN_COLUMNS = [
  { header: 'Gene', render: (r) => <SgdLink link={r.locus.link}>{r.locus.display_name}</SgdLink>, text: (r) => r.locus.display_name },
  { header: 'Protein Coordinates', text: (r) => `${r.start}-${r.end}`, sortValue: (r) => r.start },
  {
    header: 'Accession ID',
    render: (r) => (r.domain.link ? <SgdLink link={r.domain.link}>{r.domain.display_name}</SgdLink> : r.domain.display_name),
    text: (r) => r.domain.display_name,
  },
  { header: 'Description', text: (r) => r.domain.description || '' },
  { header: 'Source', text: (r) => r.source.display_name },
  { header: 'No. of Genes with Domain', text: (r) => `${r.domain.count}`, sortValue: (r) => r.domain.count },
];

function ptmKinases(r) {
  return (r.properties || []).filter((p) => p.role === 'Kinase');
}

const PTM_COLUMNS = [
  { header: 'Site', text: (r) => `${r.site_residue}${r.site_index}`, sortValue: (r) => r.site_index },
  { header: 'Modification', text: (r) => r.type || '' },
  {
    header: 'Modifier',
    render: (r) => ptmKinases(r).map((p, i) => (
      <React.Fragment key={i}>{i > 0 && ', '}<SgdLink link={p.bioentity.link}>{p.bioentity.display_name}</SgdLink></React.Fragment>
    )),
    text: (r) => ptmKinases(r).map((p) => p.bioentity.display_name).join(', '),
  },
  {
    header: 'Reference',
    render: (r) => (r.source?.display_name !== 'PhosphoGRID' && r.reference ? (
      <span><SgdLink link={r.reference.link}>{r.reference.display_name}</SgdLink> <small>PMID: {r.reference.pubmed_id}</small></span>
    ) : null),
    text: (r) => (r.source?.display_name !== 'PhosphoGRID' && r.reference
      ? `${r.reference.display_name} PMID: ${r.reference.pubmed_id}` : ''),
  },
];

const EXPERIMENT_COLUMNS = [
  { header: 'Gene', render: (r) => <SgdLink link={r.locus.link}>{r.locus.display_name}</SgdLink>, text: (r) => r.locus.display_name },
  {
    header: 'Experiment',
    render: (r) => <SgdLink link={r.experiment.link}>{r.experiment.display_name}</SgdLink>,
    text: (r) => r.experiment.display_name,
  },
  { header: 'Result', text: (r) => `${r.data_value} ${r.data_unit}` },
  {
    header: 'Reference',
    render: (r) => (r.reference ? <SgdLink link={r.reference.link}>{r.reference.display_name}</SgdLink> : null),
    text: (r) => r.reference?.display_name || '',
  },
];

/** Treatment and treatment time (evidence.js protein_abundance_data_to_table). */
function abundanceTreatment(r) {
  const t = r.treatment || {};
  let treatment = 'untreated';
  let time = '';
  if (t.chemical) treatment = t.chemical;
  else if (t.process) treatment = t.process;
  if (treatment !== 'untreated') {
    if (t.conc_value != null) {
      const unit = t.conc_unit || '';
      treatment = unit === '%' ? `${t.conc_value}${unit} ${treatment}` : `${t.conc_value} ${unit} ${treatment}`;
    }
    if (t.time_value != null) time = `${t.time_value} ${t.time_unit || ''}`;
  }
  return { treatment, time };
}

const ABUNDANCE_COLUMNS = [
  { header: 'Gene', render: (r) => <SgdLink link={r.locus.link}>{r.locus.display_name}</SgdLink>, text: (r) => r.locus.display_name },
  { header: 'Abundance (molecules/cell)', text: (r) => `${r.data_value}`, sortValue: (r) => Number(r.data_value) },
  { header: 'Media', text: (r) => r.media?.display_name || '' },
  { header: 'Treatment', text: (r) => abundanceTreatment(r).treatment },
  { header: 'Treatment time', text: (r) => abundanceTreatment(r).time },
  { header: 'Fold Change', text: (r) => (r.fold_change != null ? `${r.fold_change}` : '') },
  { header: 'Visualization', text: (r) => r.visualization?.display_name || '' },
  {
    header: 'Strain background',
    render: (r) => (r.strain ? <SgdLink link={r.strain.link}>{r.strain.display_name}</SgdLink> : null),
    text: (r) => r.strain?.display_name || '',
  },
  {
    header: 'Original Reference',
    render: (r) => (r.original_reference ? <SgdLink link={r.original_reference.link}>{r.original_reference.display_name}</SgdLink> : null),
    text: (r) => r.original_reference?.display_name || '',
  },
  {
    header: 'Reference',
    render: (r) => (r.reference ? <SgdLink link={r.reference.link}>{r.reference.display_name}</SgdLink> : null),
    text: (r) => r.reference?.display_name || '',
  },
];

const ALIAS_COLUMNS = [
  { header: 'External ID', render: (r) => <SgdLink link={r.link}>{r.display_name}</SgdLink>, text: (r) => r.display_name },
  { header: 'Source', text: (r) => r.source?.display_name || '' },
];

/* ----- overview ----- */

function ProteinOverview({ locus, ecNumbers }) {
  const q = locus.qualities || {};
  const aliases = (locus.aliases || []).filter((a) => a.category === 'Alias');
  const proteinProduct = (locus.aliases || []).find((a) => a.category === 'NCBI protein name');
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
      {proteinProduct && (
        <>
          <dt>Protein Product</dt>
          <dd>{proteinProduct.display_name}<BiblioRefs locus={locus} references={proteinProduct.references} /></dd>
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
      {ecNumbers.length > 0 && (
        <>
          <dt>EC Number</dt>
          <dd>
            {ecNumbers.map((e, i) => (
              <React.Fragment key={e.ecnumber.link || i}>{i > 0 && ', '}<SgdLink link={e.ecnumber.link}>{e.ecnumber.display_name}</SgdLink></React.Fragment>
            ))}
          </dd>
        </>
      )}
      {locus.protein_summary && (
        <>
          <dt>Summary</dt>
          <dd><SgdHtml html={locus.protein_summary} /></dd>
        </>
      )}
    </dl>
  );
}

/* ----- AlphaFold ----- */

function AlphaFold({ locus }) {
  const id = locus.uniprot_id;
  const [thumbOk, setThumbOk] = useState(true);
  const page = `https://alphafold.ebi.ac.uk/entry/AF-${id}-F1`;
  return (
    <section id="alphafold" className="sgd-section">
      <h2>AlphaFold Protein Structure</h2>
      <hr />
      <div className="sgd-alphafold">
        {thumbOk && (
          <a href={page} target="_blank" rel="noopener noreferrer" className="sgd-alphafold-thumb">
            <img
              src={`https://d1x6jdqbvd5dr.cloudfront.net/alphafold-thumbnails/${id}.png`}
              alt={`AlphaFold predicted structure of ${locus.display_name}`}
              onError={() => setThumbOk(false)}
            />
          </a>
        )}
        <div className="sgd-alphafold-side">
          <h3>Resources</h3>
          <ul className="sgd-disc">
            <li><a href={page} target="_blank" rel="noopener noreferrer">View full AlphaFold page</a></li>
          </ul>
          <h3>Model Confidence</h3>
          <ul className="sgd-af-legend">
            <li><span style={{ background: '#0074D9' }} />Very high</li>
            <li><span style={{ background: '#16D8CF' }} />Confident</li>
            <li><span style={{ background: '#F9DE89' }} />Low</li>
            <li><span style={{ background: '#FA9081' }} />Very low</li>
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ----- domain locations chart ----- */

function DomainLocations({ domains, length }) {
  const bySource = useMemo(() => {
    const groups = new Map();
    domains.forEach((d) => {
      const s = d.source.display_name;
      if (!groups.has(s)) groups.set(s, []);
      groups.get(s).push(d);
    });
    return [...groups.entries()];
  }, [domains]);
  const max = Math.max(length || 0, ...domains.map((d) => d.end));
  const labelW = 110;
  const width = 900;
  const rowH = 26;
  const plotW = width - labelW - 20;
  const x = (pos) => labelW + (pos / max) * plotW;
  const height = bySource.length * rowH + 40;
  const ticks = [];
  const step = max > 1000 ? 200 : max > 400 ? 100 : 50;
  for (let t = 0; t <= max; t += step) ticks.push(t);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="sgd-domain-chart" role="img" aria-label="Domain locations">
      {bySource.map(([source, items], row) => {
        const y = row * rowH + 10;
        return (
          <g key={source}>
            <text x={labelW - 8} y={y + 13} textAnchor="end" fontSize="12">{source}</text>
            <line x1={x(0)} x2={x(max)} y1={y + 9} y2={y + 9} stroke="#ddd" />
            {items.map((d, i) => (
              <rect
                key={`${d.id}-${i}`}
                x={x(d.start)}
                y={y + 2}
                width={Math.max(2, x(d.end) - x(d.start))}
                height={14}
                fill={sourceColor(source)}
                fillOpacity="0.85"
              >
                <title>{`${d.domain.display_name} (${d.start}-${d.end})${d.domain.description && d.domain.description !== '-' ? `: ${d.domain.description}` : ''}`}</title>
              </rect>
            ))}
          </g>
        );
      })}
      <g>
        <line x1={x(0)} x2={x(max)} y1={height - 24} y2={height - 24} stroke="#555" />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={height - 24} y2={height - 19} stroke="#555" />
            <text x={x(t)} y={height - 6} textAnchor="middle" fontSize="11">{t}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}

/* ----- sequence + properties ----- */

/** Numbered protein sequence; modification sites in blue (protein_details.js draw_phosphodata). */
function ProteinSequence({ residues, sites }) {
  const lines = sequenceLines(residues);
  return (
    <pre className="sgd-sequence sgd-protein-seq">
      {lines.map((line) => (
        <div key={line.start}>
          {line.label}{' '}
          {line.chunks.map((chunk, ci) => (
            <React.Fragment key={ci}>
              {ci > 0 && ' '}
              {chunk.split('').map((aa, k) => {
                const pos = line.start + ci * 10 + k + 1;
                return sites.has(pos) && sites.get(pos) === aa
                  ? <span key={k} className="sgd-ptm-site">{aa}</span>
                  : aa;
              })}
            </React.Fragment>
          ))}
        </div>
      ))}
    </pre>
  );
}

const AMINO_ACIDS = [
  ['A', 'ala'], ['R', 'arg'], ['N', 'asn'], ['D', 'asp'], ['C', 'cys'], ['Q', 'gln'], ['E', 'glu'],
  ['G', 'gly'], ['H', 'his'], ['I', 'ile'], ['L', 'leu'], ['K', 'lys'], ['M', 'met'], ['F', 'phe'],
  ['P', 'pro'], ['S', 'ser'], ['T', 'thr'], ['W', 'trp'], ['Y', 'tyr'], ['V', 'val'],
];
const ATOMS = [['Carbon', 'carbon'], ['Hydrogen', 'hydrogen'], ['Nitrogen', 'nitrogen'], ['Oxygen', 'oxygen'], ['Sulfur', 'sulfur']];

const show = (v) => (v != null && v !== 'None' && v !== '' ? v : '-');
const perc = (n, total) => (total ? ((100 * n) / total).toFixed(2) : '-');

function PropertyRows({ rows }) {
  return (
    <table className="sgd-prop-table">
      <tbody>
        {rows.map(([label, value]) => <tr key={label}><td>{label}</td><td>{value}</td></tr>)}
      </tbody>
    </table>
  );
}

function CompositionTable({ headers, rows }) {
  return (
    <table className="sgd-prop-table sgd-prop-grid">
      <thead><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

function PhysicoChemical({ locus, protein, strainName }) {
  // SGD shows the panel only when the strain record carries computed properties.
  const hasProps = protein && Object.keys(protein).length > 3 && protein.ala != null;
  if (!hasProps) {
    return <p>Data not found or not available for {strainName}</p>;
  }
  const length = protein.residues ? protein.residues.length - 1 : '-';
  const aaTotal = AMINO_ACIDS.reduce((n, [, k]) => n + (protein[k] || 0), 0);
  const hasAtoms = protein.carbon != null;
  const atomTotal = hasAtoms ? ATOMS.reduce((n, [, k]) => n + (protein[k] || 0), 0) : 0;
  const formula = hasAtoms ? (
    <>C<sub>{protein.carbon}</sub>H<sub>{protein.hydrogen}</sub>N<sub>{protein.nitrogen}</sub>O<sub>{protein.oxygen}</sub>S<sub>{protein.sulfur}</sub></>
  ) : '-';
  const formulaText = hasAtoms
    ? `C${protein.carbon}H${protein.hydrogen}N${protein.nitrogen}O${protein.oxygen}S${protein.sulfur}` : '-';

  const download = () => {
    const base = [locus.display_name, locus.format_name];
    const rows = [
      ['Length', length], ['Molecular Weight (Da)', protein.molecular_weight], ['Isoelectric Point (pI)', protein.pi],
      ['Aliphatic Index', protein.aliphatic_index], ['Instability Index', protein.instability_index], ['Formula', formulaText],
      ['Codon Bias', protein.codon_bias], ['Codon Adaptation Index', protein.cai], ['Frequency of Optimal Codons', protein.fop_score],
      ['Hydropathicity of Protein', protein.gravy_score], ['Aromaticity Score', protein.aromaticity_score],
      ['Extinction Coefficients at 280nm ALL Cys residues appear as half cystines', protein.all_cys_ext_coeff],
      ['Extinction Coefficients at 280nm NO Cys residues appear as half cystines', protein.no_cys_ext_coeff],
      ...AMINO_ACIDS.map(([aa, k]) => [aa, protein[k]]),
      ...ATOMS.map(([name, k]) => [name, protein[k]]),
    ];
    downloadTsv(`${locus.display_name}_protein_properties`, ['Gene', 'Gene Systematic Name', 'Property', 'Value'],
      rows.map(([p, v]) => [...base, p, show(v)]));
  };

  return (
    <div className="sgd-props-grid">
      <div>
        <h3>Amino Acid Composition</h3>
        <CompositionTable
          headers={['Amino Acid', 'Frequency', 'Percentage']}
          rows={AMINO_ACIDS.map(([aa, k]) => [aa, show(protein[k]), perc(protein[k] || 0, aaTotal)])}
        />
        <ul className="button-group radius">
          <li>
            <button type="button" className="small button secondary" onClick={download}>
              <DownloadIcon /> Download Properties (.txt)
            </button>
          </li>
        </ul>
      </div>
      <div>
        <h3>Physical Details</h3>
        <PropertyRows rows={[
          ['Length (a.a):', length],
          ['Molecular Weight (Da):', show(protein.molecular_weight)],
          ['Isoelectric Point (pl):', show(protein.pi)],
          ['Formula:', formula],
          ['Aliphatic Index:', show(protein.aliphatic_index)],
          ['Instability Index:', show(protein.instability_index)],
        ]}
        />
        <h3>Coding Region Translation Calculations</h3>
        <PropertyRows rows={[
          ['Codon Bias:', show(protein.codon_bias)],
          ['Codon Adaptation Index:', show(protein.cai)],
          ['Frequence of Optimal Codons:', show(protein.fop_score)],
          ['Hydropathicity of Protein:', show(protein.gravy_score)],
          ['Aromaticity Score:', show(protein.aromaticity_score)],
        ]}
        />
        <h3>Extinction Coefficients at 280nm</h3>
        <PropertyRows rows={[
          ['ALL Cys residues appear as half cystines:', show(protein.all_cys_ext_coeff)],
          ['NO Cys residues appear as half cystines:', show(protein.no_cys_ext_coeff)],
        ]}
        />
        <h3>Atomic Composition</h3>
        <CompositionTable
          headers={['Atom', 'Frequency', 'Percentage']}
          rows={ATOMS.map(([name, k]) => [name, hasAtoms ? protein[k] : '-', hasAtoms ? perc(protein[k], atomTotal) : '-'])}
        />
      </div>
    </div>
  );
}

function SequenceSection({ locus, sequence, ptms }) {
  const proteins = useMemo(
    () => (sequence.data?.protein || []).filter((p) => p.strain?.status !== 'Other'),
    [sequence.data],
  );
  const [strainIndex, setStrainIndex] = useState(0);
  const current = proteins[Math.min(strainIndex, proteins.length - 1)];

  // Modification sites present in this strain's residues (draw_phosphodata).
  const strainPtms = useMemo(() => {
    if (!current?.residues) return [];
    return ptms.filter((p) => current.residues[p.site_index - 1] === p.site_residue);
  }, [ptms, current]);
  const sites = useMemo(() => new Map(strainPtms.map((p) => [p.site_index, p.site_residue])), [strainPtms]);

  if (sequence.loading) return <Loading what="protein sequence" />;
  if (sequence.error) return <LoadError error={sequence.error} />;
  if (!current) return <p>This locus is not translated into a protein.</p>;

  const strainName = current.strain.display_name;
  const residues = current.residues || '';
  const siteCount = new Set(strainPtms.map((p) => `${p.site_residue}${p.site_index}`)).size;

  return (
    <>
      <label className="sgd-strain-select">
        <h3>Strain</h3>
        <select value={strainIndex} onChange={(e) => setStrainIndex(Number(e.target.value))}>
          {proteins.map((p, i) => <option key={p.strain.format_name} value={i}>{p.strain.display_name}</option>)}
        </select>
        {' - '}<span>{current.strain.description}</span>
      </label>
      <div className="panel">
        <ProteinSequence residues={residues} sites={sites} />
        <p>* Blue amino acids indicate modification sites. More information below.</p>
        <ul className="button-group radius">
          <li>
            <button
              type="button"
              className="small button secondary"
              onClick={() => downloadFasta(
                `${locus.display_name}_${strainName}_protein.fsa`,
                `${locus.display_name} ${locus.format_name} ${strainName} protein`,
                residues,
              )}
            >
              <DownloadIcon /> Download Sequence (.fsa)
            </button>
          </li>
        </ul>
      </div>

      {strainPtms.length > 0 && (
        <div className="spaced-container">
          <h3>
            Post-translational Modifications - {strainName}{' '}
            <span className="round secondary label">{entriesLabel(strainPtms.length, siteCount, 'site', 'sites')}</span>
          </h3>
          <SgdTable
            columns={PTM_COLUMNS}
            rows={strainPtms}
            emptyMessage="No post-translational data for this strain."
            defaultSort={{ index: 0, dir: 'asc' }}
            downloadName={`${locus.display_name}_phosphorylation`}
          />
        </div>
      )}

      <div className="panel">
        <h3>Sequence-Based Physico-chemical Properties - {strainName}</h3>
        <PhysicoChemical locus={locus} protein={current} strainName={strainName} />
      </div>
    </>
  );
}

const RESOURCE_GROUPS = [
  ['LOCUS_PROTEIN_HOMOLOGS', 'Homologs'],
  ['LOCUS_PROTEIN_PROTEIN_DATABASES', 'Protein Databases'],
  ['LOCUS_PROEIN_LOCALIZATION', 'Localization'],
  ['LOCUS_PROTEIN_MODIFICATIONS', 'Post-translational Modifications'],
];

const ALLELES_SHOWN = 7;

function Alleles({ locus }) {
  const [all, setAll] = useState(false);
  const alleles = locus.alleles || [];
  const shown = all ? alleles : alleles.slice(0, ALLELES_SHOWN);
  return (
    <>
      <div>
        {shown.map((a, i) => (
          <React.Fragment key={a.link_url}>
            {i > 0 && ' | '}
            <SgdLink link={a.link_url.replace('/allele/', '/allele/SGD:')}>{a.display_name}</SgdLink>
          </React.Fragment>
        ))}
        {alleles.length > ALLELES_SHOWN && (
          <button type="button" className="sgd-link-button" onClick={() => setAll(!all)}>
            {all ? ' Show fewer' : ' ... Show all'}
          </button>
        )}
      </div>
      <p>
        <strong>View all {locus.display_name} alleles in </strong>
        <a href={`https://www.yeastgenome.org/search?allele_loci=${encodeURIComponent(locus.display_name)}&category=allele`} target="_blank" rel="noopener noreferrer">SGD search</a>
      </p>
    </>
  );
}

function SgdProteinTab({ locus }) {
  const sequence = useSgdData(locus.sgdid, 'sequence_details');
  const domains = useSgdData(locus.sgdid, 'protein_domain_details');
  const domainGraph = useSgdData(locus.sgdid, 'protein_domain_graph');
  const ptm = useSgdData(locus.sgdid, 'posttranslational_details');
  const ec = useSgdData(locus.sgdid, 'ecnumber_details');
  const experiments = useSgdData(locus.sgdid, 'protein_experiment_details');
  const abundance = useSgdData(locus.sgdid, 'protein_abundance_details');

  const domainRows = Array.isArray(domains.data) ? domains.data : [];
  const ptms = Array.isArray(ptm.data) ? ptm.data : [];
  const ecNumbers = Array.isArray(ec.data) ? ec.data : [];
  const experimentRows = Array.isArray(experiments.data) ? experiments.data : [];
  const abundanceRows = Array.isArray(abundance.data) ? abundance.data : [];
  const aliasRows = (locus.aliases || []).filter((a) => a.protein);
  const hasGraph = domainGraph.data?.nodes?.length > 1;

  const refProtein = (sequence.data?.protein || []).find((p) => p.strain?.status !== 'Other');
  const proteinLength = refProtein?.residues ? refProtein.residues.length - 1 : locus.protein_overview?.length;

  const sections = [
    { id: 'overview', label: 'Protein Overview' },
    { id: 'experiment', label: 'Experimental Data' },
    { id: 'domain', label: 'Domains and Classification' },
    locus.alleles?.length > 0 && { id: 'allele', label: 'Alleles' },
    { id: 'sequence', label: 'Sequence' },
    { id: 'external_ids', label: 'External Identifiers' },
    { id: 'resources', label: 'Resources' },
  ];

  const domainGraphDownload = () => {
    const names = Object.fromEntries((domainGraph.data.nodes || []).map((n) => [n.data.id, n.data.name]));
    downloadTsv(`${locus.display_name}_domain_network`, ['Gene', 'Domain'],
      (domainGraph.data.edges || []).map((e) => [names[e.data.target], names[e.data.source]]));
  };

  return (
    <SgdTabLayout locus={locus} sections={sections}>
      <SgdSection
        id="overview"
        level={1}
        title={`${locusTitle(locus)} Protein`}
        helpLink={{ href: 'https://sites.google.com/view/yeastgenome-help/function-help/protein-information', label: 'Protein Help' }}
        info="Protein abundance data, domains, shared domains with other proteins, protein sequence retrieval for various strains, sequence-based physico-chemical properties, protein modification sites, and external identifiers for the protein."
      >
        <ProteinOverview locus={locus} ecNumbers={ecNumbers} />
      </SgdSection>

      {locus.uniprot_id && <AlphaFold locus={locus} />}

      <SgdSection
        id="experiment"
        title="Experimental Data"
        info="Contains experimentally-derived protein half-life data obtained using stable isotope labeling by amino acids (SILAC) coupled with mass spectrometry. This section also contains protein abundance data for both untreated and treated cells obtained from over 20 studies. These data have been normalized and converted to a common unit of molecules per cell."
      >
        <h3>
          Protein Half Life{' '}
          {experimentRows.length > 0 && (
            <span className="round secondary label">
              {entriesLabel(experimentRows.length, new Set(experimentRows.map((r) => r.experiment?.display_name)).size, 'experiment', 'experiments')}
            </span>
          )}
        </h3>
        {experiments.loading ? <Loading /> : (
          <>
            <LoadError error={experiments.error} />
            <SgdTable
              columns={EXPERIMENT_COLUMNS}
              rows={experimentRows}
              emptyMessage={`No half-life data available for ${locus.display_name}.`}
              defaultSort={{ index: 1, dir: 'asc' }}
              downloadName={`${locus.display_name}_experimental_data`}
            />
          </>
        )}
        <h3>
          Protein Abundance{' '}
          {abundanceRows.length > 0 && (
            <span className="round secondary label">{entriesLabel(abundanceRows.length, abundanceRows.length, 'abundance', 'abundances')}</span>
          )}
        </h3>
        {abundance.loading ? <Loading /> : (
          <>
            <LoadError error={abundance.error} />
            <SgdTable
              columns={ABUNDANCE_COLUMNS}
              rows={abundanceRows}
              pageSize={5}
              emptyMessage={`No protein abundance data available for ${locus.display_name}.`}
              defaultSort={{ index: 8, dir: 'asc' }}
              downloadName={`${locus.display_name}_abundance_data`}
            />
          </>
        )}
      </SgdSection>

      <SgdSection
        id="domain"
        title={`Domains and Classification - ${locus.main_strain || 'S288C'}`}
        label={domainRows.length > 0
          ? entriesLabel(domainRows.length, new Set(domainRows.map((d) => d.domain.id)).size, 'domain', 'domains') : null}
        info={<>Collection of computationally identified domains and motifs, as determined by InterProScan analysis; includes protein coordinates for the domain, a domain Description, a Source and corresponding accession ID, and the number of <i>S. cerevisiae</i> genes that share the same domain.</>}
      >
        {domains.loading && <Loading what="domains" />}
        <LoadError error={domains.error} />
        {!domains.loading && domainRows.length === 0 && <p>No domain information available for {locus.display_name}.</p>}
        {domainRows.length > 0 && (
          <>
            <div className="spaced-container">
              <SgdTable
                columns={DOMAIN_COLUMNS}
                rows={domainRows}
                defaultSort={{ index: 1, dir: 'asc' }}
                downloadName={`${locus.display_name}_domains`}
              />
            </div>
            <div className="panel">
              <h3>Domain Locations</h3>
              <p className="sgd-note">Hover over a domain to view its exact coordinates and its Description.</p>
              <DomainLocations domains={domainRows} length={proteinLength} />
            </div>
          </>
        )}
        {hasGraph && (
          <div>
            <h3 id="network">Shared Domains</h3>
            <SgdNetwork
              graph={domainGraph.data}
              style={DOMAIN_GRAPH_STYLE}
              legend={[
                { color: '#fade71', label: 'Current Locus' },
                { color: '#757575', label: 'Other Locus' },
                { color: '#3366cc', shape: 'square', label: 'Domain' },
              ]}
            />
            <ul className="button-group radius">
              <li>
                <button type="button" className="small button secondary" onClick={domainGraphDownload}>
                  <DownloadIcon /> Download Network Data (.txt)
                </button>
              </li>
            </ul>
          </div>
        )}
      </SgdSection>

      {locus.alleles?.length > 0 && (
        <SgdSection
          id="allele"
          title="Alleles"
          info='Curated mutant alleles for the specified gene, listed alphabetically. Click on the allele name to open the allele page. Click "SGD search" to view all alleles in search results.'
        >
          <Alleles locus={locus} />
        </SgdSection>
      )}

      <SgdSection
        id="sequence"
        title="Sequence"
        info='Protein sequence for the given gene in S288C and other strains, when available. Use the pull-down menu under "Strain" to select the sequence for a specific strain. The displayed sequence can be downloaded in FASTA format. Amino acids displayed in blue represent modification sites, detailed in the Post-translational Modifications table below the sequence.'
      >
        <SequenceSection locus={locus} sequence={sequence} ptms={ptms} />
      </SgdSection>

      <SgdSection
        id="external_ids"
        title="External Identifiers"
        label={aliasRows.length === 0 ? null : entriesLabel(aliasRows.length, new Set(aliasRows.map((a) => a.source?.display_name)).size, 'source', 'sources')}
        info="List of external identifiers for the protein from various database sources."
      >
        <SgdTable
          columns={ALIAS_COLUMNS}
          rows={aliasRows}
          emptyMessage={`No external identifiers for ${locus.display_name}.`}
          defaultSort={{ index: 1, dir: 'asc' }}
          downloadName={`${locus.display_name}_external_ids`}
        />
      </SgdSection>

      <SgdSection id="resources" title="Resources">
        <ResourcesPanel urls={locus.urls} groups={RESOURCE_GROUPS} />
      </SgdSection>
    </SgdTabLayout>
  );
}

export default SgdProteinTab;
