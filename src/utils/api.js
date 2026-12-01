export const API_BASE_URL = (
  import.meta.env?.VITE_API_BASE_URL || 'http://localhost:5000/api/v1'
).replace(/\/+$/, '');

export const ACCESS_TOKEN_KEY = 'chromaguard_access_token';
export const USER_STORAGE_KEY = 'chromaguard_user';

export class ApiError extends Error {
  constructor(message, { status = 500, code = 'API_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getAuthToken() {
  try {
    return (
      sessionStorage.getItem(ACCESS_TOKEN_KEY) ||
      localStorage.getItem(ACCESS_TOKEN_KEY) ||
      ''
    );
  } catch {
    return '';
  }
}

export function getStoredUser() {
  try {
    const raw =
      sessionStorage.getItem(USER_STORAGE_KEY) ||
      localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(token, user = null) {
  try {
    if (token) {
      sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
      localStorage.setItem(ACCESS_TOKEN_KEY, token);
    }
    if (user) {
      const serialized = JSON.stringify(user);
      sessionStorage.setItem(USER_STORAGE_KEY, serialized);
      localStorage.setItem(USER_STORAGE_KEY, serialized);
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function clearAuthSession() {
  try {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    sessionStorage.removeItem('chromaguard_tester_id');
    localStorage.removeItem('chromaguard_tester_id');
  } catch {
    // Ignore storage errors
  }
}

async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {}, token: explicitToken } = options;
  const token = explicitToken !== undefined ? explicitToken : getAuthToken();

  const requestHeaders = { ...headers };
  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body && !isFormData && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the ChromaGuard backend API at http://localhost:5000. Please ensure the server is running.',
      { status: 0, code: 'NETWORK_ERROR' }
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message =
      data?.error?.message ||
      data?.message ||
      `Request failed with status ${response.status}.`;
    const code = data?.error?.code || 'API_ERROR';
    const details = data?.error?.details || null;

    if (response.status === 401 && explicitToken === undefined) {
      clearAuthSession();
    }

    throw new ApiError(message, {
      status: response.status,
      code,
      details,
    });
  }

  return data;
}

export async function loginWithCredentials({ testerId, password }) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: { testerId, password },
    token: '',
  });
}

export async function fetchCurrentUser(token) {
  const data = await apiRequest('/auth/me', { token });
  return data?.user || null;
}

export async function listExaminations({ limit = 50, offset = 0 } = {}) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  const data = await apiRequest(`/examinations?${params.toString()}`);
  return Array.isArray(data?.records) ? data.records : [];
}

export async function getExamination(recordId) {
  const data = await apiRequest(`/examinations/${encodeURIComponent(recordId)}`);
  return data?.record || null;
}

export async function createExamination({ sampleId, imageFile }) {
  const formData = new FormData();
  formData.append('sampleId', sampleId);
  if (imageFile) {
    formData.append('image', imageFile);
  }

  const data = await apiRequest('/examinations', {
    method: 'POST',
    body: formData,
  });
  return data?.record || null;
}

export async function analyzeExamination(recordId) {
  return apiRequest(`/examinations/${encodeURIComponent(recordId)}/analyze`, {
    method: 'POST',
  });
}

export async function verifyExamination(recordId) {
  const data = await apiRequest(`/examinations/${encodeURIComponent(recordId)}/verify`, {
    method: 'POST',
  });
  return data?.verification || null;
}

export async function tamperExamination(recordId, action = 'tamper') {
  return apiRequest(`/examinations/${encodeURIComponent(recordId)}/tamper`, {
    method: 'POST',
    body: { action },
  });
}
