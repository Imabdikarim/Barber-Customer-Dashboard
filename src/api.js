import axios from 'axios';

export const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
    headers: { Accept: 'application/json' },
    timeout: 15000,
});

export function auth(token) {
    return { headers: { Authorization: 'Bearer ' + token } };
}

export function errorMessage(failure) {
    const data = failure.response?.data;

    return Object.values(data?.errors ?? {})[0]?.[0]
        ?? data?.message ?? 'Could not complete the request. Check that Laravel is running.';
}

export const money = new Intl.NumberFormat('en', { style: 'currency', currency: 'USD' });
