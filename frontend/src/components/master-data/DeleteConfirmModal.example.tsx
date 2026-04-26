/**
 * DeleteConfirmModal Example
 * 
 * Demonstrates usage of the DeleteConfirmModal component in different scenarios.
 */

import React, { useState } from 'react';
import DeleteConfirmModal from './DeleteConfirmModal';

const DeleteConfirmModalExample: React.FC = () => {
  const [singleDeleteOpen, setSingleDeleteOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [errorDeleteOpen, setErrorDeleteOpen] = useState(false);
  const [fkErrorDeleteOpen, setFkErrorDeleteOpen] = useState(false);
  const [loadingDeleteOpen, setLoadingDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleSingleDelete = () => {
    console.log('Single delete confirmed');
    setSingleDeleteOpen(false);
  };

  const handleBulkDelete = () => {
    console.log('Bulk delete confirmed');
    setBulkDeleteOpen(false);
  };

  const handleLoadingDelete = () => {
    setIsDeleting(true);
    // Simulate API call
    setTimeout(() => {
      setIsDeleting(false);
      setLoadingDeleteOpen(false);
      console.log('Delete completed');
    }, 2000);
  };

  return (
    <div className="p-8 space-y-4">
      <h1 className="text-2xl font-bold mb-6">DeleteConfirmModal Examples</h1>

      {/* Single Delete Example */}
      <div className="border rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-2">Single Delete Mode</h2>
        <p className="text-sm text-gray-600 mb-4">
          Shows the record name and asks for confirmation.
        </p>
        <button
          onClick={() => setSingleDeleteOpen(true)}
          className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
        >
          Delete Single Record
        </button>
        <DeleteConfirmModal
          isOpen={singleDeleteOpen}
          onClose={() => setSingleDeleteOpen(false)}
          onConfirm={handleSingleDelete}
          mode="single"
          recordName="Bachelor of Science"
          isLoading={false}
        />
      </div>

      {/* Bulk Delete Example */}
      <div className="border rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-2">Bulk Delete Mode</h2>
        <p className="text-sm text-gray-600 mb-4">
          Shows the count of selected records.
        </p>
        <button
          onClick={() => setBulkDeleteOpen(true)}
          className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
        >
          Delete 5 Records
        </button>
        <DeleteConfirmModal
          isOpen={bulkDeleteOpen}
          onClose={() => setBulkDeleteOpen(false)}
          onConfirm={handleBulkDelete}
          mode="bulk"
          recordCount={5}
          isLoading={false}
        />
      </div>

      {/* Loading State Example */}
      <div className="border rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-2">Loading State</h2>
        <p className="text-sm text-gray-600 mb-4">
          Shows loading spinner and disables buttons during deletion.
        </p>
        <button
          onClick={() => setLoadingDeleteOpen(true)}
          className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
        >
          Delete with Loading
        </button>
        <DeleteConfirmModal
          isOpen={loadingDeleteOpen}
          onClose={() => setLoadingDeleteOpen(false)}
          onConfirm={handleLoadingDelete}
          mode="single"
          recordName="Computer Science"
          isLoading={isDeleting}
        />
      </div>

      {/* Generic Error Example */}
      <div className="border rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-2">Generic Error</h2>
        <p className="text-sm text-gray-600 mb-4">
          Shows a generic error message when deletion fails.
        </p>
        <button
          onClick={() => setErrorDeleteOpen(true)}
          className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
        >
          Delete with Error
        </button>
        <DeleteConfirmModal
          isOpen={errorDeleteOpen}
          onClose={() => setErrorDeleteOpen(false)}
          onConfirm={() => {}}
          mode="single"
          recordName="Engineering"
          isLoading={false}
          error="Network error occurred. Please try again."
        />
      </div>

      {/* FK Constraint Error Example */}
      <div className="border rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-2">FK Constraint Error</h2>
        <p className="text-sm text-gray-600 mb-4">
          Shows a specific error message when a record is referenced by other data.
        </p>
        <button
          onClick={() => setFkErrorDeleteOpen(true)}
          className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
        >
          Delete with FK Error
        </button>
        <DeleteConfirmModal
          isOpen={fkErrorDeleteOpen}
          onClose={() => setFkErrorDeleteOpen(false)}
          onConfirm={() => {}}
          mode="single"
          recordName="Technology"
          isLoading={false}
          error="Cannot delete — this record is referenced by existing data"
        />
      </div>

      {/* Keyboard Navigation Example */}
      <div className="border rounded-lg p-4 bg-blue-50">
        <h2 className="text-lg font-semibold mb-2">Keyboard Navigation</h2>
        <p className="text-sm text-gray-600">
          <strong>Tip:</strong> When any modal is open, press <kbd className="px-2 py-1 bg-white border rounded">Escape</kbd> to close it.
        </p>
      </div>

      {/* Accessibility Features */}
      <div className="border rounded-lg p-4 bg-green-50">
        <h2 className="text-lg font-semibold mb-2">Accessibility Features</h2>
        <ul className="text-sm text-gray-700 space-y-1 list-disc list-inside">
          <li>ARIA labels for screen readers</li>
          <li>Proper dialog role and modal attributes</li>
          <li>Focus management and keyboard navigation</li>
          <li>Alert role for error messages</li>
          <li>Disabled state indication</li>
          <li>Body scroll lock when modal is open</li>
        </ul>
      </div>
    </div>
  );
};

export default DeleteConfirmModalExample;
