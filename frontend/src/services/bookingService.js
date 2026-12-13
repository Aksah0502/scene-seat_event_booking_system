const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');

export async function bookEvent({ eventId, ticketCategoryId, tickets, token }) {
  const response = await fetch(`${API_BASE_URL}/events/${encodeURIComponent(eventId)}/book`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ticketCategoryId, tickets }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) {
    const error = new Error(result.message || `Unable to book tickets (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return result.data?.booking;
}

async function getBookingsPage(token, page) {
  const response = await fetch(`${API_BASE_URL}/bookings/me?page=${page}&limit=100`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) {
    const error = new Error(result.message || `Unable to check existing bookings (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return result.data;
}

export async function getMyBookings(token) {
  const firstPage = await getBookingsPage(token, 1);
  const totalPages = firstPage?.pagination?.totalPages || 1;
  const remainingPages = await Promise.all(
    Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => getBookingsPage(token, index + 2)),
  );
  return [firstPage, ...remainingPages].flatMap((page) => page?.bookings || []);
}

export async function getConfirmedTicketCount(eventId, token) {
  const bookings = await getMyBookings(token);
  return bookings
    .filter((booking) => booking.status === 'confirmed' && String(booking.event?._id || booking.event) === String(eventId))
    .reduce((total, booking) => total + Number(booking.tickets || 0), 0);
}

export async function cancelBooking(bookingId, token) {
  const response = await fetch(`${API_BASE_URL}/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) {
    const error = new Error(result.message || `Unable to cancel booking (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return result.data?.booking;
}
