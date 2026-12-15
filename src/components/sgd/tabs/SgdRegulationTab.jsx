import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import SgdTable from '../SgdTable';
import SgdNetwork from '../SgdNetwork';
import { Loading, LoadError, ScHeading, SgdSection, SgdTabLayout } from '../SgdLayout';
import { useSgdData } from '../useSgdData';
import { locusTitle, pluralize, referenceText } from '../sgdUtils';
import { SgdHtml, SgdLink, SgdReference } from '../sgdLinks';
import './SgdRegulationTab.css';

// YeTFaSCo motif logos moved from SGD's /static/img/yetfasco to S3
// (regulation_details.js create_binding_site_table).
const MOTIF_S3 = 'https://s3-us-west-2.amazonaws.com/sgd-prod-binding-site-motifs';

const linkCell = (key) => ({
  render: (r) => (r[key] ? <SgdLink link={r[key].link}>{r[key].display_name}</SgdLink> : null),
  text: (r) => r[key]?.display_name || '',
});

const evidenceColumn = { header: 'Evidence', text: (r) => r.experiment?.display_name || '' };
const strainColumn = { header: 'Strain Background', ...linkCell('strain') };
const referenceColumn = {
  header: 'Reference',
  render: (r) => <SgdReference reference={r.reference} />,
  text: (r) => referenceText(r.reference),
};

// Visible columns of SGD regulation_target_table / regulation_regulator_table
// (evidence.js regulation_data_to_table).
const TARGET_COLUMNS = [
  { header: 'Target', ...linkCell('locus2') },
  { header: 'Direction', text: (r) => r.direction || '' },
  { header: 'Regulation of', text: (r) => r.regulation_type || '' },
  { header: 'Happens During', text: (r) => r.happens_during || '' },
  evidenceColumn,
  strainColumn,
  referenceColumn,
];

const REGULATOR_COLUMNS = [
  { header: 'Regulator', ...linkCell('locus1') },
  { header: 'Regulator Type', text: (r) => r.regulator_type || '' },
  { header: 'Direction', text: (r) => r.direction || '' },
  { header: 'Regulation Of', text: (r) => r.regulation_type || '' },
  { header: 'Happens During', text: (r) => r.happens_during || '' },
  evidenceColumn,
  strainColumn,
  referenceColumn,
];

// SGD domain_table (regulation_details.js create_domain_table).
const DOMAIN_COLUMNS = [
  {
    header: 'Protein Coordinates',
    text: (r) => `${r.start}-${r.end}`,
    sortValue: (r) => r.start,
  },
  {
    header: 'Accession ID',
    render: (r) => (r.domain.link ? <SgdLink link={r.domain.link}>{r.domain.display_name}</SgdLink> : r.domain.display_name),
    text: (r) => r.domain.display_name,
  },
  { header: 'Description', text: (r) => r.domain.description || '' },
  { header: 'Source', text: (r) => r.source?.display_name || '' },
  { header: 'No. of Genes with Domain', text: (r) => String(r.domain.count ?? ''), sortValue: (r) => r.domain.count },
];

// SGD enrichment_table (local.js set_up_enrichment_table).
const ENRICHMENT_COLUMNS = [
  {
    header: 'GO Term',
    render: (r) => (r.go ? <SgdLink link={r.go.link}>{r.go.display_name}</SgdLink> : ''),
    text: (r) => r.go?.display_name || '',
  },
  { header: 'Number of genes', text: (r) => String(r.match_count), sortValue: (r) => Number(r.match_count), width: '100px' },
  {
    header: 'P-Value',
    render: (r) => {
      const n = parseFloat(r.pvalue);
      return Number.isNaN(n) ? r.pvalue : n.toExponential(2);
    },
    text: (r) => String(r.pvalue),
    sortValue: (r) => parseFloat(r.pvalue),
    width: '100px',
  },
];

function geneCount(rows, key) {
  return new Set(rows.map((r) => r[key]?.id)).size;
}

function RegulationTableGroup({ title, rows, columns, geneKey, sortIndex, emptyMessage, downloadName }) {
  return (
    <div className="spaced-container">
      <h3>
        {title}{' '}
        <span className="round secondary label">
          {pluralize(rows.length, 'entry', 'entries')} for {pluralize(geneCount(rows, geneKey), 'gene', 'genes')}
        </span>
      </h3>
      <SgdTable
        columns={columns}
        rows={rows}
        defaultSort={{ index: sortIndex, dir: 'asc' }}
        emptyMessage={emptyMessage}
        downloadName={downloadName}
      />
    </div>
  );
}

/** Targets / regulators bar chart (regulation_details.js drawChart, Google BarChart). */
function RegulationOverviewChart({ locus, overview }) {
  const rows = [
    ['Targets', overview.target_count || 0, '#AF8DC3', 'targets'],
    ['Regulators', overview.regulator_count || 0, '#7FBF7B', 'regulators'],
  ];
  // Google Charts axis: minValue 0, maxValue >= 5, 6 gridlines.
  const rawMax = Math.max(5, ...rows.map(([, n]) => n));
  const step = Math.ceil(rawMax / 5 / (10 ** Math.floor(Math.log10(rawMax / 5)))) * (10 ** Math.floor(Math.log10(rawMax / 5)));
  const axisMax = step * 5;
  const left = 90;
  const width = 560;
  const plotW = width - left - 20;
  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' });
  };
  return (
    <svg viewBox={`0 0 ${width} 170`} width={width} style={{ maxWidth: '100%' }} role="img"
      aria-label={`${overview.target_count} targets and ${overview.regulator_count} regulators`}>
      <text x={width / 2} y={16} textAnchor="middle" fontSize={13} fontWeight="bold">
        Targets and Regulators for {locus.display_name} (includes high-throughput predictions)
      </text>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const x = left + (plotW * i) / 5;
        return (
          <g key={i}>
            <line x1={x} x2={x} y1={30} y2={130} stroke="#ccc" />
            <text x={x} y={146} textAnchor="middle" fontSize={11} fill="#444">{(step * i).toLocaleString()}</text>
          </g>
        );
      })}
      {rows.map(([label, n, color, target], i) => {
        const y = 40 + i * 45;
        const w = (plotW * n) / axisMax;
        return (
          <g key={label} style={{ cursor: 'pointer' }} onClick={() => scrollTo(target)}>
            <text x={left - 8} y={y + 18} textAnchor="end" fontSize={12}>{label}</text>
            <rect x={left} y={y} width={w} height={28} fill={color} />
            {n > 0 && <text x={left + w + 4} y={y + 18} fontSize={12}>{n}</text>}
          </g>
        );
      })}
      <text x={left + plotW / 2} y={164} textAnchor="middle" fontSize={12} fontStyle="italic">Genes</text>
    </svg>
  );
}

function ParagraphReferences({ references }) {
  if (!references?.length) return null;
  return (
    <ul className="literature-list">
      {references.map((r) => (
        <li key={r.id}>
          <SgdLink link={r.link}>{r.display_name}</SgdLink>{' '}
          {r.citation?.replace(r.display_name, '').trim()}
          {r.pubmed_id && <> <small>PMID:{r.pubmed_id}</small></>}
          <ul className="sgd-ref-links">
            <li><SgdLink link={r.link}>SGD Paper</SgdLink></li>
            {(r.urls || []).map((u) => <li key={u.link}><SgdLink link={u.link}>{u.display_name}</SgdLink></li>)}
          </ul>
        </li>
      ))}
    </ul>
  );
}

// SGD regulation network (react-sigma-graph): blue focus gene, green
// regulators, purple targets, arrows Regulator -> Target.
const CATEGORY_COLORS = { REGULATOR: '#6CB665', TARGET: '#9F75B8', FOCUS: '#1f77b4' };
const REGULATION_GRAPH_STYLE = [
  ...Object.entries(CATEGORY_COLORS).map(([category, color]) => ({
    selector: `node[category = '${category}']`,
    style: { 'background-color': color, 'text-outline-color': color, color: '#fff' },
  })),
  {
    selector: 'edge',
    style: {
      width: 2,
      opacity: 0.8,
      'line-color': '#696969',
      'target-arrow-color': '#696969',
      'target-arrow-shape': 'triangle',
      'curve-style': 'bezier',
    },
  },
];

function SgdRegulationTab({ locus }) {
  const overview = locus.regulation_overview || {};
  const targetCount = overview.target_count || 0;
  const regulatorCount = overview.regulator_count || 0;
  const hasTargets = targetCount > 0;

  const { data, loading, error } = useSgdData(locus.sgdid, 'regulation_details');
  const graph = useSgdData(locus.sgdid, 'regulation_graph');
  const enrichment = useSgdData(locus.sgdid, 'regulation_target_enrichment', hasTargets);
  const domains = useSgdData(locus.sgdid, 'protein_domain_details', hasTargets);
  const binding = useSgdData(locus.sgdid, 'binding_site_details', hasTargets);

  const { targets, regulators } = useMemo(() => {
    const rows = Array.isArray(data) ? data : [];
    const t = rows.filter((d) => d.locus1.id === locus.id);
    const r = rows.filter((d) => d.locus2.id === locus.id);
    const isManual = (d) => d.annotation_type !== 'high-throughput';
    return {
      targets: { manual: t.filter(isManual), htp: t.filter((d) => !isManual(d)), all: t },
      regulators: { manual: r.filter(isManual), htp: r.filter((d) => !isManual(d)) },
    };
  }, [data, locus.id]);

  const domainRows = Array.isArray(domains.data) ? domains.data : [];
  const motifs = Array.isArray(binding.data) ? binding.data : [];
  const enrichmentRows = Array.isArray(enrichment.data) ? enrichment.data : [];
  const hasGraph = graph.data?.nodes?.length > 1;
  const graphEvidence = useMemo(
    () => (graph.data?.edges || []).map((e) => (e.data || e).evidence || 0), [graph.data]
  );
  const minEvidence = graph.data?.min_evidence_count ?? 1;
  const maxEvidence = graphEvidence.length ? Math.max(...graphEvidence) : minEvidence;

  // Side nav as SGD's regulation_view.jsx builds it.
  const sections = [
    { id: 'overview', label: 'Regulation Overview' },
    hasTargets && domainRows.length > 0 && { id: 'domain', label: 'Domains and Classification' },
    hasTargets && motifs.length > 0 && { id: 'binding', label: 'DNA Binding Site Motifs' },
    hasTargets && { id: 'targets', label: 'Targets' },
    hasTargets && { id: 'enrichment', label: 'Shared GO Processes Among Targets' },
    regulatorCount > 0 && { id: 'regulators', label: 'Regulators' },
    targetCount + regulatorCount > 0 && hasGraph && { id: 'network', label: 'Regulation Network' },
  ];

  return (
    <SgdTabLayout locus={locus} sections={sections}>
      <SgdSection
        id="overview"
        level={1}
        title={<ScHeading>{`${locusTitle(locus)} Regulation`}</ScHeading>}
        helpLink={{ href: 'https://sites.google.com/view/yeastgenome-help/function-help/regulation', label: 'Regulation Help' }}
        info="Transcriptional regulation information for a gene, including any predicted DNA binding site motifs (YeTFaSCo) for the gene's protein product, as well as any of its targets (genes it regulates) or regulators (genes that regulate it), based on experimental evidence. For genes with regulatory targets, shared GO Biological Process terms for these targets are listed."
      >
        {overview.paragraph?.text && (
          <>
            <SgdHtml html={overview.paragraph.text} as="p" />
            <ParagraphReferences references={overview.paragraph.references} />
          </>
        )}
        {targetCount + regulatorCount === 0 ? (
          <p>No regulation data available.</p>
        ) : (
          <div className="panel">
            <RegulationOverviewChart locus={locus} overview={overview} />
          </div>
        )}
      </SgdSection>

      {hasTargets && domainRows.length > 0 && (
        <SgdSection
          id="domain"
          title="Domains and Classification"
          label={`${pluralize(domainRows.length, 'entry', 'entries')} for ${pluralize(new Set(domainRows.map((d) => d.domain.id)).size, 'domain', 'domains')}`}
          info="Collection of domains associated with the protein based on various sources, including the protein coordinates for the domain, a domain Description, a Source and corresponding accession ID, and the number of S. cerevisiae genes that share the same domain."
        >
          <SgdTable
            columns={DOMAIN_COLUMNS}
            rows={domainRows}
            defaultSort={{ index: 0, dir: 'asc' }}
            downloadName={`${locus.display_name}_domains`}
          />
        </SgdSection>
      )}

      {hasTargets && motifs.length > 0 && (
        <SgdSection
          id="binding"
          title="DNA Binding Site Motifs"
          info={<>Binding sites motifs as predicted by <a href="http://yetfasco.ccbr.utoronto.ca" target="_blank" rel="noopener noreferrer">YeTFaSCo</a>.</>}
        >
          <div className="panel sgd-motifs">
            {motifs.map((m) => (
              <a
                key={m.motif_id}
                href={`http://yetfasco.ccbr.utoronto.ca/MotViewLong.php?PME_sys_qf2=${m.motif_id}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <img className="yetfasco" src={m.link.replace('/static/img/yetfasco', MOTIF_S3)} alt={`YeTFaSCo motif ${m.motif_id}`} />
              </a>
            ))}
          </div>
        </SgdSection>
      )}

      {loading && <Loading what="regulation data" />}
      <LoadError error={error} />

      {hasTargets && !loading && (
        <SgdSection
          id="targets"
          title="Targets"
          info="This table lists putative transcriptional regulatory targets for the central gene represented on this page. These targets were identified based on the presence of predicted regulator binding sites or experimental regulator binding in the target promoter, and/or changes in the target gene's transcript levels in regulator mutant strains. Data includes high-throughput techniques such as microarray, RNA-seq, and ChIP assays."
        >
          <RegulationTableGroup
            title="Manually Curated"
            rows={targets.manual}
            columns={TARGET_COLUMNS}
            geneKey="locus2"
            sortIndex={0}
            emptyMessage={`No manually curated targets ${locus.display_name}`}
            downloadName={`${locus.display_name}_targets`}
          />
          <RegulationTableGroup
            title="High-throughput"
            rows={targets.htp}
            columns={TARGET_COLUMNS}
            geneKey="locus2"
            sortIndex={0}
            emptyMessage={`No HTP targets for ${locus.display_name}`}
            downloadName={`${locus.display_name}_targets`}
          />
        </SgdSection>
      )}

      {hasTargets && (
        <SgdSection
          id="enrichment"
          title="Shared GO Processes Among Targets"
          label={enrichment.loading ? null
            : `${pluralize(enrichmentRows.length, 'entry', 'entries')} for ${pluralize(geneCount(targets.all, 'locus2'), 'gene', 'genes')}`}
          info="The shared GO processes listed in this table are based on the data presented in the Targets section above; shared GO terms, the number of target genes that share them, and the P-value are all indicated in the table."
        >
          {enrichment.loading ? <Loading what="shared GO processes" /> : (
            <SgdTable
              columns={ENRICHMENT_COLUMNS}
              rows={enrichmentRows}
              defaultSort={{ index: 2, dir: 'asc' }}
              emptyMessage={enrichment.error ? 'Error calculating shared GO processes.' : 'No significant shared GO processes found.'}
              downloadName={`${locus.display_name}_targets_go_process_enrichment`}
            />
          )}
        </SgdSection>
      )}

      {regulatorCount > 0 && !loading && (
        <SgdSection
          id="regulators"
          title="Regulators"
          info="This table lists genes that are putative regulators of the central gene represented on this page, based primarily on experiments showing that a regulator binds to the gene's promoter or affects the gene's transcription when the regulator is mutated. This includes data generated by high-throughput techniques such as microarray, RNA-seq, and ChIP assays."
        >
          <RegulationTableGroup
            title="Manually Curated"
            rows={regulators.manual}
            columns={REGULATOR_COLUMNS}
            geneKey="locus1"
            sortIndex={0}
            emptyMessage={`No manually curated regulators for ${locus.display_name}`}
            downloadName={`${locus.display_name}_regulators`}
          />
          <RegulationTableGroup
            title="High-throughput"
            rows={regulators.htp}
            columns={REGULATOR_COLUMNS}
            geneKey="locus1"
            sortIndex={0}
            emptyMessage={`No HTP regulators for ${locus.display_name}`}
            downloadName={`${locus.display_name}_regulators`}
          />
        </SgdSection>
      )}

      {targetCount + regulatorCount > 0 && hasGraph && (
        <SgdSection
          id="network"
          title="Regulation Network"
          info="This diagram displays targets (purple) and regulators (green) of the given gene (blue) based on the data presented in the Targets and Regulators tables and therefore includes high-throughput data generated by techniques such as microarray, RNA-seq, and ChIP assays. The arrows move in the direction of Regulator -> Target and include any regulatory relationships between genes other than the given gene."
        >
          <SgdNetwork
            graph={graph.data}
            style={REGULATION_GRAPH_STYLE}
            height={600}
            legend={[
              { color: CATEGORY_COLORS.FOCUS, label: locus.display_name },
              { color: CATEGORY_COLORS.REGULATOR, label: 'Regulator' },
              { color: CATEGORY_COLORS.TARGET, label: 'Target' },
            ]}
            slider={maxEvidence > minEvidence ? {
              label: 'Show relationships supported by at least this many experiments',
              min: minEvidence,
              max: maxEvidence,
              value: minEvidence,
              selector: (c) => `node, edge[evidence >= ${c}]`,
            } : null}
          />
          <p className="sgd-network-caption">
            Arrows point from Regulator to Target. Click a gene to open its page;{' '}
            <Link to={`/sc/locus/${locus.sgdid}`}>{locus.display_name}</Link> is shown in blue.
          </p>
        </SgdSection>
      )}
    </SgdTabLayout>
  );
}

export default SgdRegulationTab;
