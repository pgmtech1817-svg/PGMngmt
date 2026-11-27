const AUTH_BASE = process.env.REACT_APP_AUTH_URL || 'http://localhost:4000/api';
const PG_BASE = process.env.REACT_APP_PG_URL || 'http://localhost:4001/api';
const OCCUPANT_BASE = process.env.REACT_APP_OCCUPANT_URL || 'http://localhost:4002/api';
const PAYMENT_BASE = process.env.REACT_APP_PAYMENT_URL || 'http://localhost:4003/api';
const NOTIFICATION_BASE = process.env.REACT_APP_NOTIFICATION_URL || 'http://localhost:4004/api';

function getToken(){ return localStorage.getItem('token'); }
function setToken(t){ localStorage.setItem('token', t); }

async function request(base, path, { method='GET', body, headers={} }={}){
  const token = getToken();
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const h = { ...(isForm ? {} : { 'Content-Type':'application/json' }), ...headers };
  const publicAuthEndpoint = base === AUTH_BASE && (
    path === '/auth/signup' ||
    path === '/auth/login' ||
    path === '/auth/otp/request' ||
    path === '/auth/otp/verify'
  );
  if (token && !publicAuthEndpoint) h['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${base}${path}`, { method, headers: h, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
  const text = await res.text();
  let data = text ? JSON.parse(text) : null;
  if (!res.ok) throw { status: res.status, data };
  return data;
}

export default {
  // Auth service
  login: (creds) => request(AUTH_BASE, '/auth/login', { method: 'POST', body: creds }).then(r => { setToken(r.token); localStorage.setItem('user', JSON.stringify(r.user)); return r; }),
  signup: (details) => request(AUTH_BASE, '/auth/signup', { method: 'POST', body: details }),
  requestOtp: (identifier, intent='SIGNUP') => request(AUTH_BASE, '/auth/otp/request', { method: 'POST', body: { identifier, intent } }),
  verifyOtp: (identifier, code, intent='SIGNUP') => request(AUTH_BASE, '/auth/otp/verify', { method: 'POST', body: { identifier, code, intent } }),
  forgotPassword: (email) => request(AUTH_BASE, '/auth/password/forgot', { method: 'POST', body: { email } }),
  resetPassword: (email, code, newPassword) => request(AUTH_BASE, '/auth/password/reset', { method: 'POST', body: { email, code, newPassword } }),
  // PG service
  getCustomers: () => request(PG_BASE, '/customers'),
  createCustomer: (c) => request(PG_BASE, '/customers', { method: 'POST', body: c }),
  getTickets: () => request(PG_BASE, '/tickets'),
  createTicket: (t) => request(PG_BASE, '/tickets', { method: 'POST', body: t }),
  updateTicket: (id, payload) => request(PG_BASE, `/tickets/${id}`, { method: 'PUT', body: payload }),
  createJoinRequest: (requestBody) => request(OCCUPANT_BASE, '/occupants/join-requests', { method: 'POST', body: requestBody }),
  createInvoice: (invoice) => request(PAYMENT_BASE, '/payments/invoices', { method: 'POST', body: invoice }),
  queueNotification: (notification) => request(NOTIFICATION_BASE, '/notifications', { method: 'POST', body: notification })
  ,getPendingOwners: () => request(AUTH_BASE, '/auth/admin/pending-owners')
  ,approveOwner: (id) => request(AUTH_BASE, `/auth/admin/owners/${id}/approve`, { method: 'POST' })
  ,getAllPgs: () => request(PG_BASE, '/pgs')
  ,createPg: (pg) => request(PG_BASE, '/pgs', { method: 'POST', body: pg })
 ,updatePg: (id, pg) => request(PG_BASE, `/pgs/${id}`, { method: 'PUT', body: pg })
 ,submitPg: (data, documents, rooms) => {
   const form = new FormData();
   form.append('data', new Blob([JSON.stringify(data)], { type: 'application/json' }));
   if (rooms) form.append('rooms', new Blob([JSON.stringify(rooms)], { type: 'application/json' }));
   Object.entries(documents).forEach(([key, file]) => form.append(key, file));
   return request(PG_BASE, '/pgs/submit', { method: 'POST', body: form });
 }
 ,getPgDocuments: (id) => request(PG_BASE, `/pgs/${id}/documents`)
 ,reviewPg: (id, approved, comment) => request(PG_BASE, `/pgs/${id}/review`, { method: 'POST', body: { approved, comment } })
 ,reviewPgDocument: (id, approved, comment) => request(PG_BASE, `/pgs/documents/${id}/review`, { method: 'POST', body: { approved, comment } })
 ,getPgInventory: (id) => request(PG_BASE, `/pgs/${id}/inventory`)
 ,getPgBookingHistory: (id) => request(PG_BASE, `/pgs/${id}/booking-history`)
 ,generatePgInventory: (id) => request(PG_BASE, `/pgs/${id}/inventory/generate`, { method: 'POST' })
 ,configurePgRooms: (id, rooms) => request(PG_BASE, `/pgs/${id}/inventory/rooms`, { method: 'PUT', body: { rooms } })
 ,updateBedOccupancy: (id, payload) => request(PG_BASE, `/pgs/beds/${id}/occupancy`, { method: 'PATCH', body: payload })
}
