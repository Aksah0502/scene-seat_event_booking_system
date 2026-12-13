import { useEffect, useState } from 'react';
import { ArrowIcon, CalendarIcon, PinIcon } from './Icons.jsx';
import { getEventPoster, getLocalEventPoster } from '../utils/eventPoster.js';

const formatDate = (dateValue) => new Intl.DateTimeFormat('en-IN', {
  weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
}).format(new Date(dateValue));

const formatTime = (dateValue) => new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric', minute: '2-digit',
}).format(new Date(dateValue));

export default function EventCarousel({ events, loading }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const slides = events.slice(0, 8);
  const current = slides[activeIndex];

  useEffect(() => setActiveIndex(0), [slides.length]);
  useEffect(() => {
    if (slides.length < 2 || paused) return undefined;
    const timer = window.setInterval(() => setActiveIndex((index) => (index + 1) % slides.length), 5200);
    return () => window.clearInterval(timer);
  }, [slides.length, paused]);

  const step = (direction) => setActiveIndex((index) => (index + direction + slides.length) % slides.length);

  return (
    <section className={`hero${current ? ' hero-has-poster' : ''}`} style={current ? { '--hero-poster': `url("${getEventPoster(current)}")` } : undefined} id="featured" aria-label="Featured upcoming events" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {current && <img className="hero-poster" src={getEventPoster(current)} alt="" onError={(error) => { error.currentTarget.onerror = null; error.currentTarget.src = getLocalEventPoster(current); }}/>}
      <div className="hero-shade" />
      <div className="hero-content" aria-live="polite">
        {loading ? (
          <div className="hero-loading"><span className="eyebrow-pill">UPCOMING EVENTS</span><span className="skeleton-line skeleton-title"/><span className="skeleton-line"/><span className="skeleton-line skeleton-short"/></div>
        ) : current ? (
          <>
            <span className="eyebrow-pill">FEATURED EVENT</span>
            <h1>{current.name}</h1>
            <div className="hero-meta"><span><CalendarIcon />{formatDate(current.startsAt)} <i>·</i> {formatTime(current.startsAt)}</span><span><PinIcon />{current.venue}</span></div>
            <a className="button button-gold" href={`/events/${current._id}`}>Book now <ArrowIcon /></a>
          </>
        ) : (
          <>
            <span className="eyebrow-pill">LIVE EXPERIENCES, CLOSE TO YOU</span>
            <h1>Make room for<br/><em>something unforgettable.</em></h1>
            <p className="hero-copy">The best nights start with a plan. Find your next live experience with Seat &amp; Scene.</p>
            <a className="button button-gold" href="#events">Explore events <ArrowIcon /></a>
          </>
        )}
      </div>
      {slides.length > 1 && !loading && (
        <>
          <button className="carousel-arrow carousel-previous" onClick={() => step(-1)} aria-label="Previous featured event"><ArrowIcon direction="left" /></button>
          <button className="carousel-arrow carousel-next" onClick={() => step(1)} aria-label="Next featured event"><ArrowIcon /></button>
          <div className="carousel-dots" role="tablist" aria-label="Choose featured event">
            {slides.map((event, index) => <button key={event._id} role="tab" aria-selected={index === activeIndex} aria-label={`Show ${event.name}`} className={index === activeIndex ? 'active' : ''} onClick={() => setActiveIndex(index)} />)}
          </div>
        </>
      )}
    </section>
  );
}
