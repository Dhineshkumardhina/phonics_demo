import axios from 'axios';

// Base URL for API
const API_URL = import.meta.env.VITE_API_URL || '/api';

let memoryAccessToken: string | null = null;

// Purge any legacy token from localStorage to adhere strictly to OWASP & cookie architecture
try {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('token');
  }
} catch {
  // Ignore in SSR / test environments
}

export const setMemoryToken = (token: string | null) => {
  memoryAccessToken = token;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('token');
    }
  } catch {
    // Ignore
  }
};

export const getMemoryToken = (): string | null => {
  return memoryAccessToken;
};

export const getAuthHeaders = (): Record<string, string> => {
  const token = getMemoryToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
};

// Global interceptor for standard window.fetch to always send cookies and in-memory auth header
if (typeof window !== 'undefined' && window.fetch) {
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    let url = '';
    if (typeof input === 'string') {
      url = input;
    } else if (input instanceof URL) {
      url = input.href;
    } else if (input && typeof (input as any).url === 'string') {
      url = (input as any).url;
    }

    if (url.includes('/api/')) {
      const modifiedInit: RequestInit = { ...init };
      modifiedInit.credentials = modifiedInit.credentials || 'include';

      // Ensure requests to /api/ never hang forever (30s timeout for remote cloud DB queries)
      if (!modifiedInit.signal && typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal) {
        try {
          modifiedInit.signal = (AbortSignal as any).timeout(30000);
        } catch {
          // Ignore
        }
      }

      const token = getMemoryToken();
      if (token) {
        const headers = new Headers(modifiedInit.headers || (input instanceof Request ? input.headers : {}));
        if (!headers.has('Authorization')) {
          headers.set('Authorization', `Bearer ${token}`);
        }
        modifiedInit.headers = headers;
      }
      const response = await originalFetch(input, modifiedInit);

      // Check if server renewed the access token
      const renewedToken = response.headers?.get('X-New-Access-Token');
      if (renewedToken) {
        setMemoryToken(renewedToken);
      }

      // If 401 on non-auth endpoint, try to refresh session automatically and retry once
      if (response.status === 401 && !url.includes('/auth/')) {
        try {
          const refreshRes = await originalFetch('/api/auth/refresh', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
          });
          if (refreshRes.ok) {
            const refreshData = await refreshRes.json();
            const newToken = refreshData.accessToken || refreshData.token;
            if (newToken) {
              setMemoryToken(newToken);
              const retryHeaders = new Headers(modifiedInit.headers || (input instanceof Request ? input.headers : {}));
              retryHeaders.set('Authorization', `Bearer ${newToken}`);
              modifiedInit.headers = retryHeaders;
              return originalFetch(input, modifiedInit);
            }
          }
        } catch {
          // Fall through to returning original 401 response
        }
      }

      return response;
    }

    return originalFetch(input, init);
  };
}

export const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 30000, // 30-second timeout ensures remote operations have sufficient time
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Crucial for HttpOnly cookies
});

// Request interceptor: attach bearer access token
apiClient.interceptors.request.use(
  (config) => {
    const token = getMemoryToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: handle 401 with automatic token refresh
let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (error: any) => void }> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token!);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Do not attempt refresh on auth endpoints (login, register, logout, refresh itself)
    if (
      error.response?.status === 401 && 
      !originalRequest._retry && 
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh') &&
      !originalRequest.url?.includes('/auth/register')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post(
          `${API_URL}/auth/refresh`,
          {},
          { withCredentials: true }
        );

        if (res.data?.success && (res.data.accessToken || res.data.token)) {
          const newToken = res.data.accessToken || res.data.token;
          setMemoryToken(newToken);
          processQueue(null, newToken);
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return apiClient(originalRequest);
        } else {
          throw new Error('Refresh response failed');
        }
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        setMemoryToken(null);
        localStorage.removeItem('user');
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
