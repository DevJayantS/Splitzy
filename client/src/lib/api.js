function resolveApiBase() {
  const raw = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
  if (!raw) return "/api";
  return raw.endsWith("/api") ? raw : `${raw}/api`;
}

const API_BASE = resolveApiBase();
const TOKEN_KEY = "splitzy_token";

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const isJson = response.headers
    .get("content-type")
    ?.includes("application/json");
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`);
  }

  return data;
}

export const api = {
  auth: {
    login: (payload) =>
      apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    register: (payload) =>
      apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    logout: () => apiRequest("/auth/logout", { method: "POST" }),
    me: () => apiRequest("/auth/me"),
  },
  users: {
    getCurrentUser: () => apiRequest("/users/me"),
    searchUsers: (query) =>
      apiRequest(`/users/search?query=${encodeURIComponent(query || "")}`),
  },
  contacts: {
    getAllContacts: () => apiRequest("/contacts"),
    createGroup: async (payload) => {
      const res = await apiRequest("/contacts/groups", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      return res.id;
    },
  },
  dashboard: {
    getUserBalances: () => apiRequest("/dashboard/balances"),
    getTotalSpent: async () => {
      const res = await apiRequest("/dashboard/total-spent");
      return res.totalSpent;
    },
    getMonthlySpending: () => apiRequest("/dashboard/monthly-spending"),
    getUserGroups: () => apiRequest("/dashboard/groups"),
  },
  groups: {
    getGroupOrMembers: (groupId) =>
      apiRequest(groupId ? `/groups/${groupId}` : "/groups"),
    getGroupExpenses: (groupId) => apiRequest(`/groups/${groupId}/expenses`),
  },
  expenses: {
    createExpense: (payload) =>
      apiRequest("/expenses", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    getExpensesBetweenUsers: (userId) =>
      apiRequest(`/expenses/person/${userId}`),
    deleteExpense: (expenseId) =>
      apiRequest(`/expenses/${expenseId}`, { method: "DELETE" }),
  },
  settlements: {
    createSettlement: (payload) =>
      apiRequest("/settlements", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    getSettlementData: (entityType, entityId) =>
      apiRequest(`/settlements/${entityType}/${entityId}`),
  },
};
