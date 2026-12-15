import React, { useMemo } from 'react';
import SgdTable from '../SgdTable';
import SgdNetwork from '../SgdNetwork';
import { InfoDropdown, Loading, LoadError, ScHeading, SgdSection, SgdTabLayout } from '../SgdLayout';
import { useSgdData } from '../useSgdData';
import { locusTitle, pluralize, referenceText } from '../sgdUtils';
import { SgdHtml, SgdLink, SgdReference } from '../sgdLinks';
import './SgdPhenotypeTab.css';

// SGD create_note_icon: an "i" that reveals the note.
function NoteIcon({ note }) {
  if (!note) return null;
  return <> <InfoDropdown><SgdHtml html={note} /></InfoDropdown></>;
}

function chemicalProps(row) {
  return (row.properties || []).filter((p) => p.class_type === 'CHEMICAL');
}

function roleProp(row, role) {
  return (row.properties || []).find((p) => p.class_type !== 'CHEMICAL' && p.role === role);
}

// Condition notes (temperature, media, treatment, assay, ...): every property
// that is not a chemical, allele or reporter (SGD phenotype_data_to_table).
function conditionProps(row) {
  return (row.properties || []).filter((p) => p.class_type !== 'CHEMICAL'
    && p.role !== 'Allele' && p.role !== 'Reporter');
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

function chemicalLabel(p) {
  const name = p.bioitem?.display_name || '';
  if (p.concentration == null) return name;
  const unit = p.unit || '';
  return `${p.concentration}${unit.includes('%') ? unit : ` ${unit}`} ${name}`;
}

function Chemicals({ row }) {
  return (
    <>
      {chemicalProps(row).map((p, i) => (
        <React.Fragment key={i}>
          {i > 0 && ', '}
          {p.concentration != null && `${chemicalLabel({ ...p, bioitem: null }).trim()} `}
          <SgdLink link={p.bioitem?.link}>{p.bioitem?.display_name}</SgdLink>
          <NoteIcon note={p.note} />
        </React.Fragment>
      ))}
    </>
  );
}

function detailsText(row) {
  const parts = conditionProps(row).map((p) => `${capitalize(p.class_type)}: ${p.note || ''}`);
  if (row.note) parts.push(`Details: ${row.note}`);
  return parts.join(' ');
}

function Details({ row }) {
  return (
    <>
      {conditionProps(row).map((p, i) => (
        <React.Fragment key={i}>
          <strong>{capitalize(p.class_type)}: </strong><SgdHtml html={p.note || ''} /><br />
        </React.Fragment>
      ))}
      {row.note && <><strong>Details: </strong><SgdHtml html={row.note} /><br /></>}
    </>
  );
}

function mutantText(row) {
  const allele = roleProp(row, 'Allele');
  return `${row.mutant_type || ''}${allele ? ` Allele: ${allele.bioitem?.display_name}` : ''}`;
}

// Visible columns of SGD's phenotype table (phenotype_details.js).
const COLUMNS = [
  {
    header: 'Phenotype',
    render: (r) => {
      const reporter = roleProp(r, 'Reporter');
      return (
        <>
          <SgdLink link={r.phenotype.link}>{r.phenotype.display_name}</SgdLink>
          {reporter && (
            <><br /><strong>Reporter: </strong>{reporter.bioitem?.display_name}<NoteIcon note={reporter.note} /></>
          )}
        </>
      );
    },
    text: (r) => {
      const reporter = roleProp(r, 'Reporter');
      return `${r.phenotype.display_name}${reporter ? ` Reporter: ${reporter.bioitem?.display_name}` : ''}`;
    },
  },
  {
    header: 'Experiment Type',
    render: (r) => (r.experiment ? (
      <>
        <SgdLink link={r.experiment.link}>{r.experiment.display_name}</SgdLink>
        <NoteIcon note={r.experiment_details} />
      </>
    ) : ''),
    // The hidden "Experiment Type Category" column is searchable in SGD.
    text: (r) => (r.experiment ? `${r.experiment.display_name} ${r.experiment.category || ''}`.trim() : ''),
  },
  {
    header: 'Mutant Information',
    render: (r) => {
      const allele = roleProp(r, 'Allele');
      const name = allele?.bioitem?.display_name;
      return (
        <>
          {r.mutant_type}
          {allele && (
            <>
              <br /><strong>Allele: </strong>
              <SgdLink link={`/allele/${name.replace(' ', '_')}`}>{name}</SgdLink>
              <NoteIcon note={allele.note} />
            </>
          )}
        </>
      );
    },
    text: mutantText,
  },
  {
    header: 'Strain Background',
    render: (r) => (r.strain ? <SgdLink link={r.strain.link}>{r.strain.display_name}</SgdLink> : ''),
    text: (r) => r.strain?.display_name || '',
  },
  { header: 'Chemical', render: (r) => <Chemicals row={r} />, text: (r) => chemicalProps(r).map(chemicalLabel).join(', ') },
  { header: 'Details', width: '250px', render: (r) => <Details row={r} />, text: detailsText },
  { header: 'Reference', render: (r) => <SgdReference reference={r.reference} />, text: (r) => referenceText(r.reference) },
];

const PHENOTYPE_GRAPH_STYLE = [
  { selector: 'edge', style: { width: 2 } },
  {
    selector: "node[type='OBSERVABLE']",
    style: {
      shape: 'rectangle',
      'text-outline-color': '#fff',
      color: '#888',
      'background-color': '#D0A9F5',
    },
  },
];

const CATEGORY_COLORS = ['#7FBF7B', '#AF8DC3', '#1F78B4'];

/**
 * "Annotations by mutant type and experiment type" and "Annotations in
 * different strain backgrounds" (SGD phenotype_overview.js Google charts),
 * drawn from the same arrays: [[header...], [label, n, ...], ...].
 */
function GroupedBars({ title, rows, valueLabel }) {
  if (!rows || rows.length < 2) return null;
  const [header, ...data] = rows;
  const series = header.slice(1);
  const max = Math.max(1, ...data.flatMap((r) => r.slice(1)));
  return (
    <div className="sgd-ph-chart">
      <h4>{title}</h4>
      {series.length > 1 && (
        <div className="sgd-legend">
          {series.map((s, i) => (
            <span key={s} className="sgd-legend-item">
              <span className="sgd-legend-swatch square" style={{ backgroundColor: CATEGORY_COLORS[i % 3] }} />
              {s}
            </span>
          ))}
        </div>
      )}
      <div className="sgd-ph-bars">
        {data.map((r) => (
          <React.Fragment key={r[0]}>
            <span className="sgd-ph-bar-label">{r[0]}</span>
            <div className="sgd-ph-bar-group">
              {r.slice(1).map((n, i) => (
                <div key={series[i]} className="sgd-ph-bar-line" title={`${r[0]} / ${series[i]}: ${n} ${valueLabel}`}>
                  <div
                    className="sgd-ph-bar"
                    style={{ width: `${(n / max) * 100}%`, backgroundColor: CATEGORY_COLORS[i % 3] }}
                  />
                  <span className="sgd-ph-bar-value">{n}</span>
                </div>
              ))}
            </div>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

function ResourceLinks({ urls, category }) {
  const items = (urls || []).filter((u) => u.category === category);
  return (
    <p>
      {items.map((u, i) => (
        <React.Fragment key={`${u.link}-${i}`}>
          {i > 0 && ' | '}
          <SgdLink link={u.link}>{u.display_name}</SgdLink>
        </React.Fragment>
      ))}
    </p>
  );
}

function SgdPhenotypeTab({ locus }) {
  const { data, loading, error } = useSgdData(locus.sgdid, 'phenotype_details');
  const graph = useSgdData(locus.sgdid, 'phenotype_graph');
  const rows = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const overview = locus.phenotype_overview || {};
  const hasGraph = graph.data?.nodes?.length > 1;
  const phenotypeCount = new Set(rows.map((r) => r.phenotype?.id)).size;
  const noPhenotypes = Object.keys(overview.classical_phenotypes || {}).length
    + Object.keys(overview.large_scale_phenotypes || {}).length === 0;

  const sections = [
    { id: 'overview', label: 'Phenotype Overview' },
    { id: 'annotations', label: 'Annotations' },
    hasGraph && { id: 'network', label: 'Shared Phenotypes' },
    { id: 'resources', label: 'Resources' },
  ];

  const minCut = graph.data?.min_cutoff ?? 1;
  const maxCut = graph.data?.max_cutoff ?? 1;

  return (
    <SgdTabLayout locus={locus} sections={sections}>
      <SgdSection
        id="overview"
        level={1}
        title={<ScHeading>{`${locusTitle(locus)} Phenotype`}</ScHeading>}
        helpLink={{ href: 'https://sites.google.com/view/yeastgenome-help/function-help/phenotypes', label: 'Phenotype Help' }}
        info={'Phenotype annotations for a gene are curated single mutant phenotypes that require an observable (e.g., "cell shape"), a qualifier (e.g., "abnormal"), a mutant type (e.g., null), strain background, and a reference. In addition, annotations are classified as classical genetics or high-throughput (e.g., large scale survey, systematic mutation set). Whenever possible, allele information and additional details are provided.'}
      >
        {overview.paragraph && (
          <dl className="key-value"><dt>Summary</dt><dd><SgdHtml html={overview.paragraph} /></dd></dl>
        )}
        {noPhenotypes && <p>No phenotypes annotated to {locus.display_name}.</p>}
        {((overview.experiment_categories?.length || 0) > 1 || (overview.strains?.length || 0) > 1) && (
          <div className="panel sgd-ph-charts">
            <GroupedBars
              title="Annotations by mutant type and experiment type"
              rows={overview.experiment_categories}
              valueLabel="annotations"
            />
            <GroupedBars
              title="Annotations in different strain backgrounds"
              rows={overview.strains}
              valueLabel="annotations"
            />
          </div>
        )}
      </SgdSection>

      <SgdSection
        id="annotations"
        title="Annotations"
        label={rows.length > 0
          ? `${pluralize(rows.length, 'entry', 'entries')} for ${pluralize(phenotypeCount, 'phenotype', 'phenotypes')}`
          : null}
        info="A phenotype is defined as an observable (e.g., apoptosis) and a qualifier (e.g., increased). There may be more than one row with the same phenotype if that phenotype was observed in separate studies or in different conditions, strains, alleles, etc."
      >
        {loading && <Loading what="phenotype annotations" />}
        <LoadError error={error} />
        {!loading && !error && (
          <SgdTable
            columns={COLUMNS}
            rows={rows}
            defaultSort={{ index: 0, dir: 'asc' }}
            emptyMessage={`No phenotype data for ${locus.display_name}`}
            downloadName={`${locus.display_name}_phenotypes`}
          />
        )}
      </SgdSection>

      {hasGraph && (
        <SgdSection
          id="network"
          title="Shared Phenotypes"
          info="This diagram displays phenotype observables (purple squares) that are shared between the given gene (yellow circle) and other genes (gray circles) based on the number of phenotype observables shared (adjustable using the slider)."
        >
          <h3>Shared Observables for {locus.display_name}</h3>
          <SgdNetwork
            graph={graph.data}
            style={PHENOTYPE_GRAPH_STYLE}
            legend={[
              { color: '#fade71', label: 'Current Locus' },
              { color: '#757575', label: 'Other Locus' },
              { color: '#C591F5', shape: 'square', label: 'Phenotype' },
            ]}
            slider={maxCut > minCut ? {
              label: 'Genes sharing at least this many observables',
              min: minCut,
              max: maxCut,
              value: Math.min(maxCut, Math.max(3, minCut)),
              selector: (c) => `node[gene_count >= ${c}], edge`,
            } : null}
          />
        </SgdSection>
      )}

      <SgdSection id="resources" title="Resources">
        <div className="panel">
          <h3>Mutant Strains</h3>
          <ResourceLinks urls={locus.urls} category="LOCUS_PHENOTYPE_RESOURCES_MUTANT_STRAINS" />
          <h3>Phenotype Resources</h3>
          <ResourceLinks urls={locus.urls} category="LOCUS_PHENOTYPE_RESOURCES_PHENOTYPE_RESOURCES" />
          <h3>Ontology</h3>
          <ResourceLinks urls={locus.urls} category="LOCUS_PHENOTYPE_RESOURCES_ONTOLOGY" />
        </div>
      </SgdSection>
    </SgdTabLayout>
  );
}

export default SgdPhenotypeTab;
