import axios from 'axios';

// API Base URL
const API_URL = import.meta.env.VITE_API_URL;

// Development fallback only
const BASE_URL = API_URL || 'http://127.0.0.1:8000/api';

// Create axios instance with default config
const api = axios.create({
    baseURL: BASE_URL,
    timeout: 15000, // 15 second timeout
    headers: {
        'Content-Type': 'application/json',
    },
});

// ============================================
// Request Interceptor - Logging & Token Injection
// ============================================
api.interceptors.request.use(
    (config) => {
        // Log requests in development
        if (import.meta.env.DEV) {
            console.log(`🚀 [API] ${config.method?.toUpperCase()} ${config.url}`);
        }
        return config;
    },
    (error) => {
        console.error('❌ [API] Request Error:', error);
        return Promise.reject(error);
    }
);

// ============================================
// Response Interceptor - Error Handling & Retry
// ============================================
const MAX_RETRIES = 2;
const RETRY_DELAY = 1000; // 1 second

api.interceptors.response.use(
    (response) => {
        // Log successful responses in development
        if (import.meta.env.DEV) {
            console.log(`✅ [API] ${response.config.method?.toUpperCase()} ${response.config.url} - ${response.status}`);
        }
        return response;
    },
    async (error) => {
        const config = error.config || {};

        // Initialize retry count
        config.__retryCount = config.__retryCount || 0;

        // Check if we should retry (only for network errors or 5xx)
        const shouldRetry =
            config.method === 'get' && !config.__noRetry && config.__retryCount < MAX_RETRIES &&
            (error.code === 'ECONNABORTED' ||
                error.code === 'ERR_NETWORK' ||
                (error.response && error.response.status >= 500));

        if (shouldRetry) {
            config.__retryCount += 1;

            if (import.meta.env.DEV) {
                console.log(`🔄 [API] Retry ${config.__retryCount}/${MAX_RETRIES} for ${config.url}`);
            }

            // Wait before retrying
            await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * config.__retryCount));

            return api(config);
        }

        // Transform error for consistent handling
        const enhancedError = {
            message: getErrorMessage(error),
            status: error.response?.status,
            data: error.response?.data,
            isNetworkError: !error.response,
            original: error,
        };

        if (import.meta.env.DEV) {
            console.error('❌ [API] Error:', enhancedError.message);
        }

        return Promise.reject(enhancedError);
    }
);

// ============================================
// Error Message Helper
// ============================================
function getErrorMessage(error) {
    if (error.code === 'ECONNABORTED' && error.config?.method === 'post') {
        return 'The server is taking too long to respond. Your message may still arrive — if you don’t hear back, please email me directly.';
    }
    if (error.code === 'ECONNABORTED') {
        return 'Request timed out. Please check your connection.';
    }
    if (error.code === 'ERR_NETWORK' || !error.response) {
        return 'Network error. Please check your internet connection.';
    }
    if (error.response) {
        const status = error.response.status;
        const data = error.response.data;

        // Helper to extract string from various error formats
        const extractMessage = (value) => {
            if (!value) return null;
            if (typeof value === 'string') return value;
            if (Array.isArray(value)) return value.join(', ');
            if (typeof value === 'object') {
                const messages = Object.entries(value)
                    .map(([key, val]) => {
                        const msg = Array.isArray(val) ? val.join(', ') : val;
                        return `${key}: ${msg}`;
                    })
                    .join('; ');
                return messages || null;
            }
            return String(value);
        };

        const errorMsg = extractMessage(data?.error);
        if (errorMsg) return errorMsg;

        const message = extractMessage(data?.message);
        if (message) return message;

        const detail = extractMessage(data?.detail);
        if (detail) return detail;

        const nonFieldErrors = extractMessage(data?.non_field_errors);
        if (nonFieldErrors) return nonFieldErrors;

        switch (status) {
            case 400: return 'Invalid request. Please check your input.';
            case 401: return 'Unauthorized. Please log in again.';
            case 403: return 'Access denied.';
            case 404: return 'Resource not found.';
            case 429: return 'Too many requests. Please wait a moment.';
            case 500: return 'Server error. Please try again later.';
            default: return `Request failed (${status}).`;
        }
    }
    return 'An unexpected error occurred.';
}

// ============================================
// Site content
// ============================================
// The page renders from the build-time snapshot first; this fetch only
// refreshes it with live CMS edits. One request, shared by every caller.
let contentPromise = null;
export function getContent() {
    if (!API_URL) return Promise.reject(new Error('No API configured'));
    contentPromise ??= api.get('/portfolio/content/')
        .then((response) => response.data)
        .catch((error) => { contentPromise = null; throw error; });
    return contentPromise;
}

// Wake a sleeping free-tier backend (and its database) before the visitor
// needs it. Fire-and-forget; runs at most once per page load.
let warmedUp = false;
export function warmUp() {
    if (!API_URL || warmedUp) return;
    warmedUp = true;
    api.get('/health/', { timeout: 60000, __noRetry: true }).catch(() => { warmedUp = false; });
}

// Contact endpoint (direct POST — not part of the aggregated read payload).
// A cold start on the backend can take 30s+, so allow a longer timeout.
export const CONTACT_TIMEOUT_MS = 45000;
export const sendContact = (data) => API_URL
    ? api.post('/contact/', data, { timeout: CONTACT_TIMEOUT_MS })
    : Promise.reject({ message: 'The contact form is currently unavailable. Please email me directly.' });

// Export the configured axios instance
export default api;
