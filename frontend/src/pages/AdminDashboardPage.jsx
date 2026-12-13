import { useCallback, useEffect, useMemo, useState } from 'react';
import Brand from '../components/Brand.jsx';
import AdminShell from '../components/AdminShell.jsx';
import { getAdminDashboard } from '../services/adminService.js';

const TOKEN_KEY = 'seatSceneToken';
const requestStatuses = ['pending', 'changes_requested', 'approved', 'rejected'];
const statusLabels = { pending: 'Pending Review', changes_requested: 'Changes Requested', approved: 'Approved', rejected: 'Rejected' };
const sessionData = () => { try { return { token: localStorage.getItem(TOKEN_KEY), user: JSON.parse(localStorage.getItem('seatSceneUser') || 'null') }; } catch { return { token: null, user: null }; } };
const formatDate = value => value ? new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const timeAgo = value => { const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000)); return minutes < 60 ? `${minutes} min ago` : minutes < 1440 ? `${Math.floor(minutes / 60)} hr ago` : `${Math.floor(minutes / 1440)} day ago`; };

function Icon({ name }) {
  const paths = { dashboard: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>, calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>, reports: <><path d="M4 20V12m6 8V5m6 15v-9m5 9V3"/></>, bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>, refresh: <><path d="M20 7v5h-5M4 17v-5h5M5.5 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.5-3"/></>, file: <><path d="M6 3h8l4 4v14H6zM14 3v5h5M9 13h6m-6 4h6"/></> };
  return <svg className="admin-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.file}</svg>;
}

function StatusPanel({ counts = {} }) {
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  const palette = ['#b95862', '#e5aa61', '#688b7a', '#9c9ba5'];
  const gradient = requestStatuses.map((status, index, statuses) => {
    const start = statuses.slice(0, index).reduce((sum, key) => sum + (counts[key] || 0), 0) / (total || 1) * 100;
    const end = start + (counts[status] || 0) / (total || 1) * 100;
    return `${palette[index]} ${start}% ${end}%`;
  }).join(', ');
  return <section className="admin-panel admin-status-panel"><header className="admin-panel-heading"><Icon name="file"/><h2>Event Requests <span>(by status)</span></h2></header>{!total ? <div className="admin-empty"><strong>No request activity yet</strong><p>Counts will appear after an organization submits an event.</p></div> : <div className="admin-status-content"><div className="admin-donut" style={{ background: `conic-gradient(${gradient})` }}><div><strong>{total}</strong><span>Requests</span></div></div><ul className="admin-status-legend">{requestStatuses.filter(status => counts[status]).map((status, index) => <li key={status}><span className="admin-status-dot" style={{ background: palette[index] }}/><span>{statusLabels[status]}</span><strong>{counts[status]}</strong></li>)}</ul></div>}</section>;
}

export default function AdminDashboardPage() {
  const { token, user } = useMemo(sessionData, []);
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!token || user?.role !== 'admin') return;
    setLoading(true); setError('');
    try { const data = await getAdminDashboard(token); setDashboard(data); }
    catch (requestError) { if (requestError.status === 401) { window.location.assign('/login?redirect=%2Fadmin'); return; } setError(requestError.message || 'Could not load dashboard.'); }
    finally { setLoading(false); }
  }, [token, user?.role]);
  useEffect(() => { load(); }, [load]);
  if (!token) return null;
  if (user?.role !== 'admin') return <main className="admin-access-denied"><Brand/><h1>Admin access required</h1><p>This area is available to administrator accounts.</p><a href="/">Return to Seat &amp; Scene</a></main>;
  const requests = dashboard?.requests || {};
  const events = dashboard?.events || {};
  const requestTotal = Object.values(requests).reduce((sum, value) => sum + value, 0);
  const eventTotal = Object.values(events).reduce((sum, value) => sum + value, 0);
  const recentRequests = dashboard?.recentRequests || [];
  return <AdminShell user={user} token={token} active="dashboard" onError={setError}><main className="admin-dashboard-content"><header className="admin-page-heading"><Icon name="dashboard"/><div><h1>Dashboard</h1><p>Welcome back, {user?.fullName || 'Admin'}! Here’s what’s happening on Seat &amp; Scene.</p></div><button className="admin-refresh-button" type="button" onClick={load} disabled={loading} aria-label="Refresh dashboard"><Icon name="refresh"/></button></header>
      {error && <div className="admin-load-error" role="alert"><span>{error}</span><button type="button" onClick={load}>Retry</button></div>}
      <section className="admin-kpi-grid" aria-label="Dashboard summary"><article className="admin-kpi-card"><Icon name="calendar"/><div><span>Event Requests</span><strong>{loading ? '—' : requestTotal.toLocaleString('en-IN')}</strong><small className="admin-kpi-pending">{requests.pending || 0} pending review</small></div></article><article className="admin-kpi-card"><Icon name="calendar"/><div><span>Listed Events</span><strong>{loading ? '—' : eventTotal.toLocaleString('en-IN')}</strong><small>{(events.scheduled || 0) + (events.published || 0)} published or scheduled</small></div></article></section>
      <div className="admin-dashboard-grid"><StatusPanel counts={requests}/><section className="admin-panel admin-quick-panel"><header className="admin-panel-heading"><span className="admin-bolt">✦</span><h2>Quick Actions</h2></header><div className="admin-quick-actions"><a href="/admin/event-requests"><Icon name="file"/><strong>Review Requests</strong></a><button type="button" onClick={load} disabled={loading}><Icon name="refresh"/><strong>Refresh Dashboard</strong></button></div></section>
        <section className="admin-panel admin-recent-panel" id="recent-requests"><header className="admin-panel-heading"><Icon name="file"/><h2>Recent Event Requests</h2><a href="/admin/event-requests">View all →</a></header>{loading ? <div className="admin-empty"><strong>Loading requests…</strong></div> : recentRequests.length ? <div className="admin-table-scroll"><table className="admin-request-table"><thead><tr><th>Event Name</th><th>Organizer</th><th>Submitted On</th><th>Status</th><th>View</th></tr></thead><tbody>{recentRequests.map(request => <tr key={request._id}><td><strong>{request.proposedEventName}</strong></td><td>{request.agencyName || request.contactName || request.email}</td><td>{formatDate(request.createdAt)}</td><td><span className={`admin-status admin-status-${request.status}`}>{statusLabels[request.status] || request.status}</span></td><td><a href={`/admin/event-requests/${request._id}`}>View</a></td></tr>)}</tbody></table></div> : <div className="admin-empty"><strong>No event requests yet</strong><p>Submitted organization requests will appear here.</p></div>}</section>
        <section className="admin-panel admin-activity-panel"><header className="admin-panel-heading"><span className="admin-bolt">✦</span><h2>Recent Activities</h2></header>{dashboard?.recentActivities?.length ? <ul className="admin-activity-list">{dashboard.recentActivities.map(activity => <li key={activity._id}><span className="admin-activity-icon">•</span><span className="admin-activity-copy"><strong>{activity.detail || `${activity.targetName} updated`}</strong><small>{activity.targetName}</small></span><time>{timeAgo(activity.createdAt)}</time></li>)}</ul> : <div className="admin-empty"><strong>No recent activity</strong><p>Requests and admin actions will appear here.</p></div>}</section>
      </div>
    </main></AdminShell>;
}
