import { useEffect, useState } from 'react';
import sgdApi from '../../api/sgdApi';

// Module-level cache of in-flight/finished SGD requests, so switching tabs
// (or revisiting a gene) does not refetch. Keyed by "<sgdid>|<endpoint>".
const requestCache = new Map();

function cachedRequest(key, fn) {
  if (!requestCache.has(key)) {
    const promise = fn().catch((err) => {
      requestCache.delete(key); // never cache failures
      throw err;
    });
    requestCache.set(key, promise);
  }
  return requestCache.get(key);
}

function errorMessage(err) {
  if (err?.response?.status === 404) return null; // "no data" rather than an error
  return err?.response?.data?.detail || err?.message || 'Could not load data from SGD';
}

/**
 * Load one SGD endpoint for a gene. endpoint is a /locus/{id}/{endpoint} name,
 * or 'expression' / 'coexpression' for the S3 expression files.
 * Returns { data, loading, error }; data is null when SGD has none (404).
 */
export function useSgdData(sgdid, endpoint, enabled = true) {
  const key = enabled && sgdid ? `${sgdid}|${endpoint}` : null;
  // Results are stored with the key they belong to; a result for another key
  // means the current request is still loading (no setState inside the effect).
  const [result, setResult] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    const fetcher = endpoint === 'expression' || endpoint === 'coexpression'
      ? () => sgdApi.getExpression(sgdid, endpoint)
      : () => sgdApi.getLocusEndpoint(sgdid, endpoint);
    cachedRequest(key, fetcher)
      .then((data) => { if (!cancelled) setResult({ key, data, error: null }); })
      .catch((err) => { if (!cancelled) setResult({ key, data: null, error: errorMessage(err) }); });
    return () => { cancelled = true; };
  }, [key, sgdid, endpoint]);

  if (!key) return { data: null, loading: false, error: null };
  if (result.key !== key) return { data: null, loading: true, error: null };
  return { data: result.data, loading: false, error: result.error };
}

/** Load the SGD locus object plus its tab flags. */
export function useSgdLocus(id) {
  const [result, setResult] = useState({ id: null, locus: null, tabs: null, error: null, notFound: false });

  useEffect(() => {
    let cancelled = false;
    cachedRequest(`${id}|`, () => sgdApi.getLocus(id))
      .then((locus) => {
        // Seed the cache under the SGDID too, so tabs share it.
        requestCache.set(`${locus.sgdid}|`, Promise.resolve(locus));
        return cachedRequest(`${locus.sgdid}|tabs`, () => sgdApi.getTabs(locus.sgdid))
          .catch(() => null)
          .then((tabs) => ({ locus, tabs }));
      })
      .then(({ locus, tabs }) => {
        if (!cancelled) setResult({ id, locus, tabs, error: null, notFound: false });
      })
      .catch((err) => {
        if (cancelled) return;
        const notFound = err?.response?.status === 404 || err?.response?.status === 400;
        setResult({ id, locus: null, tabs: null, error: errorMessage(err), notFound });
      });
    return () => { cancelled = true; };
  }, [id]);

  if (result.id !== id) return { locus: null, tabs: null, loading: true, error: null, notFound: false };
  return { ...result, loading: false };
}
