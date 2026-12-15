import React, { useMemo } from 'react';
import SgdTable, { DownloadIcon } from '../SgdTable';
import { downloadTsv, locusTitle, pluralize, referenceText } from '../sgdUtils';
import SgdNetwork from '../SgdNetwork';
import { Loading, LoadError, ScHeading, SgdSection, SgdTabLayout } from '../SgdLayout';
import { useSgdData } from '../useSgdData';
import { SgdLink, SgdReference } from '../sgdLinks';

// SGD disease_data_to_table: the object of an annotation property.
function propertyObject(p) {
  return p.bioitem || p.bioentity || p.bioconcept || null;
}

function withEntries(row) {
  return (row.properties || []).filter((p) => (p.role === 'With' || p.role === 'From') && propertyObject(p));
}

function relationshipText(row) {
  return (row.properties || [])
    .filter((p) => p.role !== 'With' && p.role !== 'From' && propertyObject(p))
    .map((p) => `${p.role} ${propertyObject(p).display_name}`)
    .join(', ');
}

// SGD omits the "with" entries for IMP evidence.
function showWith(row) {
  return withEntries(row).length > 0 && row.experiment?.display_name !== 'IMP';
}

function evidenceText(row) {
  const code = row.experiment ? row.experiment.display_name : row.do_evidence;
  if (!showWith(row)) return code || '';
  return `${code} with ${withEntries(row).map((p) => propertyObject(p).display_name).join(', ')}`;
}

function Evidence({ row }) {
  return (
    <>
      {row.experiment
        ? <SgdLink link={row.experiment.link}>{row.experiment.display_name}</SgdLink>
        : row.do_evidence}
      {showWith(row) && (
        <>
          {' with '}
          {withEntries(row).map((p, i) => {
            const obj = propertyObject(p);
            return (
              <React.Fragment key={i}>
                {i > 0 && ', '}
                {obj.link ? <SgdLink link={obj.link}>{obj.display_name}</SgdLink> : obj.display_name}
              </React.Fragment>
            );
          })}
        </>
      )}
    </>
  );
}

// Visible columns of SGD's disease tables (disease_details.js create_disease_table).
const COLUMNS = [
  {
    header: 'Disease Ontology Term',
    render: (r) => <SgdLink link={r.disease.link}>{r.disease.display_name}</SgdLink>,
    text: (r) => r.disease.display_name,
  },
  { header: 'Qualifier', text: (r) => r.qualifier || '' },
  { header: 'Evidence', render: (r) => <Evidence row={r} />, text: evidenceText },
  { header: 'Source', text: (r) => r.source?.display_name || '' },
  { header: 'Assigned On', text: (r) => r.date_created || '' },
  { header: 'Reference', render: (r) => <SgdReference reference={r.reference} />, text: (r) => referenceText(r.reference) },
];

const ALL_HEADERS = ['Gene', 'Gene Systematic Name', 'Disease Ontology Term', 'Disease Ontology Term ID', 'Qualifier',
  'Evidence', 'Method', 'Source', 'Assigned On', 'Relationships', 'Reference'];

function allRow(r) {
  return [r.locus?.display_name, r.locus?.format_name, r.disease.display_name, r.disease.disease_id, r.qualifier,
    evidenceText(r), r.annotation_type, r.source?.display_name, r.date_created, relationshipText(r),
    referenceText(r.reference)];
}

const METHODS = [
  {
    id: 'manual',
    type: 'manually curated',
    title: 'Manually Curated',
    prefix: 'mc',
    empty: 'manually curated',
    info: 'Manually curated DO annotations reflect our best understanding of disease association for this gene product. Manually curated annotations are assigned by SGD curators based on published papers when available, or by curatorial statements if necessary. Curators periodically review all manually curated Disease annotations for accuracy and completeness.',
  },
  {
    id: 'htp',
    type: 'high-throughput',
    title: 'High-throughput',
    prefix: 'htp',
    empty: 'high-throughput',
    info: 'DO annotations from high-throughput experiments are based on a variety of large scale high-throughput experiments, including genome-wide experiments. Many of these annotations are made based on DO annotations (or mappings to DO annotations) assigned by the authors, rather than SGD curators. While SGD curators read these publications and often work closely with authors to incorporate the information, each individual annotation may not necessarily be reviewed by a curator.',
  },
  {
    id: 'comp',
    type: 'computational',
    title: 'Computational',
    prefix: 'comp',
    empty: 'computational',
    info: 'Computational DO Annotations are predictions. These annotations are NOT reviewed by a curator. Currently, all computational DO annotations for S. cerevisiae are assigned by an external source (for example, the Alliance of Genome Resources).',
  },
];

// views.network.render category colours (disease_details.js).
const CATEGORY_COLORS = {
  'Yeast Gene': '#1f77b4',
  'Human Gene': '#17becf',
  Disease: '#D95F02',
};

/**
 * SGD's disease graph has bare nodes with numeric ids and the focus gene's
 * category set to its own name. Cytoscape needs string ids.
 */
function normalizeDiseaseGraph(graph) {
  if (!graph) return null;
  return {
    nodes: (graph.nodes || []).map((n) => ({ ...n, id: String(n.id) })),
    edges: (graph.edges || []).map((e) => ({ ...e, source: String(e.source), target: String(e.target) })),
  };
}

function SgdDiseaseTab({ locus }) {
  const { data, loading, error } = useSgdData(locus.sgdid, 'disease_details');
  const graphState = useSgdData(locus.sgdid, 'disease_graph');
  const rows = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const graph = useMemo(() => normalizeDiseaseGraph(graphState.data), [graphState.data]);
  const hasGraph = graph?.nodes?.length > 1;
  const overview = locus.disease_overview || {};

  const graphStyle = useMemo(() => [
    ...Object.entries(CATEGORY_COLORS).map(([category, color]) => ({
      selector: `node[category = "${category}"]`,
      style: { 'background-color': color },
    })),
    {
      // The current gene is the node whose category is its own name.
      selector: `node[category = "${locus.display_name.replace(/"/g, '\\"')}"]`,
      style: { 'background-color': 'black' },
    },
  ], [locus.display_name]);

  const sections = [
    { id: 'overview', label: 'Disease Overview' },
    { id: 'manual', label: 'Manually Curated' },
    { id: 'htp', label: 'High-throughput' },
    { id: 'comp', label: 'Computational' },
    hasGraph && { id: 'network', label: 'Shared Annotations' },
  ];

  return (
    <SgdTabLayout locus={locus} sections={sections}>
      <SgdSection
        id="overview"
        level={1}
        title={<ScHeading>{`${locusTitle(locus)} Disease`}</ScHeading>}
        helpLink={{ href: 'https://sites.google.com/view/yeastgenome-help/function-help/disease-ontology-do', label: 'Disease Help' }}
        info="Disease Annotations consist of three mandatory components: a gene product, a term from the Disease Ontology (DO) controlled vocabulary and an evidence code. SGD provides manually curated DO Annotations derived from the literature."
      >
        {overview.paragraph && (
          <dl className="key-value"><dt>Summary</dt><dd>{overview.paragraph}</dd></dl>
        )}
        {overview.do_slim?.length > 0 && (
          <dl className="key-value">
            <dt>DO Slim Terms</dt>
            <dd>
              <ul className="sgd-inline-list">
                {overview.do_slim.map((s) => <li key={s.link}><SgdLink link={s.link}>{s.display_name}</SgdLink></li>)}
              </ul>
            </dd>
          </dl>
        )}
        {rows.length > 0 && (
          <ul className="button-group radius">
            <li>
              <button
                type="button"
                className="small button secondary"
                onClick={() => downloadTsv(`${locus.display_name}_disease_annotations`, ALL_HEADERS, rows.map(allRow))}
              >
                <DownloadIcon /> Download All Annotations (.txt)
              </button>
            </li>
          </ul>
        )}
      </SgdSection>

      {loading && <Loading what="disease annotations" />}
      <LoadError error={error} />
      {!loading && METHODS.map((m) => {
        const methodRows = rows.filter((r) => r.annotation_type === m.type);
        const terms = new Set(methodRows.map((r) => r.disease.id)).size;
        return (
          <SgdSection
            key={m.id}
            id={m.id}
            title={m.title}
            info={m.info}
            label={methodRows.length > 0
              ? `${pluralize(methodRows.length, 'entry', 'entries')} for ${pluralize(terms, 'Disease Ontology term', 'Disease Ontology terms')}`
              : null}
          >
            {methodRows.length === 0 ? (
              <p>There are no {m.empty} annotations for {locus.display_name}.</p>
            ) : (
              <div className="spaced-container">
                <SgdTable
                  columns={COLUMNS}
                  rows={methodRows}
                  defaultSort={{ index: 0, dir: 'asc' }}
                  emptyMessage={`No ${m.empty} terms for ${locus.display_name}`}
                  downloadName={`${locus.display_name}_${m.prefix}_disease`}
                />
              </div>
            )}
          </SgdSection>
        );
      })}

      {hasGraph && (
        <SgdSection
          id="network"
          title="Shared Annotations"
          info="This diagram displays manually curated and high-throughput DO terms (orange circles) that are shared between the given gene (black circle), other yeast genes (dark blue circles), and human genes (light blue circles)."
        >
          <SgdNetwork
            graph={graph}
            style={graphStyle}
            legend={[
              { color: 'black', label: locus.display_name },
              { color: CATEGORY_COLORS['Yeast Gene'], label: 'Yeast Gene' },
              { color: CATEGORY_COLORS['Human Gene'], label: 'Human Gene' },
              { color: CATEGORY_COLORS.Disease, label: 'Disease' },
            ]}
          />
        </SgdSection>
      )}
    </SgdTabLayout>
  );
}

export default SgdDiseaseTab;
