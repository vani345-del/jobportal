import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import axios from 'axios';
import {
    ArrowLeft,
    AlignLeft,
    Check,
    Clock,
    Eye,
    Globe,
    ImagePlus,
    Layout,
    Loader2,
    Plus,
    Shield,
    SlidersHorizontal,
    UploadCloud,
    X,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import { getApiUrl, API_ENDPOINTS } from '../../../config/api';
import { uploadImageToCloudinary } from '../../../utils/cloudinaryUpload';
import { useToast } from '../../../context/ToastContext';

interface ServiceCategory {
    id: number;
    category: string;
    category_type: string | null;
}

type PublicCategoryResponse = {
    id?: number | string;
    category?: string;
    category_type?: string | null;
};

interface MasterServiceDetail {
    id: number;
    category_id?: number | null;
    service?: string | null;
    description?: string | null;
    default_price?: number | null;
    default_duration_minutes?: number | null;
    default_buffer_time?: number | null;
    default_commision_percentage?: number | null;
    is_popular?: boolean;
    status?: boolean;
    icon?: string | null;
    image?: string | null;
}

type ServiceDetailResponse = MasterServiceDetail | { data?: MasterServiceDetail | null };

type ErrorResponseData = {
    message?: string | string[];
};

const normalizeCategoryRows = (payload: unknown): ServiceCategory[] => {
    const rows = Array.isArray(payload)
        ? payload
        : ((payload as { data?: unknown[] } | null)?.data || []);

    return rows
        .map((row) => {
            const record = row as Record<string, unknown>;
            return {
                id: Number(record.id || 0),
                category: String(record.category || '').trim(),
                category_type: typeof record.category_type === 'string' ? record.category_type : null,
            };
        })
        .filter((row) => row.id > 0 && row.category.length > 0);
};

const fetchPublicCategories = async (): Promise<ServiceCategory[]> => {
    const response = await axios.get<PublicCategoryResponse[]>(
        getApiUrl(API_ENDPOINTS.consultations.categories),
    );

    return normalizeCategoryRows(response.data);
};

function ToggleSwitch({
    checked,
    onChange,
}: {
    checked: boolean;
    onChange: (next: boolean) => void;
}) {
    return (
        <button
            type="button"
            onClick={() => onChange(!checked)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 overflow-hidden transition-colors duration-200 ${checked ? 'bg-[#009F6B]' : 'bg-gray-300'}`}
            aria-pressed={checked}
        >
            <span
                className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${checked ? 'translate-x-5' : 'translate-x-0'}`}
            />
        </button>
    );
}

export default function AddService() {
    const navigate = useNavigate();
    const { id: editId } = useParams<{ id?: string }>();
    const { getToken } = useAuth();
    const { showToast } = useToast();
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const iconFileInputRef = useRef<HTMLInputElement | null>(null);
    const isEditMode = Boolean(editId);

    const [categories, setCategories] = useState<ServiceCategory[]>([]);
    const [loadingCategories, setLoadingCategories] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [submitMode, setSubmitMode] = useState<'publish' | 'draft' | null>(null);
    const [isInitializingForm, setIsInitializingForm] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [categoryId, setCategoryId] = useState<number | ''>('');
    const [serviceName, setServiceName] = useState('');
    const [description, setDescription] = useState('');
    const [defaultPrice, setDefaultPrice] = useState('150');
    const [durationMinutes, setDurationMinutes] = useState('50');
    const [bufferTime, setBufferTime] = useState('10');
    const [commissionPercentage, setCommissionPercentage] = useState('20');
    const [isPopular, setIsPopular] = useState(false);
    const [status, setStatus] = useState(true);
    const [requestRequired, setRequestRequired] = useState(true);
    const [icon, setIcon] = useState('');
    const [iconFile, setIconFile] = useState<File | null>(null);
    const [iconPreviewUrl, setIconPreviewUrl] = useState('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreviewUrl, setImagePreviewUrl] = useState('');
    const [existingImageUrl, setExistingImageUrl] = useState('');

    const quickCategories = useMemo(() => categories.slice(0, 3), [categories]);
    const isPublishing = submitting && submitMode === 'publish';
    const isSavingDraft = submitting && submitMode === 'draft';

    useEffect(() => {
        if (!imageFile) {
            setImagePreviewUrl('');
            return;
        }

        const objectUrl = URL.createObjectURL(imageFile);
        setImagePreviewUrl(objectUrl);

        return () => {
            URL.revokeObjectURL(objectUrl);
        };
    }, [imageFile]);

    useEffect(() => {
        if (!iconFile) {
            setIconPreviewUrl('');
            return;
        }

        const objectUrl = URL.createObjectURL(iconFile);
        setIconPreviewUrl(objectUrl);

        return () => {
            URL.revokeObjectURL(objectUrl);
        };
    }, [iconFile]);

    const previewTitle = serviceName.trim();
    const previewDescription = description.trim();
    const previewPrice = defaultPrice.trim();
    const previewDuration = durationMinutes.trim();

    const loadCategories = useCallback(async () => {
        try {
            setLoadingCategories(true);
            const token = await getToken();

            const response = await axios.get<ServiceCategory[]>(
                getApiUrl(API_ENDPOINTS.admin.serviceCategories),
                {
                    headers: { Authorization: `Bearer ${token}` },
                    params: { categoryType: 'consultation' },
                },
            );

            let rows = normalizeCategoryRows(response.data);

            if (!rows.length) {
                const allCategoriesResponse = await axios.get<ServiceCategory[]>(
                    getApiUrl(API_ENDPOINTS.admin.serviceCategories),
                    {
                        headers: { Authorization: `Bearer ${token}` },
                    },
                );
                rows = normalizeCategoryRows(allCategoriesResponse.data);
            }

            if (!rows.length) {
                rows = await fetchPublicCategories();
            }

            setCategories(rows);
            if (!rows.length) {
                setError('No categories found. Please add category first.');
            } else {
                setError(null);
            }
            return rows;
        } catch (adminErr) {
            console.error('Failed to load categories from admin endpoint:', adminErr);

            try {
                const fallbackRows = await fetchPublicCategories();
                setCategories(fallbackRows);
                if (!fallbackRows.length) {
                    setError('No categories found. Please add category first.');
                } else {
                    setError(null);
                }
                return fallbackRows;
            } catch (fallbackErr) {
                console.error('Failed to load categories from fallback endpoint:', fallbackErr);
                setError('Unable to load categories. Please add category first.');
                return [] as ServiceCategory[];
            }
        } finally {
            setLoadingCategories(false);
        }
    }, [getToken]);

    const loadServiceForEdit = useCallback(async (serviceId: string) => {
        try {
            const token = await getToken();
            const endpoint = API_ENDPOINTS.admin.consultationServiceById.replace(':id', serviceId);
            const response = await axios.get<ServiceDetailResponse>(
                getApiUrl(endpoint),
                {
                    headers: { Authorization: `Bearer ${token}` },
                },
            );

            const payload = response.data;
            const data = ('data' in payload ? payload.data : payload) as MasterServiceDetail;
            setCategoryId(data.category_id ?? '');
            setServiceName(data.service || '');
            setDescription(data.description || '');
            setDefaultPrice((data.default_price ?? 0).toString());
            setDurationMinutes((data.default_duration_minutes ?? 50).toString());
            setBufferTime((data.default_buffer_time ?? 10).toString());
            setCommissionPercentage((data.default_commision_percentage ?? 0).toString());
            setIsPopular(Boolean(data.is_popular));
            setStatus(Boolean(data.status));
            setIcon(data.icon || '');
            setExistingImageUrl(data.image || '');
        } catch (err) {
            console.error('Failed to load service details:', err);
            setError('Unable to load this service for editing.');
        }
    }, [getToken]);

    useEffect(() => {
        let isActive = true;

        const initializeForm = async () => {
            setIsInitializingForm(true);

            try {
                const rows = await loadCategories();
                if (!isActive) {
                    return;
                }

                if (!isEditMode && rows.length > 0) {
                    setCategoryId(rows[0].id);
                }

                if (isEditMode) {
                    if (!editId) {
                        setError('Invalid service id.');
                        return;
                    }
                    await loadServiceForEdit(editId);
                }
            } finally {
                if (isActive) {
                    setIsInitializingForm(false);
                }
            }
        };

        void initializeForm();

        return () => {
            isActive = false;
        };
    }, [editId, isEditMode, loadCategories, loadServiceForEdit]);

    const saveService = async (mode: 'publish' | 'draft') => {
        if (!categoryId) {
            setError('Category is required.');
            return;
        }

        const trimmedService = serviceName.trim();
        if (!trimmedService) {
            setError('Service name is required.');
            return;
        }

        const price = Number(defaultPrice);
        const duration = Number(durationMinutes);
        const buffer = Number(bufferTime);
        const commission = Number(commissionPercentage);

        if (Number.isNaN(price) || price < 0) {
            setError('Default price must be a valid non-negative number.');
            return;
        }
        if (Number.isNaN(duration) || duration <= 0) {
            setError('Duration must be greater than 0.');
            return;
        }
        if (Number.isNaN(buffer) || buffer < 0) {
            setError('Buffer time must be 0 or greater.');
            return;
        }
        if (Number.isNaN(commission) || commission < 0 || commission > 100) {
            setError('Commission percentage must be between 0 and 100.');
            return;
        }

        setSubmitting(true);
        setSubmitMode(mode);
        setError(null);

        try {
            const token = await getToken();
            let imageUrl: string | null = isEditMode ? (existingImageUrl || null) : null;
            let iconValue: string | null = icon.trim() || null;

            if (imageFile) {
                imageUrl = await uploadImageToCloudinary(imageFile, {
                    folder: 'admin/services/images',
                    publicIdHint: `${trimmedService}-image`,
                });
            }

            if (iconFile) {
                iconValue = await uploadImageToCloudinary(iconFile, {
                    folder: 'admin/services/icons',
                    publicIdHint: `${trimmedService}-icon`,
                });
            }

            const payload = {
                category_id: Number(categoryId),
                service: trimmedService,
                description: description.trim() || null,
                default_price: price,
                default_duration_minutes: duration,
                default_buffer_time: buffer,
                default_commision_percentage: commission,
                is_popular: isPopular,
                status: mode === 'draft' ? false : status,
                icon: iconValue,
                image: imageUrl,
            };

            if (isEditMode && editId) {
                const endpoint = API_ENDPOINTS.admin.consultationServiceById.replace(':id', editId);
                await axios.patch(
                    getApiUrl(endpoint),
                    payload,
                    {
                        headers: { Authorization: `Bearer ${token}` },
                    },
                );

                showToast('Service updated successfully.', 'success');
                navigate(`/admin/services/details/${editId}`, { replace: true });
            } else {
                const createResponse = await axios.post<ServiceDetailResponse>(
                    getApiUrl(API_ENDPOINTS.admin.consultationServices),
                    payload,
                    {
                        headers: { Authorization: `Bearer ${token}` },
                    },
                );

                const createdPayload = createResponse.data;
                const createdService = ('data' in createdPayload ? createdPayload.data : createdPayload) as MasterServiceDetail | null;
                const createdServiceId = Number(createdService?.id);

                showToast(mode === 'draft' ? 'Service draft saved.' : 'Service published successfully.', 'success');
                if (Number.isFinite(createdServiceId) && createdServiceId > 0) {
                    navigate(`/admin/services/details/${createdServiceId}`, { replace: true });
                } else {
                    navigate('/admin/users', { replace: true });
                }
            }
        } catch (err: unknown) {
            let message: string | string[] | undefined;
            if (axios.isAxiosError(err)) {
                const responseData = err.response?.data as ErrorResponseData | undefined;
                message = responseData?.message;
            }
            const normalizedMessage = Array.isArray(message)
                ? message.join(', ')
                : message || 'Failed to add service.';
            setError(normalizedMessage);
        } finally {
            setSubmitting(false);
            setSubmitMode(null);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await saveService('publish');
    };

    const handleSaveDraft = async () => {
        await saveService('draft');
    };

    const handleChooseImage = () => {
        fileInputRef.current?.click();
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0] || null;

        if (!selectedFile) {
            return;
        }

        if (!selectedFile.type.startsWith('image/')) {
            setError('Please upload a valid image file.');
            return;
        }

        setError(null);
        setImageFile(selectedFile);
    };

    const handleChooseIcon = () => {
        iconFileInputRef.current?.click();
    };

    const handleIconImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0] || null;

        if (!selectedFile) {
            return;
        }

        if (!selectedFile.type.startsWith('image/')) {
            setError('Please upload a valid icon image file.');
            return;
        }

        setError(null);
        setIconFile(selectedFile);
    };

    const previewImageSrc = imagePreviewUrl || existingImageUrl;
    const iconPreviewSrc = iconPreviewUrl || (/^https?:\/\//i.test(icon.trim()) ? icon.trim() : '');
    const backTarget = isEditMode && editId ? `/admin/services/details/${editId}` : '/admin/users';

    if (isInitializingForm) {
        return (
            <div className="min-h-screen bg-[#F3F1E4] flex flex-col items-center justify-center">
                <Loader2 className="w-12 h-12 text-[#009A6A] animate-spin mb-4" />
                <p className="text-slate-600 font-medium">Loading...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#F3F1E4] pb-16">
            <DashboardNavbar />

            <main className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <form onSubmit={handleSubmit}>
                    <div className="rounded-[24px] overflow-hidden border border-[#E3E7EC] shadow-[0_3px_16px_rgba(17,24,39,0.05)]">
                        <div className="flex flex-col lg:flex-row">
                            <section className="flex-1 bg-[#F7F9FB] p-6 sm:p-8 lg:p-10">
                                <button
                                    type="button"
                                    onClick={() => navigate(backTarget)}
                                    className="inline-flex items-center gap-2 text-[13px] text-[#009F6B] font-semibold font-jakarta hover:underline mb-6"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    {isEditMode ? 'Back to Service Brief' : 'Back to Services'}
                                </button>

                                <div className="mb-8">
                                    <h1 className="text-[40px] leading-[1.05] font-bold text-[#161616] font-jakarta tracking-[-0.02em]">
                                        {isEditMode ? 'Edit Service' : 'Create a New Service'}
                                    </h1>
                                    <p className="text-[15px] text-gray-500 mt-2 font-jakarta">
                                        {isEditMode
                                            ? 'Update your service settings and publish changes.'
                                            : 'Define your professional offering with radical clarity.'}
                                    </p>
                                </div>

                                {error && (
                                    <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700 font-jakarta">
                                        {error}
                                    </div>
                                )}

                                <div className="space-y-5">
                                    <section className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
                                        <div className="flex items-center gap-2 mb-4">
                                            <AlignLeft className="w-4 h-4 text-[#009F6B]" />
                                            <h2 className="text-[21px] font-bold text-[#1E1E1E] font-jakarta">Basic Information</h2>
                                        </div>

                                        <div className="space-y-4">
                                            <div>
                                                <label className="block text-[12px] font-semibold text-gray-700 mb-1.5 font-jakarta">Service Name</label>
                                                <input
                                                    type="text"
                                                    value={serviceName}
                                                    onChange={(e) => setServiceName(e.target.value)}
                                                    placeholder="e.g. Narrative Structural Review"
                                                    className="w-full px-4 py-3 bg-[#F4F6F8] border border-transparent rounded-xl text-[13px] font-jakarta placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#009F6B]/20 focus:border-[#009F6B]/30"
                                                    required
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-[12px] font-semibold text-gray-700 mb-1.5 font-jakarta">Description</label>
                                                <div className="relative">
                                                    <textarea
                                                        rows={4}
                                                        maxLength={500}
                                                        value={description}
                                                        onChange={(e) => setDescription(e.target.value)}
                                                        placeholder="Briefly describe the editorial scope and deliverables..."
                                                        className="w-full px-4 py-3 bg-[#F4F6F8] border border-transparent rounded-xl text-[13px] font-jakarta placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#009F6B]/20 focus:border-[#009F6B]/30 resize-none"
                                                    />
                                                    <div className="absolute right-3 bottom-2 text-[10px] font-bold text-gray-400 font-jakarta">
                                                        {description.length} / 500 CHARACTERS
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </section>

                                    <section className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
                                        <div className="flex items-center gap-2 mb-4">
                                            <Layout className="w-4 h-4 text-[#009F6B]" />
                                            <h2 className="text-[21px] font-bold text-[#1E1E1E] font-jakarta">Category Selection</h2>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2.5 mb-4">
                                            {quickCategories.map((category) => {
                                                const isSelected = categoryId === category.id;
                                                return (
                                                    <button
                                                        key={category.id}
                                                        type="button"
                                                        onClick={() => setCategoryId(category.id)}
                                                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-semibold font-jakarta transition-colors ${
                                                            isSelected
                                                                ? 'bg-[#009F6B] text-white'
                                                                : 'bg-[#E7EBF0] text-gray-600 hover:bg-gray-200'
                                                        }`}
                                                    >
                                                        {category.category}
                                                        {isSelected ? <Check className="w-3.5 h-3.5" /> : null}
                                                    </button>
                                                );
                                            })}

                                            <div className="w-8 h-8 rounded-full bg-[#EAF8F2] text-[#009F6B] flex items-center justify-center">
                                                <Plus className="w-4 h-4" />
                                            </div>
                                        </div>

                                        <select
                                            value={categoryId}
                                            onChange={(e) => setCategoryId(Number(e.target.value))}
                                            className="w-full px-3.5 py-3 border border-gray-200 rounded-xl text-[13px] font-jakarta bg-white focus:outline-none focus:border-[#009F6B]"
                                            required
                                            disabled={loadingCategories}
                                        >
                                            {loadingCategories ? (
                                                <option value="">Loading categories...</option>
                                            ) : (
                                                categories.map((category) => (
                                                    <option key={category.id} value={category.id}>
                                                        {category.category}
                                                    </option>
                                                ))
                                            )}
                                        </select>
                                    </section>

                                    <section className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm">
                                        <div className="flex items-center gap-2 mb-4">
                                            <SlidersHorizontal className="w-4 h-4 text-[#009F6B]" />
                                            <h2 className="text-[21px] font-bold text-[#1E1E1E] font-jakarta">Configuration</h2>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <div className="flex items-center justify-between mb-1.5">
                                                    <label className="block text-[12px] font-semibold text-gray-700 font-jakarta">Duration (Min)</label>
                                                    <span className="text-[9px] font-bold tracking-wide bg-[#EAF8F2] text-[#009F6B] px-2 py-0.5 rounded-full">
                                                        DEFAULT
                                                    </span>
                                                </div>
                                                <div className="flex items-center bg-[#F4F6F8] rounded-xl border border-transparent focus-within:ring-2 focus-within:ring-[#009F6B]/20 focus-within:border-[#009F6B]/30">
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        value={durationMinutes}
                                                        onChange={(e) => setDurationMinutes(e.target.value)}
                                                        className="w-full px-4 py-3 bg-transparent text-[13px] font-jakarta focus:outline-none"
                                                        required
                                                    />
                                                    <span className="pr-4 text-[12px] text-gray-500 font-semibold font-jakarta">min</span>
                                                </div>
                                            </div>

                                            <div>
                                                <div className="flex items-center justify-between mb-1.5">
                                                    <label className="block text-[12px] font-semibold text-gray-700 font-jakarta">Service Fee</label>
                                                    <span className="text-[9px] font-bold tracking-wide bg-[#EAF8F2] text-[#009F6B] px-2 py-0.5 rounded-full">
                                                        DEFAULT
                                                    </span>
                                                </div>
                                                <div className="flex items-center bg-[#F4F6F8] rounded-xl border border-transparent focus-within:ring-2 focus-within:ring-[#009F6B]/20 focus-within:border-[#009F6B]/30">
                                                    <span className="pl-4 text-[12px] text-gray-500 font-semibold font-jakarta">$</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={defaultPrice}
                                                        onChange={(e) => setDefaultPrice(e.target.value)}
                                                        className="w-full px-2 py-3 bg-transparent text-[13px] font-jakarta focus:outline-none"
                                                        required
                                                    />
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-[12px] font-semibold text-gray-700 mb-1.5 font-jakarta">Buffer Time (minutes)</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={bufferTime}
                                                    onChange={(e) => setBufferTime(e.target.value)}
                                                    className="w-full px-4 py-3 bg-[#F4F6F8] border border-transparent rounded-xl text-[13px] font-jakarta focus:outline-none focus:ring-2 focus:ring-[#009F6B]/20 focus:border-[#009F6B]/30"
                                                    required
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-[12px] font-semibold text-gray-700 mb-1.5 font-jakarta">Commission Percentage</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="100"
                                                    step="0.01"
                                                    value={commissionPercentage}
                                                    onChange={(e) => setCommissionPercentage(e.target.value)}
                                                    className="w-full px-4 py-3 bg-[#F4F6F8] border border-transparent rounded-xl text-[13px] font-jakarta focus:outline-none focus:ring-2 focus:ring-[#009F6B]/20 focus:border-[#009F6B]/30"
                                                    required
                                                />
                                            </div>

                                            <div className="md:col-span-2">
                                                <label className="block text-[12px] font-semibold text-gray-700 mb-1.5 font-jakarta">Icon (optional)</label>
                                                <input
                                                    type="text"
                                                    value={icon}
                                                    onChange={(e) => setIcon(e.target.value)}
                                                    placeholder="Icon URL or icon key"
                                                    className="w-full px-4 py-3 bg-[#F4F6F8] border border-transparent rounded-xl text-[13px] font-jakarta focus:outline-none focus:ring-2 focus:ring-[#009F6B]/20 focus:border-[#009F6B]/30"
                                                />

                                                <input
                                                    ref={iconFileInputRef}
                                                    type="file"
                                                    accept="image/*"
                                                    onClick={(e) => {
                                                        e.currentTarget.value = '';
                                                    }}
                                                    onChange={handleIconImageChange}
                                                    className="hidden"
                                                />

                                                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={handleChooseIcon}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CCEDE1] bg-[#F0FBF6] text-[#009F6B] text-[12px] font-semibold font-jakarta"
                                                    >
                                                        <UploadCloud className="w-3.5 h-3.5" />
                                                        {iconFile ? 'Change icon image' : 'Upload icon image'}
                                                    </button>

                                                    {(iconFile || icon.trim()) ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setIconFile(null);
                                                                setIcon('');
                                                            }}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-500 text-[12px] font-semibold font-jakarta hover:bg-gray-50"
                                                        >
                                                            <X className="w-3.5 h-3.5" />
                                                            Remove icon
                                                        </button>
                                                    ) : null}
                                                </div>

                                                {iconPreviewSrc ? (
                                                    <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-gray-100 bg-white px-2.5 py-2">
                                                        <img
                                                            src={iconPreviewSrc}
                                                            alt="Icon preview"
                                                            className="w-8 h-8 rounded-md object-cover border border-gray-100"
                                                        />
                                                        <span className="text-[11px] text-gray-500 font-semibold font-jakarta">Icon preview</span>
                                                    </div>
                                                ) : null}
                                            </div>
                                        </div>
                                    </section>
                                </div>
                            </section>

                            <aside className="w-full lg:w-[420px] xl:w-[460px] bg-[#F2F4F6] p-6 sm:p-8 lg:p-10 border-l border-[#E3E5E8]">
                                <div className="space-y-5 lg:sticky lg:top-24">
                                    <section className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                                        <div
                                            onClick={handleChooseImage}
                                            className="relative rounded-xl overflow-hidden border border-gray-100 mb-4 cursor-pointer group"
                                        >
                                            {previewImageSrc ? (
                                                <img
                                                    src={previewImageSrc}
                                                    alt="Service preview"
                                                    className="w-full h-48 object-cover"
                                                />
                                            ) : (
                                                <div className="w-full h-48 bg-[#EEF2F5] border-2 border-dashed border-[#D3DCE5] flex items-center justify-center">
                                                    <p className="text-[12px] font-semibold text-[#7B8795] font-jakarta">Upload image for live preview</p>
                                                </div>
                                            )}
                                            <div className="absolute top-3 right-3 bg-white/95 text-[#009F6B] text-[10px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 tracking-wide">
                                                <span className="w-1.5 h-1.5 rounded-full bg-[#009F6B] animate-pulse" />
                                                LIVE PREVIEW
                                            </div>

                                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                                                <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white text-[12px] font-semibold text-gray-700 font-jakarta">
                                                    <UploadCloud className="w-4 h-4" />
                                                    Upload image
                                                </span>
                                            </div>
                                        </div>

                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/*"
                                            onClick={(e) => {
                                                e.currentTarget.value = '';
                                            }}
                                            onChange={handleImageChange}
                                            className="hidden"
                                        />

                                        <div className="flex items-center gap-2 mb-4">
                                            <button
                                                type="button"
                                                onClick={handleChooseImage}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CCEDE1] bg-[#F0FBF6] text-[#009F6B] text-[12px] font-semibold font-jakarta"
                                            >
                                                <ImagePlus className="w-3.5 h-3.5" />
                                                {imageFile ? 'Change image' : 'Add image'}
                                            </button>

                                            {imageFile ? (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setImageFile(null);
                                                        if (isEditMode) {
                                                            setExistingImageUrl('');
                                                        }
                                                    }}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-500 text-[12px] font-semibold font-jakarta hover:bg-gray-50"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                    Remove
                                                </button>
                                            ) : null}
                                        </div>

                                        <div className="flex justify-between items-start gap-3">
                                            <h3 className="text-[31px] leading-[1.05] font-bold text-[#1B1B1B] font-jakarta max-w-[70%]">
                                                {previewTitle || 'Service title appears here'}
                                            </h3>
                                            <span className="text-[34px] font-extrabold text-[#009F6B] font-jakarta">
                                                ${previewPrice || '0'}
                                            </span>
                                        </div>

                                        <div className="mt-2 text-[13px] text-gray-500 font-semibold font-jakarta inline-flex items-center gap-1.5">
                                            <Clock className="w-3.5 h-3.5" />
                                            {previewDuration || '0'} mins
                                        </div>

                                        <p className="mt-3 text-[13px] text-gray-500 leading-relaxed font-jakarta line-clamp-4">
                                            {previewDescription || 'Service description preview appears here as you type.'}
                                        </p>

                                        <button
                                            type="button"
                                            className="w-full mt-5 rounded-lg py-3 bg-[#009F6B] text-white text-[13px] font-bold font-jakarta cursor-default"
                                        >
                                            Request to Service
                                        </button>
                                    </section>

                                    <section className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                                        <div className="flex items-center gap-2 mb-4">
                                            <Eye className="w-4 h-4 text-[#009F6B]" />
                                            <h2 className="text-[21px] font-bold text-[#1E1E1E] font-jakarta">Visibility</h2>
                                        </div>

                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-100">
                                                <div className="flex items-start gap-3">
                                                    <div className="w-9 h-9 rounded-full bg-[#EAF8F2] text-[#009F6B] flex items-center justify-center">
                                                        <Shield className="w-4 h-4" />
                                                    </div>
                                                    <div>
                                                        <p className="text-[13px] font-bold text-gray-900 font-jakarta">Request Required</p>
                                                        <p className="text-[11px] text-gray-500 font-jakarta mt-0.5">
                                                            Consultant must request service from admin approval.
                                                        </p>
                                                    </div>
                                                </div>
                                                <ToggleSwitch checked={requestRequired} onChange={setRequestRequired} />
                                            </div>

                                            <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-100">
                                                <div className="flex items-start gap-3">
                                                    <div className={`w-9 h-9 rounded-full flex items-center justify-center ${status ? 'bg-[#EAF8F2] text-[#009F6B]' : 'bg-gray-100 text-gray-400'}`}>
                                                        <Globe className="w-4 h-4" />
                                                    </div>
                                                    <div>
                                                        <p className="text-[13px] font-bold text-gray-900 font-jakarta">Public Listing</p>
                                                        <p className="text-[11px] text-gray-500 font-jakarta mt-0.5">
                                                            Visible to users when this service is published.
                                                        </p>
                                                    </div>
                                                </div>
                                                <ToggleSwitch checked={status} onChange={setStatus} />
                                            </div>

                                            <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-gray-700 font-jakarta pt-1">
                                                <input
                                                    type="checkbox"
                                                    checked={isPopular}
                                                    onChange={(e) => setIsPopular(e.target.checked)}
                                                    className="w-4 h-4 rounded border-gray-300 text-[#009F6B]"
                                                />
                                                Mark as popular service
                                            </label>
                                        </div>
                                    </section>
                                </div>
                            </aside>
                        </div>
                    </div>

                    <div className="flex justify-end gap-3 mt-7">
                        <button
                            type="button"
                            onClick={handleSaveDraft}
                            disabled={submitting || loadingCategories || categories.length === 0}
                            className="min-w-[150px] px-6 py-3 rounded-xl bg-[#E8EBEF] text-[13px] font-bold text-gray-700 font-jakarta hover:bg-[#DEE3E9] transition-colors disabled:opacity-50"
                        >
                            {isSavingDraft ? 'Saving...' : 'Save Draft'}
                        </button>

                        <button
                            type="submit"
                            disabled={submitting || loadingCategories || categories.length === 0}
                            className="min-w-[170px] px-6 py-3 rounded-xl bg-[#009F6B] text-white text-[13px] font-bold font-jakarta hover:bg-[#008E61] transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
                        >
                            {isPublishing ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                            {isPublishing ? (isEditMode ? 'Updating...' : 'Publishing...') : (isEditMode ? 'Update Service' : 'Publish Service')}
                        </button>
                    </div>
                </form>
            </main>
        </div>
    );
}
