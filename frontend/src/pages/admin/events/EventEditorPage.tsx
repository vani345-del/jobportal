import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ImagePlus,
  Layout,
  Loader2,
  Plus,
  Ticket,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import ArticleRichEditor from '../../../components/common/ArticleRichEditor';
import { uploadImageToCloudinary } from '../../../utils/cloudinaryUpload';
import { useToast } from '../../../context/ToastContext';
import type {
  AdminEventHost,
  CreateOrUpdateEventPayload,
  UpsertEventCategoryPayload,
} from '../../../types/event';
import type { AppDispatch, RootState } from '../../../store';
import {
  clearSelectedAdminEvent,
  createAdminEventThunk,
  createEventCategoryThunk,
  fetchAdminEventDetail,
  fetchEventCategoriesThunk,
  updateAdminEventThunk,
} from '../../../store/slices/admin';
import EventPreviewCard from './components/EventPreviewCard';
import EventCategoryModal from './components/EventCategoryModal';

interface EventEditorPageProps {
  mode: 'create' | 'edit';
}

interface EventFormState {
  event_name: string;
  cover_image: string;
  event_description: string;
  start_date: string;
  start_time: string;
  timezone: string;
  is_free: boolean;
  payment_amount: string;
  status: 'draft' | 'published';
  registration_end_date: string;
  meeting_link: string;
  capacity: string;
  category_ids: number[];
  media_assets: string[];
  primary_host: AdminEventHost;
  co_hosts: AdminEventHost[];
}

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg']);

const resolveViewerTimezone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

const createEmptyFormState = (): EventFormState => ({
  event_name: '',
  cover_image: '',
  event_description: '',
  start_date: '',
  start_time: '',
  timezone: resolveViewerTimezone(),
  is_free: true,
  payment_amount: '0',
  status: 'draft',
  registration_end_date: '',
  meeting_link: '',
  capacity: '',
  category_ids: [],
  media_assets: [],
  primary_host: {
    name: '',
    image: null,
  },
  co_hosts: [],
});

function parseErrorMessage(error: any, fallback: string) {
  const message = error?.response?.data?.message;
  if (Array.isArray(message) && message.length > 0) {
    return String(message[0]);
  }

  if (typeof message === 'string' && message.trim()) {
    return message;
  }

  if (typeof error?.message === 'string' && error.message.trim()) {
    return error.message;
  }

  return fallback;
}

function isAuthTimingErrorMessage(message: string) {
  return /token has expired|invalid token|token not active yet|jwt is expired|unauthorized|no authorization header/i.test(
    String(message || ''),
  );
}

function normalizeDateInput(value: string | null | undefined) {
  if (!value) {
    return '';
  }
  const cleaned = String(value).trim();
  return cleaned.length >= 10 ? cleaned.slice(0, 10) : cleaned;
}

export default function EventEditorPage({ mode }: EventEditorPageProps) {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const { getToken } = useAuth();
  const dispatch = useDispatch<AppDispatch>();
  const { showToast } = useToast();

  const { categories, categoriesStatus, selectedEventStatus, mutationStatus } =
    useSelector((state: RootState) => state.adminEvents);

  const isEditMode = mode === 'edit';
  const editId = Number(id || 0);

  const [form, setForm] = useState<EventFormState>(createEmptyFormState);
  const [editorKey, setEditorKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submittingStatus, setSubmittingStatus] = useState<'draft' | 'published' | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [categorySelectValue, setCategorySelectValue] = useState('');
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [categorySubmitting, setCategorySubmitting] = useState(false);

  const loadingInitialData =
    categoriesStatus === 'loading' || (isEditMode && selectedEventStatus === 'loading');

  const selectedCategories = useMemo(
    () => categories.filter((category) => form.category_ids.includes(Number(category.id))),
    [categories, form.category_ids],
  );

  const mapEventToFormState = useCallback((eventData: any): EventFormState => {
    const hosts = Array.isArray(eventData?.hosts) ? eventData.hosts : [];
    const primaryHost =
      eventData?.primary_host ||
      hosts.find((host: any) => Boolean(host?.is_primary)) ||
      null;
    const coHosts =
      eventData?.co_hosts || hosts.filter((host: any) => !Boolean(host?.is_primary));

    return {
      event_name: String(eventData?.event_name || ''),
      cover_image: String(eventData?.cover_image || ''),
      event_description: String(eventData?.event_description || ''),
      start_date: normalizeDateInput(eventData?.start_date),
      start_time: String(eventData?.start_time || '').slice(0, 5),
      timezone: String(eventData?.timezone || resolveViewerTimezone()),
      is_free: Boolean(eventData?.is_free),
      payment_amount: String(Number(eventData?.payment_amount || 0)),
      status: eventData?.status === 'published' ? 'published' : 'draft',
      registration_end_date: normalizeDateInput(eventData?.registration_end_date),
      meeting_link: String(eventData?.meeting_link || ''),
      capacity:
        eventData?.capacity !== null && eventData?.capacity !== undefined
          ? String(eventData.capacity)
          : '',
      category_ids: Array.isArray(eventData?.category_ids)
        ? eventData.category_ids.map((categoryId: any) => Number(categoryId)).filter((categoryId: number) => Number.isInteger(categoryId) && categoryId > 0)
        : [],
      media_assets: Array.isArray(eventData?.media_assets)
        ? eventData.media_assets.map((asset: any) => String(asset || '')).filter(Boolean)
        : [],
      primary_host: {
        name: String(primaryHost?.name || ''),
        image: primaryHost?.image || null,
      },
      co_hosts: Array.isArray(coHosts)
        ? coHosts.map((host: any) => ({
            name: String(host?.name || ''),
            image: host?.image || null,
            is_primary: false,
          }))
        : [],
    };
  }, []);

  const loadInitialData = useCallback(async () => {
    try {
      const token = await getToken({ skipCache: true });
      if (!token) {
        throw new Error('Missing authentication token');
      }

      await dispatch(fetchEventCategoriesThunk({ token })).unwrap();

      if (isEditMode) {
        if (!Number.isInteger(editId) || editId <= 0) {
          throw new Error('Invalid event id');
        }

        const eventData = await dispatch(
          fetchAdminEventDetail({ token, id: editId }),
        ).unwrap();
        setForm(mapEventToFormState(eventData));
        setEditorKey((previous) => previous + 1);
      } else {
        setForm(createEmptyFormState());
      }
    } catch (fetchError: any) {
      console.error('Failed to load event editor data:', fetchError);
      const message = fetchError?.message || 'Failed to load event data.';
      setError(message);
      showToast(message, 'error');
    }
  }, [dispatch, editId, getToken, isEditMode, mapEventToFormState, showToast]);

  useEffect(() => {
    void loadInitialData();

    return () => {
      dispatch(clearSelectedAdminEvent());
    };
  }, [dispatch, loadInitialData]);

  const validateImageFile = (file: File) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      throw new Error('Only JPG and PNG images are allowed.');
    }

    if (file.size > MAX_IMAGE_SIZE) {
      throw new Error('Image size must be 10MB or less.');
    }
  };

  const uploadImage = async (file: File, folder: string, publicIdHint: string) => {
    validateImageFile(file);
    return uploadImageToCloudinary(file, {
      folder,
      publicIdHint,
    });
  };

  const onCoverImageSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }

    try {
      setUploadingCover(true);
      const imageUrl = await uploadImage(file, 'events', `${form.event_name || 'event'}-cover`);
      setForm((previous) => ({
        ...previous,
        cover_image: imageUrl,
      }));
      setError(null);
      showToast('Cover image uploaded.', 'success');
    } catch (uploadError: any) {
      const message = uploadError?.message || 'Failed to upload cover image.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setUploadingCover(false);
    }
  };

  const onPrimaryHostImageSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }

    try {
      const imageUrl = await uploadImage(file, 'events/hosts', `${form.event_name || 'event'}-primary-host`);
      setForm((previous) => ({
        ...previous,
        primary_host: {
          ...previous.primary_host,
          image: imageUrl,
        },
      }));
      setError(null);
      showToast('Primary host image uploaded.', 'success');
    } catch (uploadError: any) {
      const message = uploadError?.message || 'Failed to upload host image.';
      setError(message);
      showToast(message, 'error');
    }
  };

  const onCoHostImageSelected = async (hostIndex: number, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }

    try {
      const imageUrl = await uploadImage(file, 'events/hosts', `${form.event_name || 'event'}-cohost-${hostIndex + 1}`);
      setForm((previous) => {
        const nextHosts = [...previous.co_hosts];
        if (!nextHosts[hostIndex]) {
          return previous;
        }

        nextHosts[hostIndex] = {
          ...nextHosts[hostIndex],
          image: imageUrl,
        };

        return {
          ...previous,
          co_hosts: nextHosts,
        };
      });

      setError(null);
      showToast('Co-host image uploaded.', 'success');
    } catch (uploadError: any) {
      const message = uploadError?.message || 'Failed to upload co-host image.';
      setError(message);
      showToast(message, 'error');
    }
  };

  const onMediaAssetsSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';

    if (!files.length) {
      return;
    }

    try {
      setUploadingMedia(true);
      const uploadedAssets: string[] = [];

      for (const file of files) {
        const imageUrl = await uploadImage(file, 'events/media-assets', `${form.event_name || 'event'}-media`);
        uploadedAssets.push(imageUrl);
      }

      setForm((previous) => ({
        ...previous,
        media_assets: Array.from(new Set([...previous.media_assets, ...uploadedAssets])),
      }));
      setError(null);
      showToast('Media assets uploaded.', 'success');
    } catch (uploadError: any) {
      const message = uploadError?.message || 'Failed to upload media assets.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setUploadingMedia(false);
    }
  };

  const toggleCategory = (categoryId: number) => {
    setForm((previous) => {
      const alreadySelected = previous.category_ids.includes(categoryId);
      return {
        ...previous,
        category_ids: alreadySelected
          ? previous.category_ids.filter((idValue) => idValue !== categoryId)
          : [...previous.category_ids, categoryId],
      };
    });
  };

  const addCategoryFromSelect = (rawValue: string) => {
    const categoryId = Number(rawValue);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return;
    }

    setForm((previous) => {
      if (previous.category_ids.includes(categoryId)) {
        return previous;
      }

      return {
        ...previous,
        category_ids: [...previous.category_ids, categoryId],
      };
    });
  };

  const onCategoryModalSubmit = async (payload: UpsertEventCategoryPayload) => {
    try {
      const normalizedName = payload.category.trim().toLowerCase();
      const duplicate = categories.find(
        (category) => String(category.category || '').trim().toLowerCase() === normalizedName,
      );

      if (duplicate) {
        throw new Error('Category name already exists.');
      }

      const token = await getToken({ skipCache: true });
      if (!token) {
        throw new Error('Missing authentication token');
      }

      setCategorySubmitting(true);
      const created = await dispatch(createEventCategoryThunk({ token, payload })).unwrap();

      setForm((previous) => ({
        ...previous,
        category_ids: previous.category_ids.includes(created.id)
          ? previous.category_ids
          : [...previous.category_ids, created.id],
      }));

      setCategoryModalOpen(false);
      showToast('Category added.', 'success');
    } catch (categoryError: any) {
      const message = categoryError?.message || 'Failed to create category.';
      showToast(message, 'error');
      throw categoryError;
    } finally {
      setCategorySubmitting(false);
    }
  };

  const validateForm = (targetStatus: 'draft' | 'published') => {
    if (!form.event_name.trim()) {
      throw new Error('Event heading is required.');
    }

    if (!form.event_description.replace(/<[^>]+>/g, '').trim()) {
      throw new Error('Event description is required.');
    }

    if (!form.start_date.trim()) {
      throw new Error('Start date is required.');
    }

    if (!form.start_time.trim()) {
      throw new Error('Start time is required.');
    }

    if (!form.primary_host.name?.trim()) {
      throw new Error('Primary host is required.');
    }

    if (!form.is_free) {
      const amount = Number(form.payment_amount);
      if (!Number.isFinite(amount) || amount < 0) {
        throw new Error('Payment amount is required for paid events.');
      }
    }

    if (form.capacity.trim()) {
      const capacityValue = Number(form.capacity);
      if (!Number.isInteger(capacityValue) || capacityValue <= 0) {
        throw new Error('Capacity must be a positive integer.');
      }
    }

    if (targetStatus === 'published' && form.category_ids.length === 0) {
      throw new Error('Select at least one event category before publishing.');
    }
  };

  const buildPayload = (targetStatus: 'draft' | 'published'): CreateOrUpdateEventPayload => ({
    event_name: form.event_name.trim(),
    cover_image: form.cover_image.trim() || null,
    event_description: form.event_description,
    start_date: form.start_date,
    start_time: form.start_time,
    timezone: form.timezone.trim() || resolveViewerTimezone(),
    is_free: form.is_free,
    payment_amount: form.is_free ? 0 : Number(form.payment_amount),
    status: targetStatus,
    registration_end_date: form.registration_end_date.trim() || null,
    meeting_link: form.meeting_link.trim() || null,
    capacity: form.capacity.trim() ? Number(form.capacity) : null,
    category_ids: form.category_ids,
    media_assets: form.media_assets,
    primary_host: {
      name: form.primary_host.name.trim(),
      image: form.primary_host.image ? String(form.primary_host.image).trim() || null : null,
    },
    co_hosts: form.co_hosts
      .map((host) => ({
        name: String(host.name || '').trim(),
        image: host.image ? String(host.image).trim() || null : null,
      }))
      .filter((host) => host.name.length > 0),
  });

  const submitForm = async (targetStatus: 'draft' | 'published') => {
    try {
      validateForm(targetStatus);

      setSubmittingStatus(targetStatus);
      setError(null);

      const payload = buildPayload(targetStatus);

      if (isEditMode && (!Number.isInteger(editId) || editId <= 0)) {
        throw new Error('Invalid event id');
      }

      let saveError: any = null;

      for (let attempt = 0; attempt < 2; attempt += 1) {
        const token = await getToken({ skipCache: true });
        if (!token) {
          throw new Error('Missing authentication token');
        }

        try {
          if (isEditMode) {
            await dispatch(updateAdminEventThunk({ token, id: editId, payload })).unwrap();
            showToast('Event Updated ✅', 'success');
          } else {
            await dispatch(createAdminEventThunk({ token, payload })).unwrap();
            showToast('Event Created ✅', 'success');
          }

          navigate('/admin/users?tab=events', { replace: true });
          return;
        } catch (attemptError: any) {
          saveError = attemptError;
          const attemptMessage = parseErrorMessage(attemptError, 'Failed to save event.');
          const shouldRetry = attempt === 0 && isAuthTimingErrorMessage(attemptMessage);

          if (!shouldRetry) {
            throw attemptError;
          }

          // First auth-related failure can happen when token expires while the form is open.
          // Retry once with a fresh token before surfacing an error.
          continue;
        }
      }

      throw saveError || new Error('Failed to save event.');
    } catch (submitError: any) {
      const message = parseErrorMessage(submitError, 'Failed to save event.');
      setError(message);
      showToast(message, 'error');
    } finally {
      setSubmittingStatus(null);
    }
  };

  const discardChanges = () => {
    const shouldDiscard = window.confirm('Discard all changes?');
    if (!shouldDiscard) {
      return;
    }

    navigate('/admin/users?tab=events', { replace: true });
  };

  const isSubmitting = mutationStatus === 'loading' || submittingStatus !== null;

  return (
    <div className="min-h-screen bg-[#F3F1E4] pb-14">
      <DashboardNavbar />

      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/admin/users?tab=events')}
            className="inline-flex items-center gap-2 text-[#008459] font-semibold hover:underline"
          >
            <ArrowLeft size={16} />
            Back to Event Library
          </button>
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            {isEditMode ? 'Edit Event' : 'Create Event'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
          <section className="space-y-5 bg-[#F7F9FB] border border-gray-100 rounded-2xl p-5 md:p-7 shadow-sm">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 tracking-tight">
                {isEditMode ? 'Edit Event Details' : 'Create New Event'}
              </h1>
              <p className="text-sm text-gray-500 mt-2">
                Distill your vision into a compelling professional experience.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 px-4 py-3 text-sm">
                {error}
              </div>
            )}

            {loadingInitialData ? (
              <div className="h-[420px] flex flex-col items-center justify-center text-gray-500">
                <Loader2 className="w-8 h-8 animate-spin text-[#008459] mb-2" />
                Loading event details...
              </div>
            ) : (
              <>
                <section className="bg-white border border-gray-100 rounded-2xl p-5">
                  <h2 className="text-2xl font-bold text-gray-900 mb-1">Cover Image</h2>
                  <p className="text-xs text-gray-500 mb-4">PNG/JPG up to 10MB</p>

                  <label className="w-full min-h-[180px] border border-dashed border-gray-300 rounded-2xl flex flex-col items-center justify-center text-center p-6 cursor-pointer hover:border-[#008459] transition-colors">
                    {form.cover_image ? (
                      <img src={form.cover_image} alt="Cover" className="w-full h-40 object-cover rounded-xl" />
                    ) : (
                      <>
                        <ImagePlus className="w-8 h-8 text-gray-400 mb-2" />
                        <p className="text-sm text-gray-700 font-medium">Click or drag image to upload</p>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      className="hidden"
                      onChange={(event) => void onCoverImageSelected(event)}
                    />
                  </label>

                  {uploadingCover ? (
                    <p className="mt-3 text-xs text-[#008459] font-medium">Uploading cover image...</p>
                  ) : null}
                </section>

                <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900 mb-1">Basic Information</h2>
                    <p className="text-xs text-gray-500">Define the core narrative of your event.</p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
                      Event Heading
                    </label>
                    <input
                      type="text"
                      value={form.event_name}
                      onChange={(event) =>
                        setForm((previous) => ({ ...previous, event_name: event.target.value }))
                      }
                      placeholder="Enter your event heading"
                      className="w-full h-11 border border-gray-200 rounded-xl px-3 text-sm focus:outline-none focus:border-[#008459]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
                      Event Description
                    </label>
                    <div className="h-[420px]">
                      <ArticleRichEditor
                        key={editorKey}
                        initialValue={form.event_description}
                        articleTitle={form.event_name || 'Event'}
                        direction="ltr"
                        onChange={(content) =>
                          setForm((previous) => ({ ...previous, event_description: content }))
                        }
                      />
                    </div>
                  </div>
                </section>

                <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900 mb-1">Event Categories</h2>
                    <p className="text-xs text-gray-500">
                      Choose categories using quick picks or dropdown selection.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 mb-1">
                    <Layout className="w-4 h-4 text-[#009F6B]" />
                    <h3 className="text-[21px] font-bold text-[#1E1E1E]">Category Selection</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {categories.slice(0, 8).map((category) => {
                      const isSelected = form.category_ids.includes(category.id);
                      return (
                        <button
                          key={category.id}
                          type="button"
                          onClick={() => toggleCategory(category.id)}
                          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-semibold transition-colors ${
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

                    <button
                      type="button"
                      onClick={() => setCategoryModalOpen(true)}
                      className="w-8 h-8 rounded-full bg-[#EAF8F2] text-[#009F6B] flex items-center justify-center hover:bg-[#D7F1E6]"
                      title="Add category"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <select
                    value={categorySelectValue}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      setCategorySelectValue(nextValue);
                      addCategoryFromSelect(nextValue);
                      setCategorySelectValue('');
                    }}
                    className="w-full px-3.5 py-3 border border-gray-200 rounded-xl text-[13px] bg-white focus:outline-none focus:border-[#009F6B]"
                    disabled={categoriesStatus === 'loading'}
                  >
                    <option value="">
                      {categoriesStatus === 'loading' ? 'Loading categories...' : 'Select category'}
                    </option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.category}
                      </option>
                    ))}
                  </select>

                  {selectedCategories.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedCategories.map((category) => (
                        <button
                          key={category.id}
                          type="button"
                          onClick={() => toggleCategory(category.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EAF8F2] text-[#008459] text-xs font-semibold"
                        >
                          {category.category}
                          <span className="text-[11px] leading-none">x</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </section>

                <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4">
                  <h2 className="text-2xl font-bold text-gray-900">Host Management</h2>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="border border-dashed border-gray-200 rounded-xl p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-2">Primary Host</p>
                      <input
                        type="text"
                        value={form.primary_host.name}
                        onChange={(event) =>
                          setForm((previous) => ({
                            ...previous,
                            primary_host: {
                              ...previous.primary_host,
                              name: event.target.value,
                            },
                          }))
                        }
                        placeholder="Host name"
                        className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm focus:outline-none focus:border-[#008459]"
                      />

                      <div className="mt-2 flex items-center gap-2">
                        <label className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-gray-100 hover:bg-gray-200 cursor-pointer">
                          <UploadCloud size={13} /> Upload image
                          <input
                            type="file"
                            accept="image/png,image/jpeg"
                            className="hidden"
                            onChange={(event) => void onPrimaryHostImageSelected(event)}
                          />
                        </label>
                        {form.primary_host.image ? (
                          <img
                            src={String(form.primary_host.image)}
                            alt="Primary host"
                            className="w-8 h-8 rounded-full object-cover"
                          />
                        ) : null}
                      </div>
                    </div>

                    <div className="border border-dashed border-gray-200 rounded-xl p-3">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Co-hosts / Speakers</p>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((previous) => ({
                              ...previous,
                              co_hosts: [...previous.co_hosts, { name: '', is_primary: false }],
                            }))
                          }
                          className="text-xs font-semibold text-[#008459]"
                        >
                          + Add
                        </button>
                      </div>

                      <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                        {form.co_hosts.length === 0 ? (
                          <p className="text-xs text-gray-400">No co-hosts added.</p>
                        ) : (
                          form.co_hosts.map((host, index) => (
                            <div key={`co-host-${index}`} className="rounded-lg border border-gray-200 p-2.5 space-y-2">
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={String(host.name || '')}
                                  onChange={(event) =>
                                    setForm((previous) => {
                                      const nextHosts = [...previous.co_hosts];
                                      nextHosts[index] = {
                                        ...nextHosts[index],
                                        name: event.target.value,
                                      };
                                      return {
                                        ...previous,
                                        co_hosts: nextHosts,
                                      };
                                    })
                                  }
                                  placeholder="Co-host name"
                                  className="flex-1 h-9 border border-gray-200 rounded-lg px-2.5 text-xs focus:outline-none focus:border-[#008459]"
                                />

                                <button
                                  type="button"
                                  onClick={() =>
                                    setForm((previous) => ({
                                      ...previous,
                                      co_hosts: previous.co_hosts.filter((_, hostIndex) => hostIndex !== index),
                                    }))
                                  }
                                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-gray-200 text-gray-500 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>

                              <div className="flex items-center gap-2">
                                <label className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-gray-100 hover:bg-gray-200 cursor-pointer">
                                  <UploadCloud size={13} /> Upload image
                                  <input
                                    type="file"
                                    accept="image/png,image/jpeg"
                                    className="hidden"
                                    onChange={(event) => void onCoHostImageSelected(index, event)}
                                  />
                                </label>
                                {host.image ? (
                                  <img
                                    src={String(host.image)}
                                    alt={String(host.name || 'Co-host')}
                                    className="w-8 h-8 rounded-full object-cover"
                                  />
                                ) : null}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </section>

                <section className="space-y-4">
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    <div className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#EAF7F2] text-[#008459] inline-flex items-center justify-center">
                          <CalendarDays size={18} />
                        </div>
                        <div>
                          <h2 className="text-2xl font-bold text-gray-900 leading-tight">Logistics</h2>
                          <p className="text-xs text-gray-500">Time and availability</p>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
                          Select Date
                        </label>
                        <input
                          type="date"
                          value={form.start_date}
                          onChange={(event) =>
                            setForm((previous) => ({ ...previous, start_date: event.target.value }))
                          }
                          className="w-full h-11 border border-gray-200 rounded-xl px-3 text-sm bg-[#F8FAFA] focus:outline-none focus:border-[#008459]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
                          Start Time
                        </label>
                        <div className="grid grid-cols-[1fr_auto] gap-2">
                          <input
                            type="time"
                            value={form.start_time}
                            onChange={(event) =>
                              setForm((previous) => ({ ...previous, start_time: event.target.value }))
                            }
                            className="w-full h-11 border border-gray-200 rounded-xl px-3 text-sm bg-[#F8FAFA] focus:outline-none focus:border-[#008459]"
                          />
                          <div className="h-11 min-w-[74px] rounded-xl border border-gray-200 bg-[#F8FAFA] px-3 text-xs font-semibold text-gray-600 inline-flex items-center justify-center">
                            {form.timezone || 'UTC'}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#FFF1F0] text-[#B54745] inline-flex items-center justify-center">
                          <Ticket size={18} />
                        </div>
                        <div>
                          <h2 className="text-2xl font-bold text-gray-900 leading-tight">Ticketing</h2>
                          <p className="text-xs text-gray-500">Revenue and attendance</p>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
                          Pricing Status
                        </label>
                        <div className="h-11 rounded-xl border border-gray-200 bg-[#F8FAFA] flex items-center p-1">
                          <button
                            type="button"
                            onClick={() =>
                              setForm((previous) => ({
                                ...previous,
                                is_free: true,
                                payment_amount: '0',
                              }))
                            }
                            className={`flex-1 h-full rounded-lg text-sm font-semibold transition-colors ${
                              form.is_free ? 'bg-white text-[#0B9D6E] shadow-sm' : 'text-gray-600'
                            }`}
                          >
                            Free
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((previous) => ({
                                ...previous,
                                is_free: false,
                                payment_amount:
                                  previous.payment_amount === '0' ? '' : previous.payment_amount,
                              }))
                            }
                            className={`flex-1 h-full rounded-lg text-sm font-semibold transition-colors ${
                              !form.is_free ? 'bg-white text-[#0B9D6E] shadow-sm' : 'text-gray-600'
                            }`}
                          >
                            Paid
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#C7E8DC] bg-[#F3FBF7] p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-[#0B9D6E]">
                            {form.is_free ? 'Free Event' : 'Paid Event'}
                          </p>
                          {!form.is_free ? (
                            <button
                              type="button"
                              className="h-8 px-3 rounded-lg border border-[#C7E8DC] bg-white text-xs font-semibold text-[#008459]"
                            >
                              Edit Fee
                            </button>
                          ) : null}
                        </div>

                        {!form.is_free ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={form.payment_amount}
                            onChange={(event) =>
                              setForm((previous) => ({
                                ...previous,
                                payment_amount: event.target.value,
                              }))
                            }
                            className="w-full h-10 border border-gray-200 rounded-lg px-3 text-lg font-bold focus:outline-none focus:border-[#008459]"
                            placeholder="149.00"
                          />
                        ) : (
                          <p className="text-2xl font-bold text-[#0B9D6E]">$0.00</p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4">
                    <h3 className="text-lg font-bold text-gray-900">Registration & Access</h3>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
                          Meeting Link
                        </label>
                        <input
                          type="text"
                          value={form.meeting_link}
                          onChange={(event) =>
                            setForm((previous) => ({ ...previous, meeting_link: event.target.value }))
                          }
                          className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm focus:outline-none focus:border-[#008459]"
                          placeholder="https://..."
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
                          Capacity
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={form.capacity}
                          onChange={(event) =>
                            setForm((previous) => ({ ...previous, capacity: event.target.value }))
                          }
                          className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm focus:outline-none focus:border-[#008459]"
                          placeholder="150"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
                        Registration Deadline
                      </label>
                      <input
                        type="date"
                        value={form.registration_end_date}
                        onChange={(event) =>
                          setForm((previous) => ({
                            ...previous,
                            registration_end_date: event.target.value,
                          }))
                        }
                        className="w-full h-10 border border-gray-200 rounded-lg px-3 text-sm focus:outline-none focus:border-[#008459]"
                      />
                    </div>
                  </div>
                </section>

                <section className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4">
                  <h2 className="text-2xl font-bold text-gray-900">Media Assets</h2>

                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#EAF7F2] text-[#008459] text-sm font-bold cursor-pointer">
                    <UploadCloud size={16} />
                    Upload media assets
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      multiple
                      className="hidden"
                      onChange={(event) => void onMediaAssetsSelected(event)}
                    />
                  </label>

                  {uploadingMedia ? (
                    <p className="text-xs text-[#008459] font-medium">Uploading media assets...</p>
                  ) : null}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {form.media_assets.map((asset, index) => (
                      <div key={`${asset}-${index}`} className="relative border border-gray-200 rounded-lg overflow-hidden bg-slate-100">
                        <img src={asset} alt={`Asset ${index + 1}`} className="w-full h-24 object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((previous) => ({
                              ...previous,
                              media_assets: previous.media_assets.filter((_, assetIndex) => assetIndex !== index),
                            }))
                          }
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white inline-flex items-center justify-center"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </section>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Live Card Preview</h3>
              <span className="text-[10px] font-semibold text-[#008459]">Real-time Syncing</span>
            </div>

            <EventPreviewCard
              coverImage={form.cover_image || null}
              eventName={form.event_name}
              description={form.event_description}
              categories={selectedCategories}
              isFree={form.is_free}
              paymentAmount={Number(form.payment_amount || 0)}
              startDate={form.start_date}
              startTime={form.start_time}
              timezone={form.timezone}
              primaryHost={form.primary_host}
            />

            <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
              <p className="text-xs text-gray-500 mb-4">
                Publishing makes the event visible wherever published events are consumed. Draft keeps it internal.
              </p>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void submitForm('published')}
                  className="w-full h-11 rounded-lg bg-[#008459] text-white text-sm font-bold hover:opacity-90 disabled:opacity-50"
                >
                  {submittingStatus === 'published' ? 'Publishing...' : 'Publish Event'}
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void submitForm('draft')}
                  className="w-full h-11 rounded-lg border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"
                >
                  {submittingStatus === 'draft' ? 'Saving...' : 'Save as Draft'}
                </button>

                <button
                  type="button"
                  onClick={discardChanges}
                  className="w-full h-10 rounded-lg text-sm font-semibold text-gray-600 hover:text-gray-900 underline"
                >
                  Discard Changes
                </button>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <EventCategoryModal
        isOpen={categoryModalOpen}
        submitting={categorySubmitting}
        initialValue={null}
        onClose={() => setCategoryModalOpen(false)}
        onSubmit={onCategoryModalSubmit}
      />

    </div>
  );
}
