# Seat & Scene frontend

React single-page frontend built with Vite and Tailwind CSS.

## Run locally

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env` if the API is not running at `http://localhost:5000/api`, then set `VITE_API_BASE_URL` to the backend API base URL.

The homepage requests upcoming events from `GET /api/events` without requiring a session, and attaches a JWT from `localStorage` (`seatSceneToken`) when one is present. The existing backend currently protects this endpoint, so guest browsing will show an API access message until a public read-only listing endpoint is available. The future authentication screen should store the returned token under that key and dispatch `seat-scene:auth-changed` after login or logout. Booking, My Bookings, and event enquiries send guests to the authentication flow.

Event carousel and card artwork use the event's `posterUrl` when available. Without a poster URL, the homepage renders a generated CSS fallback using the event's actual category and name.
