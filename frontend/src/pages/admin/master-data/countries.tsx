import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Upload, Trash2, Pencil, Search, X, ChevronUp, ChevronDown, Globe } from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import DashboardNavbar from '../../../components/layout/DashboardNavbar';
import UploadModal from '../../../components/master-data/UploadModal';
import { countriesConfig } from '../../../config/masterDataTables';
import toast from 'react-hot-toast';
import {
    fetchCountries,
    createCountry,
    updateCountry,
    deleteCountry,
    bulkDeleteCountries,
    type CountryRow,
    type CountryFormData,
} from '../../../services/countriesApi';

// ─── Drawer ──────────────────────────────────────────────────────────────────

interface DrawerProps {
    open: boolean;
    onClose: () => void;
    onSave: (data: CountryFormData) => Promise<void>;
    initial?: CountryRow | null;
    saving: boolean;
}

function CountryDrawer({ open, onClose, onSave, initial, saving }: DrawerProps) {
    const [form, setForm] = useState<CountryFormData>({ name: '', code: '', description: '', currency: '', is_active: true });

    useEffect(() => {
        if (initial) {
            setForm({ name: initial.name, code: initial.code || '', description: initial.description || '', currency: initial.currency || '', is_active: initial.is_active });
        } else {
            setForm({ name: '', code: '', description: '', currency: '', is_active: true });
        }
    }, [initial, open]);

    const set = (k: keyof CountryFormData, v: any) => setForm(f => ({ ...f, [k]: v }));

    if (!open) return null;

    return (
        <div className="fixed inset-0 z-[9999] flex">
            <div className="flex-1 bg-black/40" onClick={onClose} />
            <div className="w-full max-w-md bg-white shadow-2xl flex flex-col">
                <div className="flex items-center justify-between px-6 py-4 border-b">
                    <h2 className="text-lg font-semibold text-gray-900">{initial ? 'Edit Country' : 'Add Country'}</h2>
                    <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded"><X size={18} /></button>
                </div>
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Name <span className="text-red-500">*</span></label>
                        <input value={form.name} onChange={e => set('name', e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]" placeholder="e.g. United States" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Country Code</label>
                        <input value={form.code} onChange={e => set('code', e.target.value.toUpperCase())} maxLength={3} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]" placeholder="e.g. US" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                        <input value={form.currency} onChange={e => set('currency', e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]" placeholder="e.g. USD" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                        <textarea value={form.description} onChange={e => set('description', e.target.value)} rows={3} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#059669]" placeholder="Optional description" />
                    </div>
                    <div className="flex items-center gap-2">
                        <input type="checkbox" id="is_active" checked={form.is_active} onChange={e => set('is_active', e.target.checked)} className="w-4 h-4 accent-[#059669]" />
                        <label htmlFor="is_active" className="text-sm font-medium text-gray-700">Active</label>
                    </div>
                </div>
                <div className="px-6 py-4 border-t flex justify-end gap-3">
                    <button onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
                    <button onClick={() => onSave(form)} disabled={saving || !form.name.trim()} className="px-4 py-2 text-sm bg-[#059669] text-white rounded-lg hover:bg-[#047857] disabled:opacity-50">
                        {saving ? 'Saving…' : 'Save'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ─── Upload Modal (Standard Reusable Component) ──────────────────────────────
// Using the standard UploadModal component imported from components/master-data/UploadModal.tsx

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function CountriesPage() {
    const { getToken } = useAuth();
    const [rows, setRows] = useState<CountryRow[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [limit] = useState(25);
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState<'name' | 'id' | 'code' | 'created_on'>('name');
    const [order, setOrder] = useState<'asc' | 'desc'>('asc');
    const [loading, setLoading] = useState(false);
    const [selected, setSelected] = useState<Set<number>>(new Set());
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editRow, setEditRow] = useState<CountryRow | null>(null);
    const [saving, setSaving] = useState(false);
    const [uploadOpen, setUploadOpen] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState<CountryRow | null>(null);
    const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

    const totalPages = Math.ceil(total / limit);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const token = await getToken();
            if (!token) return;
            const res = await fetchCountries({ page, limit, search, sort, order }, token);
            setRows(res.data?.data || []);
            setTotal(res.data?.meta?.total || 0);
        } catch { toast.error('Failed to load countries'); }
        finally { setLoading(false); }
    }, [page, limit, search, sort, order, getToken]);

    useEffect(() => { load(); }, [load]);

    const handleSort = (col: typeof sort) => {
        if (sort === col) setOrder(o => o === 'asc' ? 'desc' : 'asc');
        else { setSort(col); setOrder('asc'); }
    };

    const handleSave = async (data: CountryFormData) => {
        setSaving(true);
        try {
            const token = await getToken();
            if (!token) return;
            if (editRow) {
                await updateCountry(editRow.id, data, token);
                toast.success('Country updated');
            } else {
                await createCountry(data, token);
                toast.success('Country created');
            }
            setDrawerOpen(false);
            setEditRow(null);
            load();
        } catch (e: any) { toast.error(e.response?.data?.message || 'Save failed'); }
        finally { setSaving(false); }
    };

    const handleDelete = async (row: CountryRow) => {
        try {
            const token = await getToken();
            if (!token) return;
            await deleteCountry(row.id, token);
            toast.success('Deleted');
            setDeleteConfirm(null);
            load();
        } catch { toast.error('Delete failed'); }
    };

    const handleBulkDelete = async () => {
        try {
            const token = await getToken();
            if (!token) return;
            const res = await bulkDeleteCountries([...selected], token);
            toast.success(`${res.data.deleted} deleted`);
            setSelected(new Set());
            setBulkDeleteConfirm(false);
            load();
        } catch { toast.error('Bulk delete failed'); }
    };

    const toggleSelect = (id: number) => setSelected(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
    const toggleAll = () => setSelected(s => s.size === rows.length ? new Set() : new Set(rows.map(r => r.id)));

    const SortIcon = ({ col }: { col: string }) => sort === col
        ? (order === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)
        : <ChevronDown size={14} className="opacity-30" />;

    return (
        <div className="min-h-screen bg-gray-50">
            <DashboardNavbar />

            {/* Header */}
            <div className="bg-white border-b border-gray-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="bg-teal-500 p-2 rounded-lg"><Globe className="w-5 h-5 text-white" /></div>
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">Countries</h1>
                                <p className="text-sm text-gray-500">{total} records</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            {selected.size > 0 && (
                                <button onClick={() => setBulkDeleteConfirm(true)} className="flex items-center gap-2 px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50">
                                    <Trash2 size={15} /> Delete ({selected.size})
                                </button>
                            )}
                            <button onClick={() => setUploadOpen(true)} className="flex items-center gap-2 px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
                                <Upload size={15} /> Upload
                            </button>
                            <button onClick={() => { setEditRow(null); setDrawerOpen(true); }} className="flex items-center gap-2 px-4 py-2 text-sm bg-[#059669] text-white rounded-lg hover:bg-[#047857]">
                                <Plus size={15} /> Add Country
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Search */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                <div className="relative max-w-sm">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        value={search}
                        onChange={e => { setSearch(e.target.value); setPage(1); }}
                        placeholder="Search countries…"
                        className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]"
                    />
                    {search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={14} /></button>}
                </div>
            </div>

            {/* Table */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th className="w-10 px-4 py-3"><input type="checkbox" checked={rows.length > 0 && selected.size === rows.length} onChange={toggleAll} className="accent-[#059669]" /></th>
                                    <th className="px-4 py-3 text-left font-medium text-gray-600 cursor-pointer" onClick={() => handleSort('id')}><span className="flex items-center gap-1">ID <SortIcon col="id" /></span></th>
                                    <th className="px-4 py-3 text-left font-medium text-gray-600 cursor-pointer" onClick={() => handleSort('name')}><span className="flex items-center gap-1">Name <SortIcon col="name" /></span></th>
                                    <th className="px-4 py-3 text-left font-medium text-gray-600 cursor-pointer" onClick={() => handleSort('code')}><span className="flex items-center gap-1">Code <SortIcon col="code" /></span></th>
                                    <th className="px-4 py-3 text-left font-medium text-gray-600">Currency</th>
                                    <th className="px-4 py-3 text-left font-medium text-gray-600">Description</th>
                                    <th className="px-4 py-3 text-left font-medium text-gray-600">Status</th>
                                    <th className="px-4 py-3 text-left font-medium text-gray-600 cursor-pointer" onClick={() => handleSort('created_on')}><span className="flex items-center gap-1">Created <SortIcon col="created_on" /></span></th>
                                    <th className="px-4 py-3 text-right font-medium text-gray-600">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {loading ? (
                                    <tr><td colSpan={9} className="px-4 py-12 text-center text-gray-400">Loading…</td></tr>
                                ) : rows.length === 0 ? (
                                    <tr><td colSpan={9} className="px-4 py-12 text-center text-gray-400">No countries found</td></tr>
                                ) : rows.map(row => (
                                    <tr key={row.id} className={`hover:bg-gray-50 ${selected.has(row.id) ? 'bg-green-50' : ''}`}>
                                        <td className="px-4 py-3"><input type="checkbox" checked={selected.has(row.id)} onChange={() => toggleSelect(row.id)} className="accent-[#059669]" /></td>
                                        <td className="px-4 py-3 text-gray-500">{row.id}</td>
                                        <td className="px-4 py-3 font-medium text-gray-900">{row.name}</td>
                                        <td className="px-4 py-3"><span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded text-xs font-mono">{row.code || '—'}</span></td>
                                        <td className="px-4 py-3 text-gray-600">{row.currency || '—'}</td>
                                        <td className="px-4 py-3 text-gray-500 max-w-[200px] truncate">{row.description || '—'}</td>
                                        <td className="px-4 py-3">
                                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${row.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                                                {row.is_active ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{new Date(row.created_on).toLocaleDateString()}</td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center justify-end gap-1">
                                                <button onClick={() => { setEditRow(row); setDrawerOpen(true); }} className="p-1.5 hover:bg-gray-100 rounded text-gray-500 hover:text-[#059669]"><Pencil size={14} /></button>
                                                <button onClick={() => setDeleteConfirm(row)} className="p-1.5 hover:bg-red-50 rounded text-gray-500 hover:text-red-600"><Trash2 size={14} /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 text-sm text-gray-600">
                            <span>Page {page} of {totalPages} · {total} total</span>
                            <div className="flex gap-2">
                                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1 border rounded hover:bg-gray-50 disabled:opacity-40">Prev</button>
                                <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)} className="px-3 py-1 border rounded hover:bg-gray-50 disabled:opacity-40">Next</button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Drawer */}
            <CountryDrawer open={drawerOpen} onClose={() => { setDrawerOpen(false); setEditRow(null); }} onSave={handleSave} initial={editRow} saving={saving} />

            {/* Upload Modal */}
            <UploadModal
                isOpen={uploadOpen}
                onClose={() => setUploadOpen(false)}
                table="countries"
                tableConfig={countriesConfig}
                onSuccess={load}
            />

            {/* Delete Confirm */}
            {deleteConfirm && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/50" onClick={() => setDeleteConfirm(null)} />
                    <div className="relative bg-white rounded-xl shadow-xl p-6 max-w-sm w-full">
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete Country</h3>
                        <p className="text-sm text-gray-600 mb-4">Are you sure you want to delete <strong>{deleteConfirm.name}</strong>?</p>
                        <div className="flex gap-3 justify-end">
                            <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
                            <button onClick={() => handleDelete(deleteConfirm)} className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700">Delete</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Bulk Delete Confirm */}
            {bulkDeleteConfirm && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/50" onClick={() => setBulkDeleteConfirm(false)} />
                    <div className="relative bg-white rounded-xl shadow-xl p-6 max-w-sm w-full">
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete {selected.size} Countries</h3>
                        <p className="text-sm text-gray-600 mb-4">This action cannot be undone.</p>
                        <div className="flex gap-3 justify-end">
                            <button onClick={() => setBulkDeleteConfirm(false)} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
                            <button onClick={handleBulkDelete} className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700">Delete All</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
