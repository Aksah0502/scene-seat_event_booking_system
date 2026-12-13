export function PinIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>;
}

export function CalendarIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>;
}

export function TicketIcon() {
  return <svg viewBox="0 0 48 40" aria-hidden="true"><path d="M5 10 39 3l5 26-34 8L5 10Z"/><path d="m12 34-2-11M39 3l5 26M18 12l2 5 5-1-3 4 2 4-5-2-3 4v-5l-5-2 5-1 2-6Z"/></svg>;
}

export function CategoryIcon({ category = '' }) {
  const value = category.toLowerCase();
  if (value.includes('theatre') || value.includes('theater')) {
    return <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 10c8-3 13 0 17 4v25c-4-4-9-7-17-4V10Zm34 0c-8-3-13 0-17 4v25c4-4 9-7 17-4V10Z"/><path d="M14 18c2-2 5-2 7 0m-7 7c2 2 5 2 7 0m6-7c2-2 5-2 7 0m-7 7c2 2 5 2 7 0"/></svg>;
  }
  if (value.includes('sport') || value.includes('adventure')) {
    return <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19"/><path d="m24 5 4 10-4 9-9 5-10-5m38 0-10 5-9-5-4-9 4-10M15 29l-2 12m22-12 2 12M24 24l-7-13m7 13 7-13"/></svg>;
  }
  if (value.includes('kid') || value.includes('family')) {
    return <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 22 24 8l14 14v17H10V22Z"/><path d="M19 39V27h10v12M17 18h.1M31 18h.1M19 23c3 3 7 3 10 0"/></svg>;
  }
  if (value.includes('comedy') || value.includes('stand')) {
    return <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5a19 19 0 1 0 19 19H24V5Z"/><path d="M29 5a19 19 0 0 1 14 14H29V5Z"/><path d="M16 25c4 5 12 5 16 0"/></svg>;
  }
  return <TicketIcon />;
}

export function ArrowIcon({ direction = 'right' }) {
  return <svg className={direction === 'left' ? 'arrow-icon arrow-left' : 'arrow-icon'} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7" /></svg>;
}
