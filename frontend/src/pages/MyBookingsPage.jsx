import { useEffect, useMemo, useState } from 'react';
import { SiteFooter, SiteHeader } from '../components/SiteChrome.jsx';
import { CalendarIcon, PinIcon } from '../components/Icons.jsx';
import { cancelBooking, getMyBookings } from '../services/bookingService.js';
import { getEventPoster, getLocalEventPoster } from '../utils/eventPoster.js';
import { downloadTicketCard } from '../utils/downloadTicket.js';

function sessionValue(key) {
  try {
    const value = window.localStorage.getItem(key);
    return key === 'seatSceneUser' ? JSON.parse(value || 'null') : value;
  } catch { return null; }
}

function formatDate(value, options = { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) {
  return value ? new Intl.DateTimeFormat('en-IN', options).format(new Date(value)) : 'Date unavailable';
}

function getDisplayStatus(booking, now) {
  if (booking.status === 'cancelled') return 'cancelled';
  return new Date(booking.event?.startsAt).getTime() > now ? 'upcoming' : 'completed';
}

function formatMoney(value) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);
}

function BookingCard({ booking, user, onCancel, cancelling }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const event = booking.event || {};
  const displayStatus = getDisplayStatus(booking, Date.now());
  const canCancel = displayStatus === 'upcoming' && booking.status === 'confirmed';
  return (
    <article className="my-booking-card">
      <div className="my-booking-poster"><img src={getEventPoster(event)} alt={(event.name || 'Event') + ' artwork'} onError={(error) => { error.currentTarget.onerror = null; error.currentTarget.src = getLocalEventPoster(event); }}/></div>
      <div className="my-booking-main">
        <div className="my-booking-title-row"><div><span className="booking-category-label">{event.category || booking.ticketCategoryName}</span><h2>{event.name || 'Event details unavailable'}</h2></div><span className={'booking-status-badge status-' + displayStatus}>{displayStatus}</span></div>
        <p className="my-booking-meta"><CalendarIcon/>{formatDate(event.startsAt, { weekday: 'short', day: '2-digit', month: 'short' })} · {formatDate(event.startsAt, { hour: 'numeric', minute: '2-digit' })}</p>
        <p className="my-booking-meta"><PinIcon/>{event.venue || 'Venue unavailable'}</p>
        <p className="my-booking-tickets"><strong>{booking.tickets} {Number(booking.tickets) === 1 ? 'ticket' : 'tickets'}</strong><span>{booking.ticketCategoryName}</span></p>
        <div className="my-booking-actions">
          <button type="button" className="ticket-action-primary" disabled={booking.status !== 'confirmed'} onClick={() => downloadTicketCard(booking, user)}>Download ticket</button>
          <button type="button" className="ticket-action-secondary" onClick={() => setDetailsOpen((open) => !open)}>{detailsOpen ? 'Hide details' : 'View details'}</button>
          {canCancel && <button type="button" className="ticket-action-danger" disabled={cancelling} onClick={() => onCancel(booking)}>{cancelling ? 'Cancelling…' : 'Cancel booking'}</button>}
        </div>
        {detailsOpen && <div className="my-booking-extra"><span><strong>Booking ID</strong>{booking._id}</span><span><strong>Booked on</strong>{formatDate(booking.bookedAt, { day: '2-digit', month: 'short', year: 'numeric' })}</span><span><strong>Seat number{booking.seatNumbers?.length === 1 ? '' : 's'}</strong>{booking.seatNumbers?.length ? booking.seatNumbers.join(', ') : 'Not recorded for this booking'}</span><span><strong>Booking total</strong>{formatMoney(booking.totalPrice)}</span></div>}
      </div>
      <div className="my-booking-receipt"><span>Booking ID</span><strong>{booking._id}</strong><span>Booking total</span><b>{formatMoney(booking.totalPrice)}</b></div>
    </article>
  );
}

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [cancellingId, setCancellingId] = useState('');
  const token = sessionValue('seatSceneToken');
  const user = sessionValue('seatSceneUser');

  useEffect(() => {
    if (!token) {
      window.location.assign('/login?redirect=%2Fmy-bookings');
      return undefined;
    }
    let active = true;
    getMyBookings(token)
      .then((items) => { if (active) setBookings(items); })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.status === 401) {
          window.localStorage.removeItem('seatSceneToken');
          window.localStorage.removeItem('seatSceneUser');
          window.location.assign('/login?redirect=%2Fmy-bookings');
          return;
        }
        setError(requestError.message || 'Your bookings could not be loaded.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  const now = Date.now();
  const categorized = useMemo(() => bookings.map((booking) => ({ booking, displayStatus: getDisplayStatus(booking, now) })), [bookings, now]);
  const filters = [
    { id: 'all', label: 'All bookings' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'completed', label: 'Completed' },
    { id: 'cancelled', label: 'Cancelled' },
  ];
  const visibleBookings = categorized.filter(({ displayStatus }) => activeFilter === 'all' || displayStatus === activeFilter);

  const handleCancel = async (booking) => {
    if (!window.confirm('Cancel your booking for ' + (booking.event?.name || 'this event') + '?')) return;
    setCancellingId(booking._id);
    setError('');
    try {
      const updated = await cancelBooking(booking._id, token);
      setBookings((current) => current.map((item) => item._id === updated._id ? updated : item));
    } catch (requestError) {
      setError(requestError.message || 'This booking could not be cancelled.');
    } finally {
      setCancellingId('');
    }
  };

  return (
    <div className="app-shell my-bookings-shell">
      <SiteHeader isAuthenticated={Boolean(token)} user={user}/>
      <main>
        <section className="my-bookings-hero"><div><p>SEAT &amp; SCENE</p><h1>My <em>Bookings</em></h1><span>View, manage and download your event tickets.</span></div></section>
        <section className="my-bookings-content" aria-label="Your bookings">
          <div className="booking-filter-tabs" role="tablist" aria-label="Filter bookings">
            {filters.map((filter) => <button key={filter.id} type="button" role="tab" aria-selected={activeFilter === filter.id} className={activeFilter === filter.id ? 'active' : ''} onClick={() => setActiveFilter(filter.id)}>{filter.label} <span>{categorized.filter(({ displayStatus }) => filter.id === 'all' || displayStatus === filter.id).length}</span></button>)}
          </div>
          {error && <p className="booking-list-error" role="alert">{error}</p>}
          {loading ? <div className="booking-list-loading"><span className="detail-loader"/><p>Loading your bookings…</p></div> : visibleBookings.length ? (
            <div className="my-bookings-list">{visibleBookings.map(({ booking }) => <BookingCard key={booking._id} booking={booking} user={user} onCancel={handleCancel} cancelling={cancellingId === booking._id}/>)}</div>
          ) : <div className="my-bookings-empty"><span>◇</span><h2>{activeFilter === 'all' ? 'No bookings yet' : 'No ' + activeFilter + ' bookings'}</h2><p>Your confirmed event tickets will appear here.</p><a href="/explore" className="button button-gold">Explore events</a></div>}
        </section>
      </main>
      <SiteFooter isAuthenticated={Boolean(token)}/>
    </div>
  );
}
