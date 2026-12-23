// All calls go through our Firebase Function proxy (/api/mtbogd/*).
// The MTBogd external API key lives server-side in Functions config.

// Where the calls go. The site (V1) is served from the host whose rewrites
// send these paths to the functions, so it sets nothing. An app that is not
// served from there — the V2 mobile app — names the functions' own addresses
// once, at start-up.
const at = { proxy: '/api/mtbogd', syncPlayers: '/api/sync-players', cancel: '/api/cancel-booking' };

/** @param {{ proxy?: string, syncPlayers?: string, cancel?: string }} addresses */
export function setBookingApi(addresses) {
  for (const key of /** @type {const} */ (['proxy', 'syncPlayers', 'cancel'])) {
    if (typeof addresses?.[key] === 'string' && addresses[key]) at[key] = addresses[key].replace(/\/+$/, '');
  }
}

async function checkOk(r) {
  if (r.ok) return r.json();
  let msg = `${r.status}`;
  let code = null;
  try {
    const body = await r.json();
    msg = body?.error?.message || body?.message || msg;
    // MTBogd names its refusals (PLAYER_NOT_FOUND, SEAT_ALREADY_PAID); where
    // the name sits in the body is not ours to rely on, so every likely
    // place is read and the first all-caps one wins.
    code = [body?.error?.code, body?.code, body?.error, body?.error?.message, body?.message]
      .map(v => (typeof v === 'string' ? /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/.exec(v)?.[0] : null))
      .find(Boolean) || null;
  } catch (_) {}
  const err = new Error(msg);
  err.status = r.status; // the booking log records the HTTP status alongside the message
  err.code = code;
  throw err;
}

export async function getPublicSettings() {
  return checkOk(await fetch('https://asia-east2-mt-b-993b7.cloudfunctions.net/api/settings/public'));
}

export async function getTeeTimes(date, players, holes) {
  return checkOk(await fetch(`${at.proxy}/tee-times?date=${date}&players=${players}&holes=${holes}`));
}

export async function createHold(slotId, players, holes, cartCount = 0) {
  return checkOk(await fetch(`${at.proxy}/booking-holds`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slotId, players, holes, cartCount }),
  }));
}

export async function confirmBooking(holdId, customer, players, notes = '') {
  return checkOk(await fetch(`${at.proxy}/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ holdId, customer, players, notes }),
  }));
}

// QPay invoice for a confirmed booking (MTBogd owns the QPay merchant + lifecycle).
// `seat` picks whose seat it is for — { playerPhone } (preferred), or
// { playerName } / { playerIndex } / { playerIndexes } — and the invoice is
// for that seat's amount alone. Without it MTBogd invoices everything still
// unpaid on the booking. 404 PLAYER_NOT_FOUND: sync the players first;
// 409 SEAT_ALREADY_PAID: that seat is paid.
export async function createQpayInvoice(bookingId, seat = null) {
  return checkOk(await fetch(`${at.proxy}/bookings/${bookingId}/qpay-invoice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(seat && typeof seat === 'object' ? seat : {}),
  }));
}

// Payment status polling fallback (webhook is the primary signal).
export async function getQpayStatus(bookingId) {
  return checkOk(await fetch(`${at.proxy}/bookings/${bookingId}/qpay-status`));
}

// MTBogd's own record of a booking, by bookingId or by the member-facing
// bookingCode (the response says which matched). 404 → error with status 404.
export async function getBooking(idOrCode) {
  const data = await checkOk(await fetch(`${at.proxy}/bookings/${encodeURIComponent(String(idOrCode).trim())}`));
  // MTBogd wraps the record ({ booking, matchedBy }); tolerate a flat one too.
  return data && data.booking && typeof data.booking === 'object'
    ? { ...data.booking, matchedBy: data.matchedBy ?? null }
    : data;
}

// gameId (Firebase) is sent; server looks up bookingId from RTDB. With
// `flight` («f2» …) it is that flight's own booking (flight-booking.js).
/** @param {string} gameId @param {any[]} players @param {string | null} [flight] */
export async function updateBookingPlayers(gameId, players, flight = null) {
  return checkOk(await fetch(at.syncPlayers, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(flight ? { gameId, players, flight } : { gameId, players }),
  }));
}

/** @param {string} gameId @param {string | null} [flight] */
export async function cancelBooking(gameId, flight = null) {
  return checkOk(await fetch(at.cancel, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(flight ? { gameId, flight } : { gameId }),
  }));
}
