import { useCallback, useEffect, useState } from 'react';
import { getNotifications, markNotificationRead } from '../services/adminService.js';

const timeLabel = value => { const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000)); return minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.floor(minutes / 60)} hr ago` : `${Math.floor(minutes / 1440)} day ago`; };

export default function NotificationBell({ token, admin = false }) {
  const [inbox, setInbox] = useState({ notifications: [], unreadCount: 0 });
  useEffect(() => { if (token) getNotifications(token).then(setInbox).catch(() => {}); }, [token]);
  const read = useCallback(async item => {
    if (!item.readAt) {
      try { await markNotificationRead(token, item._id); setInbox(current => ({ ...current, unreadCount: Math.max(0, current.unreadCount - 1), notifications: current.notifications.map(note => note._id === item._id ? { ...note, readAt: new Date().toISOString() } : note) })); } catch { /* inbox refresh can retry on next page load */ }
    }
    const destination = item.eventRequest ? (admin ? `/admin/event-requests/${item.eventRequest}` : `/my-event-requests?request=${item.eventRequest}`) : item.event && (item.type === 'event_cancelled' || item.type === 'event_updated') ? (admin ? '/admin/events' : '/my-event-requests') : item.event ? `/events/${item.event}` : null;
    if (destination) window.location.assign(destination);
  }, [admin, token]);
  return <details className={admin ? 'admin-notification-wrap' : 'site-notifications'}><summary className={admin ? 'admin-notification-button' : 'notification-button'} aria-label={`${inbox.unreadCount} unread notifications`} title="Notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>{inbox.unreadCount > 0 && <span className={admin ? 'admin-notification-count' : 'site-notification-count'}>{inbox.unreadCount}</span>}</summary><div className={admin ? 'admin-notification-popover' : 'site-notification-popover'}>{inbox.notifications.length ? inbox.notifications.slice(0, 8).map(item => <button key={item._id} type="button" onClick={() => read(item)}><strong>{item.title}</strong><span>{item.message}</span><small>{timeLabel(item.createdAt)}</small></button>) : <p>No notifications yet.</p>}</div></details>;
}
