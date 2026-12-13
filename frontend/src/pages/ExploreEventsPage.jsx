import { useCallback, useEffect, useState } from 'react';
import { SiteFooter, SiteHeader } from '../components/SiteChrome.jsx';
import EventCard from '../components/EventCard.jsx';
import { getUpcomingEvents } from '../services/eventService.js';

const categories = [
  { name: 'Music & Concerts', description: 'Live performances, artists and music experiences.' },
  { name: 'Adventure & Fun', description: 'Outdoor activities and experiences to remember.' },
  { name: 'Theatre Events', description: 'Powerful stories, live performances and stage productions.' },
  { name: 'Art & Exhibitions', description: 'Discover art, culture and creative exhibitions.' },
  { name: 'Stand-up Comedy', description: 'Stand-up, improv and comedy shows.' },
  { name: 'Amusement Parks', description: 'Rides, attractions and full-day adventures.' },
  { name: 'Kids & Family', description: 'Experiences to enjoy together.' },
  { name: 'Outdoor & Festivals', description: 'Open-air events, cultural festivals and community celebrations.' },
];

function readSession() {
  try {
    return {
      token: window.localStorage.getItem('seatSceneToken'),
      user: JSON.parse(window.localStorage.getItem('seatSceneUser') || 'null'),
    };
  } catch { return { token: null, user: null }; }
}

function categoryId(category) {
  return 'explore-' + category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export default function ExploreEventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [session, setSession] = useState(readSession);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setEvents(await getUpcomingEvents(session.token));
    } catch (requestError) {
      setError(requestError.message || 'Events could not be loaded.');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [session.token]);

  useEffect(() => { loadEvents(); }, [loadEvents]);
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
    if (!window.location.hash) return;
    document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView({ block: 'start' });
  }, [events]);

  return (
    <div className="app-shell explore-page-shell">
      <SiteHeader isAuthenticated={Boolean(session.token)} user={session.user}/>
      <main className="explore-page-main">
        <div className="explore-page-intro"><p>FIND YOUR NEXT EXPERIENCE</p><h1>Explore Events</h1><span>Browse every category and find something worth looking forward to.</span></div>
        {error && <div className="explore-error" role="alert"><p>{error}</p><button type="button" onClick={loadEvents}>Try again</button></div>}
        {categories.map((category) => {
          const categoryEvents = events.filter((event) => event.category === category.name);
          return (
            <section className="explore-category-section" id={categoryId(category.name)} key={category.name} aria-labelledby={categoryId(category.name) + '-title'}>
              <div className="explore-category-heading"><div><h2 id={categoryId(category.name) + '-title'}>{category.name}</h2><p>{category.description}</p></div><a href={'#' + categoryId(category.name) + '-events'} aria-label={'See all ' + category.name + ' events'}>See All <span aria-hidden="true">→</span></a></div>
              {loading ? <div className="event-grid" aria-label={'Loading ' + category.name}>{Array.from({ length: 5 }, (_, index) => <div className="event-skeleton" key={index}><div/><span/><span/></div>)}</div>
                : categoryEvents.length ? <div className="event-grid" id={categoryId(category.name) + '-events'}>{categoryEvents.map((event, index) => <EventCard key={event._id} event={event} index={index}/>)}</div>
                  : <p className="explore-category-empty">No events in this category right now.</p>}
            </section>
          );
        })}
      </main>
      <SiteFooter isAuthenticated={Boolean(session.token)}/>
    </div>
  );
}
