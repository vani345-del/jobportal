import api from '../config/axios';

export interface CountryRow {
    id: number;
    code: string | null;
    name: string;
    description: string | null;
    currency: string | null;
    is_active: boolean;
    created_on: string;
    updated_on: string;
}

export interface CountryListParams {
    page?: number;
    limit?: number;
    search?: string;
    sort?: 'name' | 'id' | 'code' | 'created_on';
    order?: 'asc' | 'desc';
}

export interface CountryFormData {
    name: string;
    code?: string;
    description?: string;
    currency?: string;
    is_active?: boolean;
}

const BASE = '/admin/countries';

export async function fetchCountries(params: CountryListParams, token: string) {
    const res = await api.get(BASE, {
        params: { page: 1, limit: 25, ...params },
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

export async function createCountry(data: CountryFormData, token: string) {
    const res = await api.post(BASE, data, { headers: { Authorization: `Bearer ${token}` } });
    return res.data;
}

export async function updateCountry(id: number, data: Partial<CountryFormData>, token: string) {
    const res = await api.put(`${BASE}/${id}`, data, { headers: { Authorization: `Bearer ${token}` } });
    return res.data;
}

export async function deleteCountry(id: number, token: string) {
    const res = await api.delete(`${BASE}/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    return res.data;
}

export async function bulkDeleteCountries(ids: number[], token: string) {
    const res = await api.delete(`${BASE}/bulk`, {
        data: { ids },
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

export async function downloadCountriesTemplate(token: string): Promise<Blob> {
    const res = await api.get(`${BASE}/upload/template`, {
        responseType: 'blob',
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}

export async function validateCountriesFile(file: File, token: string) {
    const form = new FormData();
    form.append('file', file);
    const res = await api.post(`${BASE}/upload/validate`, form, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
}

export async function confirmCountriesInsert(sessionToken: string, token: string) {
    const res = await api.post(`${BASE}/upload/confirm`, { sessionToken }, {
        headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
}
