import { useEffect, useMemo, useState } from 'react';
import { SiteFooter, SiteHeader } from '../components/SiteChrome.jsx';
import { CalendarIcon, PinIcon } from '../components/Icons.jsx';
import { bookEvent, getConfirmedTicketCount } from '../services/bookingService.js';
import { getEventById } from '../services/eventService.js';
import { getEventPoster, getLocalEventPoster } from '../utils/eventPoster.js';

function readSession() {
  try {
    return {
      token: window.localStorage.getItem('seatSceneToken'),
      user: JSON.parse(window.localStorage.getItem('seatSceneUser') || 'null'),
    };
  } catch { return { token: null, user: null }; }
}

function readCart() {
  try {
    const params = new URLSearchParams(window.location.search);
    const value = params.get('cart');
    return value ? JSON.parse(value) : {};
  } catch { return {}; }
}

function money(value) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function formatDate(value, options = { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) {
  return value ? new Intl.DateTimeFormat('en-IN', options).format(new Date(value)) : 'Date unavailable';
}

export default function TicketCheckoutPage({ eventId }) {
  const [event, setEvent] = useState(null);
  const [cart, setCart] = useState(readCart);
  const [session, setSession] = useState(readSession);
  const [loading, setLoading] = useState(true);
  const [limitLoading, setLimitLoading] = useState(false);
  const [existingTicketCount, setExistingTicketCount] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    let active = true;
    getEventById(eventId)
      .then((record) => {
        if (!active) return;
        setEvent(record);
        setCart((current) => {
          let remaining = 5;
          const clean = {};
          for (const category of record.ticketCategories || []) {
            const count = Math.min(Math.max(0, Math.floor(Number(current[category._id]) || 0)), Number(category.availableSeats) || 0, remaining);
            if (count) clean[category._id] = count;
            remaining -= count;
          }
          return clean;
        });
      })
      .catch((requestError) => { if (active) setError(requestError.message || 'Event details could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [eventId]);

  useEffect(() => {
    const syncSession = () => setSession(readSession());
    window.addEventListener('storage', syncSession);
    window.addEventListener('seat-scene:auth-changed', syncSession);
    return () => {
      window.removeEventListener('storage', syncSession);
      window.removeEventListener('seat-scene:auth-changed', syncSession);
    };
  }, []);

  useEffect(() => {
    if (!event || !session.token) return undefined;
    let active = true;
    setLimitLoading(true);
    getConfirmedTicketCount(eventId, session.token)
      .then((count) => {
        if (!active) return;
        setExistingTicketCount(count);
        setCart((current) => {
          let remaining = Math.max(0, 5 - count);
          const clean = {};
          for (const category of event.ticketCategories || []) {
            const selected = Math.min(Math.max(0, Math.floor(Number(current[category._id]) || 0)), Number(category.availableSeats) || 0, remaining);
            if (selected) clean[category._id] = selected;
            remaining -= selected;
          }
          return clean;
        });
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.status === 401) {
          window.localStorage.removeItem('seatSceneToken');
          window.localStorage.removeItem('seatSceneUser');
          setSession({ token: null, user: null });
          return;
        }
        setError('We could not verify your existing bookings. Retry before booking tickets.');
      })
      .finally(() => { if (active) setLimitLoading(false); });
    return () => { active = false; };
  }, [eventId, event?._id, session.token]);

  const selectedLines = useMemo(() => (event?.ticketCategories || [])
    .filter((category) => Number(cart[category._id]) > 0)
    .map((category) => ({ category, tickets: Number(cart[category._id]) })), [event, cart]);
  const ticketCount = selectedLines.reduce((sum, line) => sum + line.tickets, 0);
  const total = selectedLines.reduce((sum, line) => sum + line.tickets * Number(line.category.price), 0);
  const editHref = '/events/' + encodeURIComponent(eventId) + '?cart=' + encodeURIComponent(JSON.stringify(cart));

  const bookTickets = async () => {
    if (!event || !selectedLines.length) return;
    if (!session.token) {
      const returnTo = window.location.pathname + window.location.search;
      window.location.assign('/login?redirect=' + encodeURIComponent(returnTo));
      return;
    }
    setBooking(true);
    setError('');
    const confirmed = [];
    let failure = null;
    try {
      for (const line of selectedLines) {
        const result = await bookEvent({
          eventId,
          ticketCategoryId: line.category._id,
          tickets: line.tickets,
          token: session.token,
        });
        confirmed.push({ categoryId: line.category._id, tickets: line.tickets, booking: result });
      }
    } catch (requestError) {
      if (requestError.status === 401 && !confirmed.length) {
        window.localStorage.removeItem('seatSceneToken');
        window.localStorage.removeItem('seatSceneUser');
        const returnTo = window.location.pathname + window.location.search;
        window.location.assign('/login?redirect=' + encodeURIComponent(returnTo));
        return;
      }
      if (requestError.status === 401) {
        window.localStorage.removeItem('seatSceneToken');
        window.localStorage.removeItem('seatSceneUser');
        setSession({ token: null, user: null });
      }
      failure = requestError;
    } finally {
      setBooking(false);
    }

    if (confirmed.length === selectedLines.length) {
      window.location.assign('/my-bookings');
      return;
    }
    if (confirmed.length) {
      const bookedCategories = new Set(confirmed.map((item) => item.categoryId));
      setCart((current) => Object.fromEntries(Object.entries(current).filter(([categoryId]) => !bookedCategories.has(categoryId))));
      setExistingTicketCount((current) => current + confirmed.reduce((sum, item) => sum + item.tickets, 0));
      setEvent((current) => ({
        ...current,
        ticketCategories: current.ticketCategories.map((category) => {
          const item = confirmed.find((line) => line.categoryId === category._id);
          return item ? { ...category, availableSeats: Math.max(0, category.availableSeats - item.tickets) } : category;
        }),
      }));
      setNotice('Some tickets were confirmed. The remaining selection is still here so you can review it.');
    }
    if (failure) setError(failure.message || 'We could not confirm every selected ticket.');
  };

  return (
    <div className="app-shell checkout-page-shell">
      <SiteHeader isAuthenticated={Boolean(session.token)} user={session.user}/>
      <div className="checkout-titlebar"><a href={event ? '/events/' + encodeURIComponent(event._id) + '?cart=' + encodeURIComponent(JSON.stringify(cart)) : '/'}>← Back to event</a><h1>Checkout</h1><span aria-hidden="true"/></div>
      <main className="checkout-page-content">
        {loading ? <div className="booking-list-loading"><span className="detail-loader"/><p>Loading checkout…</p></div> : error && !event ? (
          <div className="event-detail-error"><span className="empty-icon">!</span><h1>Checkout unavailable</h1><p>{error}</p><a href="/" className="button button-outline">Back to events</a></div>
        ) : event ? (
          <div className="checkout-layout">
            <div className="checkout-main-column">
              <section className="checkout-event-card">
                <div className="checkout-event-poster"><img src={getEventPoster(event)} alt={event.name + ' artwork'} onError={(image) => { image.currentTarget.onerror = null; image.currentTarget.src = getLocalEventPoster(event); }}/></div>
                <div className="checkout-event-copy"><span className="checkout-category-tag">{event.category}</span><h2>{event.name}</h2><p><CalendarIcon/>{formatDate(event.startsAt)} · {formatDate(event.startsAt, { hour: 'numeric', minute: '2-digit' })}</p><p><PinIcon/>{event.venue}</p></div>
              </section>
              <section className="checkout-selected-card">
                <div className="checkout-section-heading"><div><span className="checkout-section-icon">♧</span><h2>Selected Tickets</h2></div><a href={editHref}>Edit selection</a></div>
                {selectedLines.length ? <div className="checkout-line-list">{selectedLines.map(({ category, tickets }) => <div className="checkout-ticket-line" key={category._id}><div><strong>{category.name}</strong><span>{category.availableSeats.toLocaleString('en-IN')} currently available</span></div><span>{tickets} × {money(category.price)}</span><strong>{money(tickets * Number(category.price))}</strong></div>)}</div> : <p className="checkout-empty-selection">No tickets are selected. Return to the event to choose a category.</p>}
              </section>
              <section className="checkout-attendee-card"><div className="checkout-section-heading"><div><span className="checkout-section-icon">♙</span><h2>Attendee Details</h2></div></div><p>Tickets will be linked to the signed-in Seat &amp; Scene account.</p>{session.user ? <div className="checkout-attendee-details"><span><small>Full name</small><strong>{session.user.fullName || session.user.name || 'Account holder'}</strong></span><span><small>Email address</small><strong>{session.user.email || 'Not provided'}</strong></span>{session.user.phone && <span><small>Mobile number</small><strong>{session.user.phone}</strong></span>}</div> : <p className="checkout-signin-note">Sign in when you book to link tickets to your account.</p>}</section>
            </div>
            <aside className="checkout-summary-card">
              <h2>Price Breakdown</h2>
              <div className="checkout-summary-row"><span>Tickets ({ticketCount})</span><strong>{money(total)}</strong></div>
              <div className="checkout-summary-total"><span>Total amount</span><strong>{money(total)}</strong></div>
              <p className="checkout-payment-note">No payment is collected in this checkout flow.</p>
              {notice && <p className="checkout-notice" role="status">{notice}</p>}
              {error && <p className="booking-error" role="alert">{error}</p>}
              {limitLoading && <p className="booking-limit-note">Checking your existing bookings…</p>}
              <p className="checkout-terms">Tickets are non-refundable, but can be rescheduled as per the event policy. <strong>T&amp;C apply.</strong></p>
              <button className="checkout-button checkout-final-button" type="button" onClick={bookTickets} disabled={!selectedLines.length || booking || limitLoading || Boolean(error && error.includes('verify your existing bookings'))}>
                {booking ? 'Booking tickets…' : 'Book Tickets'} <span aria-hidden="true">→</span>
              </button>
            </aside>
          </div>
        ) : null}
      </main>
      <SiteFooter isAuthenticated={Boolean(session.token)}/>
    </div>
  );
}
