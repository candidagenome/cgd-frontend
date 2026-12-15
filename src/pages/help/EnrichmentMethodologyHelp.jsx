import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import '../InfoPages.css';

function EnrichmentMethodologyHelp() {
  const { hash } = useLocation();

  // Jump to a section when linked from a results page (e.g. #phenotype-enrichment)
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="info-page">
      <div className="info-page-content">
        <h1>Enrichment Methodology</h1>
        <hr />

        <div className="info-section">
          <p>
            CGD offers GO, phenotype, regulator and protein domain enrichment for a list of genes in
            the <Link to="/gene-list-workbench">Gene List Workbench</Link>, GO enrichment in the{' '}
            <Link to="/go-term-finder">GO Term Finder</Link>, and the co-expressed gene lists on locus
            pages. This page explains how the results are calculated, so you can interpret them.
          </p>
          <ul>
            <li><a href="#what-enrichment-means">What enrichment tells you</a></li>
            <li><a href="#the-test">The statistical test</a></li>
            <li><a href="#multiple-testing">Correcting for multiple testing</a></li>
            <li><a href="#which-terms-are-listed">Which terms are listed</a></li>
            <li><a href="#go-enrichment">GO enrichment</a></li>
            <li><a href="#phenotype-enrichment">Phenotype enrichment</a></li>
            <li><a href="#regulator-enrichment">Regulator enrichment</a></li>
            <li><a href="#domain-enrichment">Protein domain enrichment</a></li>
            <li><a href="#reading-results">Reading the results table</a></li>
            <li><a href="#example">Worked example: phenotypes</a></li>
            <li><a href="#regulator-example">Worked example: regulators</a></li>
            <li><a href="#tips">Tips for interpreting results</a></li>
          </ul>
        </div>

        <div className="info-section">
          <h2 id="what-enrichment-means">What enrichment tells you</h2>
          <p>
            Enrichment asks whether a term (a GO term, phenotype, regulator or protein domain) is
            shared by more genes in your list than
            you would expect by chance, given how common it is across the whole genome. A term
            annotated to most genes in your list is not necessarily enriched: if it is also
            annotated to most genes in the genome, sharing it is unremarkable.
          </p>
        </div>

        <div className="info-section">
          <h2 id="the-test">The statistical test</h2>
          <p>For each term, four numbers are counted:</p>
          <ul>
            <li><strong>k</strong>: genes in your list annotated to the term</li>
            <li><strong>n</strong>: genes in your list that were recognized</li>
            <li><strong>K</strong>: genes in the background annotated to the term</li>
            <li><strong>N</strong>: genes in the background</li>
          </ul>
          <p>
            The <strong>background</strong> is, by default, every gene-level feature in the organism's
            current genome assembly (ORFs, RNA genes, pseudogenes and annotated repeats), including
            genes with no annotations. Genes in your list without annotations of that kind still count
            in n. The Gene List Workbench (&quot;use a custom background&quot;) and the GO Term Finder
            let you supply your own background, for example all genes detected in your experiment.
          </p>
          <p>
            The <strong>p-value</strong> is the probability of finding k or more annotated genes in a
            random list of n genes drawn from the background (the hypergeometric test). A small
            p-value means the term is shared by more of your genes than chance would explain.
          </p>
        </div>

        <div className="info-section">
          <h2 id="multiple-testing">Correcting for multiple testing</h2>
          <p>
            Every term annotated to enough genes in your list (see below) is tested, often hundreds
            of terms at once, so some small p-values are expected by chance alone. P-values are therefore
            adjusted for the number of terms tested. GO enrichment (the GO Term Finder, the Gene List
            Workbench and locus pages) uses GO::TermFinder&apos;s <strong>Bonferroni</strong> correction:
            the p-value multiplied by the number of terms tested in that ontology, capped at 1. The GO
            Term Finder also offers a simulation correction, or no correction. Phenotype, regulator and
            protein domain enrichment use the Benjamini-Hochberg method; the adjusted value is shown as
            the <strong>FDR</strong> (false discovery rate). An FDR of 0.05 means that about 5% of the
            terms listed at that level are expected to be false positives.
          </p>
        </div>

        <div className="info-section">
          <h2 id="which-terms-are-listed">Which terms are listed</h2>
          <p>A term is listed only when both of these are true:</p>
          <ol>
            <li>
              enough genes in your list are annotated to it: at least <strong>2</strong> (in the GO Term
              Finder, &quot;Min genes&quot; can raise this), and
            </li>
            <li>
              its corrected value (Bonferroni p-value for GO, FDR otherwise) is at or below the cutoff:
              set by &quot;Enrichment cutoff&quot; in the Gene List Workbench (0.01, 0.05, 0.1 or 0.2; default 0.05);
              0.05 on locus pages; set by &quot;P-value&quot; in the GO Term Finder (default 0.01).
            </li>
          </ol>
          <p>
            With a 2-gene minimum, terms annotated to only one gene in your list are never tested,
            however interesting they are, so very short lists can return few or no results. Terms
            that do not reach the minimum are not counted as tested, so they do not make the
            multiple-testing correction stricter.
          </p>
        </div>

        <div className="info-section">
          <h2 id="go-enrichment">GO enrichment</h2>
          <ul>
            <li>
              Calculated with{' '}
              <a href="https://github.com/gsherloc/go-termfinder-python" target="_blank" rel="noopener noreferrer">
                GO::TermFinder
              </a>
              , the method of the original GO Term Finder.
            </li>
            <li>
              Biological process, molecular function and cellular component terms are all tested,
              each ontology separately (the Bonferroni correction counts the terms tested in that
              ontology); results can be filtered by aspect.
            </li>
            <li>
              A gene annotated to a specific term also counts for all of that term's more general
              (ancestor) terms. For example, a gene annotated to "regulation of chitin biosynthetic
              process" also counts toward "regulation of biosynthetic process". This is why broad
              terms often appear alongside specific ones. Annotations with the NOT qualifier are not
              counted.
            </li>
            <li>
              All annotations are used by default, including computational (IEA) annotations. The{' '}
              <Link to="/go-term-finder">GO Term Finder</Link> can restrict the analysis by evidence
              code or annotation type (manually curated, high-throughput, computational). See also{' '}
              <Link to="/help/go-term-finder">GO Term Finder Help</Link>.
            </li>
          </ul>
        </div>

        <div className="info-section">
          <h2 id="phenotype-enrichment">Phenotype enrichment</h2>
          <p>
            For enrichment, a phenotype is the combination of three parts of a phenotype
            annotation:
          </p>
          <ul>
            <li>the <strong>observable</strong> (e.g. resistance to chemicals, filamentous growth),</li>
            <li>the <strong>mutant type</strong> (e.g. null, repressible, overexpression), and</li>
            <li>the <strong>qualifier</strong> (e.g. decreased, increased, abnormal).</li>
          </ul>
          <p>Two annotations count as the same phenotype only when all three agree. In addition:</p>
          <ul>
            <li>
              <strong>Experiment types are combined.</strong> The same phenotype found by classical
              genetics, a large-scale survey or a systematic mutant set counts as one phenotype.
            </li>
            <li>
              <strong>Observables are not grouped into broader ones.</strong> Unlike GO terms, a gene
              annotated to a specific observable (e.g. hyphal growth) is not counted toward a broader
              observable (e.g. filamentous growth), because observables are not organized as a
              hierarchy in which a specific phenotype implies the general one.
            </li>
            <li>
              <strong>Chemicals and conditions are not distinguished.</strong> "Resistance to
              chemicals, decreased" covers every chemical tested. Open a gene's Phenotype tab to see
              which chemicals and conditions were involved.
            </li>
          </ul>
        </div>

        <div className="info-section">
          <h2 id="regulator-enrichment">Regulator enrichment</h2>
          <p>
            Here a term is a transcriptional regulator, and a gene is annotated to it when it is a
            documented target of that regulator. The test then asks whether the targets of a regulator
            are over-represented in your list.
          </p>
          <ul>
            <li>
              <strong>Where the associations come from.</strong> Documented regulator-target pairs from{' '}
              <a href="http://pathoyeastract.org/" target="_blank" rel="noopener noreferrer">PathoYeastract</a>{' '}
              and from CGD curation. Targets predicted only from a consensus binding site in the
              promoter are not counted.
            </li>
            <li>
              <strong>Evidence.</strong> &quot;Count associations with&quot; chooses which pairs
              count: <em>DNA binding</em> (direct evidence, such as ChIP or band-shift assays),{' '}
              <em>Expression</em> (indirect evidence: the target&apos;s expression changes when the
              regulator is deleted or overexpressed), or <em>Any evidence</em> (both). The choice
              changes every number on the tab: a regulator with no DNA-binding data has no targets
              under &quot;DNA binding&quot;, so it cannot be tested, and a gene counts as having a
              regulator only if it has one with that kind of evidence.
            </li>
            <li>
              <strong>Which regulators are tested.</strong> Only regulators with at least 2 of your
              genes among their targets (for the chosen evidence). The summary line reports how many
              were tested and how many of your genes have at least one regulator.
            </li>
            <li>
              <strong>Coverage differs by species and regulator.</strong> The amount of regulation
              data varies widely between species, and DNA-binding data exist for only some
              regulators in each, so a regulator missing from the results may simply not have
              been studied.
            </li>
          </ul>
        </div>

        <div className="info-section">
          <h2 id="domain-enrichment">Protein domain enrichment</h2>
          <p>
            Here a term is an <a href="https://www.ebi.ac.uk/interpro/" target="_blank"
              rel="noopener noreferrer">InterPro</a> entry, and a gene is annotated to it when its
            protein contains that domain or belongs to that family (the InterPro annotations shown
            on CGD protein pages). InterPro entries are not grouped into broader ones, and a gene is
            counted once per entry however many copies of the domain its protein has. Only entries
            found in at least 2 of your genes are tested. For <em>C. albicans</em>, the A and B
            alleles of a gene are counted as one gene.
          </p>
        </div>

        <div className="info-section">
          <h2 id="reading-results">Reading the results table</h2>
          <table className="info-table">
            <thead>
              <tr><th>Column</th><th>Meaning</th></tr>
            </thead>
            <tbody>
              <tr>
                <td>#</td>
                <td>k / n: genes in your list annotated to the term, out of the genes recognized</td>
              </tr>
              <tr>
                <td>Fold</td>
                <td>
                  How over-represented the term is: the fraction of your list annotated to it
                  divided by the fraction of the background annotated to it, (k/n) / (K/N)
                </td>
              </tr>
              <tr>
                <td>P-value</td>
                <td>Hypergeometric p-value for that term alone, before correction</td>
              </tr>
              <tr>
                <td>Bonferroni p / FDR</td>
                <td>
                  The p-value corrected for the number of terms tested (Bonferroni for GO, Benjamini-Hochberg
                  FDR for the other tabs); terms are listed when this is at or below the cutoff
                </td>
              </tr>
              <tr>
                <td>Genes</td>
                <td>The genes in your list annotated to the term</td>
              </tr>
            </tbody>
          </table>
          <p>
            The Regulators and Protein Domains tabs show the same values as two columns:{' '}
            <strong>List</strong> (k/n) and <strong>Background</strong> (K/N).
          </p>
          <p>
            The summary line above the table shows how many of your genes have annotations of that
            kind (for regulators, a regulator with the chosen evidence), how many terms were tested
            (those annotated to at least 2 of your genes), how many of those are enriched, and the
            background size. The line below the table repeats the cutoff and background.
          </p>
        </div>

        <div className="info-section">
          <h2 id="example">Worked example: phenotypes</h2>
          <p>
            Phenotype enrichment for a two-gene list, ARV1 and MKC1 (<em>C. albicans</em>), returns a
            single enriched phenotype, although ARV1 has 8 phenotype annotations and MKC1 has 23.
            Only two phenotypes are annotated to both genes, so only those two are tested:
          </p>
          <ul>
            <li>
              <strong>resistance to chemicals (null, decreased)</strong>: annotated to about 750 of
              the 6,841 genes in the background (about 11%). Finding it in both genes of a two-gene
              list is unlikely by chance (p &asymp; 0.01), so it is listed.
            </li>
            <li>
              <strong>viable (null)</strong>: also annotated to both genes, but null mutants of most
              genes are viable (about 5,500 of 6,841), so sharing it is expected (p &asymp; 0.65) and
              it is not listed.
            </li>
          </ul>
          <p>
            Every other phenotype of ARV1 or MKC1 is annotated to only one of the two genes. For
            example, ARV1 has "filamentous growth, decreased" while MKC1 has "hyphal growth,
            decreased"; these are different observables, so neither reaches the 2-gene minimum.
          </p>
        </div>

        <div className="info-section">
          <h2 id="regulator-example">Worked example: regulators</h2>
          <p>
            Build a list from the targets of PHO2 in <em>C. glabrata</em> (&quot;A regulator&apos;s
            targets&quot;, any evidence): 472 genes. All of these associations come from expression
            experiments; none has DNA-binding evidence. On the Regulators tab:
          </p>
          <ul>
            <li>
              <strong>Any evidence</strong>: PHO2 is the top result, with 472 of 472 genes. This is
              expected and says nothing new, because the list was made from PHO2&apos;s targets.
              The more informative results are the other regulators whose targets overlap PHO2&apos;s,
              such as PHO4 (314 of the 472 genes, against 1,720 of 5,750 in the genome).
            </li>
            <li>
              <strong>DNA binding</strong>: the summary reads &quot;104 of 472 genes in the list have
              a regulator with DNA-binding evidence. 8 regulators were tested; 6 are enriched.&quot;
              <ul>
                <li>
                  PHO2 is absent, since it has no DNA-binding targets.
                </li>
                <li>
                  Only 24 <em>C. glabrata</em> regulators have DNA-binding data. 104 of the 472
                  genes are a binding target of at least one of them; the other 368 genes have no
                  regulator with this kind of evidence, but still count in the list size (n = 472).
                </li>
                <li>
                  12 of the 24 regulators bind at least one gene in the list, but only 8 bind 2 or
                  more (PHO4, AP1, YAP7, HAP5, ATF2, YAP6, PDR1, RAP1), so those 8 are tested.
                </li>
                <li>
                  6 of the 8 pass FDR 0.05. HAP5 (16 of the 472 genes, against 131 of 5,750) and YAP6
                  (10, against 67) bind somewhat more list genes than expected (about 11 and 6), but
                  not enough to be significant.
                </li>
              </ul>
              The strongest result, PHO4 (38 of 472, against 79 of 5,750; 5.9-fold), shows that the
              genes whose expression depends on PHO2 include many genes bound directly by PHO4.
            </li>
          </ul>
        </div>

        <div className="info-section">
          <h2 id="tips">Tips for interpreting results</h2>
          <ul>
            <li>
              Larger lists give the test more power; with only a few genes, even real biology may not
              reach significance.
            </li>
            <li>
              Look at the fold enrichment and the genes behind a term, not only the p-value: a term
              shared by 2 of 300 genes can be significant yet describe little of your list.
            </li>
            <li>
              If your genes come from an experiment that could only detect a subset of genes (for
              example, genes expressed in your conditions), use that subset as a custom background in
              the GO Term Finder.
            </li>
            <li>
              A list built from a term is enriched for that term by construction: a list of a
              regulator&apos;s targets will always return that regulator, and a list from a GO term
              that GO term. Look past it to the other terms.
            </li>
            <li>
              Enrichment shows that annotations are shared more than expected; it does not by itself
              show that the genes act together.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default EnrichmentMethodologyHelp;
