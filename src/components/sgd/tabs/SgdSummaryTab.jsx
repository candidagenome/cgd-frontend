import React from 'react';
import { Link } from 'react-router-dom';
import { SgdSection, SgdTabLayout } from '../SgdLayout';
import InteractionVenn from './SgdInteractionVenn';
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
          {go.go_slim?.length > 0 && (
            <dl className="key-value">
              <dt>GO Slim terms</dt>
              <dd>
                <ul className="sgd-inline-list">
                  {[...new Map(go.go_slim.map((t) => [t.link, t])).values()].map((t) => (
                    <li key={t.link}><SgdLink link={t.link}>{t.display_name}</SgdLink></li>
                  ))}
                </ul>
              </dd>
            </dl>
          )}
          {go.date_last_reviewed && <p><small>Last reviewed: {go.date_last_reviewed}</small></p>}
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

const LITERATURE_COUNTS = [
  ['primary_count', 'Primary'],
  ['additional_count', 'Additional'],
  ['review_count', 'Reviews'],
  ['go_count', 'Gene Ontology'],
  ['phenotype_count', 'Phenotype'],
  ['disease_count', 'Disease'],
  ['interaction_count', 'Interaction'],
  ['regulation_count', 'Regulation'],
  ['ptm_count', 'Post-translational Modifications'],
  ['funComplement_count', 'Functional Complementation'],
  ['htp_count', 'High-throughput'],
];

const RESOURCE_GROUPS = [
  ['LOCUS_PHENOTYPE_RESOURCES_MUTANT_STRAINS', 'Mutant Strains'],
  ['LOCUS_PHENOTYPE_RESOURCES_PHENOTYPE_RESOURCES', 'Phenotype Resources'],
  ['LOCUS_PROTEIN_PROTEIN_DATABASES', 'Protein Databases'],
  ['LOCUS_PROEIN_LOCALIZATION', 'Localization'],
  ['LOCUS_PROTEIN_MODIFICATIONS', 'Modifications'],
  ['LOCUS_PROTEIN_HOMOLOGS', 'Homologs'],
  ['LOCUS_INTERACTION', 'Interaction Resources'],
  ['LOCUS_REGULATION_RESOURCES', 'Regulation Resources'],
  ['LOCUS_EXPRESSION', 'Expression Resources'],
  ['LOCUS_LSP_RESOURCES', 'Other Resources'],
];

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

  const sections = [
    { id: 'overview', label: 'Overview' },
    has('sequence_section') && { id: 'sequence', label: 'Sequence' },
    has('protein_tab') && { id: 'protein', label: 'Protein' },
    locus.alleles?.length > 0 && { id: 'allele', label: 'Alleles' },
    has('go_tab') && { id: 'go', label: 'Gene Ontology' },
    locus.complexes?.length > 0 && { id: 'complex', label: 'Complex' },
    locus.pathways?.length > 0 && { id: 'pathway', label: 'Pathways' },
    has('phenotype_tab') && { id: 'phenotype', label: 'Phenotype' },
    has('disease_tab') && { id: 'disease', label: 'Disease' },
    has('interaction_tab') && { id: 'interaction', label: 'Interaction' },
    has('regulation_tab') && { id: 'regulation', label: 'Regulation' },
    locus.paragraph?.text && { id: 'paragraph', label: 'Summary Paragraph' },
    has('literature_tab') && { id: 'literature', label: 'Literature' },
    locus.references?.length > 0 && { id: 'reference', label: 'References' },
    urls.length > 0 && { id: 'resources', label: 'Resources' },
  ];

  const isStandardName = locus.gene_name != null;

  return (
    <SgdTabLayout locus={locus} sections={sections}>
      <section id="overview" className="sgd-section">
        <h1>{isStandardName ? `${locusTitle(locus)} Overview` : locus.display_name}</h1>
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
        <SgdSection id="allele" title="Alleles" label={locus.alleles.length}
          info="Alleles of this gene curated by SGD. Click an allele to view it at SGD.">
          <div className="panel">
            <ul className="sgd-inline-list">
              {locus.alleles.map((a) => (
                <li key={a.link_url}><SgdLink link={a.link_url}>{a.display_name}</SgdLink></li>
              ))}
            </ul>
          </div>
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

      {locus.paragraph?.text && (
        <SgdSection id="paragraph" title="Summary Paragraph"
          info="A summary of the locus, written by SGD Biocurators following a thorough review of the literature.">
          <SgdHtml html={locus.paragraph.text} as="p" />
          {locus.paragraph.date_edited && <p><small>Summary paragraph last updated: {locus.paragraph.date_edited}</small></p>}
        </SgdSection>
      )}

      {has('literature_tab') && (
        <SgdSection id="literature" title="All Curated Literature"
          info="All manually curated literature for the specified gene, organized into topics according to their relevance to the gene."
          aside={<DetailsLink locus={locus} path="literature" label="Literature Details" />}>
          <dl className="key-value">
            {LITERATURE_COUNTS.filter(([key]) => lit[key]).map(([key, label]) => (
              <React.Fragment key={key}><dt>{label}</dt><dd>{lit[key]}</dd></React.Fragment>
            ))}
            {lit.total_count != null && <><dt>Total</dt><dd><strong>{lit.total_count}</strong></dd></>}
          </dl>
        </SgdSection>
      )}

      {locus.references?.length > 0 && (
        <SgdSection id="reference" title="References" label={locus.references.length}>
          <ol className="sgd-references">
            {[...locus.references]
              .sort((a, b) => (locus.reference_mapping?.[String(a.id)] || 0) - (locus.reference_mapping?.[String(b.id)] || 0))
              .map((r) => (
                <li key={r.id} value={locus.reference_mapping?.[String(r.id)]}>
                  <SgdLink link={r.link}>{r.display_name}</SgdLink>{' '}
                  {r.citation?.replace(r.display_name, '').trim()}
                  {r.pubmed_id && <> <small>PMID:{r.pubmed_id}</small></>}
                </li>
              ))}
          </ol>
        </SgdSection>
      )}

      {urls.length > 0 && (
        <SgdSection id="resources" title="Resources">
          <dl className="key-value">
            {RESOURCE_GROUPS.filter(([cat]) => urls.some((u) => u.category === cat)).map(([cat, label]) => (
              <React.Fragment key={cat}>
                <dt>{label}</dt>
                <dd><ResourceList urls={urls} category={cat} /></dd>
              </React.Fragment>
            ))}
          </dl>
        </SgdSection>
      )}
    </SgdTabLayout>
  );
}

export default SgdSummaryTab;
