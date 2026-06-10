import React from 'react';
import { CheckCircle, XCircle, Link as LinkIcon } from 'lucide-react';
import type { MasterDataRow, ColumnConfig } from '../../types/masterData';
import { formatDate, truncateText } from '../../utils/formatUtils';

interface PendingApprovalsTableProps {
  data: MasterDataRow[];
  columns: ColumnConfig[];
  loading: boolean;
  onApprove: (row: MasterDataRow) => void;
  onReject: (id: number) => void;
}

const SkeletonRow: React.FC = () => (
  <tr className="border-b border-gray-100">
    {[1, 2, 3, 4, 5, 6].map((i) => (
      <td key={i} className="px-4 py-3">
        <div className="h-4 bg-gray-200 rounded animate-pulse" style={{ width: `${60 + Math.random() * 40}%` }} />
      </td>
    ))}
  </tr>
);

const EmptyState: React.FC = () => (
  <tr>
    <td colSpan={100} className="px-4 py-16">
      <div className="flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 mb-4 rounded-full bg-gray-100 flex items-center justify-center">
          <CheckCircle className="w-8 h-8 text-gray-400" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">No pending suggestions</h3>
        <p className="text-sm text-gray-500">You're all caught up!</p>
      </div>
    </td>
  </tr>
);

export const PendingApprovalsTable: React.FC<PendingApprovalsTableProps> = ({
  data,
  columns,
  loading,
  onApprove,
  onReject,
}) => {
  const getCellValue = (row: MasterDataRow, columnKey: string): string => {
    const value = row[columnKey as keyof MasterDataRow];
    if (columnKey === 'created_on') return formatDate(value);
    if (columnKey === 'description') return truncateText(value as string | null | undefined, 60);
    return value != null ? String(value) : '';
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px]">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider"
                  style={{ width: column.width }}
                >
                  {column.label}
                </th>
              ))}
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                Reference Link
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                Submitted By
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider w-32 sticky right-0 bg-gray-50 z-10 shadow-[-1px_0_0_#e5e7eb]">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <>
                {[1, 2, 3].map((i) => (
                  <SkeletonRow key={i} />
                ))}
              </>
            ) : data.length === 0 ? (
              <EmptyState />
            ) : (
              data.map((row) => (
                <tr key={row.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors group">
                  {columns.map((column) => (
                    <td key={column.key} className="px-4 py-3 text-sm text-gray-700">
                      {getCellValue(row, column.key) || <span className="text-gray-400 italic">—</span>}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-sm text-gray-700">
                    {row.reference_link ? (
                      <a href={row.reference_link} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                        <LinkIcon className="w-4 h-4" /> Link
                      </a>
                    ) : (
                      <span className="text-gray-400 italic">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700">
                    {row.submitted_by_name || (row.submitted_by ? `User #${row.submitted_by}` : <span className="text-gray-400 italic">Unknown</span>)}
                  </td>
                  <td className="px-4 py-3 sticky right-0 bg-white shadow-[-1px_0_0_#e5e7eb] group-hover:bg-gray-50">
                    <div className="flex gap-2">
                      <button
                        onClick={() => onApprove(row)}
                        className="p-2 min-w-[36px] min-h-[36px] text-gray-600 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors flex items-center justify-center"
                        title="Approve"
                      >
                        <CheckCircle className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => onReject(row.id)}
                        className="p-2 min-w-[36px] min-h-[36px] text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors flex items-center justify-center"
                        title="Reject"
                      >
                        <XCircle className="w-5 h-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PendingApprovalsTable;
