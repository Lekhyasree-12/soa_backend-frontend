const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
const AUTH_STORAGE_KEY = 'spendwise_auth';

let onUnauthorizedHandler = null;

export function setOnUnauthorized(handler) {
  onUnauthorizedHandler = handler;
}

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredAuth(auth) {
  if (auth) {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
  } else {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  }
}

async function request(path, options = {}) {
  const auth = getStoredAuth();
  const headers = {
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  if (auth?.token && !options.skipAuth) {
    headers.Authorization = `Bearer ${auth.token}`;
  }

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      'Cannot reach API Gateway at ' + BASE_URL + '. Make sure gatewayp and services are running.'
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();
  let data = null;
  if (text) {
    if (contentType.includes('application/json') || text.startsWith('{') || text.startsWith('[')) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    } else {
      data = text;
    }
  }

  if (response.status === 401) {
    const msg =
      (typeof data === 'object' && data?.message) || 'Session expired. Please login again.';
    if (!options.skipAuth && onUnauthorizedHandler) {
      onUnauthorizedHandler(msg);
    }
    throw new Error(msg);
  }

  if (!response.ok) {
    const msg =
      (typeof data === 'object' && (data?.message || data?.error)) ||
      (typeof data === 'string' && data) ||
      `Request failed (${response.status})`;
    throw new Error(msg);
  }

  return data;
}

export const authApi = {
  signup: (payload) =>
    request('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuth: true,
    }),
  login: (payload) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuth: true,
    }),
  getUserById: (id) => request(`/auth/user/${id}`),
  updateUser: (id, payload) =>
    request(`/auth/update/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteUser: (id) =>
    request(`/auth/delete/${id}`, {
      method: 'DELETE',
    }),
};

export const expenseApi = {
  getAll: () => request('/expenses/all'),
  add: (payload) =>
    request('/expenses/add', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/expenses/update/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    request(`/expenses/delete/${id}`, {
      method: 'DELETE',
    }),
};

export const categoryApi = {
  getAll: () => request('/categories/all'),
  add: (payload) =>
    request('/categories/add', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/categories/update/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    request(`/categories/delete/${id}`, {
      method: 'DELETE',
    }),
};

export const reportApi = {
  getAll: () => request('/reports/all'),
  getById: (id) => request(`/reports/${id}`),
  generate: (payload) =>
    request('/reports/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/reports/update/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    request(`/reports/delete/${id}`, {
      method: 'DELETE',
    }),
};

export const budgetApi = {
  getAll: () => request('/budgets/all'),
  getByYear: (year) => request(`/budgets/year/${year}`),
  getById: (id) => request(`/budgets/${id}`),
  add: (payload) =>
    request('/budgets/add', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  set: (payload) =>
    request('/budgets/set', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/budgets/update/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    request(`/budgets/delete/${id}`, {
      method: 'DELETE',
    }),
  getYearlyAnalysis: (year) => request(`/budgets/analysis/year/${year}`),
  getMonthlyAnalysis: (year, month) =>
    request(`/budgets/analysis/year/${year}/month/${month}`),
  getCategoryAnalysis: (year) => request(`/budgets/analysis/year/${year}/categories`),
  compareYears: (year, compareWith) => {
    const query = compareWith ? `?year=${year}&compareWith=${compareWith}` : `?year=${year}`;
    return request(`/budgets/analysis/compare${query}`);
  },
  getAlerts: (year) => request(`/budgets/analysis/alerts/${year}`),
  getAvailableYears: () => request('/budgets/analysis/years'),
  getEmployeeSpending: (year) =>
    request(year ? `/budgets/analysis/employees?year=${year}` : '/budgets/analysis/employees'),
};
