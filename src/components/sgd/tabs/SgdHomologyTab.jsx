import React from 'react';
import { Link } from 'react-router-dom';
import SgdTable from '../SgdTable';
import { Loading, LoadError, ScHeading, SgdSection, SgdTabLayout } from '../SgdLayout';
import { useSgdData } from '../useSgdData';
import { SgdHtml, SgdLink } from '../sgdLinks';
import { SGD_SITE, locusTitle } from '../sgdUtils';
import { BiblioRefs, ResourcesPanel } from './sgdTabHelpers';
import { entriesLabel } from './sgdTabUtils';

// Port of SGDFrontend templates/homology_details.jinja2 + js/homology_details.js
// (row builders from js/evidence.js).

const ALLIANCE_GENE = 'https://www.alliancegenome.org/gene/';

// Sources whose gene_id is an S. cerevisiae gene (SGD links them to /locus/<id>).
const SGD_SOURCES = ['SGD', 'HomoloGene', 'Panther', 'TreeFam'];

/** Fungal homolog gene-id link (evidence.js fungal_homolog_data_to_table). */
function FungalGeneId({ row }) {
  const id = row.gene_id;
  if (SGD_SOURCES.includes(row.source)) return <SgdLink link={`/locus/${id}`}>{id}</SgdLink>;
  // SGD links CGD homologs to candidagenome.org; here they are CGD's own pages.
  if (row.source === 'CGD') return <Link to={`/locus/${encodeURIComponent(id)}`}>{id}</Link>;
  if (row.source === 'PomBase') return <SgdLink link={`https://www.pombase.org/gene/${id}`}>{id}</SgdLink>;
  if (row.source === 'FungiDB') {
    const href = row.species === 'A. niger ATCC 1015'
      ? `https://www.uniprot.org/uniprot/?query=${id}`
      : `https://fungidb.org/fungidb/app/record/gene/${id}`;
    return <SgdLink link={href}>{id}</SgdLink>;
  }
  return id;
}

const HOMOLOG_COLUMNS = [
  { header: 'Species', render: (r) => <i>{r.species}</i>, text: (r) => r.species },
  {
    header: 'Gene ID',
    render: (r) => <SgdLink link={`${ALLIANCE_GENE}${r.gene_id}`}>{r.gene_id}</SgdLink>,
    text: (r) => r.gene_id,
  },
  { header: 'Gene name', text: (r) => r.gene_name || '' },
  { header: 'Source', text: () => 'Alliance' },
];

const FUNGAL_COLUMNS = [
  { header: 'Species', render: (r) => <i>{r.species}</i>, text: (r) => r.species },
  { header: 'Gene ID', render: (r) => <FungalGeneId row={r} />, text: (r) => r.gene_id },
  { header: 'Gene name', text: (r) => r.gene_name || '' },
  { header: 'Description', width: '250px', text: (r) => r.description || '' },
  { header: 'Source', text: (r) => r.source || '' },
];

function complementReference(r) {
  return r.references?.[0] || null;
}

const COMPLEMENT_COLUMNS = [
  { header: 'Gene', render: (r) => <SgdLink link={r.locus?.link}>{r.locus?.display_name}</SgdLink>, text: (r) => r.locus?.display_name || '' },
  { header: 'Species', render: (r) => <i>{r.species}</i>, text: (r) => r.species || '' },
  { header: 'Gene ID', render: (r) => <SgdLink link={r.obj_url}>{r.dbxref_id}</SgdLink>, text: (r) => r.dbxref_id || '' },
  { header: 'Strain background', text: (r) => r.strain_background || '' },
  { header: 'Direction', text: (r) => r.direction || '' },
  { header: 'Details', width: '250px', text: (r) => r.curator_comment || '' },
  { header: 'Source', text: (r) => r.source?.display_name || '' },
  {
    header: 'Reference',
    render: (r) => {
      const ref = complementReference(r);
      if (!ref) return null;
      return (
        <>
          <SgdLink link={ref.link}>{ref.display_name}</SgdLink>
          <br />PMID:{ref.pubmed_id}
        </>
      );
    },
    text: (r) => {
      const ref = complementReference(r);
      return ref ? `${ref.display_name} PMID:${ref.pubmed_id}` : '';
    },
  },
];

const ALIAS_COLUMNS = [
  { header: 'External ID', render: (r) => <SgdLink link={r.link}>{r.display_name}</SgdLink>, text: (r) => r.display_name },
  { header: 'Source', text: (r) => r.source?.display_name || '' },
];

function DataTableSection({ state, rows, columns, emptyMessage, downloadName, defaultSort }) {
  if (state.loading) return <Loading />;
  if (state.error) return <LoadError error={state.error} />;
  return (
    <SgdTable
      columns={columns}
      rows={rows}
      emptyMessage={emptyMessage}
      defaultSort={defaultSort}
      downloadName={downloadName}
    />
  );
}

/** Locus overview shared by the Homology tab (homology_details.jinja2 overview). */
function HomologyOverview({ locus }) {
  const q = locus.qualities || {};
  const aliases = (locus.aliases || []).filter((a) => a.category === 'Alias');
  const geneProduct = (locus.aliases || []).find((a) => a.category === 'Gene product');
  const isStandardName = locus.gene_name != null;
  return (
    <dl className="key-value">
      {locus.reserved_name && (
        <>
          <dt>Reserved Name</dt>
          <dd>
            {locus.reserved_name.display_name}
            <BiblioRefs locus={locus} references={[locus.reserved_name.reference].filter(Boolean)} />{' '}
            <i>This name is reserved with SGD according to the Gene Naming Guidelines agreed upon by the yeast community.</i>
          </dd>
        </>
      )}
      {isStandardName && (
        <>
          <dt>Standard Name</dt>
          <dd>{locus.display_name}<BiblioRefs locus={locus} references={q.gene_name?.references} /></dd>
        </>
      )}
      <dt>Systematic Name</dt>
      <dd>{locus.format_name}</dd>
      <dt>SGD ID</dt>
      <dd><a href={`${SGD_SITE}/locus/${locus.sgdid}`} target="_blank" rel="noopener noreferrer">SGD:{locus.sgdid}</a></dd>
      {aliases.length > 0 && (
        <>
          <dt>Aliases</dt>
          <dd>
            {aliases.map((a, i) => (
              <React.Fragment key={a.id}>
                {i > 0 && ', '}
                {a.display_name}<BiblioRefs locus={locus} references={a.references} />
              </React.Fragment>
            ))}
          </dd>
        </>
      )}
      {locus.locus_type && (
        <>
          <dt>Feature Type</dt>
          <dd>
            {locus.locus_type}
            <BiblioRefs locus={locus} references={q.feature_type?.references} />
            {locus.qualifier && `, ${locus.qualifier}`}
            <BiblioRefs locus={locus} references={q.qualifier?.references} />
            {locus.bioent_status && locus.bioent_status !== 'Active' && `, ${locus.bioent_status}`}
          </dd>
        </>
      )}
      <dt>Description</dt>
      <dd>
        <SgdHtml html={locus.description} />
        <BiblioRefs locus={locus} references={q.description?.references} />
      </dd>
      {locus.name_description && (
        <>
          <dt>Name Description</dt>
          <dd>{locus.name_description}<BiblioRefs locus={locus} references={q.name_description?.references} /></dd>
        </>
      )}
      {geneProduct && (
        <>
          <dt>Gene Product</dt>
          <dd>{geneProduct.display_name}<BiblioRefs locus={locus} references={geneProduct.references} /></dd>
        </>
      )}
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
      {locus.alliance_icon_links?.length > 0 && (
        <>
          <dt>Comparative Info</dt>
          <dd>
            {locus.alliance_icon_links.map((l, i) => (
              <React.Fragment key={l.mod}>
                {i > 0 && ' | '}
                <a href={l.icon_url} target="_blank" rel="noopener noreferrer">Alliance: {l.mod}</a>
              </React.Fragment>
            ))}
          </dd>
        </>
      )}
    </dl>
  );
}

const RESOURCE_GROUPS = [
  ['LOCUS_PROTEIN_HOMOLOGS', 'Homologs'],
  ['LOCUS_PROTEIN_PROTEIN_DATABASES', 'Protein Databases'],
  ['LOCUS_PROEIN_LOCALIZATION', 'Localization'],
  ['LOCUS_PROTEIN_MODIFICATIONS', 'Post-translational Modifications'],
  ['LOCUS_SEQUENCE_S288C', 'S288C only'],
  // SGD leaves out its link back to CGD's synteny browser on this tab.
  ['LOCUS_SEQUENCE_OTHER_SPECIES', 'S288C vs. other species', (u) => u.display_name !== 'CGD Synteny Browser'],
  ['LOCUS_SEQUENCE_OTHER_STRAINS', 'S288C vs. other strains'],
];

function SgdHomologyTab({ locus }) {
  const homologs = useSgdData(locus.sgdid, 'homolog_details');
  const fungal = useSgdData(locus.sgdid, 'fungal_homolog_details');
  const complements = useSgdData(locus.sgdid, 'complement_details');

  const homologRows = Array.isArray(homologs.data) ? homologs.data : [];
  const fungalRows = Array.isArray(fungal.data) ? fungal.data : [];
  const complementRows = Array.isArray(complements.data) ? complements.data : [];
  const aliasRows = (locus.aliases || []).filter((a) => a.protein);

  const sections = [
    { id: 'overview', label: 'Homology Overview' },
    { id: 'homologs', label: 'Homologs' },
    { id: 'complements', label: 'Functional Complementation' },
    { id: 'fungal_homologs', label: 'Fungal Homologs' },
    { id: 'external_ids', label: 'External Identifiers' },
    { id: 'resources', label: 'Resources' },
  ];

  const isStandardName = locus.gene_name != null;

  return (
    <SgdTabLayout locus={locus} sections={sections}>
      <section id="overview" className="sgd-section">
        <h1><ScHeading>{isStandardName ? `${locusTitle(locus)} Homology` : locus.display_name}</ScHeading></h1>
        <hr />
        <HomologyOverview locus={locus} />
      </section>

      <SgdSection
        id="homologs"
        title="Homologs"
        label={homologs.loading || homologRows.length === 0 ? null : entriesLabel(homologRows.length, homologRows.length, 'homolog', 'homologs')}
        info={(
          <>
            Homology calls are sourced from the{' '}
            <a href="https://www.alliancegenome.org" target="_blank" rel="noopener noreferrer">Alliance of Genome Resources</a>.
            The Alliance provides the results of all methods that have been benchmarked by the Quest for Orthologs
            Consortium (QfO), integrated using the DRSC Integrative Ortholog Prediction Tool (DIOPT), which includes
            Ensembl Compara, HGNC, Hieranoid, InParanoid, OMA, OrthoFinder, OrthoInspector, PANTHER, PhylomeDB,
            Roundup, TreeFam, and ZFIN.
          </>
        )}
      >
        <DataTableSection
          state={homologs}
          rows={homologRows}
          columns={HOMOLOG_COLUMNS}
          emptyMessage={`No homolog data for ${locus.display_name}`}
          defaultSort={{ index: 3, dir: 'asc' }}
          downloadName={`${locus.display_name}_homolog_annotations`}
        />
      </SgdSection>

      <SgdSection
        id="complements"
        title="Functional Complementation"
        label={complements.loading || complementRows.length === 0 ? null : entriesLabel(complementRows.length, complementRows.length, 'complement', 'complements')}
        info={(
          <>
            Information about cross-species functional complementation between yeast and other species, curated by
            SGD and the{' '}
            <a href="http://ppod.princeton.edu" target="_blank" rel="noopener noreferrer">Princeton Protein Orthology Database</a> (P-POD).
          </>
        )}
      >
        <DataTableSection
          state={complements}
          rows={complementRows}
          columns={COMPLEMENT_COLUMNS}
          emptyMessage={`No complement data for ${locus.display_name}`}
          defaultSort={{ index: 2, dir: 'asc' }}
          downloadName={`${locus.display_name}_complement_annotations`}
        />
      </SgdSection>

      <SgdSection
        id="fungal_homologs"
        title="Fungal Homologs"
        label={fungal.loading || fungalRows.length === 0 ? null : entriesLabel(fungalRows.length, fungalRows.length, 'homolog', 'homologs')}
        info={(
          <>
            Fungal Homology calls are sourced from{' '}
            <a href="https://www.alliancegenome.org/bluegenes/alliancemine/templates/Gene_FungalHomologs" target="_blank" rel="noopener noreferrer">AllianceMine</a>,
            which compiles fungal homology calls from FungiDB, CGD, Panther, PomBase, TreeFam, HomoloGene, and SGD.
          </>
        )}
      >
        <DataTableSection
          state={fungal}
          rows={fungalRows}
          columns={FUNGAL_COLUMNS}
          emptyMessage={`No homolog data for ${locus.display_name}`}
          defaultSort={{ index: 3, dir: 'asc' }}
          downloadName={`${locus.display_name}_fungal_homolog_annotations`}
        />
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

export default SgdHomologyTab;
