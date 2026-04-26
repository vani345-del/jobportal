/**
 * MasterDataDrawer Component Example
 * 
 * This file demonstrates how to use the MasterDataDrawer component
 * for creating and editing master data records.
 */

import React, { useState } from 'react';
import { MasterDataDrawer } from './MasterDataDrawer';
import { degreesConfig, fieldsOfStudyConfig, skillsConfig } from '../../config/masterDataTables';
import type { MasterDataRow } from '../../types/masterData';

export const MasterDataDrawerExample: React.FC = () => {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<MasterDataRow | undefined>();

  // Example record for edit mode
  const exampleDegree: MasterDataRow = {
    id: 1,
    name: 'Bachelor of Science',
    slug: 'bachelor-of-science',
    description: 'A four-year undergraduate degree program',
    created_on: '2024-01-01T00:00:00Z',
  };

  const handleSuccess = () => {
    console.log('Record saved successfully!');
    // In a real app, you would refresh the table data here
  };

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold mb-4">MasterDataDrawer Examples</h1>
        <p className="text-gray-600 mb-6">
          The MasterDataDrawer component provides a slide-over form for creating and editing master data records.
        </p>
      </div>

      {/* Example 1: Create Mode - Degrees (no parent, with description) */}
      <div className="border border-gray-200 rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-2">Example 1: Create Degree</h2>
        <p className="text-sm text-gray-600 mb-4">
          Simple table with name, slug, and description fields. No parent or category.
        </p>
        <button
          onClick={() => setIsCreateOpen(true)}
          className="px-4 py-2 bg-[#059669] text-white rounded-lg hover:bg-[#047857] transition-colors"
        >
          Open Create Drawer
        </button>

        <MasterDataDrawer
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          mode="create"
          table="degrees"
          tableConfig={degreesConfig}
          onSuccess={handleSuccess}
        />
      </div>

      {/* Example 2: Edit Mode - Degrees */}
      <div className="border border-gray-200 rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-2">Example 2: Edit Degree</h2>
        <p className="text-sm text-gray-600 mb-4">
          Edit mode pre-fills the form with existing data. Slug auto-generation is disabled.
        </p>
        <button
          onClick={() => {
            setSelectedRecord(exampleDegree);
            setIsEditOpen(true);
          }}
          className="px-4 py-2 bg-[#059669] text-white rounded-lg hover:bg-[#047857] transition-colors"
        >
          Open Edit Drawer
        </button>

        <MasterDataDrawer
          isOpen={isEditOpen}
          onClose={() => {
            setIsEditOpen(false);
            setSelectedRecord(undefined);
          }}
          mode="edit"
          table="degrees"
          tableConfig={degreesConfig}
          initialData={selectedRecord}
          onSuccess={handleSuccess}
        />
      </div>

      {/* Example 3: Create with Parent - Fields of Study */}
      <div className="border border-gray-200 rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-2">Example 3: Create Field of Study (with Parent)</h2>
        <p className="text-sm text-gray-600 mb-4">
          Child table with parent selection (degree). Shows ParentSelect dropdown.
        </p>
        <button
          onClick={() => setIsCreateOpen(true)}
          className="px-4 py-2 bg-[#059669] text-white rounded-lg hover:bg-[#047857] transition-colors"
        >
          Open Create Drawer
        </button>

        <MasterDataDrawer
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          mode="create"
          table="fields-of-study"
          tableConfig={fieldsOfStudyConfig}
          onSuccess={handleSuccess}
        />
      </div>

      {/* Example 4: Create with Category - Skills */}
      <div className="border border-gray-200 rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-2">Example 4: Create Skill (with Category)</h2>
        <p className="text-sm text-gray-600 mb-4">
          Table with category field. No description field (skills table doesn't have description).
        </p>
        <button
          onClick={() => setIsCreateOpen(true)}
          className="px-4 py-2 bg-[#059669] text-white rounded-lg hover:bg-[#047857] transition-colors"
        >
          Open Create Drawer
        </button>

        <MasterDataDrawer
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          mode="create"
          table="skills"
          tableConfig={skillsConfig}
          onSuccess={handleSuccess}
        />
      </div>

      {/* Features List */}
      <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
        <h2 className="text-lg font-semibold mb-3">Component Features</h2>
        <ul className="space-y-2 text-sm text-gray-700">
          <li className="flex items-start gap-2">
            <span className="text-[#059669] font-bold">✓</span>
            <span><strong>Auto-slug generation:</strong> Automatically generates URL-safe slug from name field</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#059669] font-bold">✓</span>
            <span><strong>Manual slug editing:</strong> Stops auto-generation when user manually edits slug</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#059669] font-bold">✓</span>
            <span><strong>Client-side validation:</strong> Real-time validation with inline error messages</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#059669] font-bold">✓</span>
            <span><strong>Character counter:</strong> Shows character count for description (500 max)</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#059669] font-bold">✓</span>
            <span><strong>Conditional fields:</strong> Shows/hides fields based on table config (parent, category, description)</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#059669] font-bold">✓</span>
            <span><strong>Loading states:</strong> Disables form during submission with loading spinner</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#059669] font-bold">✓</span>
            <span><strong>Keyboard shortcuts:</strong> Esc to close, Cmd/Ctrl+Enter to submit</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#059669] font-bold">✓</span>
            <span><strong>Backdrop blur:</strong> Smooth backdrop with blur effect</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#059669] font-bold">✓</span>
            <span><strong>Slide-in animation:</strong> Smooth slide-in from right side</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#059669] font-bold">✓</span>
            <span><strong>Accessibility:</strong> Proper ARIA labels and keyboard navigation</span>
          </li>
        </ul>
      </div>

      {/* Usage Notes */}
      <div className="border border-gray-200 rounded-lg p-6 bg-blue-50">
        <h2 className="text-lg font-semibold mb-3">Usage Notes</h2>
        <div className="space-y-3 text-sm text-gray-700">
          <div>
            <strong className="text-blue-900">Props:</strong>
            <ul className="mt-1 ml-4 space-y-1">
              <li><code className="bg-white px-1 py-0.5 rounded">isOpen</code> - Controls drawer visibility</li>
              <li><code className="bg-white px-1 py-0.5 rounded">onClose</code> - Callback when drawer closes</li>
              <li><code className="bg-white px-1 py-0.5 rounded">mode</code> - 'create' or 'edit'</li>
              <li><code className="bg-white px-1 py-0.5 rounded">table</code> - Table name (degrees, fields-of-study, etc.)</li>
              <li><code className="bg-white px-1 py-0.5 rounded">tableConfig</code> - Table configuration object</li>
              <li><code className="bg-white px-1 py-0.5 rounded">initialData</code> - (Optional) Pre-fill data for edit mode</li>
              <li><code className="bg-white px-1 py-0.5 rounded">onSuccess</code> - Callback when save succeeds</li>
            </ul>
          </div>
          <div>
            <strong className="text-blue-900">Validation Rules:</strong>
            <ul className="mt-1 ml-4 space-y-1">
              <li>Name: Required, 2-100 characters</li>
              <li>Slug: Required, lowercase letters, numbers, hyphens only</li>
              <li>Description: Optional, max 500 characters</li>
              <li>Parent: Required for child tables (fields-of-study, job-roles)</li>
              <li>Category: Optional for skills table</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MasterDataDrawerExample;
