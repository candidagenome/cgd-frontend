import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { DownloadIcon } from '../SgdTable';
import { downloadTsv, locusTitle, pluralize, SC_LOCUS_BASE } from '../sgdUtils';
import SgdNetwork from '../SgdNetwork';
import { Loading, LoadError, ScHeading, SgdSection, SgdTabLayout } from '../SgdLayout';
import { useSgdData } from '../useSgdData';
import { SgdLink } from '../sgdLinks';
import './SgdLiteratureTab.css';

const PAGE_SIZE = 25;

// Sections in SGD's order (templates/literature_details.jinja2). key is the
// literature_details / literature_overview key; id is the section anchor.
const LIT_SECTIONS = [
  {
    key: 'primary', id: 'primary', title: 'Primary Literature', nav: 'Primary Literature',
    empty: 'No primary literature curated.',
    info: 'Literature that either focuses on the gene or contains information about function, biological role, cellular location, phenotype, regulation, structure, or disease homologs in other species for the gene or gene product.',
  },
  // The "Related Literature" network section sits here in SGD's layout.
  {
    key: 'additional', id: 'additional', title: 'Additional Literature', nav: 'Additional Literature',
    empty: 'No additional literature curated.',
    info: "Papers that show experimental evidence for the gene or describe homologs in other species, but for which the gene is not the paper's principal focus.",
  },
  { key: 'review', id: 'reviews', title: 'Reviews', nav: 'Reviews', empty: 'No reviews curated.' },
  {
    key: 'go', id: 'go', title: 'Gene Ontology Literature', nav: 'Gene Ontology Literature',
    empty: 'No gene ontology literature curated.',
    info: 'Paper(s) associated with one or more GO (Gene Ontology) terms in SGD for the specified gene.',
  },
  {
    key: 'phenotype', id: 'phenotype', title: 'Phenotype Literature', nav: 'Phenotype Literature',
    empty: 'No phenotype literature curated.',
    info: 'Paper(s) associated with one or more pieces of classical phenotype evidence in SGD for the specified gene.',
  },
  {
    key: 'disease', id: 'disease', title: 'Disease Literature', nav: 'Disease Literature',
    empty: 'No disease literature curated.',
    info: 'Paper(s) associated with one or more pieces of disease evidence in SGD, as found on the Disease page.',
  },
  {
    key: 'interaction', id: 'interaction', title: 'Interaction Literature', nav: 'Interaction Literature',
    empty: 'No interaction literature curated.',
    info: 'Paper(s) associated with evidence supporting a physical or genetic interaction between the specified gene and another gene in SGD. Currently, all interaction evidence is obtained from BioGRID.',
  },
  {
    key: 'regulation', id: 'regulation', title: 'Regulation Literature', nav: 'Regulation Literature',
    empty: 'No regulation literature curated.',
    info: 'Paper(s) associated with one or more pieces of regulation evidence in SGD, as found on the Regulation page.',
  },
  {
    key: 'ptm', id: 'ptm', title: 'Post-translational Modifications Literature',
    nav: 'Post-translational Modifications Literature',
    empty: 'No post-translational modifications literature curated.',
    info: 'Paper(s) associated with one or more pieces of post-translational modifications evidence in SGD.',
  },
  {
    key: 'funComplement', id: 'funComplement', title: 'Functional Complementation Annotations Literature',
    nav: 'Functional Complementation Annotations Literature',
    empty: 'No functional complementation annotations literature curated.',
    info: 'Paper(s) associated with one or more pieces of functional complementation annotations evidence in SGD.',
  },
  {
    key: 'htp', id: 'htp', title: 'High-Throughput Literature', nav: 'High-Throughput Literature',
    empty: 'No high-throughput literature curated.',
    info: 'Paper(s) associated with one or more pieces of high-throughput evidence in SGD for the specified gene.',
  },
];

const LITERATURE_GRAPH_STYLE = [
  {
    selector: 'node',
    style: {
      'text-outline-width': 3,
      width: 10,
      height: 10,
      'background-color': '#D0A9F5',
      'text-outline-color': '#fff',
      color: '#888',
    },
  },
  { selector: 'edge', style: { width: 2 } },
  {
    selector: "node[sub_type='FOCUS']",
    style: { width: 30, height: 30, 'background-color': '#fade71', 'text-outline-color': '#fff', color: '#888' },
  },
  {
    selector: "node[type='REFERENCE']",
    style: { shape: 'ellipse', 'text-outline-color': '#888', color: '#fff', width: 100, height: 30 },
  },
];

// The citation text after "Author (Year)" (SGD local.js set_up_references).
function citationTail(reference) {
  const citation = reference.citation || '';
  return citation.substring(citation.indexOf(')') + 1).trim();
}

/** One SGD literature list entry: citation, PMID and the "sgd-ref-links" row. */
function ReferenceItem({ reference }) {
  const urls = [...(reference.urls || [])].sort((a, b) => a.display_name.localeCompare(b.display_name));
  return (
    <li>
      <SgdLink link={reference.link}>{reference.display_name}</SgdLink>{' '}
      <span>{citationTail(reference)} </span>
      {reference.pubmed_id != null && <small>PMID:{reference.pubmed_id}</small>}
      <ul className="sgd-ref-links">
        <li><SgdLink link={reference.link}>SGD Paper</SgdLink></li>
        {urls.map((u) => (
          <li key={u.link}><SgdLink link={u.link}>{u.display_name}</SgdLink></li>
        ))}
      </ul>
    </li>
  );
}

function downloadReferences(filename, references) {
  downloadTsv(
    filename,
    ['Reference', 'Citation', 'PubMed ID', 'SGD Paper'],
    references.map((r) => [r.display_name, r.citation, r.pubmed_id ?? '',
      r.link ? `https://www.yeastgenome.org${r.link}` : '']),
  );
}

/**
 * SGD reference_list.jinja2: a download button and the citation list. Long
 * lists (hundreds of papers for well-studied genes) are shown a page at a time.
 */
export function ReferenceList({ references, emptyMessage, downloadName }) {
  const [shown, setShown] = useState(PAGE_SIZE);
  if (!references || references.length === 0) return <p>{emptyMessage}</p>;
  const visible = references.slice(0, shown);
  return (
    <div>
      <ul className="button-group radius">
        <li>
          <button type="button" className="small button secondary" onClick={() => downloadReferences(downloadName, references)}>
            <DownloadIcon /> Download References (.txt)
          </button>
        </li>
      </ul>
      <ul className="literature-list">
        {visible.map((r) => <ReferenceItem key={r.id} reference={r} />)}
      </ul>
      {references.length > shown && (
        <p className="sgd-lit-more">
          Showing {shown} of {references.length} references.{' '}
          <button type="button" className="small button secondary" onClick={() => setShown(shown + 100)}>
            Show {Math.min(100, references.length - shown)} more
          </button>{' '}
          <button type="button" className="small button secondary" onClick={() => setShown(references.length)}>
            Show all
          </button>
        </p>
      )}
    </div>
  );
}

function SgdLiteratureTab({ locus }) {
  const { data, loading, error } = useSgdData(locus.sgdid, 'literature_details');
  const graph = useSgdData(locus.sgdid, 'literature_graph');
  const overview = locus.literature_overview || {};
  const hasGraph = graph.data?.nodes?.length > 1;
  const aliases = (locus.aliases || []).filter((a) => a.category === 'Alias');
  const mapping = locus.reference_mapping || {};

  // SGD shows a literature section only when the overview count is non-zero.
  const visibleSections = LIT_SECTIONS.filter((s) => (overview[`${s.key}_count`] || 0) > 0);
  const [primary, ...rest] = LIT_SECTIONS;
  const primaryVisible = visibleSections.includes(primary);

  const sections = [
    { id: 'overview', label: 'Literature Overview' },
    primaryVisible && { id: primary.id, label: primary.nav },
    // SGD always lists "Related Literature" in the nav; hide it only when there is no network.
    !(graph.data && !hasGraph) && { id: 'network', label: 'Related Literature' },
    ...rest.filter((s) => visibleSections.includes(s)).map((s) => ({ id: s.id, label: s.nav })),
  ];

  const renderSection = (s) => {
    const references = Array.isArray(data?.[s.key]) ? data[s.key] : [];
    return (
      <SgdSection
        key={s.id}
        id={s.id}
        title={s.title}
        info={s.info}
        label={data ? pluralize(references.length, 'reference', 'references') : null}
      >
        {loading && <Loading what="references" />}
        <LoadError error={error} />
        {!loading && !error && (
          <ReferenceList
            references={references}
            emptyMessage={s.empty}
            downloadName={`${locus.display_name}_${s.key}_citations`}
          />
        )}
      </SgdSection>
    );
  };

  return (
    <SgdTabLayout locus={locus} sections={sections}>
      <SgdSection
        id="overview"
        level={1}
        title={<ScHeading>{`${locusTitle(locus)} Literature`}</ScHeading>}
        helpLink={{ href: 'https://sites.google.com/view/yeastgenome-help/literature-help/literature-page', label: 'Literature Help' }}
        info={'All manually curated literature for the specified gene, organized by relevance to the gene and by association with specific annotations to the gene in SGD. SGD gathers references via a PubMed search for papers whose titles or abstracts contain "yeast" or "cerevisiae;" these papers are reviewed manually and linked to relevant genes and literature topics by SGD curators.'}
      >
        <dl className="key-value">
          <dt>Unique References</dt>
          <dd>{overview.total_count}</dd>
          {aliases.length > 0 && (
            <>
              <dt>Aliases</dt>
              <dd>
                {aliases.map((a, i) => (
                  <React.Fragment key={a.id}>
                    {i > 0 && ', '}
                    {a.display_name}
                    {(a.references || []).map((r) => (mapping[String(r.id)] ? (
                      <Link
                        key={r.id}
                        to={`${SC_LOCUS_BASE}/${locus.sgdid}#reference`}
                        title={r.display_name}
                        className="sgd-biblio"
                      >
                        <sup>{mapping[String(r.id)]}</sup>
                      </Link>
                    ) : null))}
                  </React.Fragment>
                ))}
              </dd>
            </>
          )}
        </dl>
      </SgdSection>

      {primaryVisible && renderSection(primary)}

      {!(graph.data && !hasGraph) && (
        <SgdSection
          id="network"
          title="Related Literature"
          info="Genes that share literature (indicated by the purple circles) with the specified gene (indicated by yellow circle)."
        >
          {graph.loading && <Loading what="the literature network" />}
          <LoadError error={graph.error} />
          {hasGraph && (
            <SgdNetwork
              graph={graph.data}
              style={LITERATURE_GRAPH_STYLE}
              legend={[
                { color: '#fade71', label: 'Current Locus' },
                { color: '#C591F5', label: 'Reference' },
              ]}
            />
          )}
        </SgdSection>
      )}

      {rest.filter((s) => visibleSections.includes(s)).map(renderSection)}
    </SgdTabLayout>
  );
}

export default SgdLiteratureTab;
