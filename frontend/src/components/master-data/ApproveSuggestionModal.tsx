import React, { useState, useEffect } from 'react';
import { X, CheckCircle } from 'lucide-react';
import type { MasterDataRow } from '../../types/masterData';

interface ApproveSuggestionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApprove: (id: number, finalName?: string, finalSlug?: string) => Promise<void>;
  suggestion: MasterDataRow | null;
}

export const ApproveSuggestionModal: React.FC<ApproveSuggestionModalProps> = ({
  isOpen,
  onClose,
  onApprove,
  suggestion,
}) => {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (suggestion && isOpen) {
      setName(suggestion.name);
      setSlug(suggestion.slug);
    }
  }, [suggestion, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suggestion) return;

    setLoading(true);
    try {
      const finalName = name !== suggestion.name ? name : undefined;
      const finalSlug = slug !== suggestion.slug ? slug : undefined;
      await onApprove(suggestion.id, finalName, finalSlug);
      onClose();
    } catch (error) {
      console.error('Failed to approve suggestion:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !suggestion) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity" onClick={onClose} />
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-md transform rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-xl font-bold text-gray-900">Approve Suggestion</h3>
            <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Final Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#059669] focus:border-transparent outline-none transition-all"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Final Slug
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#059669] focus:border-transparent outline-none transition-all font-mono text-sm"
                required
                pattern="^[a-z0-9-]+$"
                title="Only lowercase letters, numbers, and hyphens are allowed"
              />
            </div>

            <div className="bg-blue-50 p-3 rounded-lg flex items-start gap-3 mt-4">
              <CheckCircle className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
              <p className="text-sm text-blue-800">
                You can edit the name or slug before approving. The record will be made visible in the active list immediately.
              </p>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 font-medium transition-colors"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-[#059669] text-white rounded-lg font-medium hover:bg-[#047857] focus:ring-2 focus:ring-offset-2 focus:ring-[#059669] transition-all flex items-center justify-center min-w-[120px]"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  'Approve'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ApproveSuggestionModal;
