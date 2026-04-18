import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useDispatch, useSelector } from 'react-redux';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Filter,
  Loader2,
  PencilLine,
  Plus,
  Search,
  Tag,
  Trash2,
} from 'lucide-react';
import type { AdminEventCategory, UpsertEventCategoryPayload } from '../../../types/event';
import { useToast } from '../../../context/ToastContext';
import type { AppDispatch, RootState } from '../../../store';
import {
  createEventCategoryThunk,
  deleteAdminEventThunk,
  fetchAdminEventsList,
  fetchEventCategoriesThunk,
  updateEventCategoryThunk,
} from '../../../store/slices/admin';
import EventCategoryModal from './components/EventCategoryModal';

export default function EventManagementTab() {
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const dispatch = useDispatch<AppDispatch>();
  const { showToast } = useToast();

  const { events, eventsMeta, eventsStatus, mutationStatus, categories, categoriesStatus } = useSelector(
    (state: RootState) => state.adminEvents,
  );

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'published'>('all');
  const [page, setPage] = useState(1);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AdminEventCategory | null>(null);
  const [categorySubmitting, setCategorySubmitting] = useState(false);

  const loading = eventsStatus === 'loading';
  const deleting = mutationStatus === 'loading';
  const loadingCategories = categoriesStatus === 'loading';

  const loadEvents = useCallback(async () => {
    try {
      const token = await getToken({ skipCache: true });
      if (!token) {
        throw new Error('Missing authentication token');
      }

      await dispatch(
        fetchAdminEventsList({
          token,
          page,
          limit: 8,
          search,
          status: statusFilter === 'all' ? undefined : statusFilter,
        }),
      ).unwrap();
    } catch (error) {
      console.error('Failed to load events:', error);
      showToast('Failed to load events.', 'error');
    }
  }, [dispatch, getToken, page, search, showToast, statusFilter]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const loadCategories = useCallback(async () => {
    try {
      const token = await getToken({ skipCache: true });
      if (!token) {
        throw new Error('Missing authentication token');
      }

      await dispatch(fetchEventCategoriesThunk({ token })).unwrap();
    } catch (error) {
      console.error('Failed to load event categories:', error);
      showToast('Failed to load categories.', 'error');
    }
  }, [dispatch, getToken, showToast]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const totalPages = Math.max(1, eventsMeta.totalPages || 1);

  const pageNumbers = useMemo(
    () => Array.from({ length: totalPages }, (_, index) => index + 1),
    [totalPages],
  );

  const handleDelete = async (id: number, totalRegistered: number) => {
    if (totalRegistered > 0) {
      showToast('Cannot delete events that already have registrations.', 'error');
      return;
    }

    const shouldDelete = window.confirm('Delete this event? This cannot be undone.');
    if (!shouldDelete) {
      return;
    }

    try {
      const token = await getToken({ skipCache: true });
      if (!token) {
        throw new Error('Missing authentication token');
      }

      await dispatch(deleteAdminEventThunk({ token, id })).unwrap();
      showToast('Event Deleted ✅', 'success');
      await loadEvents();
    } catch (error: any) {
      const message =
        error?.message ||
        (typeof error === 'string' ? error : 'Failed to delete event.');
      showToast(message, 'error');
    }
  };

  const onCategoryModalSubmit = async (payload: UpsertEventCategoryPayload) => {
    try {
      const normalizedName = payload.category.trim().toLowerCase();
      const duplicate = categories.find((category) => {
        if (editingCategory?.id && category.id === editingCategory.id) {
          return false;
        }
        return String(category.category || '').trim().toLowerCase() === normalizedName;
      });

      if (duplicate) {
        throw new Error('Category name already exists.');
      }

      const token = await getToken({ skipCache: true });
      if (!token) {
        throw new Error('Missing authentication token');
      }

      setCategorySubmitting(true);

      if (editingCategory?.id) {
        await dispatch(
          updateEventCategoryThunk({
            token,
            id: editingCategory.id,
            payload,
          }),
        ).unwrap();
        showToast('Category updated.', 'success');
      } else {
        await dispatch(createEventCategoryThunk({ token, payload })).unwrap();
        showToast('Category added.', 'success');
      }

      await loadCategories();
      setCategoryModalOpen(false);
      setEditingCategory(null);
    } catch (categoryError: any) {
      const message = categoryError?.message || 'Failed to save category.';
      showToast(message, 'error');
      throw categoryError;
    } finally {
      setCategorySubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="p-6 border-b border-gray-100 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h2 className="text-[28px] font-bold text-gray-900">Events Library</h2>
          <p className="text-sm text-gray-500">
            Manage and curate your upcoming editorial experiences.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/events/create')}
          className="inline-flex items-center justify-center gap-2 bg-[#0B9D6E] hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg text-sm font-bold shadow-sm"
        >
          <Plus size={16} />
          Create Event
        </button>
      </div>

      <div className="px-6 py-4 border-b border-gray-100 flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
        <div className="relative md:w-[360px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search events..."
            className="w-full h-10 pl-9 pr-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#0B9D6E]"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs text-gray-500 font-semibold uppercase tracking-wide">
            <Filter size={14} />
            Status
          </span>
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as 'all' | 'draft' | 'published');
              setPage(1);
            }}
            className="h-10 border border-gray-200 rounded-lg px-3 text-sm focus:outline-none focus:border-[#0B9D6E]"
          >
            <option value="all">All</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </div>
      </div>

      <div className="px-6 py-2">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-gray-500">
            <Loader2 className="w-8 h-8 animate-spin text-[#0B9D6E] mb-2" />
            Loading events...
          </div>
        ) : events.length === 0 ? (
          <div className="py-20 text-center text-gray-500 text-sm">No events found.</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {events.map((event) => {
              const totalRegistered = Number(event.total_registered || 0);
              const capacity =
                event.capacity !== null && event.capacity !== undefined
                  ? Number(event.capacity)
                  : null;

              return (
                <div key={event.id} className="py-4 grid grid-cols-1 lg:grid-cols-[1.5fr_1fr_210px] gap-4 items-center">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-20 h-14 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-gray-200">
                      {event.cover_image ? (
                        <img
                          src={event.cover_image}
                          alt={event.event_name}
                          className="w-full h-full object-cover"
                        />
                      ) : null}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-sm font-bold text-gray-900 truncate">{event.event_name}</h3>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            event.status === 'published'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {event.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 line-clamp-2">
                        {(event.event_description || '').replace(/<[^>]+>/g, '') || 'No description'}
                      </p>
                    </div>
                  </div>

                  <div className="text-xs text-gray-600 grid grid-cols-2 gap-3">
                    <div>
                      <p className="uppercase text-[10px] tracking-wide text-gray-400 font-bold mb-1">Date & Time</p>
                      <p className="font-semibold text-gray-800">{event.start_date || '-'}</p>
                      <p>{event.start_time || '-'} {event.timezone ? `(${event.timezone})` : ''}</p>
                    </div>
                    <div>
                      <p className="uppercase text-[10px] tracking-wide text-gray-400 font-bold mb-1">Attendance</p>
                      <p className="font-semibold text-gray-800">
                        {totalRegistered}
                        {capacity ? ` / ${capacity}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/events/${event.id}/edit`)}
                      className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
                      title="Edit event"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={totalRegistered > 0 || deleting}
                      onClick={() => void handleDelete(event.id, totalRegistered)}
                      className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      title={
                        totalRegistered > 0
                          ? 'Cannot delete event with registrations'
                          : 'Delete event'
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between bg-slate-50/50">
        <span className="text-xs text-gray-500">
          Showing {events.length === 0 ? 0 : (page - 1) * eventsMeta.limit + 1} to{' '}
          {Math.min(page * eventsMeta.limit, eventsMeta.total)} of {eventsMeta.total} events
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            className="w-8 h-8 flex items-center justify-center rounded border border-gray-200 text-gray-500 hover:bg-white disabled:opacity-40"
          >
            <ChevronLeft size={16} />
          </button>

          {pageNumbers.map((pageNumber) => (
            <button
              key={pageNumber}
              type="button"
              disabled={loading}
              onClick={() => setPage(pageNumber)}
              className={`w-8 h-8 rounded text-sm font-semibold ${
                pageNumber === page
                  ? 'bg-[#0B9D6E] text-white'
                  : 'border border-gray-200 text-gray-600 hover:bg-white'
              }`}
            >
              {pageNumber}
            </button>
          ))}

          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
            className="w-8 h-8 flex items-center justify-center rounded border border-gray-200 text-gray-500 hover:bg-white disabled:opacity-40"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      </div>

      <section className="bg-white rounded-2xl shadow-sm border border-gray-100 px-6 py-5">
        <div className="mb-4 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-1">Category Management</h3>
            <p className="text-sm text-gray-500">Add or edit event categories from this page.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingCategory(null);
              setCategoryModalOpen(true);
            }}
            className="bg-white border border-emerald-500 text-emerald-600 hover:bg-emerald-50 px-5 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all active:scale-95 shadow-sm"
          >
            <Tag size={16} strokeWidth={2.3} />
            Add Category
          </button>
        </div>

        {loadingCategories ? (
          <div className="py-10 flex flex-col items-center justify-center bg-white rounded-2xl border border-gray-100 shadow-sm">
            <Loader2 className="w-7 h-7 text-[#0B9D6E] animate-spin mb-2" />
            <p className="text-gray-500 font-medium text-sm">Loading categories...</p>
          </div>
        ) : categories.length === 0 ? (
          <div className="py-10 text-center bg-white rounded-2xl border border-gray-100 shadow-sm">
            <p className="text-gray-500 text-sm">No categories found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((category) => (
              <div
                key={category.id}
                className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 hover:border-emerald-500/50 hover:shadow-md transition-all group"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="p-2 bg-emerald-50 rounded-lg group-hover:bg-emerald-100 transition-colors">
                    <Tag className="w-4 h-4 text-emerald-600" />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(category);
                      setCategoryModalOpen(true);
                    }}
                    className="p-1.5 text-gray-400 hover:text-emerald-600"
                    title="Edit category"
                  >
                    <PencilLine size={13} />
                  </button>
                </div>

                <h4 className="font-bold text-gray-900 mb-1 group-hover:text-emerald-700 transition-colors line-clamp-1">
                  {category.category}
                </h4>
                <p className="text-xs text-gray-500 line-clamp-2">
                  {category.description || 'Event category'}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <EventCategoryModal
        isOpen={categoryModalOpen}
        submitting={categorySubmitting}
        initialValue={editingCategory}
        onClose={() => {
          setCategoryModalOpen(false);
          setEditingCategory(null);
        }}
        onSubmit={onCategoryModalSubmit}
      />
    </div>
  );
}
