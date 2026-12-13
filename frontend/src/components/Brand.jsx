export default function Brand({ interactive = true }) {
  const content = <>
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 48 40" fill="none">
          <path d="M8 9.5 39 3l5 24.5-30 8.3L8 9.5Z" />
          <path d="M4 12.5 34 5M13 33l-2.5-12M39 3l5 24.5" />
          <path d="m19 12 2.3 5.3 5.7-1.1-3.9 4.1 2.8 4.8-5.3-2.4-3.8 4 .6-5.7-5-2.5 5.6-1.3L19 12Z" />
          <circle cx="33.5" cy="10" r="1.2" />
          <circle cx="35.8" cy="22.5" r="1.2" />
        </svg>
      </span>
      <span>Seat <b>&amp;</b> Scene</span>
  </>;
  return interactive
    ? <a className="brand" href="/" aria-label="Seat and Scene home">{content}</a>
    : <div className="brand" aria-label="Seat and Scene">{content}</div>;
}
