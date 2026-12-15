import React, { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { InfoDropdown, ScHeading, SgdSection, SgdTabLayout } from '../SgdLayout';
import InteractionVenn from './SgdInteractionVenn';
import { HistoryTable, SummarySequenceViz } from './SgdSequenceTab';
import { SummaryExpressionChart } from './SgdExpressionTab';
import {
  AlleleList, CitedReferences, ComparativeIcons, FunctionalNetworks, LiteratureTrend,
} from './SgdSummarySections';
import { SgdHtml, SgdLink } from '../sgdLinks';
import { SC_LOCUS_BASE, SGD_SITE, locusTitle } from '../sgdUtils';

// Numbered citation superscripts (SGD templates/biblio_references.jinja2).
function BiblioRefs({ locus, references }) {
  if (!references || references.length === 0) return null;
  const mapping = locus.reference_mapping || {};
  return (
    <>
      {references.map((r) => (
        mapping[String(r.id)] ? (
          <a key={r.id} href="#reference" title={r.display_name} className="sgd-biblio"><sup>{mapping[String(r.id)]}</sup></a>
        ) : null
      ))}
    </>
  );
}

function DetailsLink({ locus, path, label }) {
  return (
    <Link to={`${SC_LOCUS_BASE}/${locus.sgdid}/${path}`} className="details-link">
      {label} &#x27A4;
    </Link>
  );
}

function TermList({ terms }) {
  return (
    <ul className="sgd-disc">
      {terms.map((entry, i) => (
        <li key={`${entry.term.link}-${i}`}>
          {(entry.qualifiers || []).filter(Boolean).join(', ')}{' '}
          <SgdLink link={entry.term.link}>{entry.term.display_name}</SgdLink>
          {['cellular component', 'biological process', 'molecular function'].includes(entry.term.display_name) && ' unknown'}
          {entry.evidence_codes?.length > 0 && (
            <> ({entry.evidence_codes.map((code, j) => (
              <React.Fragment key={code.display_name}>
                {j > 0 && ', '}
                <SgdLink link={code.link}>{code.display_name}</SgdLink>
              </React.Fragment>
            ))})</>
          )}
        </li>
      ))}
    </ul>
  );
}

const GO_ASPECTS = [
  ['Molecular Function', 'molecular_function'],
  ['Biological Process', 'biological_process'],
  ['Cellular Component', 'cellular_component'],
];

function GoOverview({ locus }) {
  const go = locus.go_overview || {};
  const total = GO_ASPECTS.reduce((n, [, key]) => n
    + (go[`manual_${key}_terms`]?.length || 0) + (go[`htp_${key}_terms`]?.length || 0), 0)
    + (go.computational_annotation_count || 0);
  return (
    <>
      {go.paragraph && (
        <dl className="key-value"><dt>Summary</dt><dd><SgdHtml html={go.paragraph} /></dd></dl>
      )}
      {total === 0 ? <p>No Gene Ontology data available.</p> : (
        <>
          {go.computational_annotation_count > 0 && (
            <p><Link to={`${SC_LOCUS_BASE}/${locus.sgdid}/go#comp`}>View computational annotations</Link></p>
          )}
          {GO_ASPECTS.map(([label, key]) => {
            const manual = go[`manual_${key}_terms`] || [];
            const htp = go[`htp_${key}_terms`] || [];
            if (manual.length + htp.length === 0) return null;
            return (
              <div className="panel" key={key}>
                <h3>{label}</h3>
                <dl className="key-value">
                  {manual.length > 0 && <><dt>Manually Curated</dt><dd><TermList terms={manual} /></dd></>}
                  {htp.length > 0 && <><dt>High-Throughput</dt><dd><TermList terms={htp} /></dd></>}
                </dl>
              </div>
            );
          })}
        </>
      )}
    </>
  );
}

function PhenotypeGroup({ title, groups }) {
  const entries = Object.entries(groups || {});
  if (entries.length === 0) return null;
  return (
    <div className="panel">
      <h3>{title}</h3>
      <dl className="key-value">
        {entries.map(([mutant, phenotypes]) => (
          <React.Fragment key={mutant}>
            <dt>{mutant}</dt>
            <dd>
              <ul className="sgd-disc">
                {[...phenotypes].sort((a, b) => a.display_name.localeCompare(b.display_name)).map((p) => (
                  <li key={p.id || p.link}><SgdLink link={p.link}>{p.display_name}</SgdLink></li>
                ))}
              </ul>
            </dd>
          </React.Fragment>
        ))}
      </dl>
    </div>
  );
}

/** Regulators / targets bar chart (SGD regulation_overview.js). */
function RegulationBars({ overview }) {
  const rows = [
    ['Targets', overview.target_count || 0],
    ['Regulators', overview.regulator_count || 0],
  ];
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <div className="sgd-bar-chart">
      {rows.map(([label, n], i) => (
        <React.Fragment key={label}>
          <span>{label}</span>
          <div className={`sgd-bar${i ? ' alt' : ''}`} style={{ width: `${(n / max) * 100}%` }} />
          <strong>{n}</strong>
        </React.Fragment>
      ))}
    </div>
  );
}

function ResourceList({ urls, category }) {
  const items = urls.filter((u) => u.category === category);
  if (items.length === 0) return null;
  return (
    <>
      {items.map((u, i) => (
        <React.Fragment key={`${u.link}-${i}`}>
          {i > 0 && ' | '}
          <SgdLink link={u.link}>{u.display_name}</SgdLink>
        </React.Fragment>
      ))}
    </>
  );
}

function SgdSummaryTab({ locus, tabs }) {
  const has = (flag) => !tabs || tabs[flag];
  const aliases = (locus.aliases || []).filter((a) => a.category === 'Alias');
  const ecNumbers = (locus.aliases || []).filter((a) => a.category === 'EC number');
  const geneProduct = (locus.aliases || []).find((a) => a.category === 'Gene product');
  const urls = locus.urls || [];
  const seqUrls = (cat) => urls.filter((u) => u.category === cat);
  const lit = locus.literature_overview || {};
  const protein = locus.protein_overview || {};
  const q = locus.qualities || {};

  const navigate = useNavigate();
  const [hasNetworks, setHasNetworks] = useState(false);
  const onNetworks = useCallback((available) => setHasNetworks(available), []);
  const lspHistory = (locus.history || []).filter((h) => h.history_type === 'LSP');

  const sections = [
    { id: 'overview', label: 'Locus Overview' },
    has('sequence_section') && { id: 'sequence', label: 'Sequence' },
    has('protein_tab') && { id: 'protein', label: 'Protein' },
    locus.alleles?.length > 0 && { id: 'allele', label: 'Alleles' },
    has('go_tab') && { id: 'go', label: 'Gene Ontology' },
    hasNetworks && { id: 'functional_networks', label: 'Functional Networks' },
    locus.complexes?.length > 0 && { id: 'complex', label: 'Complex' },
    locus.pathways?.length > 0 && { id: 'pathway', label: 'Pathways' },
    has('phenotype_tab') && { id: 'phenotype', label: 'Phenotype' },
    has('disease_tab') && { id: 'disease', label: 'Disease' },
    has('interaction_tab') && { id: 'interaction', label: 'Interaction' },
    has('regulation_tab') && { id: 'regulation', label: 'Regulation' },
    has('expression_tab') && { id: 'expression', label: 'Expression' },
    locus.paragraph?.text && { id: 'paragraph', label: 'Summary Paragraph' },
    has('literature_tab') && { id: 'literature', label: 'Literature' },
    lspHistory.length > 0 && { id: 'history', label: 'History' },
    locus.references?.length > 0 && { id: 'reference', label: 'References' },
    seqUrls('LOCUS_LSP_RESOURCES').length > 0 && { id: 'resources', label: 'Resources' },
  ];

  const isStandardName = locus.gene_name != null;

  return (
    <SgdTabLayout locus={locus} sections={sections}>
      <section id="overview" className="sgd-section">
        <h1><ScHeading>{isStandardName ? `${locusTitle(locus)} Overview` : locus.display_name}</ScHeading></h1>
        <hr />
        <dl className="key-value">
          {locus.reserved_name && (
            <>
              <dt>Reserved Name</dt>
              <dd>
                {locus.reserved_name.display_name}
                <BiblioRefs locus={locus} references={[locus.reserved_name.reference].filter(Boolean)} />{' '}
                <i>This name is reserved with SGD according to the Gene Naming Guidelines.</i>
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
          <dd>
            <a href={`${SGD_SITE}/locus/${locus.sgdid}`} target="_blank" rel="noopener noreferrer">SGD:{locus.sgdid}</a>
          </dd>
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
          {ecNumbers.length > 0 && (
            <>
              <dt>EC Number</dt>
              <dd>
                {ecNumbers.map((a, i) => (
                  <React.Fragment key={a.id}>{i > 0 && ', '}<SgdLink link={a.link}>{a.display_name}</SgdLink></React.Fragment>
                ))}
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
          {locus.URS_ID && (
            <>
              <dt>RNAcentral ID</dt>
              <dd>
                <a href={`https://rnacentral.org/rna/${locus.URS_ID}/559292`} target="_blank" rel="noopener noreferrer">{locus.URS_ID}</a>
              </dd>
            </>
          )}
          {locus.alliance_icon_links?.length > 0 && (
            <>
              <dt>Comparative Info</dt>
              <dd><ComparativeIcons links={locus.alliance_icon_links} /></dd>
            </>
          )}
        </dl>
      </section>

      {has('sequence_section') && (
        <SgdSection
          id="sequence"
          title="Sequence"
          info={<>The <i>S. cerevisiae</i> Reference Genome sequence is derived from laboratory strain S288C. Click &quot;Sequence Details&quot; to view all sequence information for this locus, including that for other strains.</>}
          aside={has('sequence_tab') && <DetailsLink locus={locus} path="sequence" label="Sequence Details" />}
        >
          {locus.sequence_summary && (
            <dl className="key-value"><dt>Summary</dt><dd><SgdHtml html={locus.sequence_summary} /></dd></dl>
          )}
          <SummarySequenceViz locus={locus} />
          {(seqUrls('LOCUS_SEQUENCE_S288C').length + seqUrls('LOCUS_SEQUENCE_OTHER_SPECIES').length
            + seqUrls('LOCUS_SEQUENCE_OTHER_STRAINS').length) > 0 && (
            <>
              <h3>Analyze Sequence</h3>
              <div className="panel">
                {[['LOCUS_SEQUENCE_S288C', 'S288C only'], ['LOCUS_SEQUENCE_OTHER_SPECIES', 'S288C vs. other species'],
                  ['LOCUS_SEQUENCE_OTHER_STRAINS', 'S288C vs. other strains']].map(([cat, label]) => (
                  seqUrls(cat).length > 0 && (
                    <React.Fragment key={cat}>
                      <h4>{label}</h4>
                      <p><ResourceList urls={urls} category={cat} /></p>
                    </React.Fragment>
                  )
                ))}
              </div>
            </>
          )}
        </SgdSection>
      )}

      {has('protein_tab') && (
        <SgdSection
          id="protein"
          title="Protein"
          info="Basic sequence-derived (length, molecular weight, isoelectric point) and experimentally-determined (median abundance, median absolute deviation) protein information. Click &quot;Protein Details&quot; for half-life, abundance, domains, modification sites, and external identifiers."
          aside={<DetailsLink locus={locus} path="protein" label="Protein Details" />}
        >
          {locus.protein_summary && (
            <dl className="key-value"><dt>Summary</dt><dd><SgdHtml html={locus.protein_summary} /></dd></dl>
          )}
          <div style={{ overflow: 'hidden' }}>
            {locus.uniprot_id && (
              <Link to={`${SC_LOCUS_BASE}/${locus.sgdid}/protein`} style={{ float: 'right', margin: '0 0 0.5rem 1rem' }}>
                <img
                  src={`https://d1x6jdqbvd5dr.cloudfront.net/alphafold-thumbnails/${locus.uniprot_id}.png`}
                  alt={`AlphaFold predicted structure of ${locus.display_name}`}
                  style={{ width: 280, maxWidth: '100%', border: '1px solid #ddd' }}
                  onError={(e) => { e.currentTarget.parentNode.style.display = 'none'; }}
                />
              </Link>
            )}
            <dl className="key-value sgd-wide-keys">
              <dt>Length (a.a.)</dt><dd>{protein.length}</dd>
              <dt>Mol. Weight (Da)</dt><dd>{protein.molecular_weight}</dd>
              <dt>Isoelectric Point</dt><dd>{protein.pi}</dd>
              {protein.median_value != null && (
                <>
                  <dt>Median Abundance (molecules/cell)</dt>
                  <dd>{protein.median_value}{protein.median_abs_dev_value ? ` +/- ${protein.median_abs_dev_value}` : ''}</dd>
                </>
              )}
              {protein.half_life && (
                <><dt>Half-life ({protein.half_life.data_unit})</dt><dd>{protein.half_life.data_value}</dd></>
              )}
            </dl>
          </div>
        </SgdSection>
      )}

      {locus.alleles?.length > 0 && (
        <SgdSection id="allele" title="Alleles"
          info="Curated mutant alleles for the specified gene, listed alphabetically. Click on the allele name to open the allele page. Click &quot;SGD search&quot; to view all alleles in search results.">
          <AlleleList locus={locus} />
        </SgdSection>
      )}

      {has('go_tab') && (
        <SgdSection
          id="go"
          title="Gene Ontology"
          info="GO Annotations consist of four mandatory components: a gene product, a term from one of the three Gene Ontology (GO) controlled vocabularies (Molecular Function, Biological Process, and Cellular Component), a reference, and an evidence code. SGD has manually curated and high-throughput GO Annotations, both derived from the literature, as well as computational, or predicted, annotations."
          aside={<DetailsLink locus={locus} path="go" label="Gene Ontology Details" />}
        >
          <GoOverview locus={locus} />
        </SgdSection>
      )}

      {has('go_tab') && (
        <section id="functional_networks" className="sgd-section" style={hasNetworks ? undefined : { display: 'none' }}>
          <h2>
            Functional Networks{' '}
            <InfoDropdown>
              Functional Networks display how gene products work together in biological systems. The Shared
              Annotations network shows genes with similar GO annotations, suggesting functional relationships.
              GO-CAMs (Gene Ontology Causal Activity Models) are manually curated pathway models that illustrate how
              molecular activities of multiple gene products connect through causal relationships to carry out
              biological processes.
            </InfoDropdown>
          </h2>
          <hr />
          <FunctionalNetworks locus={locus} onAvailable={onNetworks} />
        </section>
      )}

      {locus.complexes?.length > 0 && (
        <SgdSection id="complex" title="Complex"
          info="Macromolecular complex annotations are imported from the Complex Portal.">
          <div className="panel">
            <ul className="sgd-disc">
              {locus.complexes.map((c) => (
                <li key={c.format_name}><SgdLink link={`/complex/${c.format_name}`}>{c.display_name}</SgdLink></li>
              ))}
            </ul>
          </div>
        </SgdSection>
      )}

      {locus.pathways?.length > 0 && (
        <SgdSection id="pathway" title="Metabolic Pathways"
          info="Biochemical pathways involving this gene product in small molecule metabolism, from SGD's YeastPathways.">
          <div className="panel">
            <ul className="sgd-disc">
              {locus.pathways.map((p, i) => (
                <li key={p.pathway?.link || i}><SgdLink link={p.pathway?.link}>{p.pathway?.display_name}</SgdLink></li>
              ))}
            </ul>
          </div>
        </SgdSection>
      )}

      {has('phenotype_tab') && (
        <SgdSection
          id="phenotype"
          title="Phenotype"
          info="Phenotype annotations for a gene are curated single mutant phenotypes that require an observable, a qualifier, a mutant type, strain background, and a reference. Annotations are classified as classical genetics or high-throughput."
          aside={<DetailsLink locus={locus} path="phenotype" label="Phenotype Details" />}
        >
          {locus.phenotype_overview?.paragraph && (
            <dl className="key-value"><dt>Summary</dt><dd><SgdHtml html={locus.phenotype_overview.paragraph} /></dd></dl>
          )}
          {Object.keys(locus.phenotype_overview?.classical_phenotypes || {}).length
            + Object.keys(locus.phenotype_overview?.large_scale_phenotypes || {}).length === 0
            ? <p>No phenotype data available.</p>
            : (
              <>
                <PhenotypeGroup title="Classical Genetics" groups={locus.phenotype_overview.classical_phenotypes} />
                <PhenotypeGroup title="Large-scale Survey" groups={locus.phenotype_overview.large_scale_phenotypes} />
              </>
            )}
        </SgdSection>
      )}

      {has('disease_tab') && (
        <SgdSection
          id="disease"
          title="Disease"
          info="Disease Annotations consist of a gene product, a term from the Disease Ontology (DO) and an evidence code. SGD provides manually curated DO Annotations derived from the literature."
          aside={<DetailsLink locus={locus} path="disease" label="Disease Details" />}
        >
          {locus.disease_overview?.paragraph && (
            <dl className="key-value"><dt>Summary</dt><dd><SgdHtml html={locus.disease_overview.paragraph} /></dd></dl>
          )}
          {(locus.disease_overview?.manual_disease_terms?.length || 0)
            + (locus.disease_overview?.htp_disease_terms?.length || 0) === 0
            ? <p>No Disease Ontology data available.</p>
            : (
              <>
                {locus.disease_overview.manual_disease_terms?.length > 0 && (
                  <div className="panel"><h3>Manually Curated</h3><TermList terms={locus.disease_overview.manual_disease_terms} /></div>
                )}
                {locus.disease_overview.htp_disease_terms?.length > 0 && (
                  <div className="panel"><h3>High-Throughput</h3><TermList terms={locus.disease_overview.htp_disease_terms} /></div>
                )}
              </>
            )}
        </SgdSection>
      )}

      {has('interaction_tab') && (
        <SgdSection
          id="interaction"
          title="Interaction"
          info="Interaction annotations are curated by BioGRID and include physical or genetic interactions observed between at least two genes."
          aside={<DetailsLink locus={locus} path="interaction" label="Interaction Details" />}
        >
          {locus.interaction_overview?.paragraph && (
            <dl className="key-value"><dt>Summary</dt><dd><SgdHtml html={locus.interaction_overview.paragraph} /></dd></dl>
          )}
          {!locus.interaction_overview?.total_interactions ? <p>No interaction data available.</p> : (
            <>
              <p>
                <Link to={`${SC_LOCUS_BASE}/${locus.sgdid}/interaction`}>{locus.interaction_overview.total_interactions}</Link>
                {' '}total interactions for {locus.interaction_overview.total_interactors} unique genes
              </p>
              <div className="panel">
                <Link to={`${SC_LOCUS_BASE}/${locus.sgdid}/interaction`} title="View Interaction Details">
                  <InteractionVenn overview={locus.interaction_overview} />
                </Link>
              </div>
            </>
          )}
        </SgdSection>
      )}

      {has('regulation_tab') && (
        <SgdSection
          id="regulation"
          title="Regulation"
          info="The number of putative Regulators (genes that regulate it) and Targets (genes it regulates) for the given locus, based on experimental evidence, including high-throughput data."
          aside={<DetailsLink locus={locus} path="regulation" label="Regulation Details" />}
        >
          {locus.regulation_summary && (
            <dl className="key-value"><dt>Summary</dt><dd><SgdHtml html={locus.regulation_summary} /></dd></dl>
          )}
          {(locus.regulation_overview?.regulator_count || 0) + (locus.regulation_overview?.target_count || 0) === 0
            ? <p>No regulation data available.</p>
            : <div className="panel"><RegulationBars overview={locus.regulation_overview} /></div>}
        </SgdSection>
      )}

      {has('expression_tab') && (
        <SgdSection
          id="expression"
          title="Expression"
          info="Expression data are derived from records contained in the Gene Expression Omnibus (GEO), and are first log2 transformed and normalized. The histogram division at 0.0 separates the down-regulated (green) conditions and datasets from those that are up-regulated (red). Click &quot;Expression Details&quot; to view all expression annotations and details for this locus."
          aside={<DetailsLink locus={locus} path="expression" label="Expression Details" />}
        >
          <SummaryExpressionChart locus={locus} onOpen={() => navigate(`${SC_LOCUS_BASE}/${locus.sgdid}/expression`)} />
        </SgdSection>
      )}

      {locus.paragraph?.text && (
        <SgdSection id="paragraph" title="Summary Paragraph"
          info="A summary of the locus, written by SGD Biocurators following a thorough review of the literature.">
          <SgdHtml html={locus.paragraph.text} as="p" />
        </SgdSection>
      )}

      {has('literature_tab') && (
        <SgdSection id="literature" title="All Curated Literature"
          info="All manually curated literature for the specified gene, shown as a count of references by year of publication followed by the most recent papers. Click &quot;Literature Details&quot; or &quot;See all&quot; to view all literature information for this locus."
          aside={<DetailsLink locus={locus} path="literature" label="Literature Details" />}>
          {(lit.primary_count || 0) + (lit.additional_count || 0) + (lit.review_count || 0) === 0
            ? <p>No literature data available.</p>
            : <LiteratureTrend locus={locus} />}
        </SgdSection>
      )}

      {lspHistory.length > 0 && (
        <SgdSection id="history" title="History">
          <HistoryTable rows={lspHistory} downloadName={`${locus.display_name}_history`} />
        </SgdSection>
      )}

      {locus.references?.length > 0 && (
        <SgdSection
          id="reference"
          title="References Cited on this Page"
          label={locus.references.length}
          info="List of references used specifically on this page as citations for information in the Overview (e.g. gene names, aliases, Descriptions), Summary Paragraph, or History sections. The complete list of curated references associated with this locus can be found by clicking on the &quot;Literature&quot; tab for this locus."
        >
          <CitedReferences references={locus.references} />
        </SgdSection>
      )}

      {seqUrls('LOCUS_LSP_RESOURCES').length > 0 && (
        <SgdSection id="resources" title="Resources">
          <div className="panel">
            <p><ResourceList urls={urls} category="LOCUS_LSP_RESOURCES" /></p>
          </div>
        </SgdSection>
      )}
    </SgdTabLayout>
  );
}

export default SgdSummaryTab;
