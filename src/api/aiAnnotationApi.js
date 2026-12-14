import api from './config';

export const aiAnnotationApi = {
  // Every loaded set of AI-derived summaries, with counts and download files
  getSets: async () => {
    const response = await api.get('/api/ai-annotations/sets');
    return response.data;
  },

  // All genes of a set: CGD gene name and curated description beside the AI-derived summary
  getGenes: async (setId) => {
    const response = await api.get(`/api/ai-annotations/sets/${encodeURIComponent(setId)}/genes`);
    return response.data;
  },
};

export default aiAnnotationApi;
