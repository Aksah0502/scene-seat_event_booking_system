const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');

export async function submitEventRequest({ token, formData }) {
  const response = await fetch(`${API_BASE_URL}/event-requests`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) {
    const error = new Error(result.message || 'Could not submit your event request. Please try again.');
    error.status = response.status;
    error.details = result.errors || [];
    throw error;
  }
  return result.data;
}
