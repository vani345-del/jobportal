import React, { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import { getApiUrl } from '../../config/api';

interface SuggestMasterDataModalProps {
    isOpen: boolean;
    onClose: () => void;
    tableName: string;
    suggestedName: string;
    onSubmitSuccess: (name: string) => void;
}

export const SuggestMasterDataModal: React.FC<SuggestMasterDataModalProps> = ({
    isOpen,
    onClose,
    tableName,
    suggestedName,
    onSubmitSuccess
}) => {
    const { getToken } = useAuth();
    const [referenceLink, setReferenceLink] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setError(null);

        try {
            const token = await getToken();
            const res = await fetch(getApiUrl(`/api/user/master/${tableName}/suggestions`), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    name: suggestedName.trim(),
                    reference_link: referenceLink.trim() || undefined
                })
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || 'Failed to submit suggestion');
            }

            onSubmitSuccess(suggestedName.trim());
            setReferenceLink('');
            onClose();
        } catch (err: any) {
            setError(err.message || 'An error occurred while submitting');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/50">
                    <h3 className="text-lg font-semibold text-gray-900">Suggest New Value</h3>
                    <button
                        onClick={onClose}
                        className="p-2 text-gray-400 transition-colors rounded-lg hover:text-gray-600 hover:bg-gray-100"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    {error && (
                        <div className="p-3 text-sm text-red-600 bg-red-50 rounded-lg border border-red-100">
                            {error}
                        </div>
                    )}
                    
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                            Field Name
                        </label>
                        <input
                            type="text"
                            value={suggestedName}
                            disabled
                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-600 sm:text-sm font-medium"
                        />
                        <p className="mt-1.5 text-xs text-gray-500">
                            This value will be submitted for admin approval.
                        </p>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                            Reference Link (Optional)
                        </label>
                        <input
                            type="url"
                            value={referenceLink}
                            onChange={(e) => setReferenceLink(e.target.value)}
                            placeholder="e.g. https://en.wikipedia.org/wiki/JavaScript"
                            className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-gray-900 sm:text-sm focus:ring-2 focus:ring-[#059669]/20 focus:border-[#059669] outline-none transition-all"
                        />
                        <p className="mt-1.5 text-xs text-gray-500">
                            Provide a link to help admins verify this suggestion.
                        </p>
                    </div>

                    <div className="flex gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="flex-1 px-4 py-2.5 text-sm font-medium text-white transition-colors bg-[#059669] border border-transparent rounded-lg hover:bg-[#047857] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Submitting...
                                </>
                            ) : (
                                'Submit Suggestion'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

