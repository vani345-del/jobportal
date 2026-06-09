/**
 * MasterDataTable Component
 * 
 * Displays master data in a sortable, selectable table with action buttons.
 * Supports loading states, empty states, and responsive design.
 * 
 * Task 15.1: Create MasterDataTable component
 * Requirements: 2.1-2.9
 */

import React from 'react';
import { ChevronUp, ChevronDown, Edit2, Trash2, Check, X } from 'lucide-react';
import type { MasterDataRow, ColumnConfig } from '../../types/masterData';
import { formatDate, truncateText } from '../../utils/formatUtils';

interface MasterDataTableProps {
  data: MasterDataRow[];
  columns: ColumnConfig[];
  loading: boolean;
  selectedRows: Set<number>;
  sortColumn?: string;
  sortOrder?: 'asc' | 'desc';
  onSort: (column: string) => void;
  onSelect: (id: number) => void;
  onSelectAll: (selected: boolean) => void;
  onEdit: (row: MasterDataRow) => void;
  onDelete: (id: number) => void;
  isPendingMode?: boolean;
  onApprove?: (id: number) => void;
  onReject?: (id: number) => void;
}

/**
 * Loading skeleton row component
 */
const SkeletonRow: React.FC = () => (
  <tr className="border-b border-gray-100">
    <td className="px-4 py-3">
      <div className="w-4 h-4 bg-gray-200 rounded animate-pulse" />
    </td>
    {[1, 2, 3, 4, 5].map((i) => (
      <td key={i} className="px-4 py-3">
        <div className="h-4 bg-gray-200 rounded animate-pulse" style={{ width: `${60 + Math.random() * 40}%` }} />
      </td>
    ))}
    <td className="px-4 py-3 sticky right-0 bg-white shadow-[-1px_0_0_#e5e7eb]">
      <div className="flex gap-2">
        <div className="w-8 h-8 bg-gray-200 rounded animate-pulse" />
        <div className="w-8 h-8 bg-gray-200 rounded animate-pulse" />
      </div>
    </td>
  </tr>
);

/**
 * Empty state component
 */
const EmptyState: React.FC<{ onAdd: () => void }> = ({ onAdd }) => (
  <tr>
    <td colSpan={100} className="px-4 py-16">
      <div className="flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 mb-4 rounded-full bg-gray-100 flex items-center justify-center">
          <svg
            className="w-8 h-8 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
            />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">No records found</h3>
        <p className="text-sm text-gray-500 mb-4">Get started by creating your first record</p>
        <button
          onClick={onAdd}
          className="px-4 py-2 min-h-[44px] bg-[#059669] text-white rounded-lg font-medium hover:bg-[#047857] transition-colors"
        >
          Add New Record
        </button>
      </div>
    </td>
  </tr>
);

/**
 * Table row component
 */
const TableRow: React.FC<{
  row: MasterDataRow;
  columns: ColumnConfig[];
  selected: boolean;
  onSelect: (id: number) => void;
  onEdit: (row: MasterDataRow) => void;
  onDelete: (id: number) => void;
  isPendingMode?: boolean;
  onApprove?: (id: number) => void;
  onReject?: (id: number) => void;
}> = ({ row, columns, selected, onSelect, onEdit, onDelete, isPendingMode, onApprove, onReject }) => {
  const getCellValue = (row: MasterDataRow, columnKey: string): string => {
    const value = row[columnKey as keyof MasterDataRow];

    // Format date columns
    if (columnKey === 'created_on') {
      return formatDate(value);
    }

    // Truncate description
    if (columnKey === 'description') {
      return truncateText(value as string | null | undefined, 60);
    }

    // Return as string
    return value != null ? String(value) : '';
  };

  const getFullDescription = (row: MasterDataRow): string | null => {
    return row.description || null;
  };

  return (
    <tr className="border-b border-gray-100 hover:bg-gray-50 transition-colors group">
      <td className="px-4 py-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onSelect(row.id)}
          className="w-4 h-4 text-[#059669] border-gray-300 rounded focus:ring-[#059669] cursor-pointer"
        />
      </td>
      {columns.map((column) => {
        const cellValue = getCellValue(row, column.key);
        const isDescription = column.key === 'description';
        const fullDescription = isDescription ? getFullDescription(row) : null;
        const isTruncated = isDescription && fullDescription && fullDescription.length > 60;

        return (
          <td
            key={column.key}
            className="px-4 py-3 text-sm text-gray-700"
            style={{ width: column.width }}
            title={isTruncated ? fullDescription || undefined : undefined}
          >
            {cellValue || (
              <span className="text-gray-400 italic">—</span>
            )}
          </td>
        );
      })}
      <td className="px-4 py-3 sticky right-0 bg-white shadow-[-1px_0_0_#e5e7eb] group-hover:bg-gray-50">
                <div className="flex gap-2">
          {isPendingMode ? (
            <>
              <button
                onClick={() => onApprove?.(row.id)}
                className="p-2 min-w-[44px] min-h-[44px] text-gray-600 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors flex items-center justify-center"
                title="Approve"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                onClick={() => onReject?.(row.id)}
                className="p-2 min-w-[44px] min-h-[44px] text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors flex items-center justify-center"
                title="Reject"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => onEdit(row)}
                className="p-2 min-w-[44px] min-h-[44px] text-gray-600 hover:text-[#059669] hover:bg-green-50 rounded-lg transition-colors flex items-center justify-center"
                title="Edit"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDelete(row.id)}
                className="p-2 min-w-[44px] min-h-[44px] text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors flex items-center justify-center"
                title="Delete"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
};

/**
 * Main MasterDataTable component
 */
export const MasterDataTable: React.FC<MasterDataTableProps> = ({
  data,
  columns,
  loading,
  selectedRows,
  sortColumn,
  sortOrder,
  onSort,
  onSelect,
  onSelectAll,
  onEdit,
  onDelete,
  isPendingMode,
  onApprove,
  onReject,
}) => {
  const allSelected = data.length > 0 && data.every((row) => selectedRows.has(row.id));
  const someSelected = data.some((row) => selectedRows.has(row.id)) && !allSelected;

  const handleSelectAll = () => {
    onSelectAll(!allSelected);
  };

  const handleSort = (columnKey: string, sortable: boolean) => {
    if (sortable) {
      onSort(columnKey);
    }
  };

  const getSortIcon = (columnKey: string, sortable: boolean) => {
    if (!sortable) return null;

    const isActive = sortColumn === columnKey;
    const IconComponent = sortOrder === 'asc' ? ChevronUp : ChevronDown;

    return (
      <span className="ml-1 inline-block">
        {isActive ? (
          <IconComponent className="w-4 h-4 text-[#059669]" />
        ) : (
          <ChevronDown className="w-4 h-4 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
        )}
      </span>
    );
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {/* Horizontal scroll container for small screens */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px]">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-4 py-3 text-left w-12">
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(input) => {
                    if (input) {
                      input.indeterminate = someSelected;
                    }
                  }}
                  onChange={handleSelectAll}
                  className="w-4 h-4 text-[#059669] border-gray-300 rounded focus:ring-[#059669] cursor-pointer"
                />
              </th>
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={`px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider ${
                    column.sortable ? 'cursor-pointer select-none group' : ''
                  }`}
                  style={{ width: column.width }}
                  onClick={() => handleSort(column.key, column.sortable)}
                >
                  <div className="flex items-center">
                    {column.label}
                    {getSortIcon(column.key, column.sortable)}
                  </div>
                </th>
              ))}
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider w-24 sticky right-0 bg-gray-50 z-10 shadow-[-1px_0_0_#e5e7eb]">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              // Loading skeleton
              <>
                {[1, 2, 3, 4, 5].map((i) => (
                  <SkeletonRow key={i} />
                ))}
              </>
            ) : data.length === 0 ? (
              // Empty state
              <EmptyState onAdd={() => onEdit({} as MasterDataRow)} />
            ) : (
              // Data rows
              data.map((row) => (
                <TableRow
                  key={row.id}
                  row={row}
                  columns={columns}
                  selected={selectedRows.has(row.id)}
                  onSelect={onSelect}
                  onEdit={onEdit}
                  onDelete={onDelete}
          isPendingMode={isPendingMode}
          onApprove={onApprove}
          onReject={onReject}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default MasterDataTable;

