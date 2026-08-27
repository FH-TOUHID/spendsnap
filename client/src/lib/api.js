const API_URL =
  import.meta.env.VITE_API_URL?.replace(/\/+$/, "") ||
  "http://localhost:5000/api";

export class ApiError extends Error {
  constructor(message, status = 0, payload = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

async function request(path, options = {}) {
  let response;

  try {
    response = await fetch(`${API_URL}${path}`, options);
  } catch (error) {
    throw new ApiError(
      "Could not reach the API. Check that the backend is running and CORS is configured.",
      0,
      { cause: error.message }
    );
  }

  const text = await response.text();
  let payload = null;

  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { message: text };
    }
  }

  if (!response.ok) {
    throw new ApiError(
      payload?.message || `Request failed with status ${response.status}`,
      response.status,
      payload
    );
  }

  return payload;
}

export const api = {
  health() {
    return request("/health");
  },

  listExpenses() {
    return request("/expenses");
  },

  analytics() {
    return request("/expenses/analytics");
  },

  analyzeReceipt(file) {
    const body = new FormData();
    body.append("receipt", file);

    return request("/expenses/analyze", {
      method: "POST",
      body
    });
  },

  updateExpense(id, updates) {
    return request(`/expenses/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(updates)
    });
  },

  deleteExpense(id) {
    return request(`/expenses/${id}`, {
      method: "DELETE"
    });
  }
};

export { API_URL };
