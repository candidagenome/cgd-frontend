import api from './config';

// S. cerevisiae S288C data, proxied live from SGD by the CGD backend
// (cgd-backend /api/sgd). Responses are SGD's own JSON, unchanged.
export const sgdApi = {
  // SGD locus object (overview / summary data). Accepts gene name, ORF or SGDID.
  getLocus: async (id) => {
    const response = await api.get(`/api/sgd/locus/${encodeURIComponent(id)}`);
    return response.data;
  },

  // Which SGD tabs have data for this gene ({go_tab: true, ...}).
  getTabs: async (id) => {
    const response = await api.get(`/api/sgd/locus/${encodeURIComponent(id)}/tabs`);
    return response.data;
  },

  // One of SGD's /locus/{id}/{endpoint} tab endpoints (go_details, go_graph, ...).
  getLocusEndpoint: async (id, endpoint) => {
    const response = await api.get(
      `/api/sgd/locus/${encodeURIComponent(id)}/${endpoint}`
    );
    return response.data;
  },

  // SGD expression / co-expression JSON (kind: 'expression' | 'coexpression').
  getExpression: async (id, kind = 'expression') => {
    const response = await api.get(`/api/sgd/locus/${encodeURIComponent(id)}/expression`, {
      params: { kind },
    });
    return response.data;
  },

  // Search S. cerevisiae genes at SGD.
  search: async (q, limit = 10, offset = 0) => {
    const response = await api.get('/api/sgd/search', { params: { q, limit, offset } });
    return response.data;
  },

  // Gene-name autocomplete suggestions from SGD.
  autocomplete: async (q, limit = 10) => {
    const response = await api.get('/api/sgd/autocomplete', { params: { q, limit } });
    return response.data;
  },
};

export default sgdApi;
