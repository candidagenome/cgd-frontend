import React, { useMemo } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { PAGE_SIZE, PAGE_SIZES } from './gridOptions';

ModuleRegistry.registerModules([AllCommunityModule]);

/**
 * The Gene List Workbench's tables: AG Grid with 10 rows per page, sortable
 * and resizable columns, selectable text, and the height of its rows.
 * Extra AG Grid props (quickFilterText, getRowId, ...) are passed through.
 */
function WorkbenchGrid({ rows, columns, defaultColDef, ...props }) {
  const colDefaults = useMemo(() => ({ sortable: true, resizable: true, ...defaultColDef }), [defaultColDef]);
  return (
    <div className="workbench-grid">
      <AgGridReact
        rowData={rows}
        columnDefs={columns}
        defaultColDef={colDefaults}
        domLayout="autoHeight"
        enableCellTextSelection={true}
        suppressCellFocus={true}
        pagination={true}
        paginationPageSize={PAGE_SIZE}
        paginationPageSizeSelector={PAGE_SIZES}
        {...props}
      />
    </div>
  );
}

export default WorkbenchGrid;
