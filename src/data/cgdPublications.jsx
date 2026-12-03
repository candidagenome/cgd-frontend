/**
 * CGD's own publications, newest first: the single source for the How to Cite page, the CGD Publications
 * page, the site footer and the help pages' "please cite CGD" boxes, so they always agree.
 * Metadata from PubMed. The first entry is the paper to cite.
 */
import React from 'react';
import { Link } from 'react-router-dom';

const C = () => <em>Candida</em>;

const CGD_PUBLICATIONS = [
  {
    pmid: '43121227',
    year: 2026,
    authors: 'Lew-Smith J, Weng S, Sherlock G.',
    title: <>The <C /> Genome Database: New Interface and New Tools.</>,
    journal: <><em>Genetics.</em> 2026 Dec 2; iyag286.</>,
    doi: '10.1093/genetics/iyag286',
  },
  {
    pmid: '39776186',
    year: 2025,
    authors: 'Lew-Smith J, Binkley J, Sherlock G.',
    title: <>The <C /> Genome Database: annotation and visualization updates.</>,
    journal: <><em>Genetics.</em> 2025 Mar 17; <strong>229(3)</strong>:iyaf001.</>,
    doi: '10.1093/genetics/iyaf001',
  },
  {
    pmid: '36008656',
    year: 2022,
    authors: 'Skrzypek MS, Binkley J, Sherlock G.',
    title: <>How to use the <C /> Genome Database.</>,
    journal: <><em>Methods Mol Biol.</em> 2022; <strong>2542</strong>:55-69.</>,
    doi: '10.1007/978-1-0716-2549-1_4',
  },
  {
    pmid: '29761455',
    year: 2018,
    authors: 'Skrzypek MS, Binkley J, Sherlock G.',
    title: <>Using the <C /> Genome Database.</>,
    journal: <><em>Methods Mol Biol.</em> 2018; <strong>1757</strong>:31-47.</>,
    doi: '10.1007/978-1-4939-7737-6_3',
  },
  {
    pmid: '27738138',
    year: 2017,
    authors: 'Skrzypek MS, Binkley J, Binkley G, Miyasato SR, Simison M, Sherlock G.',
    title: (
      <>
        The <C /> Genome Database (CGD): incorporation of Assembly 22, systematic identifiers and visualization of
        high throughput sequencing data.
      </>
    ),
    journal: <><em>Nucleic Acids Res.</em> 2017 Jan 4; <strong>45(D1)</strong>:D592-D596.</>,
    doi: '10.1093/nar/gkw924',
  },
  {
    pmid: '24185697',
    year: 2014,
    authors: 'Binkley J, Arnaud MB, Inglis DO, Skrzypek MS, Shah P, Wymore F, Binkley G, Miyasato SR, Simison M, '
      + 'Sherlock G.',
    title: (
      <>
        The <C /> Genome Database: the new homology information page highlights protein similarity and phylogeny.
      </>
    ),
    journal: <><em>Nucleic Acids Res.</em> 2014 Jan; <strong>42(Database issue)</strong>:D711-6.</>,
    doi: '10.1093/nar/gkt1046',
  },
  {
    pmid: '23143685',
    year: 2013,
    authors: 'Inglis DO, Skrzypek MS, Arnaud MB, Binkley J, Shah P, Wymore F, Sherlock G.',
    title: (
      <>
        Improved Gene Ontology annotation for biofilm formation, filamentous growth and phenotypic switching
        in <em>Candida albicans</em>.
      </>
    ),
    journal: <><em>Eukaryot Cell.</em> 2013 Jan; <strong>12(1)</strong>:101-8.</>,
    doi: '10.1128/EC.00238-12',
  },
  {
    pmid: '22064862',
    year: 2012,
    authors: 'Inglis DO, Arnaud MB, Binkley J, Shah P, Skrzypek MS, Wymore F, Binkley G, Miyasato SR, Simison M, '
      + 'Sherlock G.',
    title: (
      <>
        The <C /> genome database incorporates multiple <C /> species: multispecies search and analysis tools with
        curated gene and protein information for <em>Candida albicans</em> and <em>Candida glabrata</em>.
      </>
    ),
    journal: <><em>Nucleic Acids Res.</em> 2012 Jan; <strong>40(Database issue)</strong>:D667-74.</>,
    doi: '10.1093/nar/gkr945',
  },
  {
    pmid: '19808938',
    year: 2010,
    authors: 'Skrzypek MS, Arnaud MB, Costanzo MC, Inglis DO, Shah P, Binkley G, Miyasato SR, Sherlock G.',
    title: <>New tools at the <C /> Genome Database: biochemical pathways and full-text literature search.</>,
    journal: <><em>Nucleic Acids Res.</em> 2010 Jan; <strong>38(Database issue)</strong>:D428-32.</>,
    doi: '10.1093/nar/gkp836',
  },
  {
    pmid: '19577928',
    year: 2009,
    authors: 'Arnaud MB, Costanzo MC, Shah P, Skrzypek MS, Sherlock G.',
    title: <>Gene Ontology and the annotation of pathogen genomes: the case of <em>Candida albicans</em>.</>,
    journal: <><em>Trends Microbiol.</em> 2009 Jul; <strong>17(7)</strong>:295-303.</>,
    doi: '10.1016/j.tim.2009.04.007',
  },
  {
    pmid: '19465905',
    year: 2009,
    authors: 'Butler G, Rasmussen MD, Lin MF, Santos MA, Sakthikumar S, Munro CA, et al.',
    title: <>Evolution of pathogenicity and sexual reproduction in eight <C /> genomes.</>,
    journal: <><em>Nature.</em> 2009 Jun 4; <strong>459(7247)</strong>:657-62.</>,
    doi: '10.1038/nature08064',
  },
  {
    pmid: '17090582',
    year: 2007,
    authors: 'Arnaud MB, Costanzo MC, Skrzypek MS, Shah P, Binkley G, Lane C, Miyasato SR, Sherlock G.',
    title: <>Sequence resources at the <C /> Genome Database.</>,
    journal: <><em>Nucleic Acids Res.</em> 2007 Jan; <strong>35(Database issue)</strong>:D452-6.</>,
    doi: '10.1093/nar/gkl899',
  },
  {
    pmid: '16879419',
    year: 2006,
    authors: 'Costanzo MC, Arnaud MB, Skrzypek MS, Binkley G, Lane C, Miyasato SR, Sherlock G.',
    title: <>The <C /> Genome Database: facilitating research on <em>Candida albicans</em> molecular biology.</>,
    journal: <><em>FEMS Yeast Res.</em> 2006 Aug; <strong>6(5)</strong>:671-84.</>,
    doi: '10.1111/j.1567-1364.2006.00074.x',
    onRequest: true,
  },
  {
    pmid: '15608216',
    year: 2005,
    authors: 'Arnaud MB, Costanzo MC, Skrzypek MS, Binkley G, Lane C, Miyasato SR, Sherlock G.',
    title: (
      <>
        The <C /> Genome Database (CGD), a community resource for <em>Candida albicans</em> gene and protein
        information.
      </>
    ),
    journal: <><em>Nucleic Acids Res.</em> 2005 Jan 1; <strong>33(Database issue)</strong>:D358-63.</>,
    doi: '10.1093/nar/gki003',
  },
];

/** The paper to cite for CGD */
const CURRENT_CITATION = CGD_PUBLICATIONS[0];

/** One-line citation of the current CGD paper, e.g. for the footer and help pages */
export function CgdCitation({ link = true }) {
  const pub = CURRENT_CITATION;
  const authors = pub.authors.replace(/\.$/, '');
  return (
    <>
      {authors} ({pub.year}). {pub.title}{' '}
      {link ? (
        <a href={`https://doi.org/${pub.doi}`} target="_blank" rel="noopener noreferrer">
          {pub.journal}
        </a>
      ) : (
        pub.journal
      )}{' '}
      doi: {pub.doi}.
    </>
  );
}

/** The full CGD reference list (How to Cite and CGD Publications pages) */
export function CgdPublicationList() {
  return (
    <ul className="reference-list">
      {CGD_PUBLICATIONS.map((pub) => (
        <li key={pub.pmid}>
          {pub.authors}{' '}
          <a href={`https://pubmed.ncbi.nlm.nih.gov/${pub.pmid}/`} target="_blank" rel="noopener noreferrer">
            {pub.title}
          </a>{' '}
          {pub.journal} doi: {pub.doi}.
          <span className="available-link">
            {pub.onRequest ? (
              <Link to="/contact">Available on request.</Link>
            ) : (
              <a href={`https://doi.org/${pub.doi}`} target="_blank" rel="noopener noreferrer">
                Available here.
              </a>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
