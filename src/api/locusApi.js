import api from './config';

export const locusApi = {
  // Get basic locus info (includes aliases and external links)
  getLocusInfo: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}`);
    return response.data;
  },

  // Get GO annotations
  getGoDetails: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/go_details`);
    return response.data;
  },

  // Get phenotype annotations
  getPhenotypeDetails: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/phenotype_details`);
    return response.data;
  },

  // Get interactions
  getInteractionDetails: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/interaction_details`);
    return response.data;
  },

  // Get protein info
  getProteinDetails: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/protein_details`);
    return response.data;
  },

  // Get homology/orthologs
  getHomologyDetails: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/homology_details`);
    return response.data;
  },

  // Get sequence and location info
  getSequenceDetails: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/sequence_details`);
    return response.data;
  },

  // Get references
  getReferences: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/references`);
    return response.data;
  },

  // Get summary notes/paragraphs
  getSummaryNotes: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/summary_notes`);
    return response.data;
  },

  // Get locus history
  getHistory: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/history`);
    return response.data;
  },

  // Get protein physico-chemical properties
  getProteinProperties: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/protein_properties`);
    return response.data;
  },

  // Get protein domain/motif details
  getDomainDetails: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/domain_details`);
    return response.data;
  },

  // Get synteny data for visualization
  getSyntenyData: async (name, flankingCount = 10) => {
    const response = await api.get(
      `/api/locus/${encodeURIComponent(name)}/synteny?flanking_count=${flankingCount}`
    );
    return response.data;
  },

  // Get list of all chromosomes for genome synteny browser
  getChromosomeList: async () => {
    const response = await api.get('/api/synteny/chromosomes');
    return response.data;
  },

  // Get genes for a specific chromosome region
  getChromosomeGenes: async (chromosome, windowStart = null, windowEnd = null) => {
    let url = `/api/synteny/chromosome/${encodeURIComponent(chromosome)}`;
    const params = [];
    if (windowStart !== null) params.push(`window_start=${windowStart}`);
    if (windowEnd !== null) params.push(`window_end=${windowEnd}`);
    if (params.length > 0) url += `?${params.join('&')}`;
    const response = await api.get(url);
    return response.data;
  },

  // Resolve an external (e.g. SGD) gene identifier to the Candida ortholog(s)
  // whose synteny neighborhood to open. Backs the SGD -> CGD cross-link.
  resolveSyntenyTarget: async ({ gene, sgdid, source = 'SGD' }) => {
    const params = new URLSearchParams();
    if (sgdid) params.set('sgdid', sgdid);
    if (gene) params.set('gene', gene);
    if (source) params.set('source', source);
    const response = await api.get(`/api/synteny/resolve?${params.toString()}`);
    return response.data;
  },

  // Organisms with an ortholog of this locus ({organisms: [{organism, feature_name}]})
  getOrthologOrganisms: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/ortholog_organisms`);
    return response.data;
  },

  // Search genes for synteny browser autocomplete
  searchGenesForSynteny: async (query) => {
    const response = await api.get(
      `/api/search/category?category=genes&query=${encodeURIComponent(query)}`
    );
    return response.data;
  },

  // Get expression data for a gene (follows same pattern as other locus endpoints)
  getExpressionDetails: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/expression_details`);
    return response.data;
  },

  // Get transcriptional regulators/targets (PathoYeastract) by organism
  getRegulationDetails: async (name) => {
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/regulation_details`);
    return response.data;
  },

  // Get interaction network graph for visualization
  getInteractionNetwork: async (name, depth = 2, includeString = true, stringScore = 400) => {
    const params = new URLSearchParams({
      depth: depth.toString(),
      include_string: includeString.toString(),
      string_score: stringScore.toString(),
    });
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/interaction_network?${params}`);
    return response.data;
  },

  // Get STRING functional enrichment of the gene's interaction network
  getStringEnrichment: async (name, stringScore = 400) => {
    const params = new URLSearchParams({ string_score: stringScore.toString() });
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/string_enrichment?${params}`);
    return response.data;
  },

  // Get CGD-native GO + phenotype enrichment of the gene's interaction network
  getNetworkEnrichment: async (name, includeString = false) => {
    const params = new URLSearchParams({ include_string: includeString.toString() });
    const response = await api.get(`/api/locus/${encodeURIComponent(name)}/network_enrichment?${params}`);
    return response.data;
  },
};

export default locusApi;
