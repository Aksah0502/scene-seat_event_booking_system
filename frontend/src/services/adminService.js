const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');

async function adminGet(token, path) {
  const response = await fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) {
    const error = new Error(result.message || 'Could not load admin data.');
    error.status = response.status;
    throw error;
  }
  return result.data;
}

export const getAdminDashboard = (token) => adminGet(token, '/admin/dashboard');
export const getAdminRequestsPage = (token, params = {}) => adminGet(token, `/admin/event-requests?${new URLSearchParams(params)}`);
export const getAdminEvents = (token, params = {}) => adminGet(token, `/admin/events?${new URLSearchParams(params)}`);
export const getEventReports = (token, params = {}) => adminGet(token, `/admin/reports/events?${new URLSearchParams(params)}`);
export const getAdminRequest = (token, id) => adminGet(token, `/admin/event-requests/${encodeURIComponent(id)}`);
export async function downloadAdminRequestFile(token, requestId, file) {
  const response = await fetch(`${API_BASE_URL}/admin/event-requests/${encodeURIComponent(requestId)}/files/${encodeURIComponent(file._id)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.message || `Unable to download ${file.originalName} (${response.status}).`);
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = file.originalName || 'event-request-file';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const reviewAdminRequest = async (token, id, action, payload = {}) => {
  const response = await fetch(`${API_BASE_URL}/admin/event-requests/${encodeURIComponent(id)}/${action}`, {
    method: action === 'approve-and-create' ? 'POST' : 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) { const error = new Error(result.message || 'Could not update event request.'); error.status = response.status; throw error; }
  return result.data;
};
export const cancelAdminEvent = async (token, id, reason) => {
  const response = await fetch(`${API_BASE_URL}/admin/events/${encodeURIComponent(id)}/cancel`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ reason }) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) { const error = new Error(result.message || 'Could not cancel event.'); error.status = response.status; throw error; }
  return result.data;
};
export const getNotifications = (token) => adminGet(token, '/notifications');
export const markNotificationRead = async (token, id) => {
  const response = await fetch(`${API_BASE_URL}/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) throw new Error(result.message || 'Could not mark notification read.');
  return result.data;
};

export async function updateAdminEvent(token, id, payload) {
  const response = await fetch(`${API_BASE_URL}/events/${encodeURIComponent(id)}`, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) throw new Error(result.message || 'Could not update event.');
  return result.data.event;
}

export async function getMyEventRequests(token, params = {}) {
  return adminGet(token, `/event-requests/mine?${new URLSearchParams(params)}`);
}

export async function respondToMyEventRequest(token, id, formData) {
  const response = await fetch(`${API_BASE_URL}/event-requests/${encodeURIComponent(id)}/respond`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: formData });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) throw new Error(result.message || 'Could not send your response.');
  return result.data;
}
