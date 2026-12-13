function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function formatDate(value) {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  }).format(new Date(value));
}

export function downloadTicketCard(booking, customer) {
  const event = booking.event || {};
  const seats = Array.isArray(booking.seatNumbers) && booking.seatNumbers.length
    ? booking.seatNumbers.map(escapeHtml).join(' · ')
    : 'Seat allocation not recorded';
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Seat &amp; Scene ticket — ${escapeHtml(event.name)}</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f6eee8;color:#32101b;font-family:Arial,sans-serif}.ticket{width:min(760px,100%);overflow:hidden;border:1px solid #e6d4c9;border-radius:22px;background:#fffdfa;box-shadow:0 22px 60px #42111a20}.brand{padding:18px 25px;color:#fff6e9;background:#4c0b1f;font-size:19px;font-weight:800;letter-spacing:.02em}.body{display:grid;grid-template-columns:1fr 210px;gap:24px;padding:28px}.eyebrow{margin:0 0 9px;color:#a25330;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}h1{margin:0 0 20px;color:#45101b;font-family:Georgia,serif;font-size:30px;line-height:1.12}.field{margin:15px 0}.label{display:block;margin-bottom:5px;color:#7b6664;font-size:10px;font-weight:800;letter-spacing:.11em;text-transform:uppercase}.value{color:#38252a;font-size:14px;font-weight:700;line-height:1.45;overflow-wrap:anywhere}.seat-list{display:flex;flex-wrap:wrap;gap:7px}.seat{padding:7px 10px;border:1px dashed #9c2540;border-radius:7px;color:#67142c;background:#fff4e8;font-family:monospace;font-weight:800}.stub{display:flex;flex-direction:column;justify-content:center;padding:20px;border-left:1px dashed #c99c8d;background:#fff7ed}.stub .value{font-size:16px}.booking-id{font-family:monospace;font-size:12px;word-break:break-all}.footer{padding:13px 25px;border-top:1px solid #eee0d7;color:#806d6b;font-size:11px}@media(max-width:560px){.body{grid-template-columns:1fr;padding:21px}.stub{border-top:1px dashed #c99c8d;border-left:0}.ticket{border-radius:15px}h1{font-size:25px}}
.print-button{margin-top:17px;padding:11px 18px;border:0;border-radius:9px;color:#fff;background:#65142b;font-weight:700;cursor:pointer}@media print{body{min-height:0;padding:0;background:white}.ticket{box-shadow:none}.print-button{display:none}}</style></head><body><main class="ticket"><header class="brand">Seat &amp; Scene <span style="float:right;color:#ffd45d">ADMIT ${Number(booking.tickets) || 1}</span></header><div class="body"><section><p class="eyebrow">Event ticket</p><h1>${escapeHtml(event.name || 'Event')}</h1><div class="field"><span class="label">Date &amp; time</span><div class="value">${escapeHtml(formatDate(event.startsAt))}</div></div><div class="field"><span class="label">Venue</span><div class="value">${escapeHtml(event.venue || 'Venue details unavailable')}</div></div><div class="field"><span class="label">Ticket category</span><div class="value">${escapeHtml(booking.ticketCategoryName)}</div></div><div class="field"><span class="label">Seat number${booking.seatNumbers?.length === 1 ? '' : 's'}</span><div class="seat-list">${seats.split(' · ').map((seat) => `<span class="seat">${seat}</span>`).join('')}</div></div></section><aside class="stub"><div class="field"><span class="label">Booking ID</span><div class="value booking-id">${escapeHtml(booking._id)}</div></div><div class="field"><span class="label">Ticket holder</span><div class="value">${escapeHtml(customer?.fullName || customer?.name || 'Account holder')}</div></div><div class="field"><span class="label">Amount</span><div class="value">₹${Number(booking.totalPrice || 0).toLocaleString('en-IN')}</div></div><div class="field"><span class="label">Status</span><div class="value">${escapeHtml(booking.status)}</div></div></aside></div><footer class="footer">Please keep this ticket and booking ID available at the venue entrance.</footer></main><button class="print-button" type="button" onclick="window.print()">Print / Save as PDF</button></body></html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `seat-scene-ticket-${String(booking._id || 'booking').replace(/[^a-zA-Z0-9-_]/g, '')}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
