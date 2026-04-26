/**
 * UploadModal Component Example
 * 
 * Demonstrates usage of the bulk upload modal component.
 */

import React, { useState } from 'react';
import { UploadModal } from './UploadModal';
import type { TableConfig } from '../../types/masterData';

const degreesConfig: TableConfig = {
  tableName: 'degrees',
  displayName: 'Degrees',
  apiEndpoint: '/admin/master/degrees',
  columns: [
    { key: 'id', label: 'ID', sortable: true },
    { key: 'name', label: 'Name', sortable: true },
    { key: 'slug', label: 'Slug', sortable: false },
    { key: 'description', label: 'Description', sortable: false },
    { key: 'created_on', label: 'Created On', sortable: true },
  ],
  hasParent: false,
  hasCategory: false,
  hasDescription: true,
  uploadEnabled: true,
};

export const UploadModalExample: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);

  const handleSuccess = () => {
    console.log('Upload completed successfully!');
    // Refresh table data here
  };

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Upload Modal Example</h1>
      
      <button
        onClick={() => setIsOpen(true)}
        className="px-4 py-2 bg-[#059669] text-white rounded-lg hover:bg-[#047857]"
      >
        Open Upload Modal
      </button>

      <UploadModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        table="degrees"
        tableConfig={degreesConfig}
        onSuccess={handleSuccess}
      />

      <div className="mt-8 p-4 bg-gray-50 rounded-lg">
        <h2 className="font-semibold mb-2">Usage:</h2>
        <pre className="text-sm overflow-x-auto">
{`<UploadModal
  isOpen={isOpen}
  onClose={() => setIsOpen(false)}
  table="degrees"
  tableConfig={degreesConfig}
  onSuccess={handleSuccess}
/>`}
        </pre>
      </div>

      <div className="mt-4 p-4 bg-blue-50 rounded-lg">
        <h2 className="font-semibold mb-2">Features:</h2>
        <ul className="list-disc list-inside space-y-1 text-sm">
          <li>3-step wizard: Template → Validate → Review</li>
          <li>CSV and Excel file support</li>
          <li>Client-side validation (format, size, columns, rows)</li>
          <li>Server-side validation (slug uniqueness, parent resolution)</li>
          <li>Session management with 10-minute TTL</li>
          <li>Progress tracking for large uploads</li>
          <li>Error reporting with downloadable CSV</li>
          <li>Batch insertion (500 rows per batch)</li>
        </ul>
      </div>
    </div>
  );
};

export default UploadModalExample;
