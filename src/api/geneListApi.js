import api from './config';

/**
 * Gene List Workbench: regulator and protein domain enrichment, gene lists
 * from a regulator's targets, a protein domain or a paper, the network, and
 * the Genes, Interactions and Chromosome map tabs.
 */
export const geneListApi = {
  /**
   * Transcriptional regulators with more targets in the list than expected
   * @param {Object} request - genes, organism_no, background_genes, p_value_cutoff,
   *   correction_method, min_genes_in_term, evidence ('any' | 'binding' | 'expression')
   */
  regulatorEnrichment: async (request) => {
    const response = await api.post('/api/gene-list/enrichment/regulators', request, { timeout: 300000 });
    return response.data;
  },

  /** InterPro domains over-represented in the list (same request, without evidence) */
  domainEnrichment: async (request) => {
    const response = await api.post('/api/gene-list/enrichment/domains', request, { timeout: 300000 });
    return response.data;
  },

  /** Every regulator of an organism with its number of documented targets */
  listRegulators: async (organismNo, evidence = 'any') => {
    const response = await api.get('/api/gene-list/regulators', { params: { organism_no: organismNo, evidence } });
    return response.data;
  },

  /** The documented targets of a regulator (gene or systematic name) */
  getRegulatorTargets: async (regulator, organismNo, evidence = 'any') => {
    const response = await api.get(`/api/gene-list/regulators/${encodeURIComponent(regulator)}/targets`, {
      params: { organism_no: organismNo, evidence },
    });
    return response.data;
  },

  /** InterPro domains matching an accession or words of the name, most genes first */
  searchDomains: async (query, organismNo, limit = 15) => {
    const response = await api.get('/api/gene-list/domains', { params: { organism_no: organismNo, q: query, limit } });
    return response.data;
  },

  /** The genes of an organism with an InterPro domain */
  getDomainGenes: async (accession, organismNo) => {
    const response = await api.get(`/api/gene-list/domains/${encodeURIComponent(accession)}/genes`, {
      params: { organism_no: organismNo },
    });
    return response.data;
  },

  /** The Literature Guide genes of a paper (PubMed ID) */
  getPaperGenes: async (pmid, organismNo) => {
    const response = await api.get(`/api/gene-list/papers/${encodeURIComponent(pmid)}/genes`, {
      params: { organism_no: organismNo },
    });
    return response.data;
  },

  /**
   * How the genes of a list are connected
   * @param {Object} request - genes, organism_no, edge_types, regulation_evidence, neighbors,
   *   term_nodes, max_terms, coexpression_top, max_edges
   */
  getNetwork: async (request) => {
    const response = await api.post('/api/gene-list/network', request, { timeout: 300000 });
    return response.data;
  },

  /** A gene and its top co-expressed genes across CGD's RNA-seq studies */
  getCoexpressedGenes: async (gene, organismNo, top = 25) => {
    const response = await api.get(`/api/gene-list/coexpression/${encodeURIComponent(gene)}/genes`, {
      params: { organism_no: organismNo, top },
    });
    return response.data;
  },

  /** One row per list gene: identifiers, location, GO, phenotypes, interactions, regulators, domains, papers */
  getGeneTable: async (genes, organismNo) => {
    const response = await api.post('/api/gene-list/genes', { genes, organism_no: organismNo }, { timeout: 300000 });
    return response.data;
  },

  /** Each list gene's interaction partners, one row per gene, partner and kind */
  getInteractions: async (genes, organismNo) => {
    const response = await api.post('/api/gene-list/interactions', { genes, organism_no: organismNo },
      { timeout: 300000 });
    return response.data;
  },

  /** The organism's chromosomes with their lengths, and the list genes' coordinates */
  getChromosomeMap: async (genes, organismNo) => {
    const response = await api.post('/api/gene-list/chromosome-map', { genes, organism_no: organismNo },
      { timeout: 300000 });
    return response.data;
  },
};

export default geneListApi;
