import React, { useMemo, useState } from 'react';
import SgdTable, { DownloadIcon } from '../SgdTable';
import SgdNetwork from '../SgdNetwork';
import { downloadTsv, locusTitle, pluralize, referenceText } from '../sgdUtils';
import { InfoDropdown, Loading, LoadError, ScHeading, SgdSection, SgdTabLayout } from '../SgdLayout';
import { useSgdData } from '../useSgdData';
import { SgdHtml, SgdLink, SgdReference } from '../sgdLinks';
import InteractionVenn from './SgdInteractionVenn';
import './SgdInteractionTab.css';

// Rows as SGD builds them (evidence.js physical_/genetic_interaction_data_to_table):
// the interactor is whichever locus is not the page's gene, and Bait/Hit is
// expressed from the interactor's point of view.
function orient(evidence, locusId) {
  const focusIsFirst = evidence.locus1.id === locusId;
  const hitBait = evidence.bait_hit === 'Hit-Bait';
  return {
    interactor: focusIsFirst ? evidence.locus2 : evidence.locus1,
    action: focusIsFirst === hitBait ? 'Hit' : 'Bait',
  };
}

function buildPhysicalRows(data, locusId) {
  return data
    .filter((e) => e.interaction_type === 'Physical')
    .map((e) => ({ ...orient(e, locusId), evidence: e }));
}

function buildGeneticRows(data, locusId) {
  const rows = [];
  data.filter((e) => e.interaction_type === 'Genetic').forEach((e) => {
    const base = { ...orient(e, locusId), evidence: e };
    const alleles = e.alleles || [];
    if (alleles.length === 0) {
      rows.push({ ...base, alleles: [], score: '', pvalue: '' });
    } else {
      alleles.forEach((a) => {
        rows.push({
          ...base,
          alleles: [a.allele1_name, a.allele2_name].filter(Boolean),
          score: a.sga_score ?? '',
          pvalue: a.pvalue ?? '',
        });
      });
    }
  });
  return rows;
}

function NoteIcon({ note }) {
  if (!note) return null;
  return <InfoDropdown>{note}</InfoDropdown>;
}

function Assay({ experiment }) {
  if (!experiment) return null;
  return experiment.link
    ? <SgdLink link={experiment.link}>{experiment.display_name}</SgdLink>
    : experiment.display_name;
}

const interactorColumn = {
  header: 'Interactor',
  render: (r) => <SgdLink link={r.interactor.link}>{r.interactor.display_name}</SgdLink>,
  text: (r) => r.interactor.display_name,
};

const noteColumn = {
  header: '',
  render: (r) => <NoteIcon note={r.evidence.note} />,
  text: (r) => r.evidence.note || '',
  sortValue: (r) => (r.evidence.note ? 0 : 1),
  width: '24px',
};

const assayColumn = {
  header: 'Assay',
  render: (r) => <Assay experiment={r.evidence.experiment} />,
  text: (r) => r.evidence.experiment?.display_name || '',
};

const referenceColumn = {
  header: 'Reference',
  render: (r) => <SgdReference reference={r.evidence.reference} />,
  text: (r) => referenceText(r.evidence.reference),
};

// Visible columns of SGD's physical_interaction_table.
const PHYSICAL_COLUMNS = [
  noteColumn,
  interactorColumn,
  assayColumn,
  { header: 'Annotation', text: (r) => r.evidence.annotation_type || '' },
  { header: 'Action', text: (r) => r.action },
  { header: 'Modification', text: (r) => r.evidence.modification || '' },
  referenceColumn,
];

// Visible columns of SGD's genetic_interaction_table.
const GENETIC_COLUMNS = [
  noteColumn,
  interactorColumn,
  {
    header: 'Allele',
    render: (r) => r.alleles.map((name, i) => (
      <React.Fragment key={name}>
        {i > 0 && ', '}
        <SgdLink link={`/allele/${name}`}>{name}</SgdLink>
      </React.Fragment>
    )),
    text: (r) => r.alleles.join(', '),
  },
  assayColumn,
  { header: 'Annotation', text: (r) => r.evidence.annotation_type || '' },
  { header: 'Action', text: (r) => r.action },
  {
    header: 'Phenotype',
    render: (r) => (r.evidence.phenotype ? (
      <>
        <SgdLink link={r.evidence.phenotype.link}>{r.evidence.phenotype.display_name}</SgdLink>
        <br /><strong>Mutant Type:</strong> {r.evidence.mutant_type}
      </>
    ) : null),
    text: (r) => (r.evidence.phenotype
      ? `${r.evidence.phenotype.display_name} Mutant Type: ${r.evidence.mutant_type}` : ''),
  },
  {
    header: 'SGA score',
    text: (r) => String(r.score),
    sortValue: (r) => (r.score === '' ? null : Number(r.score)),
  },
  {
    header: 'P-value',
    text: (r) => String(r.pvalue),
    sortValue: (r) => (r.pvalue === '' ? null : Number(r.pvalue)),
  },
  referenceColumn,
];

// Download files carry the hidden columns too (systematic names, source, note).
function physicalDownloadRow(r) {
  return [r.interactor.display_name, r.interactor.format_name, r.evidence.experiment?.display_name,
    r.evidence.annotation_type, r.action, r.evidence.modification, r.evidence.source?.display_name,
    referenceText(r.evidence.reference), r.evidence.note];
}
const PHYSICAL_DOWNLOAD_HEADERS = ['Interactor', 'Interactor Systematic Name', 'Assay', 'Annotation', 'Action',
  'Modification', 'Source', 'Reference', 'Note'];

function geneticDownloadRow(r) {
  return [r.interactor.display_name, r.interactor.format_name, r.alleles.join(', '),
    r.evidence.experiment?.display_name, r.evidence.annotation_type, r.action,
    r.evidence.phenotype ? `${r.evidence.phenotype.display_name} Mutant Type: ${r.evidence.mutant_type}` : '',
    r.score, r.pvalue, r.evidence.source?.display_name, referenceText(r.evidence.reference), r.evidence.note];
}
const GENETIC_DOWNLOAD_HEADERS = ['Interactor', 'Interactor Systematic Name', 'Allele', 'Assay', 'Annotation',
  'Action', 'Phenotype', 'SGA score', 'P-value', 'Source', 'Reference', 'Note'];

function DownloadButton({ onClick }) {
  return (
    <ul className="button-group radius sgd-table-buttons">
      <li>
        <button type="button" className="small button secondary" onClick={onClick}>
          <DownloadIcon /> Download (.txt)
        </button>
      </li>
    </ul>
  );
}

const TABLE_INFO = 'An interaction is defined as an experimentally observed physical or genetic interaction between two genes. There may be more than one row listed for the same interactor if the interaction between it and the given gene was observed in separate studies. All interactions listed in SGD are curated by BioGRID.';

function InteractionTableSection({ id, title, rows, columns, locus, downloadHeaders, downloadRow, fileSuffix }) {
  const geneCount = useMemo(() => new Set(rows.map((r) => r.interactor.id)).size, [rows]);
  return (
    <SgdSection id={id} title={title} info={TABLE_INFO}>
      <div className="spaced-container">
        <h3>
          {title}{' '}
          <span className="round secondary label">
            {pluralize(rows.length, 'entry', 'entries')} for {pluralize(geneCount, 'gene', 'genes')}
          </span>
        </h3>
        <SgdTable
          columns={columns}
          rows={rows}
          defaultSort={{ index: 1, dir: 'asc' }}
          emptyMessage={`No ${title.split(' ')[0].toLowerCase()} interaction data for ${locus.display_name}`}
        />
        {rows.length > 0 && (
          <DownloadButton
            onClick={() => downloadTsv(`${locus.display_name}_${fileSuffix}`, downloadHeaders, rows.map(downloadRow))}
          />
        )}
      </div>
    </SgdSection>
  );
}

// SGD interaction_details.js graph_style: purple physical, green genetic edges.
const INTERACTION_GRAPH_STYLE = [
  { selector: 'edge', style: { width: 2, opacity: 1, 'curve-style': 'bezier' } },
  { selector: "edge[class_type = 'GENETIC']", style: { 'line-color': '#7FBF7B' } },
  { selector: "edge[class_type = 'PHYSICAL']", style: { 'line-color': '#AF8DC3' } },
];

const TYPE_FILTERS = {
  all: {
    label: 'All',
    maxKey: 'max_evidence_cutoff',
    selector: (c) => `node[evidence >= ${c}], node[sub_type = 'FOCUS'], edge[evidence >= ${c}]`,
  },
  physical: {
    label: 'Physical',
    maxKey: 'max_phys_cutoff',
    selector: (c) => `node[physical >= ${c}], node[sub_type = 'FOCUS'], edge[class_type = 'PHYSICAL'][evidence >= ${c}]`,
  },
  genetic: {
    label: 'Genetic',
    maxKey: 'max_gen_cutoff',
    selector: (c) => `node[genetic >= ${c}], node[sub_type = 'FOCUS'], edge[class_type = 'GENETIC'][evidence >= ${c}]`,
  },
};

function InteractionNetwork({ graph }) {
  const [type, setType] = useState('all');
  const filter = TYPE_FILTERS[type];
  const min = graph.min_evidence_cutoff ?? 1;
  const max = Math.max(min, graph[filter.maxKey] ?? min);
  // SGD's slider starts at max(3, min), clamped to the range.
  const start = Math.min(max, Math.max(3, min));

  const controls = (
    <div className="sgd-network-filter">
      <strong>Filter Interaction by Type</strong>
      {Object.entries(TYPE_FILTERS).map(([key, f]) => (
        <label key={key}>
          <input type="radio" name="interaction-type" checked={type === key} onChange={() => setType(key)} />
          {f.label}
        </label>
      ))}
    </div>
  );

  return (
    // Remount on type change so the slider takes the type's own maximum (SGD update_new_max).
    <SgdNetwork
      key={type}
      graph={graph}
      style={INTERACTION_GRAPH_STYLE}
      controls={controls}
      legend={[
        { color: '#fade71', label: 'Current Locus' },
        { color: '#757575', label: 'Other Locus' },
        { color: '#AF8DC3', shape: 'square', label: 'Physical Interaction' },
        { color: '#7FBF7B', shape: 'square', label: 'Genetic Interaction' },
      ]}
      slider={{
        label: 'Filter Interactions by # of Experiments',
        min,
        max: max > min ? max : min + 1,
        value: start,
        selector: filter.selector,
      }}
    />
  );
}

function SgdInteractionTab({ locus }) {
  const { data, loading, error } = useSgdData(locus.sgdid, 'interaction_details');
  const graph = useSgdData(locus.sgdid, 'interaction_graph');
  const overview = locus.interaction_overview || {};
  const urls = (locus.urls || []).filter((u) => u.category === 'LOCUS_INTERACTION');

  const physicalRows = useMemo(
    () => (Array.isArray(data) ? buildPhysicalRows(data, locus.id) : []), [data, locus.id]
  );
  const geneticRows = useMemo(
    () => (Array.isArray(data) ? buildGeneticRows(data, locus.id) : []), [data, locus.id]
  );
  const hasGraph = graph.data?.nodes?.length > 1;

  const sections = [
    { id: 'overview', label: 'Interactions Overview' },
    { id: 'genetic', label: 'Genetic Interactions' },
    { id: 'physical', label: 'Physical Interactions' },
    hasGraph && { id: 'network', label: 'Interaction Network' },
    urls.length > 0 && { id: 'resources', label: 'Resources' },
  ];

  return (
    <SgdTabLayout locus={locus} sections={sections}>
      <SgdSection
        id="overview"
        level={1}
        title={<ScHeading>{`${locusTitle(locus)} Interactions`}</ScHeading>}
        helpLink={{ href: 'https://sites.google.com/view/yeastgenome-help/function-help/interactions', label: 'Interaction Help' }}
        info="Interaction annotations are curated by BioGRID and include physical or genetic interactions observed between at least two genes. An interaction annotation is composed of the interaction type, name of the interactor, assay type (e.g., Two-Hybrid), annotation type (e.g., manual or high-throughput), and a reference. Experimental details, phenotype, modification, and multiple mutant information are included when available."
      >
        {overview.paragraph && (
          <dl className="key-value"><dt>Summary</dt><dd><SgdHtml html={overview.paragraph} /></dd></dl>
        )}
        <p>
          Source: All physical and genetic interaction annotations listed in SGD are curated by{' '}
          <a href="https://thebiogrid.org" target="_blank" rel="noopener noreferrer">BioGRID</a>.
        </p>
        <div className="panel">
          <InteractionVenn overview={overview} />
        </div>
      </SgdSection>

      {loading && <Loading what="interaction data" />}
      <LoadError error={error} />
      {!loading && (
        <>
          <InteractionTableSection
            id="genetic"
            title="Genetic Interactions"
            rows={geneticRows}
            columns={GENETIC_COLUMNS}
            locus={locus}
            downloadHeaders={GENETIC_DOWNLOAD_HEADERS}
            downloadRow={geneticDownloadRow}
            fileSuffix="genetic_interactions"
          />
          <InteractionTableSection
            id="physical"
            title="Physical Interactions"
            rows={physicalRows}
            columns={PHYSICAL_COLUMNS}
            locus={locus}
            downloadHeaders={PHYSICAL_DOWNLOAD_HEADERS}
            downloadRow={physicalDownloadRow}
            fileSuffix="physical_interactions"
          />
        </>
      )}

      {hasGraph && (
        <SgdSection
          id="network"
          title="Interaction Network"
          info="This diagram displays physical (purple lines) and genetic (green lines) interactions between the given gene (yellow circle) and its interactors (gray circles) based on the number of experiments supporting each interaction (adjustable using the slider at the bottom). Interactions between the interactors for a given gene are also shown."
        >
          <InteractionNetwork graph={graph.data} />
        </SgdSection>
      )}

      {urls.length > 0 && (
        <SgdSection id="resources" title="Resources">
          <p className="panel">
            {urls.map((u, i) => (
              <React.Fragment key={`${u.link}-${i}`}>
                {i > 0 && ' | '}
                <SgdLink link={u.link}>{u.display_name}</SgdLink>
              </React.Fragment>
            ))}
          </p>
        </SgdSection>
      )}
    </SgdTabLayout>
  );
}

export default SgdInteractionTab;
