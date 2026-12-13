const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');

async function sendAuthRequest(endpoint, body) {
  const response = await fetch(`${API_BASE_URL}/auth/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok || !result.success) {
    const error = new Error(result.message || 'Authentication request failed. Please try again.');
    error.status = response.status;
    error.details = result.errors || [];
    throw error;
  }

  return result.data;
}

export function login(credentials) {
  return sendAuthRequest('login', credentials);
}

export function register(account) {
  return sendAuthRequest('register', account);
}
