const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');

async function getPage(token, page) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const response = await fetch(`${API_BASE_URL}/events?page=${page}&limit=100`, {
    headers,
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(result.message || `Unable to load events (${response.status}).`);
    error.status = response.status;
    throw error;
  }

  return result.data;
}

export async function getUpcomingEvents(token) {
  const firstPage = await getPage(token, 1);
  const totalPages = firstPage?.pagination?.totalPages || 1;
  const remainingPages = await Promise.all(
    Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => getPage(token, index + 2)),
  );

  return [firstPage, ...remainingPages].flatMap((page) => page?.events || []);
}

export async function getEventById(id) {
  const response = await fetch(`${API_BASE_URL}/events/${encodeURIComponent(id)}`);
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) {
    const error = new Error(result.message || `Unable to load event (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return result.data?.event;
}
