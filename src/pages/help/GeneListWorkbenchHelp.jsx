import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import '../InfoPages.css';

function GeneListWorkbenchHelp() {
  const { hash } = useLocation();

  // Jump to a section when linked from a workbench tab (e.g. #network)
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="info-page">
      <div className="info-page-content">
        <h1>Gene List Workbench Help</h1>
        <hr />

        <div className="info-section">
          <p>
            The <Link to="/gene-list-workbench">Gene List Workbench</Link> analyzes a list of genes
            from one organism in one place: enriched GO terms, phenotypes, regulators and protein
            domains, a network of how the genes are connected, expression across RNA-seq studies,
            orthologs in other species, and data downloads.
          </p>
          <ul>
            <li><a href="#building-a-list">Building a gene list</a></li>
            <li><a href="#settings">Enrichment settings</a></li>
            <li><a href="#enrichment">Enrichment tabs</a></li>
            <li><a href="#network">Network</a></li>
            <li><a href="#coexpression">How co-expression is measured</a></li>
            <li><a href="#other-tabs">Expression, Orthologs and Download</a></li>
          </ul>
        </div>

        <div className="info-section">
          <h2 id="building-a-list">Building a gene list</h2>
          <p>Choose the organism, then build the list in one of these ways:</p>
          <ul>
            <li>
              <strong>Paste genes</strong>: standard gene names (e.g. ALS3) or systematic names
              (e.g. C3_04530C_A, orf19.1816), one per line.
            </li>
            <li>
              <strong>GO term</strong>: all genes annotated to the term, optionally including more
              specific (descendant) terms and computational annotations.
            </li>
            <li><strong>GO Slim</strong>: all genes mapped to a GO Slim term.</li>
            <li>
              <strong>Phenotype</strong>: all genes annotated to an observable, optionally including
              more specific observables.
            </li>
            <li>
              <strong>Regulator targets</strong>: the documented targets of a transcriptional
              regulator, from PathoYeastract and CGD curation, with any evidence, DNA-binding
              evidence only, or expression evidence only.
            </li>
            <li><strong>Protein domain</strong>: all genes whose protein has an InterPro domain.</li>
            <li>
              <strong>Co-expressed genes</strong>: a gene and the genes most often co-expressed with
              it across CGD&apos;s RNA-seq studies, best first (see{' '}
              <a href="#coexpression">How co-expression is measured</a>).
            </li>
            <li><strong>Virulence category</strong>: the virulence factors in the chosen categories.</li>
            <li><strong>Paper</strong>: the genes a paper (by PubMed ID) is about in the Literature Guide.</li>
          </ul>
          <p>
            Select <strong>Analyze</strong>. The workbench reports how many entries were recognized;
            unrecognized names are listed so you can correct them. A gene entered under two names
            (for example ACT1 and C1_13700W_A) is counted once.
          </p>
          <p>
            A list built from a term is enriched for that term by construction: a list of a
            regulator&apos;s targets always returns that regulator on the Regulators tab (when the
            same evidence is counted). Look past it to the other results.
          </p>
        </div>

        <div className="info-section">
          <h2 id="settings">Enrichment settings</h2>
          <p>The settings above the tabs apply to all four enrichment tabs:</p>
          <ul>
            <li>
              <strong>Enrichment FDR cutoff</strong>: terms are listed when their Benjamini-Hochberg
              corrected p-value is at or below this value (0.01, 0.05, 0.1 or 0.2; default 0.05).
            </li>
            <li>
              <strong>Background</strong>: by default the whole genome of the organism. Choose
              &quot;use a custom background&quot; to paste your own, for example all genes detected
              in your experiment.
            </li>
          </ul>
        </div>

        <div className="info-section">
          <h2 id="enrichment">Enrichment tabs</h2>
          <p>
            Each tab lists the terms shared by more genes in your list than expected by chance,
            given how common they are in the background. A term is tested only when at least 2
            genes in your list have it.
          </p>
          <ul>
            <li>
              <strong>GO Enrichment</strong>: GO terms; a gene counts toward a term&apos;s broader
              parent terms too. To use more options, follow &quot;Change settings in GO Term
              Finder&quot;, which carries your list over.
            </li>
            <li>
              <strong>Phenotype Enrichment</strong>: phenotypes, matched on observable, mutant type
              and qualifier.
            </li>
            <li>
              <strong>Regulators</strong>: transcriptional regulators with more targets in your list
              than expected. &quot;Count associations with&quot; limits the regulator-target pairs to
              DNA-binding or expression evidence.
            </li>
            <li><strong>Protein Domains</strong>: InterPro domains and families over-represented in your list.</li>
          </ul>
          <p>
            How the test works, what each number in the summary line and the table means, and
            worked examples for phenotypes and regulators are on the{' '}
            <Link to="/help/enrichment-methodology">Enrichment Methodology</Link> page (see{' '}
            <Link to="/help/enrichment-methodology#regulator-enrichment">regulator enrichment</Link> and{' '}
            <Link to="/help/enrichment-methodology#domain-enrichment">protein domain enrichment</Link>).
          </p>
        </div>

        <div className="info-section">
          <h2 id="network">Network</h2>
          <p>
            The Network tab draws the genes in your list as circles and the connections between
            them as lines. Tick the kinds of connection to draw:
          </p>
          <table className="info-table">
            <thead>
              <tr><th>Connection</th><th>Two genes are connected when</th></tr>
            </thead>
            <tbody>
              <tr>
                <td>Physical interaction</td>
                <td>
                  They interact physically (BioGRID and CGD curation, e.g. two-hybrid or affinity
                  capture).
                </td>
              </tr>
              <tr>
                <td>Genetic interaction</td>
                <td>
                  They interact genetically (e.g. synthetic lethality, dosage rescue, phenotypic
                  enhancement or suppression).
                </td>
              </tr>
              <tr>
                <td>Regulation</td>
                <td>
                  One is a documented regulator of the other (arrow from regulator to target),
                  with the evidence chosen under &quot;Regulation evidence&quot;. The default is DNA
                  binding: with any evidence, broad regulators such as EFG1 connect to a large part
                  of most lists.
                </td>
              </tr>
              <tr>
                <td>Co-expression</td>
                <td>
                  One is among the other&apos;s 50 most co-expressed genes in the genome (dashed line;
                  see <a href="#coexpression">How co-expression is measured</a>).
                </td>
              </tr>
              <tr>
                <td>Shared GO terms</td>
                <td>
                  They share at least 2 specific GO terms (terms with at most 100 genes in the genome),
                  not counting computational annotations or NOT annotations.
                </td>
              </tr>
              <tr>
                <td>Shared protein domain</td>
                <td>They share an InterPro domain found in at most 50 genes of the genome.</td>
              </tr>
              <tr>
                <td>Shared phenotypes</td>
                <td>
                  They share at least 2 phenotypes with at most 100 genes each, not counting
                  &quot;normal&quot; phenotypes.
                </td>
              </tr>
              <tr>
                <td>Same paper</td>
                <td>A paper about at most 20 genes is about both (Literature Guide).</td>
              </tr>
            </tbody>
          </table>
          <p>
            Thicker lines mean stronger connections of that kind: more reported interactions, a
            higher co-expression score, or more shared terms. Shared terms are limited to specific
            ones because broad terms (e.g. &quot;nucleus&quot;) would connect almost every gene.
            Other options:
          </p>
          <ul>
            <li>
              <strong>Add genes outside the list</strong>: adds up to the chosen number of genes that
              are not in your list but connect at least 2 list genes by interactions or regulation
              (drawn as diamonds), most connected first. Useful for finding a shared regulator or
              partner.
            </li>
            <li>
              <strong>Draw shared terms as nodes</strong>: draws each shared GO term, domain,
              phenotype or paper as its own node joined to its genes, instead of joining the genes
              directly.
            </li>
            <li><strong>Hide unconnected genes</strong>: leaves out list genes with no connections.</li>
          </ul>
          <p>
            Click a gene, term or connection to see its details, with links. Large networks show the
            strongest connections of each kind (a note says how many were left out). The layout is
            recalculated each time, so the picture can differ between visits even for the same
            list. Download the connections as a TSV file or the picture as PNG.
          </p>
        </div>

        <div className="info-section">
          <h2 id="coexpression">How co-expression is measured</h2>
          <p>
            Co-expression is calculated from the RNA-seq studies on the{' '}
            <Link to="/help/expression">Expression</Link> tab, using fold changes against each
            study&apos;s reference condition. It follows the approach of SPELL (Hibbs et al. 2007),
            used by SGD:
          </p>
          <ol>
            <li>
              Within each study with at least 6 conditions, the correlation between every pair of
              genes is calculated across that study&apos;s conditions. Genes that barely change in a
              study, or are missing from many of its conditions, are left out for that study.
            </li>
            <li>
              Each study&apos;s correlations are put on a common scale, so a study in which most genes
              are correlated does not outweigh one in which few are.
            </li>
            <li>
              The scores are averaged across the studies in which both genes were measured (at least
              3 studies, or all of them if there are fewer).
            </li>
          </ol>
          <p>
            A higher score means the two genes go up and down together across more studies. Because
            each study counts equally, one large study cannot dominate the result.
          </p>
          <p>
            Co-expression needs at least 2 studies with 6 or more conditions, so it is available for{' '}
            <em>C. albicans</em>, <em>C. auris</em>, <em>C. glabrata</em> and <em>C. parapsilosis</em>,
            but not yet for <em>C. dubliniensis</em> or <em>C. tropicalis</em>. After a new RNA-seq
            study is added, co-expression is briefly unavailable until the expression data are
            reprocessed.
          </p>
        </div>

        <div className="info-section">
          <h2 id="other-tabs">Expression, Orthologs and Download</h2>
          <ul>
            <li>
              <strong>Expression</strong>: a heatmap of RNA-seq fold changes for the first 50 genes
              in your list across all studies in CGD for that organism. The expression matrix
              download covers the whole list. See <Link to="/help/expression">Expression Help</Link>.
            </li>
            <li>
              <strong>Orthologs</strong>: one row per gene, with its orthologs in each other
              <em> Candida</em> species and <em>S. cerevisiae</em>.
            </li>
            <li>
              <strong>Download</strong>: sequences, coordinates, GO and phenotype annotations,
              orthologs, interactions, the regulators of each gene, Literature Guide papers and
              protein domains for the whole list. See{' '}
              <Link to="/help/batch-download">Batch Download Help</Link> for the file formats.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default GeneListWorkbenchHelp;
