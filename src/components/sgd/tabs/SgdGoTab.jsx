import React, { useEffect, useMemo, useState } from 'react';
import SgdTable, { DownloadIcon } from '../SgdTable';
import { downloadTsv, locusTitle, pluralize, referenceText } from '../sgdUtils';
import SgdNetwork from '../SgdNetwork';
import { Loading, LoadError, ScHeading, SgdSection, SgdTabLayout } from '../SgdLayout';
import { useSgdData } from '../useSgdData';
import { SgdHtml, SgdLink, SgdReference } from '../sgdLinks';

const ASPECTS = [
  ['bp', 'biological process', 'Biological Process'],
  ['mf', 'molecular function', 'Molecular Function'],
  ['cc', 'cellular component', 'Cellular Component'],
];

const METHODS = [
  ['manual', 'manually curated', 'Manually Curated', 'mc'],
  ['htp', 'high-throughput', 'High-throughput', 'htp'],
  ['comp', 'computational', 'Computational', 'comp'],
];

// SGD go_data_to_table: the property object of an annotation property.
function propertyObject(p) {
  return p.bioitem || p.bioentity || p.bioconcept || null;
}

function withEntries(row) {
  return (row.properties || []).filter((p) => p.role === 'With' || p.role === 'From');
}

function extensionEntries(row) {
  return (row.properties || []).filter((p) => p.role !== 'With' && p.role !== 'From' && propertyObject(p));
}

function evidenceText(row) {
  const code = row.experiment ? row.experiment.display_name : row.go_evidence;
  const withs = withEntries(row).map((p) => propertyObject(p)?.display_name).filter(Boolean);
  return withs.length ? `${code} with ${withs.join(', ')}` : code || '';
}

function extensionText(row) {
  return extensionEntries(row).map((p) => `${p.role} ${propertyObject(p).display_name}`).join(', ');
}

function Evidence({ row }) {
  const withs = withEntries(row);
  return (
    <>
      {row.experiment
        ? <SgdLink link={row.experiment.link}>{row.experiment.display_name}</SgdLink>
        : row.go_evidence}
      {withs.length > 0 && (
        <>
          {' with '}
          {withs.map((p, i) => {
            const obj = propertyObject(p);
            return (
              <React.Fragment key={i}>
                {i > 0 && ', '}
                {obj?.link ? <SgdLink link={obj.link}>{obj.display_name}</SgdLink> : obj?.display_name}
              </React.Fragment>
            );
          })}
        </>
      )}
    </>
  );
}

function Extension({ row }) {
  const entries = extensionEntries(row);
  return (
    <>
      {entries.map((p, i) => {
        const obj = propertyObject(p);
        return (
          <React.Fragment key={i}>
            {i > 0 && ', '}
            {p.role}{' '}
            {obj.link ? <SgdLink link={obj.link}>{obj.display_name}</SgdLink> : obj.display_name}
          </React.Fragment>
        );
      })}
    </>
  );
}

// Visible columns of SGD's GO tables (go_details.js create_go_table).
const GO_COLUMNS = [
  { header: 'Qualifier', text: (r) => r.qualifier || '' },
  {
    header: 'Gene Ontology Term',
    render: (r) => <SgdLink link={r.go.link}>{r.go.display_name}</SgdLink>,
    text: (r) => r.go.display_name,
  },
  { header: 'Annotation Extension', render: (r) => <Extension row={r} />, text: extensionText },
  { header: 'Evidence', render: (r) => <Evidence row={r} />, text: evidenceText },
  { header: 'Source', text: (r) => r.source?.display_name || '' },
  { header: 'Assigned On', text: (r) => r.date_created || '' },
  { header: 'Reference', render: (r) => <SgdReference reference={r.reference} />, text: (r) => referenceText(r.reference) },
];

// Columns of SGD's "Download All Annotations" file.
const ALL_HEADERS = ['Gene', 'Gene Systematic Name', 'Qualifier', 'Gene Ontology Term ID', 'Gene Ontology Term',
  'Aspect', 'Annotation Extension', 'Evidence', 'Method', 'Source', 'Assigned On', 'Reference'];

function allRow(r) {
  return [r.locus?.display_name, r.locus?.format_name, r.qualifier, r.go.go_id, r.go.display_name, r.go.go_aspect,
    extensionText(r), evidenceText(r), r.annotation_type, r.source?.display_name, r.date_created,
    referenceText(r.reference)];
}

function GoMethodSection({ locus, data, method }) {
  const [key, annotationType, title, prefix] = method;
  const rows = data.filter((r) => r.annotation_type === annotationType);
  return (
    <SgdSection id={key} title={title} info={METHOD_INFO[key]}>
      {rows.length === 0 && (
        <p>There are no {title.toLowerCase()} annotations for {locus.display_name}.</p>
      )}
      {ASPECTS.map(([aspectKey, aspect, aspectTitle]) => {
        const aspectRows = rows.filter((r) => r.go.go_aspect === aspect);
        if (aspectRows.length === 0) return null;
        const terms = new Set(aspectRows.map((r) => r.go.id)).size;
        return (
          <div className="spaced-container" key={aspectKey}>
            <h3>
              {aspectTitle}{' '}
              <span className="round secondary label">
                {pluralize(aspectRows.length, 'entry', 'entries')} for {pluralize(terms, 'Gene Ontology term', 'Gene Ontology terms')}
              </span>
            </h3>
            <SgdTable
              columns={GO_COLUMNS}
              rows={aspectRows}
              defaultSort={{ index: 1, dir: 'asc' }}
              downloadName={`${locus.display_name}_${prefix}_${aspectKey}_go`}
            />
          </div>
        );
      })}
    </SgdSection>
  );
}

const METHOD_INFO = {
  manual: 'Manually curated GO annotations reflect our best understanding of the basic molecular function, biological process, and cellular component for this gene product. Manually curated annotations are assigned by SGD curators based on published papers when available, or by curatorial statements if necessary.',
  htp: 'GO annotations from high-throughput experiments are based on a variety of large scale high-throughput experiments, including genome-wide experiments. Many of these annotations are made based on GO annotations (or mappings) assigned by the authors, rather than SGD curators.',
  comp: 'Computational GO Annotations are predictions. These annotations are NOT reviewed by a curator. Computational GO annotations for S. cerevisiae are assigned by external sources such as the GOA project of the EBI.',
};

const GO_GRAPH_STYLE = [
  {
    selector: "node[type='GO']",
    style: {
      shape: 'rectangle',
      'text-outline-color': '#fff',
      'text-outline-width': 4,
      color: '#888',
      'background-color': '#7FBF7B',
    },
  },
];

let gocamScriptPromise = null;
function loadGocamViewer() {
  if (!gocamScriptPromise) {
    gocamScriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.type = 'module';
      s.src = 'https://unpkg.com/@geneontology/web-components@1';
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  return gocamScriptPromise;
}

/** GO shared-annotation network (SGD go_details.js / go_network.jinja2). */
export function GoSharedNetwork({ graph }) {
  const minCut = graph?.min_cutoff ?? 1;
  const maxCut = graph?.max_cutoff ?? 1;
  return (
    <SgdNetwork
      graph={graph}
      style={GO_GRAPH_STYLE}
      legend={[
        { color: '#fade71', label: 'Current Locus' },
        { color: '#757575', label: 'Other Locus' },
        { color: '#6CB665', shape: 'square', label: 'GO Term' },
      ]}
      slider={maxCut > minCut ? {
        label: 'Genes sharing at least this many GO terms',
        min: minCut,
        max: maxCut,
        value: Math.min(maxCut, Math.max(3, minCut) + 1),
        selector: (c) => `node[gene_count >= ${c}], edge`,
      } : null}
    />
  );
}

export function GoCams({ models }) {
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => { loadGocamViewer().then(() => setReady(true)).catch(() => setReady(false)); }, []);
  const model = models[index];
  return (
    <>
      {models.length > 1 && (
        <div style={{ marginBottom: 10 }}>
          <label><strong>Available GO-CAMs: </strong>
            <select value={index} onChange={(e) => setIndex(Number(e.target.value))} style={{ maxWidth: '100%' }}>
              {models.map((m, i) => <option key={m.model_id} value={i}>{m.title}</option>)}
            </select>
          </label>
        </div>
      )}
      <div className="panel">
        {ready
          ? <go-gocam-viewer key={model.model_id} gocam-id={model.model_id} show-legend="true" style={{ display: 'block', width: '100%' }} />
          : <p className="sgd-loading">Loading GO-CAM viewer…</p>}
      </div>
      <a href={model.gocam_url} target="_blank" rel="noopener noreferrer">View GO-CAM at Gene Ontology &#x2197;</a>
    </>
  );
}

function SgdGoTab({ locus }) {
  const { data, loading, error } = useSgdData(locus.sgdid, 'go_details');
  const graph = useSgdData(locus.sgdid, 'go_graph');
  const gocams = useSgdData(locus.sgdid, 'go_cams');
  const go = locus.go_overview || {};
  const annotations = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const hasGraph = graph.data?.nodes?.length > 1;
  const hasGocams = Array.isArray(gocams.data) && gocams.data.length > 0;

  const sections = [
    { id: 'overview', label: 'Gene Ontology Overview' },
    { id: 'manual', label: 'Manually Curated' },
    { id: 'htp', label: 'High-throughput' },
    { id: 'comp', label: 'Computational' },
    hasGraph && { id: 'network', label: 'Shared Annotations' },
    hasGocams && { id: 'gocams', label: 'GO-CAMs' },
  ];

  const slims = (go.go_slim_grouped || go.go_slim || [])
    .filter((s) => !['molecular_function', 'cellular_component', 'biological_process'].includes(s.format_name));
  const uniqueSlims = [...new Map(slims.map((s) => [s.link, s])).values()];

  return (
    <SgdTabLayout locus={locus} sections={sections}>
      <SgdSection
        id="overview"
        level={1}
        title={<ScHeading>{`${locusTitle(locus)} Gene Ontology`}</ScHeading>}
        helpLink={{ href: 'https://sites.google.com/view/yeastgenome-help/function-help/gene-ontology-go', label: 'Gene Ontology Help' }}
        info="GO Annotations consist of four mandatory components: a gene product, a term from one of the three Gene Ontology (GO) controlled vocabularies (Molecular Function, Biological Process, and Cellular Component), a reference, and an evidence code. SGD has manually curated and high-throughput GO Annotations, both derived from the literature, as well as computational, or predicted, annotations."
      >
        {go.paragraph && (
          <dl className="key-value"><dt>Summary</dt><dd><SgdHtml html={go.paragraph} /></dd></dl>
        )}
        {uniqueSlims.length > 0 && (
          <dl className="key-value">
            <dt>GO Slim Terms</dt>
            <dd>
              <ul className="sgd-inline-list">
                {uniqueSlims.map((s) => <li key={s.link}><SgdLink link={s.link}>{s.display_name}</SgdLink></li>)}
              </ul>
            </dd>
          </dl>
        )}
        {annotations.length > 0 && (
          <ul className="button-group radius">
            <li>
              <button
                type="button"
                className="small button secondary"
                onClick={() => downloadTsv(`${locus.display_name}_go_annotations`, ALL_HEADERS, annotations.map(allRow))}
              >
                <DownloadIcon /> Download All Annotations (.txt)
              </button>
            </li>
          </ul>
        )}
      </SgdSection>

      {loading && <Loading what="GO annotations" />}
      <LoadError error={error} />
      {!loading && METHODS.map((m) => <GoMethodSection key={m[0]} locus={locus} data={annotations} method={m} />)}

      {hasGraph && (
        <SgdSection
          id="network"
          title="Shared Annotations"
          info="This diagram displays manually curated and high-throughput GO terms (green squares) that are shared between the given gene (yellow circle) and other genes (gray circles) based on the number of GO terms shared (adjustable using the slider)."
        >
          <GoSharedNetwork graph={graph.data} />
        </SgdSection>
      )}

      {hasGocams && (
        <SgdSection
          id="gocams"
          title="Gene Ontology Causal Activity Models (GO-CAMs)"
          info="GO-CAMs are manually curated pathway models that illustrate how molecular activities of multiple gene products connect through causal relationships to carry out biological processes."
        >
          <GoCams models={gocams.data} />
        </SgdSection>
      )}
    </SgdTabLayout>
  );
}

export default SgdGoTab;
