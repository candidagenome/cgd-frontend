import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AgGridReact } from 'ag-grid-react';
import OrganismSelector, { getDefaultOrganism } from './OrganismSelector';
import { renderCitationItem } from '../../utils/formatCitation.jsx';
import './LocusComponents.css';

// Readable names for experiment property types shown in the Details column
const DETAIL_LABELS = {
  Numerical_value: 'Numerical value',
  virulence_model: 'Virulence model',
  strain_name: 'Strain name',
};
const detailLabel = (type) => DETAIL_LABELS[type] || type;

function PhenotypeDetails({ data, loading, error, selectedOrganism, onOrganismChange, orthologOrganisms = [] }) {
  const [collapsedSections, setCollapsedSections] = useState({});
  const [quickFilter, setQuickFilter] = useState('');

  // Get available organisms from the data - memoize to prevent new array reference each render
  const organisms = useMemo(() => {
    return data?.results ? Object.keys(data.results) : [];
  }, [data?.results]);

  // AG Grid column definitions for phenotype table - MUST be before any early returns
  const columnDefs = useMemo(
    () => [
      {
        headerName: 'Experiment Type',
        field: 'experiment_type',
        flex: 1,
        minWidth: 120,
        valueGetter: (params) => params.data.experiment_type || params.data.experiment || '-',
        cellRenderer: (params) => (
          <div>
            {params.data.experiment_type || params.data.experiment || '-'}
            {params.data.experiment_comment && (
              <div className="experiment-comment">({params.data.experiment_comment})</div>
            )}
          </div>
        ),
      },
      {
        headerName: 'Mutant Information',
        field: 'mutant_type',
        flex: 1,
        minWidth: 140,
        autoHeight: true,
        valueGetter: (params) => params.data.mutant_type || '-',
        cellRenderer: (params) => {
          const ann = params.data;
          if (!ann.mutant_type) return '-';
          return (
            <div>
              <span>Description: {ann.mutant_type}</span>
              {ann.alleles &&
                ann.alleles.length > 0 &&
                ann.alleles.map((allele, aIdx) => (
                  <div key={aIdx}>
                    Allele: {allele.property_value}
                    {allele.property_description && <span> ({allele.property_description})</span>}
                  </div>
                ))}
            </div>
          );
        },
      },
      {
        headerName: 'Strain Background',
        field: 'strain',
        flex: 1,
        minWidth: 100,
        valueGetter: (params) => params.data.strain || '-',
      },
      {
        headerName: 'Phenotype',
        field: 'phenotype',
        flex: 1,
        minWidth: 120,
        valueGetter: (params) => params.data.phenotype?.display_name || '-',
        cellRenderer: (params) => {
          const ann = params.data;
          if (!ann.phenotype?.display_name) return '-';
          return (
            <span>
              <Link
                to={`/phenotype/search?observable=${encodeURIComponent(ann.phenotype.display_name)}`}
                className="phenotype-link"
              >
                {ann.phenotype.display_name}
              </Link>
              {ann.qualifier && `: ${ann.qualifier}`}
            </span>
          );
        },
      },
      {
        headerName: 'Chemical',
        field: 'chemicals',
        flex: 0.6,
        minWidth: 80,
        autoHeight: true,
        valueGetter: (params) => {
          const chems = params.data.chemicals || [];
          return chems.map((c) => c.property_value).join(', ') || '-';
        },
        cellRenderer: (params) => {
          const ann = params.data;
          if (!ann.chemicals || ann.chemicals.length === 0) return '-';
          return (
            <div>
              {ann.chemicals.map((chem, cIdx) => (
                <div key={cIdx}>
                  {chem.property_value}
                  {chem.property_description && <div>({chem.property_description})</div>}
                </div>
              ))}
            </div>
          );
        },
      },
      {
        headerName: 'Details',
        field: 'details',
        flex: 1,
        minWidth: 100,
        autoHeight: true,
        valueGetter: (params) => {
          const details = params.data.details || [];
          return details.map((d) => `${detailLabel(d.property_type)}: ${d.property_value}`).join(', ') || '-';
        },
        cellRenderer: (params) => {
          const ann = params.data;
          if (!ann.details || ann.details.length === 0) return '-';
          return (
            <div>
              {ann.details.map((detail, dIdx) => (
                <div key={dIdx}>
                  {detailLabel(detail.property_type)}: {detail.property_value}
                  {detail.property_description && <div>({detail.property_description})</div>}
                </div>
              ))}
            </div>
          );
        },
      },
      {
        headerName: 'References',
        field: 'references',
        flex: 2.5,
        minWidth: 200,
        autoHeight: true,
        valueGetter: (params) => {
          const refs = params.data.references || (params.data.reference ? [params.data.reference] : []);
          return refs.map((r) => r.display_name || r.pubmed_id || '').join('; ');
        },
        cellRenderer: (params) => {
          const refs = params.data.references || (params.data.reference ? [params.data.reference] : []);
          if (refs.length === 0) return '-';
          return (
            <div>
              {refs.map((ref, refIdx) => (
                <React.Fragment key={refIdx}>
                  {renderCitationItem(ref, { itemClassName: 'phenotype-reference-item' })}
                </React.Fragment>
              ))}
            </div>
          );
        },
      },
    ],
    []
  );

  // Default column properties - MUST be before any early returns
  const defaultColDef = useMemo(
    () => ({
      sortable: true,
      resizable: true,
      wrapText: true,
    }),
    []
  );

  // Filter annotations by quick filter text - MUST be before any early returns
  const filterAnnotations = useCallback((annotations) => {
    if (!quickFilter.trim()) return annotations;
    const searchLower = quickFilter.toLowerCase().trim();
    return annotations.filter((ann) => {
      const searchFields = [
        ann.experiment_type,
        ann.experiment_comment,
        ann.mutant_type,
        ann.strain,
        ann.phenotype?.display_name,
        ann.qualifier,
        ...(ann.chemicals || []).map(c => c.property_value),
        ...(ann.details || []).map(d => `${detailLabel(d.property_type)} ${d.property_value}`),
        ...(ann.references || []).map(r => r.display_name || r.pubmed_id || ''),
      ];
      return searchFields.some((field) => field && String(field).toLowerCase().includes(searchLower));
    });
  }, [quickFilter]);

  // Set default organism if not already set and data is available
  useEffect(() => {
    if (organisms.length > 0 && !selectedOrganism) {
      const defaultOrg = getDefaultOrganism(organisms);
      if (defaultOrg && onOrganismChange) {
        onOrganismChange(defaultOrg);
      }
    }
  }, [organisms, selectedOrganism, onOrganismChange]);

  // Early returns AFTER all hooks
  if (loading) return <div className="loading">Loading phenotype data...</div>;
  if (error) return <div className="error">Error: {error}</div>;
  if (!data || !data.results) return <div className="no-data">No phenotype data available</div>;

  if (organisms.length === 0) {
    return <div className="no-data">No phenotype annotations found</div>;
  }

  // Get data for the selected organism
  const orgData = selectedOrganism ? data.results[selectedOrganism] : null;

  // Map experiment types to root categories (like Perl does)
  // IMPORTANT: Do NOT produce an "Other" category.
  const getExperimentCategory = (experimentType) => {
    // Default missing/unknown experiment types into "Classical Genetics"
    if (!experimentType) return 'Classical Genetics';

    const type = experimentType.toLowerCase();
    if (type.includes('large-scale') || type.includes('large scale') || type.includes('survey')) {
      return 'Large-Scale Survey';
    }
    return 'Classical Genetics';
  };

  // Group annotations by experiment category, then by experiment type
  const groupAnnotations = (annotations) => {
    const groups = {};

    (annotations || []).forEach((ann) => {
      const category = getExperimentCategory(ann.experiment_type);
      const expType = ann.experiment_type || 'Unspecified';

      if (!groups[category]) groups[category] = {};
      if (!groups[category][expType]) groups[category][expType] = [];
      groups[category][expType].push(ann);
    });

    return groups;
  };

  const toggleSection = (key) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Category colors matching Perl style
  const categoryColors = {
    'Classical Genetics': '#1976d2',
    'Large-Scale Survey': '#7b1fa2',
  };

  // Group annotations for the selected organism
  const grouped = orgData ? groupAnnotations(orgData.annotations || []) : null;

  return (
    <div className="phenotype-details">
      {/* Organism Selector */}
      <OrganismSelector
        organisms={organisms}
        selectedOrganism={selectedOrganism}
        onOrganismChange={onOrganismChange}
        dataType="phenotype"
        orthologOrganisms={orthologOrganisms}
      />

      {/* Introductory text */}
      {selectedOrganism && orgData && (
        <div className="phenotype-intro">
          <p>
            This page lists all curated single mutant phenotypes associated with{' '}
            <strong>{orgData.locus_display_name}</strong>. Click on a term in the Phenotype column
            to see other genes associated with that term.
          </p>
        </div>
      )}

      {/* Display data for selected organism */}
      {selectedOrganism && orgData ? (
        <div className="phenotype-container">
          {grouped && Object.keys(grouped).length > 0 ? (
            <div className="phenotype-groups">
              {/* Quick Filter Box */}
              <div className="filter-controls" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 15px', background: '#f8f9fa', border: '1px solid #e0e0e0', borderRadius: '4px', marginBottom: '15px' }}>
                <label htmlFor="quick-filter" style={{ fontWeight: 500, color: '#333', whiteSpace: 'nowrap' }}>Filter results: </label>
                <input
                  type="text"
                  id="quick-filter"
                  value={quickFilter}
                  onChange={(e) => setQuickFilter(e.target.value)}
                  placeholder="Type to filter..."
                  style={{ padding: '6px 10px', border: '1px solid #ccc', borderRadius: '4px', fontSize: '14px', width: '200px' }}
                />
                {quickFilter && (
                  <button
                    type="button"
                    onClick={() => setQuickFilter('')}
                    title="Clear filter"
                    style={{ padding: '4px 8px', border: 'none', background: '#e0e0e0', color: '#666', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer', borderRadius: '4px', lineHeight: 1 }}
                  >
                    ×
                  </button>
                )}
              </div>

              {Object.entries(grouped).map(([category, expTypes]) => (
                <div key={category} className="phenotype-category">
                  <h4
                    className="category-header"
                    style={{ borderLeftColor: categoryColors[category] || '#616161' }}
                  >
                    {category}
                    <span className="annotation-count">
                      ({Object.values(expTypes).flat().length} annotations)
                    </span>
                  </h4>

                  {Object.entries(expTypes).map(([expType, annotations]) => {
                    const sectionKey = `${selectedOrganism}-${category}-${expType}`;
                    const isCollapsed = collapsedSections[sectionKey];
                    const filteredAnnotations = filterAnnotations(annotations);

                    const showHeader = expType !== 'Unspecified';

                    if (filteredAnnotations.length === 0 && quickFilter) return null;

                    return (
                      <div key={expType} className="experiment-type-section">
                        {showHeader && (
                          <div
                            className="experiment-type-header"
                            onClick={() => toggleSection(sectionKey)}
                            role="button"
                            tabIndex={0}
                          >
                            <span className="collapse-icon">{isCollapsed ? '▶' : '▼'}</span>
                            <span className="experiment-type-name">{expType}</span>
                            <span className="annotation-count">
                              ({filteredAnnotations.length}{quickFilter && ` of ${annotations.length}`})
                            </span>
                          </div>
                        )}

                        {!isCollapsed && (
                          <div className="phenotype-grid-wrapper ag-theme-alpine" style={{ width: '100%' }}>
                            <AgGridReact
                              rowData={filteredAnnotations}
                              columnDefs={columnDefs}
                              defaultColDef={defaultColDef}
                              domLayout="autoHeight"
                              pagination={filteredAnnotations.length > 10}
                              paginationPageSize={10}
                              paginationPageSizeSelector={[10, 25, 50]}
                              suppressCellFocus={true}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            <p className="no-data">No phenotype annotations for this organism</p>
          )}

          {/* Curation note */}
          <div className="curation-note">
            <p>
              Curation of mutant phenotypes is an ongoing project at CGD. Please contact CGD
              curators to let us know of additional phenotype information that should be incorporated.
            </p>
          </div>
        </div>
      ) : (
        <p className="no-data">Select an organism to view phenotype annotations</p>
      )}
    </div>
  );
}

export default PhenotypeDetails;
