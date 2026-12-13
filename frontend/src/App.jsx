import { useCallback, useEffect, useMemo, useState } from 'react';
import Brand from './components/Brand.jsx';
import CategoryRail from './components/CategoryRail.jsx';
import EventCarousel from './components/EventCarousel.jsx';
import EventGrid from './components/EventGrid.jsx';
import { getUpcomingEvents } from './services/eventService.js';
import AuthPage from './pages/AuthPage.jsx';
import EventBookingPage from './pages/EventBookingPage.jsx';
import ExploreEventsPage from './pages/ExploreEventsPage.jsx';
import TicketCheckoutPage from './pages/TicketCheckoutPage.jsx';
import MyBookingsPage from './pages/MyBookingsPage.jsx';
import EventRequestPage from './pages/EventRequestPage.jsx';
import { SiteHeader, SiteFooter } from './components/SiteChrome.jsx';

const TOKEN_KEY = 'seatSceneToken';

function getToken() {
  try { return window.localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

function getUser() {
  try { return JSON.parse(window.localStorage.getItem('seatSceneUser') || 'null'); } catch { return null; }
}

function signOut() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem('seatSceneUser');
  window.dispatchEvent(new Event('seat-scene:auth-changed'));
  window.location.assign('/');
}

function HomePage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sessionToken, setSessionToken] = useState(getToken);
  const [sessionUser, setSessionUser] = useState(getUser);
  const [selectedCategory, setSelectedCategory] = useState('');

  const loadEvents = useCallback(async () => {
    const token = getToken();
    setError('');
    setLoading(true);
    try {
      const upcoming = await getUpcomingEvents(token);
      setEvents(upcoming);
    } catch (requestError) {
      setEvents([]);
      if (requestError.status === 401 && token) {
        try {
          window.localStorage.removeItem(TOKEN_KEY);
          window.localStorage.removeItem('seatSceneUser');
        } catch { /* storage may be unavailable */ }
        setSessionToken(null);
        setSessionUser(null);
      }
      setError(requestError.status === 401 || requestError.status === 403
        ? 'The current event listing API requires a sign-in token. Guest browsing needs a public read-only listing endpoint.'
        : requestError.message || 'Please try again in a moment.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
    const refreshSession = () => {
      setSessionToken(getToken());
      setSessionUser(getUser());
      loadEvents();
    };
    window.addEventListener('storage', refreshSession);
    window.addEventListener('seat-scene:auth-changed', refreshSession);
    return () => {
      window.removeEventListener('storage', refreshSession);
      window.removeEventListener('seat-scene:auth-changed', refreshSession);
    };
  }, [loadEvents]);

  const categories = useMemo(() => {
    const counts = new Map();
    events.forEach((event) => counts.set(event.category, (counts.get(event.category) || 0) + 1));
    return [...counts.entries()].map(([name, count]) => ({ name, count }));
  }, [events]);

  const selectCategory = (category) => {
    setSelectedCategory(category);
    window.requestAnimationFrame(() => document.getElementById('events')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <div className="app-shell">
      <SiteHeader isAuthenticated={Boolean(sessionToken)} user={sessionUser}/>
      <main className="page-main">
        <EventCarousel events={events} loading={loading} isAuthenticated={Boolean(sessionToken)}/>
        <CategoryRail categories={categories} onSelectCategory={selectCategory}/>
        <EventGrid events={events} loading={loading} authRequired={false} error={error} onRetry={loadEvents} selectedCategory={selectedCategory} onClearCategory={() => setSelectedCategory('')}/>
      </main>
      <SiteFooter isAuthenticated={Boolean(sessionToken)}/>
    </div>
  );
}

export default function App() {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  if (path === '/login' || path === '/register' || path === '/signup') {
    return <AuthPage mode={path === '/login' ? 'login' : 'register'} />;
  }
  if (path === '/explore') return <ExploreEventsPage />;
  if (path === '/event-requests') return getToken() ? <EventRequestPage /> : <AuthPage mode="login" redirectTo="/event-requests"/>;
  if (path === '/ticket_checkout') {
    const eventId = new URLSearchParams(window.location.search).get('eventId');
    return eventId ? <TicketCheckoutPage eventId={eventId}/> : <main className="event-detail-error"><h1>Checkout unavailable</h1><p>Return to an event and choose tickets to continue.</p><a href="/explore" className="button button-outline">Explore events</a></main>;
  }
  if (path === '/my-bookings') return getToken() ? <MyBookingsPage /> : <AuthPage mode="login" redirectTo="/my-bookings"/>;
  const eventRoute = path.match(/^\/events\/([^/]+)$/);
  if (eventRoute) return <EventBookingPage eventId={decodeURIComponent(eventRoute[1])}/>;
  if (path === '/my-account') {
    const user = getUser();
    if (!getToken()) return <AuthPage mode="login" redirectTo="/my-account" />;
    return <main className="account-page"><section className="account-page-card"><Brand/><p className="account-eyebrow">YOUR SEAT &amp; SCENE ACCOUNT</p><h1>My account</h1><p>Signed in as <strong>{user?.fullName || user?.name || 'Seat & Scene member'}</strong></p><p>{user?.email || ''}</p><a className="account-back-link" href="/">Back to events</a><button className="account-signout" type="button" onClick={signOut}>Sign out</button></section></main>;
  }
  return <HomePage />;
}
