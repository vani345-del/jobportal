/**
 * MasterDataPage Component
 * 
 * Generic page component for managing master data tables.
 * Orchestrates all child components and manages state for CRUD operations.
 * 
 * Task 19.1: Create MasterDataPage generic component
 * Requirements: 2.1-2.9, 3.1-3.6, 4.1-4.13, 5.1-5.7, 6.1-6.6, 7.1-7.10
 * 
 * Features:
 * - Integrates MasterDataTable, MasterDataDrawer, UploadModal, DeleteConfirmModal
 * - Uses React Query hooks (useMasterData, useMasterDataMutations, useUpload)
 * - Manages state for data, pagination, filters, selection
 * - Handles all CRUD operations and bulk upload
 * - Responsive design with loading and error states
 */

import React, { useState, useCallback } from 'react';
import { Plus, Upload, CheckCircle } from 'lucide-react';
import { MasterDataTable } from './MasterDataTable';
import { MasterDataDrawer } from './MasterDataDrawer';
import { SearchAndFilters } from './SearchAndFilters';
import { Pagination } from './Pagination';
import { UploadModal } from './UploadModal';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { useMasterData, useParentOptions, usePendingSuggestions } from '../../hooks/useMasterData';
import { useMasterDataMutations } from '../../hooks/useMasterDataMutations';
import type {
  TableName,
  TableConfig,
  MasterDataRow,
  ParentOption,
} from '../../types/masterData';
import toast from 'react-hot-toast';

interface MasterDataPageProps {
  tableConfig: TableConfig;
}

/**
 * MasterDataPage Component
 * 
 * This is the main orchestrator component that brings together all child components
 * and manages the overall state and event handling for master data management pages.
 */
export const MasterDataPage: React.FC<MasterDataPageProps> = ({ tableConfig }) => {
  const table = tableConfig.tableName;

  // ============================================================================
  // State Management
  // ============================================================================

  // Pagination and filtering state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [sortColumn, setSortColumn] = useState<string>('created_on');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [parentFilter, setParentFilter] = useState<number | null>(null);

  // Selection state
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [showPending, setShowPending] = useState(false);

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit'>('create');
  const [editingRow, setEditingRow] = useState<MasterDataRow | undefined>(undefined);

  // Upload modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  // Delete modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteMode, setDeleteMode] = useState<'single' | 'bulk'>('single');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deletingName, setDeletingName] = useState<string>('');

  // ============================================================================
  // Data Fetching
  // ============================================================================

  // Fetch pending suggestions
  const { data: pendingSuggestions, isLoading: isPendingLoading, refetch: refetchPending } = usePendingSuggestions(table);

  // Fetch master data with pagination and filters
  const { data, isLoading, refetch, isFetching } = useMasterData(table, {
    page,
    limit: pageSize,
    search,
    sort: sortColumn as 'name' | 'id' | 'created_on',
    order: sortOrder,
    ...(tableConfig.hasParent && parentFilter && {
      [tableConfig.parentTable === 'degrees' ? 'degree_id' : 'industry_id']: parentFilter,
    }),
  });

  // Fetch parent options for filter dropdown (if applicable)
  const { data: parentOptionsData } = useParentOptions(
    tableConfig.parentTable || 'degrees',
    tableConfig.hasParent
  );

  const parentOptions: ParentOption[] = parentOptionsData?.data || [];

  // ============================================================================
  // Mutations
  // ============================================================================

  const { deleteMutation, bulkDeleteMutation, approveMutation, rejectMutation } = useMasterDataMutations(table, {
    onDelete: {
      onSuccess: () => {
        toast.success('Record deleted successfully');
        setDeleteModalOpen(false);
        setSelectedRows(new Set());
        refetch();
      },
      onError: (error) => {
        // Error is displayed in the modal, so we don't show a toast here
        console.error('Delete error:', error);
      },
    },
    onBulkDelete: {
      onSuccess: (result) => {
        if (result.failed === 0) {
          toast.success(`${result.deleted} records deleted successfully`);
        } else {
          toast.error(
            `${result.deleted} deleted, ${result.failed} failed. Some records are referenced by existing data.`,
            { duration: 6000 }
          );
        }
        setDeleteModalOpen(false);
        setSelectedRows(new Set());
        refetch();
      },
      onError: (error) => {
        toast.error(error.message || 'Failed to delete records');
        setDeleteModalOpen(false);
      },
    },
  });

  // ============================================================================
  // Event Handlers
  // ============================================================================

  /**
   * Handle search input change
   */
  const handleSearchChange = useCallback((value: string) => {
    setSearch(value);
    setPage(1); // Reset to first page on search
  }, []);

  /**
   * Handle page size change
   */
  const handlePageSizeChange = useCallback((size: number) => {
    setPageSize(size);
    setPage(1); // Reset to first page on page size change
  }, []);

  /**
   * Handle parent filter change
   */
  const handleParentFilterChange = useCallback((parentId: number | null) => {
    setParentFilter(parentId);
    setPage(1); // Reset to first page on filter change
  }, []);

  /**
   * Handle sort column change
   */
  const handleSort = useCallback(
    (column: string) => {
      if (column === sortColumn) {
        // Toggle sort order if same column
        setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
      } else {
        // Set new column with default ascending order
        setSortColumn(column);
        setSortOrder('asc');
      }
    },
    [sortColumn, sortOrder]
  );

  /**
   * Handle page change
   */
  const handlePageChange = useCallback((newPage: number) => {
    setPage(newPage);
  }, []);

  /**
   * Handle row selection
   */
  const handleSelectRow = useCallback((id: number) => {
    setSelectedRows((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  }, []);

  /**
   * Handle select all rows
   */
  const handleSelectAll = useCallback(
    (selected: boolean) => {
      if (selected) {
        // Select all rows on current page
        const allIds = new Set(data?.data.map((row) => row.id) || []);
        setSelectedRows(allIds);
      } else {
        // Deselect all
        setSelectedRows(new Set());
      }
    },
    [data]
  );

  /**
   * Handle add new record
   */
  const handleAdd = useCallback(() => {
    setDrawerMode('create');
    setEditingRow(undefined);
    setDrawerOpen(true);
  }, []);

  /**
   * Handle edit record
   */
  const handleEdit = useCallback((row: MasterDataRow) => {
    setDrawerMode('edit');
    setEditingRow(row);
    setDrawerOpen(true);
  }, []);

  /**
   * Handle delete single record
   */
  const handleDelete = useCallback((id: number) => {
    const row = data?.data.find((r) => r.id === id);
    setDeleteMode('single');
    setDeletingId(id);
    setDeletingName(row?.name || 'this record');
    setDeleteModalOpen(true);
  }, [data]);

  /**
   * Handle bulk delete
   */
  const handleBulkDelete = useCallback(() => {
    setDeleteMode('bulk');
    setDeletingId(null);
    setDeleteModalOpen(true);
  }, []);

  /**
   * Handle delete confirmation
   */
  const handleDeleteConfirm = useCallback(() => {
    if (deleteMode === 'single' && deletingId) {
      deleteMutation.mutate(deletingId);
    } else if (deleteMode === 'bulk') {
      bulkDeleteMutation.mutate({ ids: Array.from(selectedRows) });
    }
  }, [deleteMode, deletingId, selectedRows, deleteMutation, bulkDeleteMutation]);

  /**
   * Handle upload button click
   */
  const handleUpload = useCallback(() => {
    setUploadModalOpen(true);
  }, []);

  /**
   * Handle drawer success (create/update)
   */
  const handleDrawerSuccess = useCallback(() => {
    refetch();
  }, [refetch]);

  /**
   * Handle upload success
   */
  const handleUploadSuccess = useCallback(() => {
    refetch();
  }, [refetch]);

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {tableConfig.displayName}
              </h1>
              <p className="mt-1 text-sm text-gray-600">
                Manage {tableConfig.displayName.toLowerCase()} used across the platform
              </p>
            </div>
            <div className="flex items-center gap-3">
                            {tableConfig.allowUserSuggestions !== false && (
                <button
                  onClick={() => setShowPending(!showPending)}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${showPending ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-white text-amber-600 border border-amber-300 hover:bg-amber-50'}`}
                >
                  <CheckCircle className="w-4 h-4" />
                  {showPending ? 'Back to List' : 'Approvals Pending'}
                  {pendingSuggestions?.data?.length > 0 && (
                    <span className="ml-1 bg-amber-600 text-white text-xs px-2 py-0.5 rounded-full">
                      {pendingSuggestions.data.length}
                    </span>
                  )}
                </button>
              )}
              {tableConfig.uploadEnabled && (
                <button
                  onClick={handleUpload}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Upload
                </button>
              )}
              <button
                onClick={handleAdd}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#059669] rounded-lg hover:bg-[#047857] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add New
              </button>
            </div>
          </div>
        </div>

        {!showPending && (
          <>
        {/* Search and Filters */}
        <SearchAndFilters
          searchValue={search}
          onSearchChange={handleSearchChange}
          pageSize={pageSize}
          onPageSizeChange={handlePageSizeChange}
          selectedCount={selectedRows.size}
          onBulkDelete={handleBulkDelete}
          hasParentFilter={tableConfig.hasParent}
          parentOptions={parentOptions}
          parentValue={parentFilter}
          onParentChange={handleParentFilterChange}
          parentLabel={tableConfig.parentLabel}
        />

        {/* Data Table */}
        </>
        )}

        {/* Data Table */}
        <MasterDataTable
          data={showPending ? (pendingSuggestions?.data || []) : (data?.data || [])}
          columns={tableConfig.columns}
          loading={showPending ? isPendingLoading : (isLoading || isFetching)}
          selectedRows={selectedRows}
          sortColumn={sortColumn}
          sortOrder={sortOrder}
          onSort={handleSort}
          onSelect={handleSelectRow}
          onSelectAll={handleSelectAll}
          onEdit={handleEdit}
          onDelete={handleDelete}
          isPendingMode={showPending}
          onApprove={handleApprove}
          onReject={handleReject}
        />

        {/* Pagination */}
        {data && (
          <Pagination
            currentPage={page}
            totalPages={data.meta.totalPages}
            totalCount={data.meta.total}
            pageSize={pageSize}
            onPageChange={handlePageChange}
          />
        )}

        {/* Drawer for Create/Edit */}
        <MasterDataDrawer
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          mode={drawerMode}
          table={table}
          tableConfig={tableConfig}
          initialData={editingRow}
          onSuccess={handleDrawerSuccess}
        />

        {/* Upload Modal */}
        {tableConfig.uploadEnabled && (
          <UploadModal
            isOpen={uploadModalOpen}
            onClose={() => setUploadModalOpen(false)}
            table={table}
            tableConfig={tableConfig}
            onSuccess={handleUploadSuccess}
          />
        )}

        {/* Delete Confirmation Modal */}
        <DeleteConfirmModal
          isOpen={deleteModalOpen}
          onClose={() => setDeleteModalOpen(false)}
          onConfirm={handleDeleteConfirm}
          mode={deleteMode}
          recordName={deletingName}
          recordCount={selectedRows.size}
          isLoading={deleteMutation.isPending || bulkDeleteMutation.isPending}
          error={
            deleteMutation.error?.message || bulkDeleteMutation.error?.message
          }
        />
      </div>
    </div>
  );
};

export default MasterDataPage;
