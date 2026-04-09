import { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '@clerk/clerk-react';
import { getApiUrl, API_ENDPOINTS } from '../../../../config/api';
import { useToast } from '../../../../context/ToastContext';

interface AddCategoryModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => Promise<void> | void;
}

export default function AddCategoryModal({ isOpen, onClose, onSuccess }: AddCategoryModalProps) {
    const { getToken } = useAuth();
    const { showToast } = useToast();

    const [category, setCategory] = useState('');
    const [description, setDescription] = useState('');
    const [categoryType, setCategoryType] = useState('consultation');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (!isOpen) return null;

    const resetForm = () => {
        setCategory('');
        setDescription('');
        setCategoryType('consultation');
        setError(null);
    };

    const handleClose = () => {
        resetForm();
        onClose();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedCategory = category.trim();

        if (!trimmedCategory) {
            setError('Category name is required.');
            return;
        }

        setSubmitting(true);
        setError(null);

        try {
            const token = await getToken();
            await axios.post(
                getApiUrl(API_ENDPOINTS.admin.serviceCategories),
                {
                    category: trimmedCategory,
                    description: description.trim() || null,
                    category_type: categoryType,
                },
                {
                    headers: { Authorization: `Bearer ${token}` },
                },
            );

            showToast('Category added successfully.', 'success');
            await onSuccess();
            handleClose();
        } catch (err: any) {
            const message = err?.response?.data?.message;
            const normalizedMessage = Array.isArray(message)
                ? message.join(', ')
                : message || 'Failed to create category.';
            setError(normalizedMessage);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 overflow-y-auto" style={{ zIndex: 10000 }}>
            <div className="w-full max-w-[520px] bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <div>
                        <h2 className="text-[18px] font-bold text-gray-900 font-jakarta">Add Category</h2>
                        <p className="text-[12px] text-gray-500 font-jakarta">Create a new consultation category.</p>
                    </div>
                    <button
                        type="button"
                        onClick={handleClose}
                        className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-all"
                    >
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {error && (
                        <div className="rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-[13px] text-red-600 font-jakarta">
                            {error}
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-[12px] font-semibold text-gray-700 mb-1.5 font-jakarta">Category Name</label>
                            <input
                                type="text"
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                                placeholder="e.g. Resume Review"
                                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-[13px] font-jakarta focus:outline-none focus:border-[#008459]"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-[12px] font-semibold text-gray-700 mb-1.5 font-jakarta">Category Type</label>
                            <select
                                value={categoryType}
                                onChange={(e) => setCategoryType(e.target.value)}
                                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-[13px] font-jakarta focus:outline-none focus:border-[#008459] bg-white"
                            >
                                <option value="consultation">Consultation</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-[12px] font-semibold text-gray-700 mb-1.5 font-jakarta">Description</label>
                        <textarea
                            rows={3}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Describe what this category includes"
                            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-[13px] font-jakarta focus:outline-none focus:border-[#008459] resize-none"
                        />
                    </div>

                    <div className="pt-2 flex items-center justify-end gap-3">
                        <button
                            type="button"
                            onClick={handleClose}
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
                            {submitting ? 'Saving...' : 'Add Category'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
