import { CalendarIcon, PinIcon } from './Icons.jsx';
import { getEventPoster, getLocalEventPoster } from '../utils/eventPoster.js';

const formatDate = (dateValue) => new Intl.DateTimeFormat('en-IN', {
  weekday: 'short', day: '2-digit', month: 'short',
}).format(new Date(dateValue));

function lowestPrice(event) {
  const prices = (event.ticketCategories || []).map((tier) => tier.price).filter(Number.isFinite);
  return prices.length ? Math.min(...prices) : null;
}

export default function EventCard({ event, index }) {
  const price = lowestPrice(event);
  const available = (event.ticketCategories || []).reduce((total, tier) => total + (Number(tier.availableSeats) || 0), 0);
  const ticketSalesOpenLater = (event.ticketCategories || []).length > 0 && event.ticketCategories.every((tier) => tier.saleStartsAt && new Date(tier.saleStartsAt) > new Date());
  return (
    <article className="event-card" style={{ '--card-index': index }}>
      <a className="event-card-overlay" href={`/events/${event._id}`} aria-label={`Open ${event.name}`}/>
      <div className={`event-art event-art-${index % 5}${ticketSalesOpenLater ? ' event-art-pre-sale' : ''}`}>
        <img src={getEventPoster(event)} alt={`${event.name} event artwork`} loading="lazy" onError={(error) => { error.currentTarget.onerror = null; error.currentTarget.src = getLocalEventPoster(event); }}/>
        {ticketSalesOpenLater && <span className="event-upcoming-tag">Upcoming</span>}
        <span className="event-category-tag">{event.category}</span>
        <span className="event-date-tag"><CalendarIcon />{formatDate(event.startsAt)}</span>
      </div>
      <div className="event-card-body">
        <div className="event-title-row"><h3>{event.name}</h3><span className="event-price">{price === null ? 'Price unavailable' : `₹${price.toLocaleString('en-IN')}+`}</span></div>
        <p className="event-location"><PinIcon/>{event.venue}</p>
        <div className="event-card-foot"><span>{available > 0 ? `${available.toLocaleString('en-IN')} seats available` : 'Sold out'}</span><a href={`/events/${event._id}`} className="event-explore-link" aria-label={`Explore ${event.name}`}>Explore <span aria-hidden="true">↗</span></a></div>
      </div>
    </article>
  );
}
