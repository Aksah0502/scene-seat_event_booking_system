import { useEffect, useRef, useState } from 'react';
import Brand from './Brand.jsx';
import NotificationBell from './NotificationBell.jsx';

export function SiteHeader({ isAuthenticated, user }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    const closeOnEscape = (event) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  const signOut = () => {
    window.localStorage.removeItem('seatSceneToken');
    window.localStorage.removeItem('seatSceneUser');
    window.location.assign('/');
  };

  return (
    <header className="site-header" id="home">
      <Brand />
      <nav className="main-nav" aria-label="Main navigation">
        <a className="nav-home" href="/">Home</a>
        <a href="/explore">Explore Events</a>
        <a href={isAuthenticated ? '/my-bookings' : '/login?redirect=%2Fmy-bookings'}>My Bookings</a>
      </nav>
      <div className="header-actions">
        <a className="show-button" href={isAuthenticated ? '/event-requests' : '/login?redirect=%2Fevent-requests'}><span className="show-plus">+</span><span>Organize an event</span></a>
        <span className="city-button" aria-label="Events in all locations"><span className="pin-small">⌖</span><span>All locations</span></span>
        {isAuthenticated ? <NotificationBell token={window.localStorage.getItem('seatSceneToken')} admin={user?.role === 'admin'}/> : <a className="notification-button" href="/login" aria-label="Sign in to see notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></a>}
        {isAuthenticated ? (
          <div className="account-menu" ref={menuRef}>
            <button className="account-trigger" type="button" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
              <span className="account-avatar" aria-hidden="true">{(user?.fullName || user?.name || user?.email || 'U').trim().charAt(0).toUpperCase()}</span>
              <span className="account-name">{user?.fullName || user?.name || user?.email?.split('@')[0] || 'My account'}</span>
            </button>
            {menuOpen && <div className="account-dropdown" role="menu">
              <div className="account-dropdown-user"><strong>{user?.fullName || user?.name || 'Seat & Scene member'}</strong><span>{user?.email || ''}</span></div>
              <a href="/my-account" role="menuitem" onClick={() => setMenuOpen(false)}>My account</a>
              {user?.role !== 'admin' && <a href="/my-event-requests" role="menuitem" onClick={() => setMenuOpen(false)}>My event requests</a>}
              <button type="button" role="menuitem" onClick={signOut}>Sign out</button>
            </div>}
          </div>
        ) : <a className="login-button" href="/login">Login <span aria-hidden="true">→</span></a>}
      </div>
    </header>
  );
}

export function SiteFooter({ isAuthenticated }) {
  const organizerHref = isAuthenticated ? '/event-requests' : '/login?redirect=%2Fevent-requests';
  return (
    <footer className="site-footer" id="footer">
      <div className="footer-main">
        <div className="footer-brand-block"><Brand/><p>Find your people. Find your moment. Make every plan a little more memorable with Seat &amp; Scene.</p></div>
        <div className="footer-column"><h2>Discover</h2><a href="/explore">Explore events</a><a href="/explore">Browse categories</a><a href={isAuthenticated ? '/my-bookings' : '/login?redirect=%2Fmy-bookings'}>My bookings</a></div>
        <div className="footer-column"><h2>For organizers</h2><a href={organizerHref}>Organize an event</a><a href={organizerHref}>Submit an event enquiry</a><a href="#footer">Help center</a></div>
        <div className="footer-column"><h2>Seat &amp; Scene</h2><a href="#footer">About us</a><a href="#footer">Contact</a><a href="#footer">Terms &amp; privacy</a></div>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} Seat &amp; Scene. All rights reserved.</span><a href="#home">Back to top ↑</a></div>
    </footer>
  );
}
