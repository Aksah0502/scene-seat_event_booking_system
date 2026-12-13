import { useMemo, useRef, useState } from 'react';
import Brand from '../components/Brand.jsx';
import { SiteFooter, SiteHeader } from '../components/SiteChrome.jsx';
import { submitEventRequest } from '../services/eventRequestService.js';

const CATEGORIES = ['Music & Concerts', 'Adventure & Fun', 'Theatre Events', 'Art & Exhibitions', 'Stand-up Comedy', 'Amusement Parks', 'Kids & Family', 'Outdoor & Festivals'];
const LANGUAGES = ['English', 'Hindi', 'Bengali', 'Tamil', 'Telugu', 'Marathi', 'Kannada', 'Malayalam', 'Other'];
const AGE_RESTRICTIONS = ['All ages', '13+', '16+', '18+'];
const steps = ['Event Information', 'Date, Time & Venue', 'Media & Tickets', 'Preview & Submit'];

function readSession() {
  try {
    return {
      token: window.localStorage.getItem('seatSceneToken'),
      user: JSON.parse(window.localStorage.getItem('seatSceneUser') || 'null'),
    };
  } catch { return { token: null, user: null }; }
}

function Icon({ children }) { return <span className="request-icon" aria-hidden="true">{children}</span>; }

function Progress({ current }) {
  return <nav className="request-progress" aria-label="Event request steps">{steps.map((step, index) => {
    const number = index + 1;
    const done = number < current;
    return <div className={`request-step${number === current ? ' current' : ''}${done ? ' done' : ''}`} key={step}>
      <span className="request-step-number">{done ? '✓' : number}</span><span>{step}</span>{number < steps.length && <i aria-hidden="true"/>}
    </div>;
  })}</nav>;
}

function OrganizerAside() {
  return <aside className="organizer-aside">
    <div className="organizer-aside-hero"><p>Bring Your Event to a <em>Bigger Audience</em></p><span/></div>
    <div className="organizer-benefits">
      <div><b>◎</b><span><strong>Reach More People</strong><small>Get discovered by a large, active audience.</small></span></div>
      <div><b>♧</b><span><strong>Sell Tickets Online</strong><small>Secure and hassle-free bookings.</small></span></div>
      <div><b>⌁</b><span><strong>Timely Settlements</strong><small>Receive your event earnings safely.</small></span></div>
      <div><b>✓</b><span><strong>Verified Platform</strong><small>A trusted and organized ticketing experience.</small></span></div>
    </div>
  </aside>;
}

function Field({ label, required, children, className = '', asGroup = false }) {
  const content = <><span>{label}{required && <b aria-hidden="true"> *</b>}</span>{children}</>;
  return asGroup
    ? <div className={`request-field ${className}`} role="group" aria-label={`${label}${required ? ', required' : ''}`}>{content}</div>
    : <label className={`request-field ${className}`}>{content}</label>;
}

function FileDrop({ title, note, accept, files, onChange, multiple = false, required = false }) {
  const inputRef = useRef(null);
  const openPicker = () => inputRef.current?.click();
  const acceptFiles = (list) => onChange(Array.from(list || []));
  return <div className="request-file-drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); acceptFiles(event.dataTransfer.files); }}>
    <span className="request-file-symbol">⇧</span><strong>{title}{required && <b> *</b>}</strong><small>{note}</small>
    <button className="request-file-button" type="button" onClick={openPicker}>Choose {multiple ? 'Files' : 'File'}</button>
    <input ref={inputRef} type="file" accept={accept} multiple={multiple} tabIndex={-1} aria-label={title} aria-required={required} onChange={(event) => { acceptFiles(event.target.files); event.target.value = ''; }}/>
    {files?.length > 0 && <span className="request-file-names" aria-live="polite">{files.map((file) => file.name).join(', ')}</span>}
  </div>;
}

function formatDate(value) {
  if (!value) return '—';
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function EventRequestPage() {
  const session = useMemo(readSession, []);
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(null);
  const [artistInput, setArtistInput] = useState('');
  const [values, setValues] = useState({
    proposedEventName: '', category: '', artists: [], description: '', language: '', ageRestriction: '', phone: session.user?.phone || '',
    startsAtDate: '', endsAtDate: '', startTime: '', endTime: '', venueName: '', city: '', fullAddress: '',
    ticketCategories: [{ name: '', price: '', quantity: '', maxPerBooking: '', saleStartsAt: '', saleEndsAt: '' }],
    poster: null, banner: null, additionalImages: [], verificationDocuments: [],
  });

  const update = (field, value) => setValues((current) => ({ ...current, [field]: value }));
  const updateFiles = (field, selected, maxCount) => {
    const allowedExtensions = field === 'verificationDocuments' ? ['pdf', 'jpg', 'jpeg', 'png'] : ['jpg', 'jpeg', 'png', 'webp'];
    if (selected.some((file) => !allowedExtensions.includes(file.name.split('.').pop().toLowerCase()))) {
      setError(`Choose a supported file type: ${allowedExtensions.join(', ').toUpperCase()}.`);
      return;
    }
    if (selected.some((file) => file.size > 10 * 1024 * 1024)) {
      setError('Each uploaded file must be 10 MB or smaller.');
      return;
    }
    if (selected.length > maxCount) {
      setError(`Choose no more than ${maxCount} file${maxCount === 1 ? '' : 's'} here.`);
      return;
    }
    setError('');
    update(field, field === 'poster' || field === 'banner' ? selected[0] || null : selected);
  };
  const updateTicket = (index, field, value) => setValues((current) => ({
    ...current,
    ticketCategories: current.ticketCategories.map((ticket, ticketIndex) => ticketIndex === index ? { ...ticket, [field]: value } : ticket),
  }));
  const addArtist = () => {
    const name = artistInput.trim();
    if (name && !values.artists.some((artist) => artist.toLowerCase() === name.toLowerCase())) update('artists', [...values.artists, name]);
    setArtistInput('');
  };
  const totalCapacity = values.ticketCategories.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  const validateStep = (event) => {
    const form = event.currentTarget;
    if (!form.reportValidity()) return false;
    if (step === 1 && !values.verificationDocuments.length) {
      setError('Upload at least one verification document to continue.');
      return false;
    }
    if (step === 1 && values.artists.length === 0) {
      setError('Add at least one artist or performer to continue.');
      return false;
    }
    if (step === 2 && values.endsAtDate < values.startsAtDate) {
      setError('The event end date must be the same as or after its start date.');
      return false;
    }
    if (step === 2 && values.endsAtDate === values.startsAtDate && values.endTime <= values.startTime) {
      setError('The end time must be later than the start time for a single-day event.');
      return false;
    }
    if (step === 3) {
      if (!values.poster) { setError('Upload an event poster to continue.'); return false; }
      if (!values.ticketCategories.length || values.ticketCategories.some((ticket) => !ticket.name.trim() || ticket.price === '' || Number(ticket.quantity) < 1 || Number(ticket.maxPerBooking) < 1)) {
        setError('Complete every required field for each ticket category.');
        return false;
      }
      if (values.ticketCategories.some((ticket) => Number(ticket.maxPerBooking) > Number(ticket.quantity))) {
        setError('Maximum tickets per booking cannot exceed the category quantity.');
        return false;
      }
      const categoryNames = values.ticketCategories.map((ticket) => ticket.name.trim().toLowerCase());
      if (new Set(categoryNames).size !== categoryNames.length) { setError('Ticket category names must be unique.'); return false; }
    }
    setError('');
    return true;
  };

  const next = (event) => {
    event.preventDefault();
    if (validateStep(event)) setStep((current) => Math.min(current + 1, 4));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!session.token) {
      window.location.assign('/login?redirect=%2Fevent-requests');
      return;
    }
    setBusy(true);
    setError('');
    const formData = new FormData();
    const startDateTime = new Date(`${values.startsAtDate}T${values.startTime}`).toISOString();
    const endDateTime = new Date(`${values.endsAtDate}T${values.endTime}`).toISOString();
    const user = session.user || {};
    const payload = {
      agencyName: '',
      contactName: user.fullName || user.name || user.email?.split('@')[0] || '',
      email: user.email || '',
      phone: values.phone,
      proposedEventName: values.proposedEventName,
      category: values.category,
      artists: JSON.stringify(values.artists),
      description: values.description,
      language: values.language,
      ageRestriction: values.ageRestriction,
      startsAt: startDateTime,
      endsAt: endDateTime,
      startTime: values.startTime,
      endTime: values.endTime,
      venueName: values.venueName,
      city: values.city,
      fullAddress: values.fullAddress,
      expectedCapacity: String(totalCapacity),
      message: values.description,
      ticketCategories: JSON.stringify(values.ticketCategories.map((ticket) => ({
        ...ticket,
        saleStartsAt: ticket.saleStartsAt ? new Date(`${ticket.saleStartsAt}T00:00:00`).toISOString() : null,
        saleEndsAt: ticket.saleEndsAt ? new Date(`${ticket.saleEndsAt}T00:00:00`).toISOString() : null,
      }))),
    };
    Object.entries(payload).forEach(([key, value]) => formData.append(key, value));
    formData.append('poster', values.poster);
    if (values.banner) formData.append('banner', values.banner);
    values.additionalImages.forEach((file) => formData.append('additionalImages', file));
    values.verificationDocuments.forEach((file) => formData.append('verificationDocuments', file));
    try {
      const result = await submitEventRequest({ token: session.token, formData });
      setSubmitted(result);
    } catch (requestError) {
      if (requestError.status === 401) {
        window.localStorage.removeItem('seatSceneToken');
        window.localStorage.removeItem('seatSceneUser');
        window.location.assign('/login?redirect=%2Fevent-requests');
        return;
      }
      const details = requestError.details?.map((item) => item.msg || item).join(' ');
      setError(details || requestError.message || 'Your request could not be submitted. Please try again.');
    } finally { setBusy(false); }
  };

  return <div className="app-shell event-request-shell">
    <SiteHeader isAuthenticated user={session.user}/>
    <div className="organizer-banner"><a href="/" className="organizer-back">← <span>Back</span></a><div className="organizer-banner-copy"><span className="organizer-ticket-mark">♧</span><div><h1>List Your Show</h1><p>Get your event listed on Seat &amp; Scene and reach thousands of event-goers.</p></div></div></div>
    <main className="event-request-layout">
      <OrganizerAside/>
      <section className="event-request-main" aria-label="Event request form">
        <Progress current={step}/>
        {submitted ? <section className="request-success" role="status">
          <span className="request-success-check">✓</span><p className="request-eyebrow">REQUEST SENT TO OUR TEAM</p><h2>Your event is in review</h2>
          <p>We’ve received your event details and sent them to the Seat &amp; Scene admin team for review. You’ll be contacted using the account details below.</p>
          <div className="request-reference"><span>Request ID</span><strong>{submitted.requestId}</strong><span>Status</span><strong>Pending review</strong></div>
          <a href="/" className="request-primary-link">Return to Seat &amp; Scene</a>
        </section> : <form className="request-card" onSubmit={step === 4 ? submit : next}>
          {step === 1 && <>
            <header className="request-card-heading"><Icon>▤</Icon><div><h2>Event Information</h2><p>Enter the basic details about your event.</p></div></header>
            <div className="request-fields-grid">
              <Field label="Event Name" required><input required minLength="2" maxLength="150" value={values.proposedEventName} onChange={(event) => update('proposedEventName', event.target.value)} placeholder="Enter your event name"/></Field>
              <Field label="Event Category" required><select required value={values.category} onChange={(event) => update('category', event.target.value)}><option value="">Select a category</option>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></Field>
              <Field label="Artist / Performer(s)" required className="request-field-wide"><div className="request-chip-input">{values.artists.map((artist) => <span className="request-chip" key={artist}>{artist}<button type="button" onClick={() => update('artists', values.artists.filter((item) => item !== artist))} aria-label={`Remove ${artist}`}>×</button></span>)}<input value={artistInput} onChange={(event) => setArtistInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addArtist(); } }} onBlur={addArtist} placeholder="Type a name and press Enter"/></div><small>Add each artist or performer separately.</small></Field>
              <Field label="Event Description" required className="request-field-wide"><textarea required minLength="10" maxLength="500" rows="3" value={values.description} onChange={(event) => update('description', event.target.value)} placeholder="Write a short description about your event"/><small className="request-char-count">{values.description.length} / 500</small></Field>
              <Field label="Event Language"><select value={values.language} onChange={(event) => update('language', event.target.value)}><option value="">Select language</option>{LANGUAGES.map((language) => <option key={language}>{language}</option>)}</select></Field>
              <Field label="Age Restriction"><select value={values.ageRestriction} onChange={(event) => update('ageRestriction', event.target.value)}><option value="">Select age restriction</option>{AGE_RESTRICTIONS.map((age) => <option key={age}>{age}</option>)}</select></Field>
              <Field label="Contact Phone" required><input required type="tel" pattern="[+]?[0-9 .()-]{7,20}" value={values.phone} onChange={(event) => update('phone', event.target.value)} placeholder="Phone number for admin follow-up"/></Field>
              <Field label="Verification Documents" required className="request-field-wide" asGroup><FileDrop title="Upload Documents" note="PDF, JPG, PNG (up to 5 files, max 10 MB each)" accept=".pdf,.jpg,.jpeg,.png" multiple required files={values.verificationDocuments} onChange={(files) => updateFiles('verificationDocuments', files, 5)}/><small>Signed event agreement, venue permission, authorization letter or other relevant documents.</small></Field>
            </div>
            <div className="request-actions request-actions-end"><button className="request-primary" type="submit">Continue to Date, Time &amp; Venue <span>→</span></button></div>
          </>}
          {step === 2 && <>
            <header className="request-card-heading"><Icon>▦</Icon><div><h2>Date, Time &amp; Venue</h2><p>Add the event schedule and venue details.</p></div></header>
            <div className="request-subsection"><h3>▦ &nbsp; Event Schedule</h3><div className="request-fields-grid">
              <Field label="Event Start Date" required><input required type="date" value={values.startsAtDate} onChange={(event) => update('startsAtDate', event.target.value)}/></Field>
              <Field label="Event End Date" required><input required type="date" min={values.startsAtDate || undefined} value={values.endsAtDate} onChange={(event) => update('endsAtDate', event.target.value)}/></Field>
              <Field label="Start Time" required><input required type="time" value={values.startTime} onChange={(event) => update('startTime', event.target.value)}/></Field>
              <Field label="End Time" required><input required type="time" value={values.endTime} onChange={(event) => update('endTime', event.target.value)}/></Field>
            </div><p className="request-hint">For single-day events, use the same start and end date.</p></div>
            <div className="request-subsection"><h3>⌖ &nbsp; Venue Details</h3><div className="request-fields-grid">
              <Field label="Venue Name" required><input required minLength="2" maxLength="200" value={values.venueName} onChange={(event) => update('venueName', event.target.value)} placeholder="Venue or location name"/></Field>
              <Field label="City" required><input required value={values.city} onChange={(event) => update('city', event.target.value)} placeholder="City"/></Field>
              <Field label="Full Address" required className="request-field-wide"><textarea required rows="2" value={values.fullAddress} onChange={(event) => update('fullAddress', event.target.value)} placeholder="Street, area, city and postal code"/></Field>
            </div></div>
            <div className="request-actions"><button className="request-secondary" type="button" onClick={() => { setError(''); setStep(1); }}>← Previous: Event Information</button><button className="request-primary" type="submit">Continue to Media &amp; Tickets <span>→</span></button></div>
          </>}
          {step === 3 && <>
            <header className="request-card-heading"><Icon>▧</Icon><div><h2>Media &amp; Tickets</h2><p>Upload event media and set ticket categories, pricing and capacity.</p></div></header>
            <div className="request-subsection"><h3>▧ &nbsp; Event Media</h3><div className="request-upload-grid">
              <Field label="Event Poster" required asGroup><FileDrop title="Upload Event Poster" note="JPG, PNG, WebP (max 10 MB)" accept="image/jpeg,image/png,image/webp" required files={values.poster ? [values.poster] : []} onChange={(files) => updateFiles('poster', files, 1)}/></Field>
              <Field label="Event Banner" asGroup><FileDrop title="Upload Banner" note="JPG, PNG, WebP (max 10 MB)" accept="image/jpeg,image/png,image/webp" files={values.banner ? [values.banner] : []} onChange={(files) => updateFiles('banner', files, 1)}/></Field>
              <Field label="Additional Images" asGroup><FileDrop title="Additional Images" note="Up to 5 images, max 10 MB each" accept="image/jpeg,image/png,image/webp" multiple files={values.additionalImages} onChange={(files) => updateFiles('additionalImages', files, 5)}/></Field>
            </div></div>
            <div className="request-subsection ticket-config-section"><div className="request-ticket-heading"><div><h3>♢ &nbsp; Ticket Configuration</h3><p>Set ticket categories, prices and available quantities.</p></div><button className="request-add-ticket" type="button" onClick={() => update('ticketCategories', [...values.ticketCategories, { name: '', price: '', quantity: '', maxPerBooking: '', saleStartsAt: '', saleEndsAt: '' }])}>＋ Add Ticket Category</button></div>
              <div className="request-ticket-rows">{values.ticketCategories.map((ticket, index) => <div className="request-ticket-row" key={`ticket-${index}`}>
                <Field label={`Category ${index + 1}`} required><input required maxLength="50" value={ticket.name} onChange={(event) => updateTicket(index, 'name', event.target.value)} placeholder="e.g. General"/></Field>
                <Field label="Price (₹)" required><input required type="number" min="0" step="0.01" value={ticket.price} onChange={(event) => updateTicket(index, 'price', event.target.value)} placeholder="0"/></Field>
                <Field label="Total Quantity" required><input required type="number" min="1" step="1" value={ticket.quantity} onChange={(event) => updateTicket(index, 'quantity', event.target.value)} placeholder="Seats"/></Field>
                <Field label="Max per Booking" required><input required type="number" min="1" max={ticket.quantity || undefined} step="1" value={ticket.maxPerBooking} onChange={(event) => updateTicket(index, 'maxPerBooking', event.target.value)} placeholder="1"/></Field>
                <Field label="Sale Start Date"><input type="date" value={ticket.saleStartsAt} onChange={(event) => updateTicket(index, 'saleStartsAt', event.target.value)}/></Field>
                <Field label="Sale End Date"><input type="date" min={ticket.saleStartsAt || undefined} value={ticket.saleEndsAt} onChange={(event) => updateTicket(index, 'saleEndsAt', event.target.value)}/></Field>
                {values.ticketCategories.length > 1 && <button className="request-remove-ticket" type="button" onClick={() => update('ticketCategories', values.ticketCategories.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove category ${index + 1}`}>×</button>}
              </div>)}</div>
              <div className="request-capacity-summary"><span>Total event capacity</span><strong>{totalCapacity.toLocaleString('en-IN')}</strong></div>
            </div>
            <div className="request-actions"><button className="request-secondary" type="button" onClick={() => { setError(''); setStep(2); }}>← Previous: Date, Time &amp; Venue</button><button className="request-primary" type="submit">Continue to Preview &amp; Submit <span>→</span></button></div>
          </>}
          {step === 4 && <>
            <header className="request-card-heading"><Icon>▤</Icon><div><h2>Preview &amp; Submit</h2><p>Review your event request before sending it to our team.</p></div></header>
            <div className="request-preview-scroll">
              <section className="request-preview-section"><h3>Event Information</h3><div className="request-preview-grid">
                <Preview label="Event name" value={values.proposedEventName}/><Preview label="Category" value={values.category}/><Preview label="Artists / performers" value={values.artists.join(', ') || 'Not specified'}/><Preview label="Language" value={values.language || 'Not specified'}/><Preview label="Age restriction" value={values.ageRestriction || 'Not specified'}/><Preview label="Contact" value={`${session.user?.fullName || session.user?.name || ''} · ${session.user?.email || ''} · ${values.phone}`}/><Preview label="Description" value={values.description} wide/>
              </div><div className="request-file-summary"><strong>Verification documents</strong><span>{values.verificationDocuments.map((file) => file.name).join(', ')}</span></div></section>
              <section className="request-preview-section"><h3>Date, Time &amp; Venue</h3><div className="request-preview-grid">
                <Preview label="Event schedule" value={`${formatDate(values.startsAtDate)} ${values.startTime} – ${formatDate(values.endsAtDate)} ${values.endTime}`} wide/><Preview label="Venue" value={values.venueName}/><Preview label="City" value={values.city}/><Preview label="Full address" value={values.fullAddress} wide/>
              </div></section>
              <section className="request-preview-section"><h3>Media &amp; Tickets</h3><div className="request-file-summary"><strong>Poster</strong><span>{values.poster?.name || 'Not selected'}</span></div>{values.banner && <div className="request-file-summary"><strong>Banner</strong><span>{values.banner.name}</span></div>}{values.additionalImages.length > 0 && <div className="request-file-summary"><strong>Additional images</strong><span>{values.additionalImages.map((file) => file.name).join(', ')}</span></div>}
                <div className="request-preview-tickets"><div className="request-preview-ticket request-preview-ticket-heading"><span>Category</span><span>Price</span><span>Quantity</span><span>Max / booking</span><span>Sale period</span></div>{values.ticketCategories.map((ticket, index) => <div className="request-preview-ticket" key={`preview-${index}`}><span>{ticket.name}</span><span>₹{Number(ticket.price || 0).toLocaleString('en-IN')}</span><span>{ticket.quantity}</span><span>{ticket.maxPerBooking}</span><span>{ticket.saleStartsAt ? formatDate(ticket.saleStartsAt) : '—'} – {ticket.saleEndsAt ? formatDate(ticket.saleEndsAt) : '—'}</span></div>)}</div>
                <div className="request-capacity-summary"><span>Total event capacity</span><strong>{totalCapacity.toLocaleString('en-IN')}</strong></div>
              </section>
            </div>
            <p className="request-review-note">Submitting sends this request to the Seat &amp; Scene admin team for review. It will remain pending until reviewed.</p>
            <div className="request-actions"><button className="request-secondary" type="button" onClick={() => { setError(''); setStep(3); }}>← Previous: Media &amp; Tickets</button><button className="request-primary" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit Event Request'} <span>→</span></button></div>
          </>}
          {error && <p className="request-error" role="alert">{error}</p>}
        </form>}
      </section>
    </main>
    <SiteFooter isAuthenticated/>
  </div>;
}

function Preview({ label, value, wide = false }) {
  return <div className={`request-preview-item${wide ? ' wide' : ''}`}><span>{label}</span><strong>{value || '—'}</strong></div>;
}
