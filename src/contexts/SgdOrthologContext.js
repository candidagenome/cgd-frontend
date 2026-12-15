import { createContext, useContext } from 'react';

/**
 * The S. cerevisiae S288C (SGD) ortholog of the locus being viewed, provided
 * by LocusPage so every tab's OrganismSelector can offer
 * "Saccharomyces cerevisiae S288C" without threading a prop through each tab.
 * Value: { sgdid, geneName } or null when the locus has no SGD ortholog.
 */
const SgdOrthologContext = createContext(null);

export const SgdOrthologProvider = SgdOrthologContext.Provider;

export function useSgdOrtholog() {
  return useContext(SgdOrthologContext);
}

export default SgdOrthologContext;
