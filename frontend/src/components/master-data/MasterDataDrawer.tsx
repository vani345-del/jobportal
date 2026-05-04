/**
 * MasterDataDrawer Component
 * 
 * Slide-over drawer for creating and editing master data records.
 * Implements form with auto-slug generation, validation, and keyboard shortcuts.
 * 
 * Task 16.3: Create MasterDataDrawer component
 * Requirements: 4.1-4.13, 5.1-5.7, 17.8, 17.9
 */

import React, { useState, useEffect, useRef } from 'react';
import { X, Loader2 } from 'lucide-react';
import { ParentSelect } from './ParentSelect';
import { useMasterDataMutations } from '../../hooks/useMasterDataMutations';
import { generateSlug, getSlugValidationError } from '../../utils/slugUtils';
import { getApiErrorDetails } from '../../utils/apiError';
import toast from 'react-hot-toast';
import type {
  TableName,
  TableConfig,
  MasterDataRow,
  FormErrors,
} from '../../types/masterData';

interface MasterDataDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
  table: TableName;
  tableConfig: TableConfig;
  initialData?: MasterDataRow;
  onSuccess: () => void;
}

/**
 * MasterDataDrawer Component
 * 
 * Features:
 * - Slide-over drawer from right side with backdrop blur
 * - Form fields based on table config (hasParent, hasCategory, hasDescription)
 * - Auto-slug generation from name (stops when user manually edits slug)
 * - Client-side validation with inline errors
 * - Character counter for description (500 max)
 * - Submit button with loading state
 * - Close on Escape key
 * - Submit on Cmd/Ctrl+Enter
 * - Success/error toast notifications
 */
export const MasterDataDrawer: React.FC<MasterDataDrawerProps> = ({
  isOpen,
  onClose,
  mode,
  table,
  tableConfig,
  initialData,
  onSuccess,
}) => {
  // Form state
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [parentId, setParentId] = useState<number | undefined>(undefined);
  const [category, setCategory] = useState('');
  
  // UI state
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Initialize form with initial data (edit mode)
  useEffect(() => {
    if (isOpen && initialData) {
      setName(initialData.name || '');
      setSlug(initialData.slug || '');
      setDescription(initialData.description || '');
      setParentId(initialData.degree_id || initialData.industry_id);
      setCategory(initialData.category || '');
      setSlugManuallyEdited(true); // Don't auto-generate in edit mode
    } else if (isOpen && mode === 'create') {
      // Reset form for create mode
      setName('');
      setSlug('');
      setDescription('');
      setParentId(undefined);
      setCategory('');
      setSlugManuallyEdited(false);
      setErrors({});
      setTouched({});
    }
  }, [isOpen, initialData, mode]);

  // Focus name input when drawer opens
  useEffect(() => {
    if (isOpen && nameInputRef.current) {
      setTimeout(() => nameInputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Auto-generate slug from name
  useEffect(() => {
    if (!slugManuallyEdited && name) {
      setSlug(generateSlug(name));
    }
  }, [name, slugManuallyEdited]);

  // Mutations
  const { createMutation, updateMutation } = useMasterDataMutations(table, {
    onCreate: {
      onSuccess: () => {
        onSuccess();
        onClose();
      },
      onError: (error) => {
        const details = getApiErrorDetails(error, 'Failed to create record');
        if (details.field === 'slug') {
          setErrors((prev) => ({ ...prev, slug: details.message }));
        } else if (details.field === 'name') {
          setErrors((prev) => ({ ...prev, name: details.message }));
        } else {
          setErrors((prev) => ({ ...prev, name: details.message }));
        }
        toast.error(details.message);
      },
    },
    onUpdate: {
      onSuccess: () => {
        onSuccess();
        onClose();
      },
      onError: (error) => {
        const details = getApiErrorDetails(error, 'Failed to update record');
        if (details.field === 'slug') {
          setErrors((prev) => ({ ...prev, slug: details.message }));
        } else if (details.field === 'name') {
          setErrors((prev) => ({ ...prev, name: details.message }));
        } else {
          setErrors((prev) => ({ ...prev, name: details.message }));
        }
        toast.error(details.message);
      },
    },
  });

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  // Client-side validation
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    // Name validation
    if (!name.trim()) {
      newErrors.name = 'Name is required';
    } else if (name.length < 2) {
      newErrors.name = 'Name must be at least 2 characters';
    } else if (name.length > 100) {
      newErrors.name = 'Name cannot exceed 100 characters';
    }

    // Slug validation
    if (!slug.trim()) {
      newErrors.slug = 'Slug is required';
    } else {
      const slugError = getSlugValidationError(slug);
      if (slugError) {
        newErrors.slug = slugError;
      }
    }

    // Description validation
    if (tableConfig.hasDescription && description && description.length > 500) {
      newErrors.description = 'Description cannot exceed 500 characters';
    }

    // Parent validation
    if (tableConfig.hasParent && !parentId) {
      newErrors.degree_id = `${tableConfig.parentLabel} is required`;
      newErrors.industry_id = `${tableConfig.parentLabel} is required`;
    }

    // Category validation (optional field, no validation needed)

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async () => {
    // Mark all fields as touched
    setTouched({
      name: true,
      slug: true,
      description: true,
      parent: true,
      category: true,
    });

    if (!validateForm()) {
      return;
    }

    const formData: any = {
      name: name.trim(),
      slug: slug.trim(),
    };

    if (tableConfig.hasDescription && description) {
      formData.description = description.trim();
    }

    if (tableConfig.hasParent && parentId) {
      if (tableConfig.parentTable === 'degrees') {
        formData.degree_id = parentId;
      } else if (tableConfig.parentTable === 'industries') {
        formData.industry_id = parentId;
      }
    }

    if (tableConfig.hasCategory && category) {
      formData.category = category.trim();
    }

    if (mode === 'create') {
      createMutation.mutate(formData);
    } else if (initialData) {
      updateMutation.mutate({ id: initialData.id, data: formData });
    }
  };

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      // Close on Escape
      if (e.key === 'Escape') {
        onClose();
      }

      // Submit on Cmd/Ctrl+Enter
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, name, slug, description, parentId, category]);

  // Handle backdrop click
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop with blur */}
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40 transition-opacity duration-300"
        onClick={handleBackdropClick}
        aria-hidden="true"
      />

      {/* Drawer */}
      <div
        className="fixed inset-y-0 right-0 w-full max-w-md sm:max-w-lg md:max-w-xl lg:max-w-2xl xl:max-w-md bg-white shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-300"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 id="drawer-title" className="text-xl font-semibold text-gray-900">
            {mode === 'create' ? `Add ${tableConfig.displayName.slice(0, -1)}` : `Edit ${tableConfig.displayName.slice(0, -1)}`}
          </h2>
          <button
            onClick={onClose}
            className="p-2 min-w-[44px] min-h-[44px] hover:bg-gray-100 rounded-lg transition-colors flex items-center justify-center"
            aria-label="Close drawer"
            type="button"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Form */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
            {/* Name Field */}
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1.5">
                Name
                <span className="text-red-500 ml-1">*</span>
              </label>
              <input
                ref={nameInputRef}
                id="name"
                type="text"
                className={`
                  w-full border rounded-lg py-2.5 px-3 text-sm transition-all duration-200
                  focus:outline-none focus:ring-1
                  ${errors.name && touched.name
                    ? 'border-red-500 ring-1 ring-red-500'
                    : 'border-gray-300 focus:border-[#059669] focus:ring-[#059669]'
                  }
                `}
                placeholder="Enter name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (touched.name) validateForm();
                }}
                onBlur={() => {
                  setTouched((prev) => ({ ...prev, name: true }));
                  validateForm();
                }}
              />
              {errors.name && touched.name && (
                <p className="mt-1 text-sm text-red-600" role="alert">
                  {errors.name}
                </p>
              )}
            </div>

            {/* Slug Field */}
            <div>
              <label htmlFor="slug" className="block text-sm font-medium text-gray-700 mb-1.5">
                Slug
                <span className="text-red-500 ml-1">*</span>
              </label>
              <input
                id="slug"
                type="text"
                className={`
                  w-full border rounded-lg py-2.5 px-3 text-sm font-mono transition-all duration-200
                  focus:outline-none focus:ring-1
                  ${errors.slug && touched.slug
                    ? 'border-red-500 ring-1 ring-red-500'
                    : 'border-gray-300 focus:border-[#059669] focus:ring-[#059669]'
                  }
                `}
                placeholder="auto-generated-slug"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setSlugManuallyEdited(true);
                  if (touched.slug) validateForm();
                }}
                onBlur={() => {
                  setTouched((prev) => ({ ...prev, slug: true }));
                  validateForm();
                }}
              />
              {errors.slug && touched.slug && (
                <p className="mt-1 text-sm text-red-600" role="alert">
                  {errors.slug}
                </p>
              )}
              {!slugManuallyEdited && (
                <p className="mt-1 text-xs text-gray-500">
                  Auto-generated from name. Edit to customize.
                </p>
              )}
            </div>

            {/* Parent Select (conditional) */}
            {tableConfig.hasParent && tableConfig.parentTable && (
              <ParentSelect
                parentTable={tableConfig.parentTable}
                value={parentId}
                onChange={(value) => {
                  setParentId(value);
                  if (touched.parent) validateForm();
                }}
                label={tableConfig.parentLabel || 'Parent'}
                error={
                  touched.parent
                    ? errors.degree_id || errors.industry_id
                    : undefined
                }
                required
              />
            )}

            {/* Category Field (conditional) */}
            {tableConfig.hasCategory && (
              <div>
                <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-1.5">
                  Category
                </label>
                <input
                  id="category"
                  type="text"
                  className="w-full border border-gray-300 rounded-lg py-2.5 px-3 text-sm transition-all duration-200 focus:outline-none focus:ring-1 focus:border-[#059669] focus:ring-[#059669]"
                  placeholder="e.g., Technical, Soft Skills"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>
            )}

            {/* Description Field (conditional) */}
            {tableConfig.hasDescription && (
              <div>
                <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1.5">
                  Description
                </label>
                <textarea
                  id="description"
                  rows={4}
                  className={`
                    w-full border rounded-lg py-2.5 px-3 text-sm transition-all duration-200
                    focus:outline-none focus:ring-1 resize-none
                    ${errors.description && touched.description
                      ? 'border-red-500 ring-1 ring-red-500'
                      : 'border-gray-300 focus:border-[#059669] focus:ring-[#059669]'
                    }
                  `}
                  placeholder="Enter description (optional)"
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (touched.description) validateForm();
                  }}
                  onBlur={() => {
                    setTouched((prev) => ({ ...prev, description: true }));
                    validateForm();
                  }}
                  maxLength={500}
                />
                <div className="flex items-center justify-between mt-1">
                  {errors.description && touched.description ? (
                    <p className="text-sm text-red-600" role="alert">
                      {errors.description}
                    </p>
                  ) : (
                    <div />
                  )}
                  <p
                    className={`text-xs ${
                      description.length > 450
                        ? 'text-red-600 font-medium'
                        : 'text-gray-500'
                    }`}
                  >
                    {description.length}/500
                  </p>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 min-h-[44px] text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            type="button"
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="px-4 py-2 min-h-[44px] text-sm font-medium text-white bg-[#059669] rounded-lg hover:bg-[#047857] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            type="button"
            disabled={isSubmitting}
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'create' ? 'Create' : 'Save Changes'}
          </button>
        </div>

        {/* Keyboard shortcuts hint */}
        <div className="px-6 py-2 bg-gray-50 border-t border-gray-200">
          <p className="text-xs text-gray-500 text-center">
            Press <kbd className="px-1.5 py-0.5 bg-white border border-gray-300 rounded text-xs font-mono">Esc</kbd> to close
            {' • '}
            <kbd className="px-1.5 py-0.5 bg-white border border-gray-300 rounded text-xs font-mono">⌘/Ctrl+Enter</kbd> to submit
          </p>
        </div>
      </div>
    </>
  );
};

export default MasterDataDrawer;
