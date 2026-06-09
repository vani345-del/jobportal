/**
 * MasterDataPage Component
 * 
 * Generic page component for managing master data tables.
 * Integrates all components and manages state for CRUD operations.
 * 
 * Task 19.1: Create MasterDataPage generic component
 * Requirements: 1.1-1.4, 2.1-2.9, 3.1-3.6, 4.1-4.13, 5.1-5.7, 6.1-6.6, 7.1-7.10
 */

import React, { useState, useEffect } from 'react';
import { Plus, Upload, Trash2 } from 'lucide-react';
import { MasterDataTable } from '../../../components/master-data/MasterDataTable';
import { SearchAndFilters } from '../../../components/master-data/SearchAndFilters';
import { Pagination } from '../../../components/master-data/Pagination';
import { MasterDataDrawer } from '../../../components/master-data/MasterDataDrawer';
import { UploadModal } from '../../../components/master-data/UploadModal';
import { DeleteConfirmModal } from '../../../components/master-data/DeleteConfirmModal';
import { PendingApprovalsTable } from '../../../components/master-data/PendingApprovalsTable';
import { ApproveSuggestionModal } from '../../../components/master-data/ApproveSuggestionModal';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { useMasterData, useParentOptions, useMasterDataConfig, usePendingSuggestions } from '../../../hooks/useMasterData';
import { useMasterDataMutations, useMasterDataConfigMutations, useSuggestionMutations } from '../../../hooks/useMasterDataMutations';
import type { TableName, TableConfig, MasterDataRow, ParentOption } from '../../../types/masterData';
import toast from 'react-hot-toast';

interface MasterDataPageProps {
  table: TableName;
  tableConfig: TableConfig;
}

/**
 * MasterDataPage Component
 * 
 * Features:
 * - List view with search, filter, sort, and pagination
 * - Add/Edit drawer for CRUD operations
 * - Bulk upload modal for CSV/Excel imports
 * - Delete confirmation modal with FK constraint handling
 * - Toast notifications for all operations
 * - Responsive design for mobile, tablet, and desktop
 */
export const MasterDataPage: React.FC<MasterDataPageProps> = ({
  table,
  tableConfig,
}) => {
  // State management
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [sortColumn, setSortColumn] = useState<'name' | 'id' | 'created_on'>('created_on');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [parentFilter, setParentFilter] = useState<number | null>(null);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  
  // Modal states
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit'>('create');
  const [editingRow, setEditingRow] = useState<MasterDataRow | undefined>(undefined);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteMode, setDeleteMode] = useState<'single' | 'bulk'>('single');
  const [deletingId, setDeletingId] = useState<number | undefined>(undefined);
  const [deleteError, setDeleteError] = useState<string | undefined>(undefined);

  // Approvals state
  const [activeTab, setActiveTab] = useState<'active' | 'pending'>('active');
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [suggestionToApprove, setSuggestionToApprove] = useState<MasterDataRow | null>(null);

  // Data fetching
  const { data, isLoading, refetch, isFetching } = useMasterData(table, {
    page,
    limit: pageSize,
    search,
    sort: sortColumn,
    order: sortOrder,
    ...(tableConfig.hasParent && parentFilter != null && {
      [tableConfig.parentTable === 'degrees' ? 'degree_id' : 'industry_id']: parentFilter,
    }),
  });

  const { data: parentOptionsData } = useParentOptions(
    tableConfig.parentTable || 'degrees',
    tableConfig.hasParent
  );

  const parentOptions: ParentOption[] = parentOptionsData?.data || [];

  const { data: configData } = useMasterDataConfig(table);
  const { data: pendingData, isLoading: pendingLoading } = usePendingSuggestions(table);
  const { updateConfigMutation } = useMasterDataConfigMutations(table);
  const { approveMutation, rejectMutation } = useSuggestionMutations(table);

  const pendingSuggestions = pendingData?.data || [];
  const allowUserSuggestions = configData?.data?.allowUserSuggestions ?? true;

  // Mutations
  const { deleteMutation, bulkDeleteMutation } = useMasterDataMutations(table, {
    onDelete: {
      onSuccess: () => {
        toast.success('Record deleted successfully');
        setIsDeleteModalOpen(false);
        setDeleteError(undefined);
        setDeletingId(undefined);
        refetch();
      },
      onError: (error) => {
        setDeleteError(error.message);
      },
    },
    onBulkDelete: {
      onSuccess: (result) => {
        if (result.deleted > 0) {
          toast.success(`${result.deleted} record(s) deleted successfully`);
        }
        if (result.failed > 0) {
          toast.error(`${result.failed} record(s) failed to delete`);
        }
        setIsDeleteModalOpen(false);
        setDeleteError(undefined);
        setSelectedRows(new Set());
        refetch();
      },
      onError: (error) => {
        setDeleteError(error.message);
      },
    },
  });

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [search, sortColumn, sortOrder, parentFilter, pageSize]);

  // Handlers
  const handleSearch = (value: string) => {
    setSearch(value);
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  const handleParentFilterChange = (parentId: number | null) => {
    setParentFilter(parentId);
  };

  const handleSort = (column: string) => {
    if (column === sortColumn) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column as 'name' | 'id' | 'created_on');
      setSortOrder('asc');
    }
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApprove = (row: MasterDataRow) => {
    setSuggestionToApprove(row);
    setIsApproveModalOpen(true);
  };

  const handleConfirmApprove = async (id: number, finalName?: string, finalSlug?: string) => {
    await approveMutation.mutateAsync({ id, data: { finalName, finalSlug } });
    toast.success('Suggestion approved successfully');
  };

  const handleReject = async (id: number) => {
    try {
      await rejectMutation.mutateAsync(id);
      toast.success('Suggestion rejected successfully');
    } catch (error) {
      toast.error('Failed to reject suggestion');
    }
  };

  const handleSelectRow = (id: number) => {
    const newSelected = new Set(selectedRows);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedRows(newSelected);
  };

  const handleSelectAll = (selected: boolean) => {
    if (selected && data?.data) {
      setSelectedRows(new Set(data.data.map((row) => row.id)));
    } else {
      setSelectedRows(new Set());
    }
  };

  const handleAdd = () => {
    setDrawerMode('create');
    setEditingRow(undefined);
    setIsDrawerOpen(true);
  };

  const handleEdit = (row: MasterDataRow) => {
    setDrawerMode('edit');
    setEditingRow(row);
    setIsDrawerOpen(true);
  };

  const handleDelete = (id: number) => {
    setDeleteMode('single');
    setDeletingId(id);
    setDeleteError(undefined);
    setIsDeleteModalOpen(true);
  };

  const handleBulkDelete = () => {
    if (selectedRows.size === 0) {
      toast.error('No records selected');
      return;
    }
    setDeleteMode('bulk');
    setDeleteError(undefined);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = () => {
    if (deleteMode === 'single' && deletingId) {
      deleteMutation.mutate(deletingId);
    } else if (deleteMode === 'bulk') {
      bulkDeleteMutation.mutate({ ids: Array.from(selectedRows) });
    }
  };

  const handleDrawerSuccess = () => {
    toast.success(
      drawerMode === 'create'
        ? 'Record created successfully'
        : 'Record updated successfully'
    );
    refetch();
  };

  const handleUploadSuccess = () => {
    refetch();
  };

  const getDeleteRecordName = (): string => {
    if (deleteMode === 'single' && deletingId && data?.data) {
      const record = data.data.find((row) => row.id === deletingId);
      return record?.name || 'this record';
    }
    return '';
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardNavbar />
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-20 z-10">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
                {tableConfig.displayName}
              </h1>
              <p className="mt-1 text-sm text-gray-600">
                Manage {tableConfig.displayName.toLowerCase()} records
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg">
                <span className="hidden sm:inline">Allow Suggestions</span>
                <span className="sm:hidden">Suggestions</span>
                <button
                  type="button"
                  onClick={() => updateConfigMutation.mutate(!allowUserSuggestions)}
                  disabled={updateConfigMutation.isPending}
                  className={`${
                    allowUserSuggestions ? 'bg-[#059669]' : 'bg-gray-200'
                  } relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-50`}
                >
                  <span className="sr-only">Toggle user suggestions</span>
                  <span
                    className={`${
                      allowUserSuggestions ? 'translate-x-4' : 'translate-x-0'
                    } pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out`}
                  />
                </button>
              </div>
              {selectedRows.size > 0 && (
                <button
                  onClick={handleBulkDelete}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete ({selectedRows.size})
                </button>
              )}
              {tableConfig.uploadEnabled && (
                <button
                  onClick={() => setIsUploadModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span className="hidden sm:inline">Bulk Upload</span>
                  <span className="sm:hidden">Upload</span>
                </button>
              )}
              <button
                onClick={handleAdd}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#059669] rounded-lg hover:bg-[#047857] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Add New</span>
                <span className="sm:hidden">Add</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="-mb-px flex space-x-8" aria-label="Tabs">
            <button
              onClick={() => setActiveTab('active')}
              className={`${
                activeTab === 'active'
                  ? 'border-[#059669] text-[#059669]'
                  : 'border-transparent text-gray-700 hover:text-gray-900 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-bold text-sm`}
            >
              Active Records
            </button>
            <button
              onClick={() => setActiveTab('pending')}
              className={`${
                activeTab === 'pending'
                  ? 'border-[#059669] text-[#059669]'
                  : 'border-transparent text-gray-700 hover:text-gray-900 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-bold text-sm flex items-center`}
            >
              Pending Approvals
              {pendingSuggestions.length > 0 && (
                <span className="ml-2 bg-amber-100 text-amber-600 py-0.5 px-2.5 rounded-full text-xs">
                  {pendingSuggestions.length}
                </span>
              )}
            </button>
          </nav>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'active' ? (
          <>
            {/* Search and Filters */}
            <div className="mb-6">
          <SearchAndFilters
            searchValue={search}
            onSearchChange={handleSearch}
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
        </div>

        {/* Table */}
        <div className="bg-white rounded-lg shadow-sm">
          <MasterDataTable
            data={data?.data || []}
            columns={tableConfig.columns}
            loading={isLoading || isFetching}
            selectedRows={selectedRows}
            sortColumn={sortColumn}
            sortOrder={sortOrder}
            onSort={handleSort}
            onSelect={handleSelectRow}
            onSelectAll={handleSelectAll}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        </div>

        {/* Pagination */}
            {data && data.meta.totalPages > 1 && (
              <div className="mt-6">
                <Pagination
                  currentPage={page}
                  totalPages={data.meta.totalPages}
                  totalCount={data.meta.total}
                  pageSize={pageSize}
                  onPageChange={handlePageChange}
                />
              </div>
            )}
          </>
        ) : (
          <div className="bg-white rounded-lg shadow-sm">
            <PendingApprovalsTable
              data={pendingSuggestions}
              columns={tableConfig.columns}
              loading={pendingLoading}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          </div>
        )}
      </div>

      {/* Modals & Drawers */}
      <MasterDataDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        mode={drawerMode}
        table={table}
        tableConfig={tableConfig}
        initialData={editingRow}
        onSuccess={handleDrawerSuccess}
      />

      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        table={table}
        tableConfig={tableConfig}
        onSuccess={handleUploadSuccess}
      />

      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeleteError(undefined);
        }}
        onConfirm={handleConfirmDelete}
        mode={deleteMode}
        recordName={getDeleteRecordName()}
        recordCount={selectedRows.size}
        isLoading={deleteMutation.isPending || bulkDeleteMutation.isPending}
        error={deleteError}
      />

      {isApproveModalOpen && suggestionToApprove && (
        <ApproveSuggestionModal
          isOpen={isApproveModalOpen}
          onClose={() => {
            setIsApproveModalOpen(false);
            setSuggestionToApprove(null);
          }}
          suggestion={suggestionToApprove}
          onApprove={handleConfirmApprove}
        />
      )}
    </div>
  );
};

export default MasterDataPage;
