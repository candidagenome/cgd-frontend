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
            from one organism in one place: a table of the genes, enriched GO terms, phenotypes,
            regulators and protein domains, GO Slim terms, a network of how the genes are connected,
            their interaction partners, expression across RNA-seq studies, orthologs in other species,
            where the genes are on the chromosomes, their sequences and pattern matches, and data
            downloads.
          </p>
          <ul>
            <li><a href="#building-a-list">Building a gene list</a></li>
            <li><a href="#genes">Genes</a></li>
            <li><a href="#settings">Enrichment settings</a></li>
            <li><a href="#enrichment">Enrichment tabs</a></li>
            <li><a href="#go-slim">GO Slim</a></li>
            <li><a href="#network">Network</a></li>
            <li><a href="#interactions">Interactions</a></li>
            <li><a href="#coexpression">How co-expression is measured</a></li>
            <li><a href="#other-tabs">Expression, Orthologs and Download</a></li>
            <li><a href="#chromosome-map">Chromosome Map</a></li>
            <li><a href="#sequences">Sequences</a></li>
            <li><a href="#links">Linking to a tab</a></li>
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
          <h2 id="genes">Genes</h2>
          <p>
            The first tab is a table with one row per gene of your list. Choose the columns with
            &quot;Choose columns&quot;:
          </p>
          <ul>
            <li>
              <strong>Identifiers</strong>: systematic name, Assembly 21 ID (orf19, <em>C. albicans</em>),
              aliases, feature type, qualifier (Verified, Uncharacterized, Dubious) and description.
            </li>
            <li><strong>Location</strong>: chromosome, start, end and strand in the current assembly.</li>
            <li>
              <strong>Annotations</strong>: GO terms of each aspect (NOT annotations left out),
              phenotypes and InterPro domains. A <em>C. albicans</em> gene includes the annotations of
              both alleles.
            </li>
            <li>
              <strong>Connections</strong>: how many genes it interacts with physically and
              genetically, its documented regulators, how many targets it regulates (any evidence),
              and its Literature Guide papers.
            </li>
          </ul>
          <p>
            Click a column header to sort, type in &quot;Filter rows&quot; to keep matching rows, and hover
            over a cell to see all its entries. &quot;Download TSV&quot; saves the shown columns; &quot;all
            columns&quot; saves every column.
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
              Finder&quot;, which carries your list over. <strong>Draw graph</strong> draws one aspect
              as GO Term Finder does: the 60 most significant enriched terms coloured by p-value, with
              every ancestor up to the root, and each gene in a box under the most specific enriched
              terms it is annotated to. Zoom, pan, and download it as PNG.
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
          <h2 id="go-slim">GO Slim</h2>
          <p>
            GO Slim Mapper for your list: for each term of the Candida GO-Slim in the chosen aspect,
            how many list genes are annotated to it or a more specific term, next to the number of
            genes in the whole genome. A gene can count for several terms. The last rows list the
            genes annotated only to terms outside the slim and the genes with no annotation in the
            aspect. Download the table as TSV, or follow &quot;More options in GO Slim Mapper&quot;,
            which carries your list over.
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
          <h2 id="interactions">Interactions</h2>
          <p>
            Each list gene&apos;s interaction partners (BioGRID and CGD curation): one row per gene,
            partner and kind, physical or genetic, over every interaction record of that kind, with
            the experiment types, sources, number of records and PubMed IDs. &quot;Partners per
            gene&quot; counts each gene&apos;s physical and genetic partners and how many are both.
            Filter by kind, gene, partners in your list or any text; download the rows as TSV; or
            &quot;Analyze the partners&quot; to make the shown partners a new list.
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

        <div className="info-section">
          <h2 id="chromosome-map">Chromosome Map</h2>
          <p>
            Where the list genes are: the chromosomes (or contigs) of the current assembly side by
            side, to one scale, each gene a tick with its name. Names are pushed apart so they do not
            overlap; a chromosome with more list genes than fit shows ticks and a count. Hover over a
            gene for its coordinates and click it to open its page. Sequences with at least 10 genes
            are drawn, plus any that carry a list gene; &quot;Only sequences with list genes&quot; hides
            the rest. Download the map as SVG or PNG, or the coordinates as TSV. The{' '}
            <Link to="/genome-snapshot/C_albicans_SC5314">Genome Snapshot</Link> link shows the whole
            genome of the organism.
          </p>
        </div>

        <div className="info-section">
          <h2 id="sequences">Sequences</h2>
          <ul>
            <li>
              <strong>Sequences of the list</strong>: genomic DNA (start to stop, with introns), genomic
              DNA with up to 10,000 bp upstream and downstream, coding sequence or protein for every list
              gene, shown as FASTA (lists of up to 200 genes) or downloaded.
            </li>
            <li>
              <strong>Pattern matching</strong>: <Link to="/help/patmatch">PatMatch</Link> limited to the
              list genes: their coding DNA, genomic DNA (with or without 1 kb up- and downstream) or
              proteins, both alleles for <em>C. albicans</em>, with up to 3 mismatches. Download the
              hits as TSV, or analyze the genes with hits as a new list. &quot;Whole genome in
              PatMatch&quot; runs the pattern over every gene.
            </li>
            <li>
              <strong>Sequence tools for each gene</strong>: links that open{' '}
              <Link to="/seq-tools">Gene/Sequence Resources</Link>,{' '}
              <Link to="/restriction-mapper">Restriction Mapper</Link>,{' '}
              <Link to="/webprimer">Web Primer</Link> and <Link to="/blast">BLAST</Link> with the gene
              filled in.
            </li>
          </ul>
        </div>

        <div className="info-section">
          <h2 id="links">Linking to a tab</h2>
          <p>
            Add <code>tab=</code> to a workbench link to open that tab once the list is analyzed:{' '}
            <code>genes</code>, <code>go</code>, <code>goslim</code>, <code>phenotype</code>,{' '}
            <code>regulators</code>, <code>domains</code>, <code>network</code>,{' '}
            <code>interactions</code>, <code>expression</code>, <code>orthologs</code>,{' '}
            <code>chromosomes</code>, <code>sequences</code> or <code>download</code>. For example{' '}
            <Link to="/gene-list-workbench?organism=3&tab=chromosomes&genes=ALS3,HWP1,ECE1">
              /gene-list-workbench?organism=3&amp;tab=chromosomes&amp;genes=ALS3,HWP1,ECE1
            </Link>{' '}
            fills in the list; select Analyze to run it.
          </p>
        </div>
      </div>
    </div>
  );
}

export default GeneListWorkbenchHelp;
