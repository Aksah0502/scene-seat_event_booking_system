import EventCard from './EventCard.jsx';

export default function EventGrid({ events, loading, error, onRetry, selectedCategory, onClearCategory }) {
  const visibleEvents = selectedCategory ? events.filter((event) => event.category === selectedCategory) : events.slice(0, 10);
  return (
    <section className="events-section" id="events" aria-labelledby="events-title">
      <div className="section-heading events-heading">
        <div>
          <h2 id="events-title">{selectedCategory || 'Upcoming events'}</h2>
          <p>{selectedCategory ? `${visibleEvents.length} events in this category` : 'Plans worth looking forward to.'}</p>
        </div>
        {selectedCategory
          ? <button className="text-link category-reset" type="button" onClick={onClearCategory}>View all events <span aria-hidden="true">→</span></button>
          : <a className="text-link" href="#events">Explore all <span aria-hidden="true">→</span></a>}
      </div>
      {loading ? (
        <div className="event-grid" aria-label="Loading events">{Array.from({ length: 5 }, (_, index) => <div className="event-skeleton" key={index}><div/><span/><span/></div>)}</div>
      ) : error ? (
        <div className="empty-panel"><span className="empty-icon">!</span><h3>Events couldn’t load</h3><p>{error}</p><button className="button button-outline" onClick={onRetry}>Try again</button></div>
      ) : visibleEvents.length ? (
        <div className="event-grid">{visibleEvents.map((event, index) => <EventCard event={event} index={index} key={event._id}/>)}</div>
      ) : (
        <div className="empty-panel"><span className="empty-icon">✦</span><h3>{selectedCategory ? 'No events in this category' : 'No upcoming events yet'}</h3><p>{selectedCategory ? 'Choose another category or view all events.' : 'Check back soon for new experiences.'}</p></div>
      )}
    </section>
  );
}
