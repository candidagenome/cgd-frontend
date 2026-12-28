/**
 * Gene Suggestion API - review gene-paper links found in full text.
 */

import api from './config';

const BASE_URL = '/api/curation/gene-suggestions';

/**
 * Review sets available on the server.
 * @returns {Promise<{sets: Array}>}
 */
export const getSets = async () => {
  const response = await api.get(`${BASE_URL}/sets`);
  return response.data;
};

/**
 * Papers and suggested genes that pass the filters.
 * @param {string} setName - Review set name
 * @param {Object} params - view, min_score, decision, species, search, offset, limit
 * @returns {Promise<Object>}
 */
export const getPapers = async (setName, params = {}) => {
  const response = await api.get(`${BASE_URL}/sets/${encodeURIComponent(setName)}/papers`, { params });
  return response.data;
};

/**
 * Mark one paper-gene pair Y, N or ? (null clears the mark).
 * @returns {Promise<Object>}
 */
export const setDecision = async (setName, pmid, featureNo, decision) => {
  const response = await api.put(`${BASE_URL}/sets/${encodeURIComponent(setName)}/decision`, {
    pmid,
    feature_no: featureNo,
    decision,
  });
  return response.data;
};

/**
 * Mark several paper-gene pairs at once.
 * @param {Array<{pmid: number, feature_no: number, decision: string}>} decisions
 * @returns {Promise<{saved: number}>}
 */
export const setDecisions = async (setName, decisions) => {
  const response = await api.put(`${BASE_URL}/sets/${encodeURIComponent(setName)}/decisions`, {
    decisions,
  });
  return response.data;
};

/**
 * Save or clear a note on a paper.
 * @returns {Promise<{pmid: number, note: string}>}
 */
export const setPaperNote = async (setName, pmid, note) => {
  const response = await api.put(`${BASE_URL}/sets/${encodeURIComponent(setName)}/paper-note`, {
    pmid,
    note,
  });
  return response.data;
};

/**
 * The whole review set with curator marks, as an xlsx blob.
 * @returns {Promise<Blob>}
 */
export const exportSet = async (setName) => {
  const response = await api.get(`${BASE_URL}/sets/${encodeURIComponent(setName)}/export`, {
    responseType: 'blob',
  });
  return response.data;
};

export default {
  getSets,
  getPapers,
  setDecision,
  setDecisions,
  setPaperNote,
  exportSet,
};
