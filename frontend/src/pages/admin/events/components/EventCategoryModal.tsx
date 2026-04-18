import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type { AdminEventCategory, UpsertEventCategoryPayload } from '../../../../types/event';

interface EventCategoryModalProps {
  isOpen: boolean;
  submitting?: boolean;
  initialValue?: AdminEventCategory | null;
  onClose: () => void;
  onSubmit: (payload: UpsertEventCategoryPayload) => Promise<void> | void;
}

export default function EventCategoryModal({
  isOpen,
  submitting = false,
  initialValue,
  onClose,
  onSubmit,
}: EventCategoryModalProps) {
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setCategory(initialValue?.category || '');
    setDescription(initialValue?.description || '');
    setError(null);
  }, [initialValue, isOpen]);

  if (!isOpen) {
    return null;
  }

  const title = initialValue?.id ? 'Edit Event Category' : 'Add Event Category';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextCategory = category.trim();
    if (!nextCategory) {
      setError('Category name is required.');
      return;
    }

    setError(null);

    await onSubmit({
      category: nextCategory,
      description: description.trim() || null,
    });
  };

  return (
    <div className="fixed inset-0 z-[10000] bg-black/40 p-4 flex items-center justify-center">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-[18px] font-bold text-gray-900 font-jakarta">{title}</h2>
            <p className="text-[12px] text-gray-500 font-jakarta">
              Categories are stored in service categories with type events.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-50"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[12px] font-semibold text-gray-700 mb-1.5 font-jakarta">
              Category Name
            </label>
            <input
              type="text"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              placeholder="Architecture"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-[13px] font-jakarta focus:outline-none focus:border-[#008459]"
              required
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-gray-700 mb-1.5 font-jakarta">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Short description"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-[13px] font-jakarta focus:outline-none focus:border-[#008459] resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 border border-gray-200 rounded-xl text-[13px] font-semibold text-gray-600 font-jakarta hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-[#008459] rounded-xl text-white text-[13px] font-bold font-jakarta hover:opacity-90 disabled:opacity-50 flex items-center gap-2"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : null}
              {submitting ? 'Saving...' : initialValue?.id ? 'Update Category' : 'Create Category'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
