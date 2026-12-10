import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { searchApi } from '../api/searchApi';
import { CitationLinksBelow } from '../utils/formatCitation.jsx';
import SgdGeneSearchResults from '../components/SgdGeneSearchResults';
import './SearchResultsPage.css';

// Helper function to strip HTML tags from text
const stripHtml = (html) => {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, '');
};

// Helper function to download results as CSV or TSV
const downloadResults = (results, format, query) => {
  const separator = format === 'csv' ? ',' : '\t';
  const extension = format === 'csv' ? 'csv' : 'tsv';

  // Define columns to export
  const headers = ['Name', 'ID', 'Description', 'Organism', 'Category', 'Link'];

  // Build rows
  const rows = results.map(r => {
    const name = stripHtml(r.highlighted_name || r.name || '');
    const id = r.id || '';
    const description = stripHtml(r.highlighted_description || r.description || '');
    const organism = r.organism || '';
    const category = r.category || '';
    const link = r.link || '';

    // Escape values for CSV (wrap in quotes if contains separator, quote, or newline)
    const escapeValue = (val) => {
      const str = String(val);
      if (format === 'csv' && (str.includes(',') || str.includes('"') || str.includes('\n'))) {
        return '"' + str.replace(/"/g, '""') + '"';
      }
      if (format === 'tsv' && (str.includes('\t') || str.includes('\n'))) {
        return str.replace(/\t/g, ' ').replace(/\n/g, ' ');
      }
      return str;
    };

    return [name, id, description, organism, category, link].map(escapeValue).join(separator);
  });

  // Combine headers and rows
  const content = [headers.join(separator), ...rows].join('\n');

  // Create and trigger download
  const blob = new Blob([content], { type: format === 'csv' ? 'text/csv;charset=utf-8;' : 'text/tab-separated-values;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `search_results_${query.replace(/[^a-zA-Z0-9]/g, '_')}.${extension}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

// S. cerevisiae identifiers CGD cannot resolve itself (SGDIDs, nuclear ORF
// names such as YFL039C / YAR062W-A); these open the S. cerevisiae page.
const SGD_IDENTIFIER_RE = /^(S\d{9}|Y[A-P][LR]\d{3}[WC](-[A-Z])?)$/i;

// Register AG Grid modules once
if (!ModuleRegistry.__cgdRegistered) {
  ModuleRegistry.registerModules([AllCommunityModule]);
  ModuleRegistry.__cgdRegistered = true;
}

// Combined cell renderer for identifier + description
const CombinedResultRenderer = (props) => {
  const data = props.data;
  if (!data) return '-';

  const displayName = data.highlighted_name || data.name;
  const displayDesc = data.highlighted_description || data.description;
  const id = data.id;
  const organism = data.organism;

  // For references category, show PMID/ID as link, citation below, then links
  // Note: backend returns category="reference" (singular)
  const isReferences = data.category === 'reference' || data.category === 'references';

  if (isReferences) {
    // data.name is "PMID:xxx" or dbxref_id
    // data.description is the citation text
    // data.links is the array of citation links from the API
    const isExternal = data.link?.startsWith('http');
    return (
      <div className="combined-result-cell references-cell">
        <div className="result-header">
          <a
            href={data.link}
            target="_blank"
            rel={isExternal ? "noopener noreferrer" : undefined}
            className="result-name"
            dangerouslySetInnerHTML={{ __html: displayName }}
          />
          {organism && <span className="result-organism">{organism}</span>}
        </div>
        {displayDesc && (
          <div
            className="result-description"
            dangerouslySetInnerHTML={{ __html: displayDesc }}
          />
        )}
        {data.links && data.links.length > 0 && (
          <CitationLinksBelow links={data.links} className="search-result-links" target="_blank" />
        )}
      </div>
    );
  }

  // For genes, descriptions, and cgdid categories, link to /locus/[gene_name]
  // Prefer gene_name (standard name like "HOG1") over name (which may be orf ID like "orf19.8514")
  const isLocusCategory = data.category === 'genes' || data.category === 'descriptions' || data.category === 'cgdid';
  const locusIdentifier = data.gene_name || data.name;
  const linkUrl = isLocusCategory ? `/locus/${locusIdentifier}` : data.link;
  const isExternal = linkUrl?.startsWith('http');

  return (
    <div className="combined-result-cell">
      <div className="result-header">
        <a
          href={linkUrl}
          target="_blank"
          rel={isExternal ? "noopener noreferrer" : undefined}
          className="result-name"
          dangerouslySetInnerHTML={{ __html: displayName }}
        />
        {id && <span className="result-id">({id})</span>}
        {organism && <span className="result-organism">{organism}</span>}
      </div>
      {displayDesc && (
        <div
          className="result-description"
          dangerouslySetInnerHTML={{ __html: displayDesc }}
        />
      )}
    </div>
  );
};

const CATEGORY_LABELS = {
  genes: 'Genes / Loci',
  descriptions: 'Locus Descriptions',
  cgdid: 'CGD ID',
  go_terms: 'GO Terms',
  phenotypes: 'Phenotypes',
  references: 'References',
  orthologs: 'Orthologs',
};

const CATEGORY_ORDER = ['genes', 'descriptions', 'cgdid', 'go_terms', 'phenotypes', 'references', 'orthologs'];

// Queries that can only mean one page (a systematic name such as orf19.6062,
// C1_13700W_A or CAGL0K01881g, or a CGDID) open that page directly. Gene names
// (ACT1) still list results, since the same name is used across species.
const DIRECT_MATCH_TYPES = new Set(['systematic_name', 'cgdid']);

const SearchResultsPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const query = searchParams.get('query') || '';

  // Initial quick search results (for category counts)
  const [initialResults, setInitialResults] = useState(null);
  // All results for selected category
  const [categoryResults, setCategoryResults] = useState(null);
  const [totalCount, setTotalCount] = useState(0);

  const [loading, setLoading] = useState(false);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);

  // Organism filtering state
  const [availableOrganisms, setAvailableOrganisms] = useState([]);
  const [selectedOrganism, setSelectedOrganism] = useState(
    searchParams.get('organism') || null
  );
  const [organismCounts, setOrganismCounts] = useState({});
  const [hasApiOrganismCounts, setHasApiOrganismCounts] = useState(false);

  useEffect(() => {
    setSelectedOrganism(searchParams.get('organism') || null);
  }, [searchParams]);

  // Quick filter state: pending (what user types) vs applied (what filters)
  const [pendingQuickFilter, setPendingQuickFilter] = useState('');
  const [appliedQuickFilter, setAppliedQuickFilter] = useState('');

  const applyFilter = useCallback(() => {
    setAppliedQuickFilter(pendingQuickFilter);
  }, [pendingQuickFilter]);

  const clearFilter = useCallback(() => {
    setPendingQuickFilter('');
    setAppliedQuickFilter('');
  }, []);

  const hasPendingChanges = pendingQuickFilter !== appliedQuickFilter;

  // AG Grid column definitions - single combined column
  const columnDefs = useMemo(() => [
    {
      headerName: selectedCategory ? CATEGORY_LABELS[selectedCategory] : 'Results',
      field: 'name',
      cellRenderer: CombinedResultRenderer,
      sortable: true,
      flex: 1,
      wrapText: true,
      autoHeight: true,
      cellStyle: { whiteSpace: 'normal', lineHeight: '1.4', padding: '10px 12px' },
    },
  ], [selectedCategory]);

  // AG Grid default column definitions
  const defaultColDef = useMemo(() => ({
    resizable: true,
  }), []);

  // Filter results by applied quick filter text
  const getFilteredResults = useCallback((results) => {
    if (!appliedQuickFilter.trim()) return results;
    const searchLower = appliedQuickFilter.toLowerCase().trim();
    return results.filter((r) => {
      const searchFields = [
        r.name,
        r.description,
        r.id,
        r.organism,
        r.highlighted_name,
        r.highlighted_description,
      ];
      return searchFields.some((field) => field && String(field).toLowerCase().includes(searchLower));
    });
  }, [appliedQuickFilter]);

  // Fetch all results for a category
  const fetchCategoryResults = useCallback(async (category) => {
    if (!query.trim() || !category) return;

    setCategoryLoading(true);
    try {
      const data = await searchApi.searchCategory(query, category);
      setCategoryResults(data.results);
      setTotalCount(data.total_count || data.results?.length || 0);
      // Use organism counts from API if provided
      if (data.organism_counts) {
        setOrganismCounts(data.organism_counts);
        setAvailableOrganisms(Object.keys(data.organism_counts));
        setHasApiOrganismCounts(true);
      } else {
        setHasApiOrganismCounts(false);
      }
    } catch (err) {
      console.error('Category search error:', err);
      setError('Failed to load results. Please try again.');
    } finally {
      setCategoryLoading(false);
    }
  }, [query]);

  // Initial search effect
  useEffect(() => {
    let isMounted = true;

    const fetchResults = async () => {
      if (!query.trim()) {
        if (isMounted) {
          setInitialResults(null);
          setSelectedCategory(null);
          setCategoryResults(null);
          setTotalCount(0);
        }
        return;
      }

      setLoading(true);
      setError(null);

      try {
        try {
          const resolved = await searchApi.resolve(query.trim());
          if (!isMounted) return;
          if (resolved.resolved && resolved.redirect_url && DIRECT_MATCH_TYPES.has(resolved.match_type)) {
            navigate(resolved.redirect_url, { replace: true });
            return;
          }
          if (!resolved.resolved && SGD_IDENTIFIER_RE.test(query.trim())) {
            navigate(`/sc/locus/${encodeURIComponent(query.trim().toUpperCase())}`, { replace: true });
            return;
          }
        } catch (err) {
          // Not fatal: fall through to the full results
          console.error('Resolve error:', err);
        }

        // Perform quick search to get category counts
        const data = await searchApi.quickSearch(query);
        if (!isMounted) return;

        setInitialResults(data);

        // Auto-select first category with results
        const firstCategoryWithResults = CATEGORY_ORDER.find(
          cat => data.results_by_category?.[cat]?.length > 0
        );

        if (firstCategoryWithResults) {
          setSelectedCategory(firstCategoryWithResults);
          // Fetch all results for this category
          await fetchCategoryResults(firstCategoryWithResults);
        } else {
          if (isMounted) {
            setSelectedCategory(null);
            setCategoryResults(null);
            setTotalCount(0);
          }
        }
      } catch (err) {
        if (isMounted) {
          console.error('Search error:', err);
          setError('Failed to perform search. Please try again.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchResults();

    return () => {
      isMounted = false;
    };
  }, [query, navigate, fetchCategoryResults]);

  // Extract organisms and calculate counts when category results change (fallback when API doesn't provide counts)
  useEffect(() => {
    // Skip if API already provided organism counts
    if (hasApiOrganismCounts) {
      return;
    }

    if (categoryResults && categoryResults.length > 0) {
      // Calculate counts per organism from current page (fallback)
      const counts = {};
      categoryResults.forEach(r => {
        if (r.organism) {
          counts[r.organism] = (counts[r.organism] || 0) + 1;
        }
      });
      setOrganismCounts(counts);
      setAvailableOrganisms(Object.keys(counts));
    } else {
      setAvailableOrganisms([]);
      setOrganismCounts({});
    }
  }, [categoryResults, hasApiOrganismCounts]);

  // Reset selected organism if it's no longer available
  // Note: handleCategoryChange already resets to null, so we only need to
  // clear stale selections that don't exist in the new organism list
  useEffect(() => {
    if (availableOrganisms.length > 0 && selectedOrganism !== null) {
      if (!availableOrganisms.includes(selectedOrganism)) {
        setSelectedOrganism(null);
      }
    }
  }, [availableOrganisms, selectedOrganism]);

  // Handle category change
  const handleCategoryChange = async (category) => {
    // If clicking the same category, reset organism filter to "All Organisms"
    if (category === selectedCategory) {
      setSelectedOrganism(null);
      return;
    }

    setSelectedCategory(category);
    setCategoryResults(null);
    setTotalCount(0);
    // Reset organism selection when changing category
    setAvailableOrganisms([]);
    setOrganismCounts({});
    setSelectedOrganism(null);
    setHasApiOrganismCounts(false);
    await fetchCategoryResults(category);
  };


  const renderFacets = () => {
    // Filter results by selected organism for display count
    const results = categoryResults || [];
    const filteredResults = selectedOrganism
      ? results.filter(r => r.organism === selectedOrganism)
      : results;
    const displayCount = selectedOrganism ? filteredResults.length : totalCount;

    return (
      <div className="search-facets">
        {/* Organism filter facet */}
        {availableOrganisms.length > 0 && (
          <div className="organism-facet">
            <h3>Organism</h3>
            <ul className="facet-list">
              <li
                className={`facet-item ${selectedOrganism === null ? 'selected' : ''}`}
                onClick={() => setSelectedOrganism(null)}
              >
                <span className="facet-label">All Organisms</span>
                <span className="facet-count">{totalCount}</span>
              </li>
              {availableOrganisms.map(organism => (
                <li
                  key={organism}
                  className={`facet-item ${selectedOrganism === organism ? 'selected' : ''}`}
                  onClick={() => setSelectedOrganism(organism)}
                >
                  <span className="facet-label">{organism}</span>
                  <span className="facet-count">{organismCounts[organism] || 0}</span>
                </li>
              ))}
            </ul>
            {/* Show Orthologs button - appears when orthologs are available */}
            {initialResults?.counts_by_category?.orthologs > 0 && selectedCategory !== 'orthologs' && (
              <button
                className="show-orthologs-btn"
                onClick={() => handleCategoryChange('orthologs')}
                title="Show this gene in all Candida species"
              >
                Show Orthologs ({initialResults.counts_by_category.orthologs})
              </button>
            )}
          </div>
        )}

        <h3>Categories</h3>
        <ul className="facet-list">
          {CATEGORY_ORDER.map(categoryKey => {
            // Use counts_by_category from API (actual total counts), fall back to totalCount or results length
            let count = initialResults?.counts_by_category?.[categoryKey]
              ?? (selectedCategory === categoryKey ? totalCount : 0)
              ?? (initialResults?.results_by_category?.[categoryKey]?.length || 0);
            const isSelected = selectedCategory === categoryKey;
            const hasResults = count > 0;

            return (
              <li
                key={categoryKey}
                className={`facet-item ${isSelected ? 'selected' : ''} ${!hasResults ? 'disabled' : ''}`}
                onClick={() => hasResults && handleCategoryChange(categoryKey)}
              >
                <span className="facet-label">{CATEGORY_LABELS[categoryKey]}</span>
                <span className="facet-count">{isSelected ? displayCount : count}</span>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  const renderResults = () => {
    if (!selectedCategory) {
      return (
        <div className="search-no-selection">
          Select a category to view results.
        </div>
      );
    }

    if (categoryLoading) {
      return (
        <div className="search-loading">
          Loading results...
        </div>
      );
    }

    const results = categoryResults || [];
    const isOrthologs = selectedCategory === 'orthologs';

    // Filter results by selected organism
    const organismFiltered = selectedOrganism
      ? results.filter(r => r.organism === selectedOrganism)
      : results;
    // Apply quick filter
    const filteredResults = getFilteredResults(organismFiltered);

    // Special rendering for orthologs with organism filter - show relationship table
    if (isOrthologs && selectedOrganism && organismFiltered.length > 0) {
      // Build relationship table data
      const relationshipData = [];

      organismFiltered.forEach(gene => {
        if (gene.related_orthologs && gene.related_orthologs.length > 0) {
          gene.related_orthologs.forEach(ortholog => {
            relationshipData.push({
              ortholog_name: ortholog.name,
              ortholog_source: ortholog.source,
              ortholog_organism: ortholog.organism,
              ortholog_link: ortholog.link,
              cgd_gene_name: gene.gene_name || gene.name,
              cgd_gene_link: gene.link,
              cgd_gene_organism: gene.organism,
            });
          });
        }
      });

      // If we have relationship data, show the relationship table
      if (relationshipData.length > 0) {
        return (
          <div>
            <div className="ortholog-relationship-header" style={{ marginBottom: '15px', padding: '10px 15px', background: '#f5f5f5', borderRadius: '4px' }}>
              <p style={{ margin: 0 }}>
                Your query <strong style={{ color: '#c62828' }}>{query}</strong> matched the following ortholog(s) or Best Hit(s) associated with the following genes in{' '}
                <strong style={{ color: '#1976d2' }}><em>{selectedOrganism.replace('Candida ', 'C. ')}</em></strong>
              </p>
            </div>

            <table className="ortholog-relationship-table" style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '15px' }}>
              <thead>
                <tr style={{ background: '#e3f2fd' }}>
                  <th style={{ padding: '10px 15px', textAlign: 'left', borderBottom: '2px solid #1976d2' }}>Ortholog or Best Hit to CGD genes</th>
                  <th style={{ padding: '10px 15px', textAlign: 'left', borderBottom: '2px solid #1976d2' }}>CGD Genes</th>
                </tr>
              </thead>
              <tbody>
                {relationshipData.map((row, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #e0e0e0' }}>
                    <td style={{ padding: '10px 15px' }}>
                      {row.ortholog_link ? (
                        <a href={row.ortholog_link} target="_blank" rel="noopener noreferrer" style={{ color: '#1976d2' }}>
                          {row.ortholog_name}
                        </a>
                      ) : (
                        <span>{row.ortholog_name}</span>
                      )}
                      {' '}
                      <span style={{ color: '#666', fontSize: '0.9em' }}>
                        ({row.ortholog_source === 'CGOB' || row.ortholog_source === 'Orthologous genes in Candida species' ? 'Ortholog' : `${row.ortholog_source} Ortholog`})
                      </span>
                    </td>
                    <td style={{ padding: '10px 15px' }}>
                      <a href={row.cgd_gene_link} target="_blank" rel="noopener noreferrer" style={{ color: '#1976d2' }}>
                        {row.cgd_gene_name}
                      </a>
                      {' '}
                      <span style={{ color: '#666', fontSize: '0.9em' }}>
                        ({row.cgd_gene_organism?.replace('Candida ', 'C. ')})
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ color: '#666', fontSize: '0.9em' }}>
              <p>{relationshipData.length} ortholog relationship(s) found</p>
            </div>
          </div>
        );
      }
    }

    return (
      <div>
        {/* Quick Filter Box */}
        <div className="filter-controls" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 15px', background: '#f8f9fa', border: '1px solid #e0e0e0', borderRadius: '4px', marginBottom: '10px', flexWrap: 'wrap' }}>
          <label htmlFor="quick-filter" style={{ fontWeight: 500, color: '#333', whiteSpace: 'nowrap' }}>Filter results: </label>
          <input
            type="text"
            id="quick-filter"
            value={pendingQuickFilter}
            onChange={(e) => setPendingQuickFilter(e.target.value)}
            placeholder="Type to filter..."
            style={{ padding: '6px 10px', border: '1px solid #ccc', borderRadius: '4px', fontSize: '14px', width: '200px' }}
          />
          <button
            type="button"
            onClick={applyFilter}
            disabled={!hasPendingChanges}
            style={{ padding: '6px 12px', border: 'none', background: hasPendingChanges ? '#1976d2' : '#90caf9', color: 'white', fontWeight: 500, cursor: hasPendingChanges ? 'pointer' : 'not-allowed', borderRadius: '4px', fontSize: '14px' }}
          >
            Apply
          </button>
          {(appliedQuickFilter || pendingQuickFilter) && (
            <button
              type="button"
              onClick={clearFilter}
              title="Clear filter"
              style={{ padding: '4px 8px', border: 'none', background: '#e0e0e0', color: '#666', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer', borderRadius: '4px', lineHeight: 1 }}
            >
              ×
            </button>
          )}
          {appliedQuickFilter && (
            <span style={{ fontSize: '0.9rem', color: '#555' }}>
              Showing {filteredResults.length} of {organismFiltered.length} results
            </span>
          )}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => downloadResults(filteredResults, 'csv', query)}
              disabled={filteredResults.length === 0}
              style={{ padding: '6px 12px', border: '1px solid #4caf50', background: '#fff', color: '#4caf50', fontWeight: 500, cursor: filteredResults.length > 0 ? 'pointer' : 'not-allowed', borderRadius: '4px', fontSize: '13px', opacity: filteredResults.length > 0 ? 1 : 0.5 }}
              title="Download results as CSV"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={() => downloadResults(filteredResults, 'tsv', query)}
              disabled={filteredResults.length === 0}
              style={{ padding: '6px 12px', border: '1px solid #2196f3', background: '#fff', color: '#2196f3', fontWeight: 500, cursor: filteredResults.length > 0 ? 'pointer' : 'not-allowed', borderRadius: '4px', fontSize: '13px', opacity: filteredResults.length > 0 ? 1 : 0.5 }}
              title="Download results as TSV"
            >
              TSV
            </button>
          </div>
        </div>

        <div className="ag-grid-wrapper">
          <AgGridReact
            rowData={filteredResults}
            columnDefs={columnDefs}
            defaultColDef={defaultColDef}
            domLayout="autoHeight"
            suppressCellFocus={true}
            enableCellTextSelection={true}
            pagination={true}
            paginationPageSize={10}
            paginationPageSizeSelector={[10, 25, 50, 100]}
            getRowId={(params) => {
              // For orthologs, include ortholog_display to make row ID unique
              // since multiple orthologs can have the same CGD gene ID
              if (params.data.category === 'orthologs' && params.data.ortholog_display) {
                return `${params.data.category}-${params.data.id}-${params.data.ortholog_display}`;
              }
              return `${params.data.category}-${params.data.id}`;
            }}
          />
        </div>
      </div>
    );
  };

  const totalResults = initialResults?.total_results || 0;

  return (
    <div className="search-results-page">
      <div className="search-results-content">
        <h1>Search Results</h1>
        <hr />

        {query && (
          <p className="search-query-info">
            Results for: <strong>"{query}"</strong>
            {initialResults && ` - ${totalResults} total results found`}
          </p>
        )}

        {!query && (
          <div className="search-no-results">
            Please enter a search term.
          </div>
        )}

        {loading && (
          <div className="search-loading">
            Searching...
          </div>
        )}

        {error && (
          <div className="search-error">
            {error}
          </div>
        )}

        {!loading && !error && initialResults && totalResults === 0 && (
          <div className="search-no-results">
            No CGD results found for "{query}". Try a different search term.
          </div>
        )}

        {!loading && !error && initialResults && totalResults > 0 && (
          <div className="search-layout">
            <aside className="search-sidebar">
              {renderFacets()}
            </aside>
            <main className="search-main">
              {renderResults()}
            </main>
          </div>
        )}

        {query && !loading && <SgdGeneSearchResults query={query} />}

        <div className="back-to-search">
          <Link to="/search">Back to Search Options</Link>
        </div>
      </div>
    </div>
  );
};

export default SearchResultsPage;
