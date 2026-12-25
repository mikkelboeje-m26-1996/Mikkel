// TV or phone? A room code in the address means phone.
const q = new URLSearchParams(location.search), room = (q.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
if (room) { document.body.className = 'phone'; import('./phone.js').then(m => m.startPhone(room)); }
else { document.body.className = 'tv'; import('./tv.js').then(m => m.startTV()); }
