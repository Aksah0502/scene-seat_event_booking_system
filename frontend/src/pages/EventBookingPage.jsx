import { useEffect, useRef, useState } from 'react';
import { SiteFooter, SiteHeader } from '../components/SiteChrome.jsx';
import { CalendarIcon, PinIcon } from '../components/Icons.jsx';
import { getConfirmedTicketCount } from '../services/bookingService.js';
import { getEventById, getUpcomingEvents } from '../services/eventService.js';
import { getEventPoster, getLocalEventPoster } from '../utils/eventPoster.js';

const performerProfiles = [
  {
    match: /coldplay/i,
    name: 'Coldplay',
    role: 'British rock band',
    description: 'Coldplay is a London-formed band featuring Chris Martin, Jonny Buckland, Guy Berryman and Will Champion.',
    members: ['Chris Martin', 'Jonny Buckland', 'Guy Berryman', 'Will Champion'],
    source: 'https://austore.coldplay.com/products/moon-music-tote',
  },
  {
    match: /\bbts\b/i,
    name: 'BTS',
    role: 'South Korean music group',
    description: 'BTS is a seven-member group. Its official profile lists RM, Jin, SUGA, j-hope, Jimin, V and Jung Kook.',
    members: ['RM', 'Jin', 'SUGA', 'j-hope', 'Jimin', 'V', 'Jung Kook'],
    source: 'https://bighitsmusic.com/bts/profile',
  },
  {
    match: /arijit singh/i,
    name: 'Arijit Singh',
    role: 'Indian playback singer and composer',
    description: 'Known for expressive vocals across Hindi film music, live performances and independent work.',
    source: 'https://www.presidentofindia.gov.in/sites/default/files/2023-06/padma_awards_2025_ceremony_i_1_compressed.pdf#page=64',
  },
  {
    match: /diljit dosanjh/i,
    name: 'Diljit Dosanjh',
    role: 'Punjabi singer and actor',
    description: 'A singer and screen performer whose work spans Punjabi music and film.',
    source: 'https://www.coca-cola.com/in/en/offerings/coke-studio/artists/diljit-dosanjh',
  },
  {
    match: /zakir khan/i,
    name: 'Zakir Khan',
    role: 'Comedian, writer and poet',
    description: 'A Hindi stand-up performer known for personal storytelling and observational comedy.',
    source: 'https://zakirkhanlive.com/about',
  },
];

const posterFor = getEventPoster;

function getPerformer(event) {
  const known = performerProfiles.find((profile) => profile.match.test(event.name));
  if (known) return known;
  if (event.category === 'Stand-up Comedy') {
    const name = event.name.replace(/\s*[–—-]\s*.*$/, '').replace(/\s+Live$/i, '').trim();
    return { name, role: 'Featured stand-up performer', description: 'The event listing identifies this performer, but does not include a longer biography.' };
  }
  const featured = event.name.match(/\bft\.?\s+(.+)$/i)?.[1];
  if (featured) return { name: featured, role: 'Featured performer', description: 'Featured performer listed for this event.' };
  return null;
}

function formatDate(value, options = { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) {
  return new Intl.DateTimeFormat('en-IN', options).format(new Date(value));
}

function money(value) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
}

function displayDescription(value) {
  return (value || '').split(/\n\nDEMO LISTING:/i)[0].trim();
}

function getSessionToken() {
  try { return window.localStorage.getItem('seatSceneToken'); } catch { return null; }
}

function HeaderSession() {
  const readSession = () => {
    let token = null;
    let user = null;
    try {
      token = window.localStorage.getItem('seatSceneToken');
      user = JSON.parse(window.localStorage.getItem('seatSceneUser') || 'null');
    } catch { /* storage can be unavailable */ }
    return { token, user };
  };
  const [session, setSession] = useState(readSession);
  useEffect(() => {
    const refresh = () => setSession(readSession());
    window.addEventListener('storage', refresh);
    window.addEventListener('seat-scene:auth-changed', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('seat-scene:auth-changed', refresh);
    };
  }, []);
  return <SiteHeader isAuthenticated={Boolean(session.token)} user={session.user}/>;
}

function BookingCard({ event, cart, changeTicketCount, onProceed, authenticated, limitLoading, limitError, limitMessage, onRetryLimit }) {
  const selectedLines = (event.ticketCategories || []).filter((category) => Number(cart[category._id]) > 0);
  const selectedTickets = selectedLines.reduce((total, category) => total + Number(cart[category._id]), 0);
  const subtotal = selectedLines.reduce((total, category) => total + Number(category.price) * Number(cart[category._id]), 0);
  return (
    <aside className="booking-card" aria-label="Book tickets">
      <div className="booking-card-heading"><span className="booking-ticket-icon" aria-hidden="true">♧</span><div><h2>Book Tickets</h2><p>Select your preferred categories</p></div></div>
      <div className="ticket-options" aria-label="Ticket categories">
        {(event.ticketCategories || []).map((category) => {
          const available = Number(category.availableSeats) || 0;
          const amount = Number(cart[category._id]) || 0;
          const soldOut = available < 1;
          return (
            <div className={'ticket-option' + (amount ? ' selected' : '') + (soldOut ? ' sold-out' : '')} key={category._id}>
              <span className="ticket-option-copy"><strong>{category.name}</strong><small>{available.toLocaleString('en-IN')} of {Number(category.totalSeats).toLocaleString('en-IN')} available</small></span>
              <strong className="ticket-price">{money(category.price)}</strong>
              <div className="quantity-control"><button type="button" aria-label={'Remove one ' + category.name + ' ticket'} disabled={amount < 1 || limitLoading} onClick={() => changeTicketCount(category._id, -1)}>−</button><output aria-live="polite">{amount}</output><button type="button" aria-label={'Add one ' + category.name + ' ticket'} disabled={soldOut || limitLoading} onClick={() => changeTicketCount(category._id, 1)}>+</button></div>
            </div>
          );
        })}
      </div>
      {authenticated && limitLoading && <p className="booking-limit-note">Checking your existing bookings…</p>}
      {authenticated && limitError && <div className="booking-error" role="alert">{limitError} <button type="button" onClick={onRetryLimit}>Try again</button></div>}
      {limitMessage && <p className="booking-limit-toast" role="status">{limitMessage.text}</p>}
      {selectedTickets > 0 && <div className="booking-subtotal"><span>{selectedTickets} {selectedTickets === 1 ? 'ticket' : 'tickets'} · Total</span><strong>{money(subtotal)}</strong></div>}
      <button className="checkout-button" type="button" onClick={onProceed} disabled={!selectedTickets || (authenticated && (limitLoading || Boolean(limitError)))}>
        Proceed to checkout <span aria-hidden="true">→</span>
      </button>
      <div className="booking-trust"><span>● Secure booking</span><span>⚡ Instant confirmation</span><span>◉ Customer support</span></div>
    </aside>
  );
}
function RelatedEvents({ events, currentEvent }) {
  const related = events.filter((item) => item._id !== currentEvent._id && item.category === currentEvent.category).slice(0, 4);
  if (!related.length) return null;
  return (
    <section className="related-events" aria-labelledby="related-title">
      <div className="detail-section-title"><h2 id="related-title">Related Events</h2><a href="/#events">View all →</a></div>
      <div className="related-event-grid">
        {related.map((item) => <a href={`/events/${item._id}`} className="related-event-card" key={item._id}>
          <div className="related-event-image"><img src={posterFor(item)} alt="" loading="lazy" onError={(error) => { error.currentTarget.onerror = null; error.currentTarget.src = getLocalEventPoster(item); }}/></div>
          <strong>{item.name}</strong><small>{formatDate(item.startsAt, { day: '2-digit', month: 'short', year: 'numeric' })} · {item.venue}</small>
          <b>From {money(Math.min(...item.ticketCategories.map((tier) => tier.price)))}</b>
        </a>)}
      </div>
    </section>
  );
}

export default function EventBookingPage({ eventId }) {
  const [event, setEvent] = useState(null);
  const [relatedEvents, setRelatedEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [activeTab, setActiveTab] = useState('about');
  const search = new URLSearchParams(window.location.search);
  const [cart, setCart] = useState(() => {
    try {
      const encoded = search.get('cart');
      if (encoded) return JSON.parse(encoded);
      const categoryId = search.get('ticketCategoryId');
      return categoryId ? { [categoryId]: Math.max(1, Number(search.get('tickets')) || 1) } : {};
    } catch { return {}; }
  });
  const [limitMessage, setLimitMessage] = useState('');
  const limitMessageSequence = useRef(0);
  const [ticketsAlreadyBooked, setTicketsAlreadyBooked] = useState(0);
  const [limitLoading, setLimitLoading] = useState(false);
  const [limitError, setLimitError] = useState('');
  const [limitRetry, setLimitRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([getEventById(eventId), getUpcomingEvents()])
      .then(([eventData, allEvents]) => {
        if (!active) return;
        setEvent(eventData);
        setRelatedEvents(allEvents);
        setCart((current) => {
          let remaining = 5;
          const capped = {};
          for (const category of eventData.ticketCategories || []) {
            const amount = Math.min(Math.max(0, Number(current[category._id]) || 0), Number(category.availableSeats) || 0, remaining);
            if (amount) capped[category._id] = amount;
            remaining -= amount;
          }
          return capped;
        });
        const queryCategory = new URLSearchParams(window.location.search).get('ticketCategoryId');
        if (queryCategory && !Object.keys(cart).length) {
          const queryTickets = Math.max(1, Number(new URLSearchParams(window.location.search).get('tickets')) || 1);
          setCart({ [queryCategory]: queryTickets });
        }
      })
      .catch((error) => {
        if (active) setPageError(error.message || 'This event could not be loaded.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [eventId]);

  useEffect(() => {
    if (!event) return undefined;
    const token = getSessionToken();
    if (!token) {
      setTicketsAlreadyBooked(0);
      setLimitLoading(false);
      setLimitError('');
      return undefined;
    }
    let active = true;
    setLimitLoading(true);
    setLimitError('');
    getConfirmedTicketCount(eventId, token)
      .then((count) => {
        if (!active) return;
        setTicketsAlreadyBooked(count);
        setCart((current) => {
          let remaining = Math.max(0, 5 - count);
          const capped = {};
          for (const category of event.ticketCategories || []) {
            const requested = Math.max(0, Number(current[category._id]) || 0);
            const accepted = Math.min(requested, Number(category.availableSeats) || 0, remaining);
            if (accepted) capped[category._id] = accepted;
            remaining -= accepted;
          }
          return capped;
        });
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) {
          window.localStorage.removeItem('seatSceneToken');
          window.localStorage.removeItem('seatSceneUser');
          const target = `${window.location.pathname}${window.location.search}`;
          window.location.assign(`/login?redirect=${encodeURIComponent(target)}`);
          return;
        }
        setLimitError('We could not verify your previous bookings. Try again before booking more tickets.');
      })
      .finally(() => { if (active) setLimitLoading(false); });
    return () => { active = false; };
  }, [eventId, event?._id, limitRetry]);

  const performer = event ? getPerformer(event) : null;

  useEffect(() => {
    if (!limitMessage) return undefined;
    const timer = window.setTimeout(() => setLimitMessage(''), 2600);
    return () => window.clearTimeout(timer);
  }, [limitMessage]);

  const changeTicketCount = (categoryId, change) => {
    const category = event?.ticketCategories?.find((item) => item._id === categoryId);
    if (!category) return;
    const currentAmount = Number(cart[categoryId]) || 0;
    const selectedTotal = Object.values(cart).reduce((sum, amount) => sum + (Number(amount) || 0), 0);
    if (change > 0 && selectedTotal + ticketsAlreadyBooked >= 5) {
      limitMessageSequence.current += 1;
      setLimitMessage({ id: limitMessageSequence.current, text: 'Maximum of 5 tickets per event.' });
      return;
    }
    if (change > 0 && currentAmount >= Number(category.availableSeats)) return;
    setCart((current) => {
      const nextAmount = Math.max(0, currentAmount + change);
      const next = { ...current };
      if (nextAmount) next[categoryId] = nextAmount;
      else delete next[categoryId];
      return next;
    });
  };

  const proceedToCheckout = () => {
    if (!event) return;
    const selectedTickets = Object.values(cart).reduce((total, amount) => total + (Number(amount) || 0), 0);
    if (!selectedTickets) return;
    const target = '/ticket_checkout?eventId=' + encodeURIComponent(event._id) + '&cart=' + encodeURIComponent(JSON.stringify(cart));
    window.location.assign(target);
  };
  const authed = Boolean(getSessionToken());
  return (
    <div className="app-shell event-detail-shell">
      <HeaderSession />
      {loading ? <main className="detail-loading"><span className="detail-loader"/><p>Loading event details…</p></main> : pageError || !event ? (
        <main className="event-detail-error"><span className="empty-icon">!</span><h1>Event unavailable</h1><p>{pageError || 'This event could not be found.'}</p><a className="button button-outline" href="/">Back to events</a></main>
      ) : (
        <>
          <section className={`event-detail-hero${posterFor(event) ? ' has-detail-poster' : ''}`} style={posterFor(event) ? { '--detail-poster': `url("${posterFor(event)}")` } : undefined}>
            {posterFor(event) && <img className="event-detail-hero-poster" src={posterFor(event)} alt="" onError={(error) => { error.currentTarget.onerror = null; error.currentTarget.src = getLocalEventPoster(event); }}/>}
            <div className="event-detail-hero-content">
              <span className="detail-hero-kicker">{event.category}</span>
              <h1>{event.name}</h1>
              <div className="detail-hero-meta"><span><CalendarIcon/>{formatDate(event.startsAt)} <i>·</i> {formatDate(event.startsAt, { hour: 'numeric', minute: '2-digit' })}</span><span><PinIcon/>{event.venue}</span></div>
            </div>
          </section>
          <main className="event-detail-layout">
            <div className="event-detail-main-column">
              <section className="event-info-card">
                <div className="event-detail-tabs" role="tablist" aria-label="Event information">
                  <button type="button" role="tab" aria-selected={activeTab === 'about'} className={activeTab === 'about' ? 'active' : ''} onClick={() => setActiveTab('about')}>About the Event</button>
                  <button type="button" role="tab" aria-selected={activeTab === 'artist'} className={activeTab === 'artist' ? 'active' : ''} onClick={() => setActiveTab('artist')}>Artist</button>
                </div>
                <div className="event-info-content" role="tabpanel">
                  {activeTab === 'about' ? <>
                    <h2>About the Event</h2>
                    <p className="event-description">{displayDescription(event.description) || 'More information about this event will be available soon.'}</p>
                    <div className="event-facts"><span><strong>Category</strong>{event.category}</span><span><strong>Doors / start</strong>{formatDate(event.startsAt, { hour: 'numeric', minute: '2-digit' })}</span><span><strong>Ticket categories</strong>{event.ticketCategories.length} options</span></div>
                  </> : performer ? <div className="artist-feature">
                    <div className="artist-feature-image">{posterFor(event) ? <img src={posterFor(event)} alt={`${performer.name} event artwork`} onError={(error) => { error.currentTarget.onerror = null; error.currentTarget.src = getLocalEventPoster(event); }}/> : <span>{performer.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('')}</span>}</div>
                    <div className="artist-feature-copy"><p className="artist-eyebrow">FEATURED ARTIST / PERFORMER</p><h2>{performer.name}</h2><p className="artist-role">{performer.role}</p><p>{performer.description}</p>{performer.members && <div className="artist-member-list">{performer.members.map((member) => <span key={member}>{member}</span>)}</div>}{performer.source && <a className="artist-source" href={performer.source} target="_blank" rel="noreferrer">Official / reference profile ↗</a>}</div>
                  </div> : <div className="artist-empty"><h2>Artist &amp; performer details</h2><p>Artist or cast details are not included in this event listing yet.</p></div>}
                </div>
              </section>
              <RelatedEvents events={relatedEvents} currentEvent={event}/>
            </div>
            <div className="event-detail-side-column">
              <section className="event-facts-card"><h2>Event Details</h2><div className="event-fact-row"><CalendarIcon/><div><strong>{formatDate(event.startsAt)}</strong><span>{formatDate(event.startsAt, { hour: 'numeric', minute: '2-digit' })}</span></div></div><div className="event-fact-row"><PinIcon/><div><strong>{event.venue}</strong><span>{event.category}</span></div></div><div className="event-fact-row"><span className="inventory-icon" aria-hidden="true">♙</span><div><strong>{event.ticketCategories.reduce((total, category) => total + Number(category.availableSeats || 0), 0).toLocaleString('en-IN')} tickets available</strong><span>Choose a category to see its live availability</span></div></div></section>
              <BookingCard event={event} cart={cart} changeTicketCount={changeTicketCount} onProceed={proceedToCheckout} authenticated={authed} limitLoading={limitLoading} limitError={limitError} limitMessage={limitMessage} onRetryLimit={() => setLimitRetry((attempt) => attempt + 1)}/>
            </div>
          </main>
        </>
      )}
      <SiteFooter isAuthenticated={authed}/>
    </div>
  );
}
