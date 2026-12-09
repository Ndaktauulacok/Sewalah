/* Sewalah data layer: window.SW, backed by Supabase.
 * The design screens check for window.SW. On the design canvas it is absent and they show sample data;
 * on the website every screen loads and saves through these functions.
 * Every function is async and throws an Error with a message a person can read.
 */
(function () {
  'use strict';
  const cfg = window.SEWALAH_CONFIG || {};
  if (!cfg.url || !cfg.key || !window.supabase) return;
  const sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'implicit' } });

  const fail = (error) => { if (error) throw new Error(error.message || String(error)); };
  const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args || {}); fail(error); return data; };
  const one = async (q) => { const { data, error } = await q; fail(error); return data; };
  const param = (k) => new URLSearchParams(location.search).get(k);
  const money = (n) => { const v = Number(n || 0); return Number.isInteger(v) ? String(v) : v.toFixed(2); };
  const initials = (name) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
  const today = () => new Date().toISOString().slice(0, 10);
  const addDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const PLACEHOLDER = '../assets/photos/toolbox.webp';

  let meCache = null;
  async function me(force) {
    if (meCache && !force) return meCache;
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { meCache = { user: null }; return meCache; }
    const user = session.user;
    const [profile, mem] = await Promise.all([
      one(sb.from('profiles').select('*').eq('id', user.id).maybeSingle()),
      one(sb.from('members').select('role,status,community_id,communities(id,name,kind,area,code,approve_required)').eq('user_id', user.id).order('created_at')),
    ]);
    const active = mem.find((m) => m.status === 'active') || null;
    const pending = mem.find((m) => m.status === 'pending') || null;
    meCache = { user, profile: profile || { id: user.id, name: '' }, membership: active, pending, community: active ? active.communities : null, isAdmin: !!(active && active.role === 'admin') };
    try { if (!sessionStorage.getItem('sw-remind')) { sessionStorage.setItem('sw-remind', '1'); sb.rpc('due_reminders').then(() => {}, () => {}); } } catch (_) {}
    return meCache;
  }
  sb.auth.onAuthStateChange(() => { meCache = null; });

  // Send people who are not ready to the right screen. Returns the me() object when they may stay.
  async function guard({ community = true } = {}) {
    const m = await me();
    if (!m.user) { location.replace('Masuk.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return null; }
    if (community && !m.community) { location.replace('Sertai.html'); return null; }
    return m;
  }

  function itemView(i, extra) {
    const owner = i.owner || {};
    return Object.assign({
      id: i.id, name: i.name, category: i.category, description: i.description,
      rate: money(i.price_per_day), deposit: money(i.deposit), maxDays: i.max_days,
      img: (i.photos && i.photos[0]) || PLACEHOLDER, photos: i.photos && i.photos.length ? i.photos : [PLACEHOLDER],
      available: i.available, hidden: i.hidden, ownerId: i.owner_id, ownerName: owner.name || 'Neighbour', ownerIni: initials(owner.name),
      href: 'Barang.html?id=' + i.id,
    }, extra || {});
  }
  const ITEM_COLS = '*, owner:profiles!items_owner_id_fkey(id,name)';

  function bookingView(b, uid) {
    const item = b.item || {};
    const mine = b.renter_id === uid;
    const other = mine ? b.owner : b.renter;
    return {
      id: b.id, ref: b.ref, status: b.status, role: mine ? 'renter' : 'owner', method: b.method,
      itemId: b.item_id, itemName: item.name || 'Item', img: (item.photos && item.photos[0]) || PLACEHOLDER,
      otherId: mine ? b.owner_id : b.renter_id, otherName: (other && other.name) || 'Neighbour', otherIni: initials(other && other.name),
      start: b.start_date, end: addDays(b.start_date, b.days - 1), returnBy: addDays(b.start_date, b.days), days: b.days,
      rent: money(b.rent), deposit: money(b.deposit), total: money(Number(b.rent) + Number(b.deposit)),
      deduction: money(b.deduction), refund: money(Number(b.deposit) - Number(b.deduction)), condition: b.condition,
      paid: !!b.paid_at, maxDays: item.max_days || 7, rate: money(item.price_per_day),
    };
  }
  const BOOKING_COLS = '*, item:items(id,name,photos,max_days,price_per_day), owner:profiles!bookings_owner_id_fkey(id,name), renter:profiles!bookings_renter_id_fkey(id,name)';

  const SW = {
    client: sb, param, money, initials, today, addDays,

    // ----- account -----
    me, guard,
    async sendLink(email) {
      const next = param('next') || 'Komuniti.html';
      const redirect = new URL('Masuk.html?next=' + encodeURIComponent(next), location.href).href;
      const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirect, shouldCreateUser: true } });
      fail(error);
    },
    async signUp(name, email, password) {
      // Creates a ready-to-use account (no confirmation email; see migration 0007), then logs in.
      fail((await sb.rpc('sign_up', { p_name: name, p_email: email, p_password: password })).error);
      const { error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      fail(error); meCache = null;
      return { session: true };
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error && /confirm/i.test(error.message)) throw new Error('Confirm your email first: open the email we sent and tap the link.');
      if (error && /invalid/i.test(error.message)) throw new Error('Wrong email or password.');
      fail(error); meCache = null; return me(true);
    },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: new URL('Tetapan.html', location.href).href });
      fail(error);
    },
    async setPassword(password) { const { error } = await sb.auth.updateUser({ password }); fail(error); },
    async verifyCode(email, code) {
      const { error } = await sb.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
      fail(error); meCache = null; return me(true);
    },
    async signOut() { await sb.auth.signOut(); meCache = null; },
    async saveProfile(patch) {
      const m = await me();
      const allowed = ['name', 'phone', 'bank_name', 'bank_last4', 'notify_rentals', 'notify_payments', 'lang', 'avatar_url'];
      const clean = {}; for (const k of allowed) if (k in patch) clean[k] = patch[k];
      await one(sb.from('profiles').update(clean).eq('id', m.user.id));
      return me(true);
    },
    async uploadAvatar(file) {
      const m = await me();
      const path = m.user.id + '/avatar-' + Date.now() + '.' + (file.name.split('.').pop() || 'jpg').toLowerCase();
      fail((await sb.storage.from('item-photos').upload(path, file, { upsert: true })).error);
      const url = sb.storage.from('item-photos').getPublicUrl(path).data.publicUrl;
      return SW.saveProfile({ avatar_url: url });
    },
    async leaveCommunity() { const m = await me(); if (!m.community) return; await one(sb.from('members').delete().eq('user_id', m.user.id).eq('community_id', m.community.id)); meCache = null; },
    async deleteAccountData() {
      // Leaves every community and removes this person's listings; the login itself is removed by the admin on request.
      const m = await me();
      await one(sb.from('items').delete().eq('owner_id', m.user.id));
      await one(sb.from('members').delete().eq('user_id', m.user.id));
      await SW.signOut();
    },
    async trust(userId) { return rpc('trust_score', { p_user: userId }); },

    // ----- community -----
    async createCommunity({ name, kind, area, approve }) { const c = await rpc('create_community', { p_name: name, p_kind: kind, p_area: area, p_approve: approve }); meCache = null; return c; },
    async joinCommunity(code) { const r = await rpc('join_community', { p_code: code }); meCache = null; return r; },
    async adminData() {
      const m = await me(); const cid = m.community.id;
      const count = async (q) => { const { count, error } = await q; fail(error); return count || 0; };
      const [members, items, pending, reports] = await Promise.all([
        count(sb.from('members').select('*', { count: 'exact', head: true }).eq('community_id', cid).eq('status', 'active')),
        count(sb.from('items').select('*', { count: 'exact', head: true }).eq('community_id', cid)),
        one(sb.from('members').select('user_id,created_at,profile:profiles(name)').eq('community_id', cid).eq('status', 'pending').order('created_at')),
        one(sb.from('reports').select('id,reason,note,status,created_at,item:items(id,name,photos),who:profiles!reports_user_id_fkey(name)').eq('community_id', cid).eq('status', 'open').order('created_at')),
      ]);
      return { community: m.community, stats: { members, items }, pending, reports };
    },
    async decideMember(userId, approve) { const m = await me(); return rpc('decide_member', { p_community: m.community.id, p_user: userId, p_approve: approve }); },
    async adminDisputes() { const m = await me(); return (await rpc('admin_disputes', { p_community: m.community.id })) || []; },
    async resolveDispute(id, deduction) { return rpc('resolve_dispute', { p_dispute: id, p_deduction: deduction }); },
    async resolveReport(id, hide) { return rpc('resolve_report', { p_report: id, p_hide: hide }); },
    async regenCode() { const m = await me(); const c = await rpc('regen_code', { p_community: m.community.id }); meCache = null; return c; },

    // ----- items -----
    async items({ q = '', category = '', availableOnly = false } = {}) {
      const m = await me();
      let query = sb.from('items').select(ITEM_COLS).eq('community_id', m.community.id).eq('hidden', false).order('created_at', { ascending: false });
      if (category) query = query.eq('category', category);
      if (availableOnly) query = query.eq('available', true);
      if (q.trim()) query = query.ilike('name', '%' + q.trim().replace(/[%_]/g, '') + '%');
      const [rows, favs, busy] = await Promise.all([
        one(query),
        one(sb.from('favourites').select('item_id').eq('user_id', m.user.id)),
        rpc('items_out', { p_community: m.community.id }),
      ]);
      const fav = new Set(favs.map((f) => f.item_id)), out = new Set(busy || []);
      return rows.map((i) => itemView(i, { fav: fav.has(i.id), rentedOut: out.has(i.id) }));
    },
    async item(id) {
      const m = await me();
      const i = await one(sb.from('items').select(ITEM_COLS).eq('id', id).maybeSingle());
      if (!i) throw new Error('This item is not available any more.');
      const [fav, booked, blocked, trust] = await Promise.all([
        one(sb.from('favourites').select('item_id').eq('user_id', m.user.id).eq('item_id', id)),
        SW.bookedDays(id), one(sb.from('blocked_dates').select('day').eq('item_id', id)), SW.trust(i.owner_id).catch(() => null),
      ]);
      return itemView(i, { fav: fav.length > 0, booked, blocked: blocked.map((d) => d.day), mine: i.owner_id === m.user.id, trust });
    },
    async myItems() {
      const m = await me();
      const rows = await one(sb.from('items').select(ITEM_COLS).eq('owner_id', m.user.id).is('removed_at', null).order('created_at', { ascending: false }));
      const counts = await one(sb.from('bookings').select('item_id').eq('owner_id', m.user.id).eq('status', 'returned'));
      return rows.map((i) => itemView(i, { times: counts.filter((c) => c.item_id === i.id).length }));
    },
    async uploadPhoto(file) {
      const m = await me();
      const ext = (file.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
      const path = m.user.id + '/' + crypto.randomUUID() + '.' + ext;
      fail((await sb.storage.from('item-photos').upload(path, file, { contentType: file.type })).error);
      return sb.storage.from('item-photos').getPublicUrl(path).data.publicUrl;
    },
    async saveItem(data, id) {
      const m = await me();
      const row = { name: data.name, category: data.category, description: data.description || '', price_per_day: Number(data.price), deposit: Number(data.deposit || 0), max_days: Number(data.maxDays || 7), photos: data.photos || [] };
      if (id) return one(sb.from('items').update(row).eq('id', id).select().single());
      return one(sb.from('items').insert(Object.assign(row, { owner_id: m.user.id, community_id: m.community.id })).select().single());
    },
    async setAvailable(id, on) { return one(sb.from('items').update({ available: on }).eq('id', id)); },
    async deleteItem(id) { return rpc('delete_item', { p_item: id }); },
    async bookedDays(itemId) {
      return (await rpc('booked_days', { p_item: itemId })) || [];
    },
    async blockedDays(itemId) { return (await one(sb.from('blocked_dates').select('day').eq('item_id', itemId))).map((r) => r.day); },
    async setBlocked(itemId, day, on) {
      if (on) return one(sb.from('blocked_dates').upsert({ item_id: itemId, day }));
      return one(sb.from('blocked_dates').delete().eq('item_id', itemId).eq('day', day));
    },

    // ----- favourites -----
    async toggleFav(itemId, on) {
      const m = await me();
      if (on) return one(sb.from('favourites').upsert({ user_id: m.user.id, item_id: itemId }));
      return one(sb.from('favourites').delete().eq('user_id', m.user.id).eq('item_id', itemId));
    },
    async favourites() {
      const m = await me();
      const rows = await one(sb.from('favourites').select('item:items(' + ITEM_COLS + ')').eq('user_id', m.user.id).order('created_at', { ascending: false }));
      return rows.filter((r) => r.item).map((r) => itemView(r.item, { fav: true }));
    },

    // ----- bookings -----
    async requestBooking(itemId, start, days, method) { return rpc('request_booking', { p_item: itemId, p_start: start, p_days: days, p_method: method }); },
    async bookings(role) {
      const m = await me();
      const rows = await one(sb.from('bookings').select(BOOKING_COLS).eq(role === 'owner' ? 'owner_id' : 'renter_id', m.user.id).order('created_at', { ascending: false }));
      return rows.map((b) => bookingView(b, m.user.id));
    },
    async booking(id) {
      const m = await me();
      const b = await one(sb.from('bookings').select(BOOKING_COLS).eq('id', id).maybeSingle());
      if (!b) throw new Error('Booking not found.');
      const v = bookingView(b, m.user.id);
      const rev = await one(sb.from('reviews').select('id').eq('booking_id', id).eq('author_id', m.user.id));
      v.reviewed = rev.length > 0;
      return v;
    },
    async latestBookingWith(itemId) {
      const m = await me();
      const rows = await one(sb.from('bookings').select('id').eq('item_id', itemId).or('renter_id.eq.' + m.user.id + ',owner_id.eq.' + m.user.id).order('created_at', { ascending: false }).limit(1));
      return rows[0] ? rows[0].id : null;
    },
    async act(id, action, method) { return rpc('booking_action', { p_booking: id, p_action: action, p_method: method || null }); },
    async chooseCash(id) { return rpc('choose_cash', { p_booking: id }); },
    async extend(id, extra) { return rpc('extend_booking', { p_booking: id, p_extra: extra }); },
    async returnCheck(id, condition, deduction, note, photos) { return rpc('return_check', { p_booking: id, p_condition: condition, p_deduction: deduction, p_note: note || '', p_photos: photos || [] }); },
    async dispute(id, reason, note) { return rpc('open_dispute', { p_booking: id, p_reason: reason, p_note: note || '' }); },
    async review(id, rating, tags, comment) { return rpc('post_review', { p_booking: id, p_rating: rating, p_tags: tags, p_comment: comment || '' }); },

    // ----- chat -----
    async messages(bookingId) {
      return one(sb.from('messages').select('id,sender_id,body,created_at').eq('booking_id', bookingId).order('created_at'));
    },
    async send(bookingId, body) {
      const m = await me();
      return one(sb.from('messages').insert({ booking_id: bookingId, sender_id: m.user.id, body }).select().single());
    },
    onMessage(bookingId, fn) {
      const ch = sb.channel('chat-' + bookingId).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'booking_id=eq.' + bookingId }, (p) => fn(p.new)).subscribe();
      return () => sb.removeChannel(ch);
    },

    async markChatRead(bookingId) { try { await sb.rpc('mark_read', { p_booking: bookingId }); } catch (_) {} },
    async inbox() { return (await rpc('inbox')) || []; },
    async unreadMessages() { const m = await me(); if (!m.user) return 0; return (await rpc('unread_messages')) || 0; },

    // ----- neighbours -----
    async neighbour(userId) {
      const m = await me();
      const [profile, trust, reviews, items] = await Promise.all([
        one(sb.from('profiles').select('id,name,avatar_url,created_at').eq('id', userId).maybeSingle()),
        rpc('trust_score', { p_user: userId }),
        one(sb.from('reviews').select('id,rating,tags,comment,created_at,author:profiles!reviews_author_profile_fkey(id,name)').eq('subject_id', userId).order('created_at', { ascending: false }).limit(30)),
        one(sb.from('items').select(ITEM_COLS).eq('owner_id', userId).eq('hidden', false).order('created_at', { ascending: false })),
      ]);
      if (!profile) throw new Error('This neighbour is not in your community.');
      return { profile, trust: trust || {}, reviews, items: items.map((i) => itemView(i)), me: userId === m.user.id };
    },

    // ----- notifications -----
    async notifications() { const m = await me(); return one(sb.from('notifications').select('*').eq('user_id', m.user.id).order('created_at', { ascending: false }).limit(100)); },
    async markRead(id) { return one(sb.from('notifications').update({ read: true }).eq('id', id)); },
    async markAllRead() { const m = await me(); return one(sb.from('notifications').update({ read: true }).eq('user_id', m.user.id).eq('read', false)); },
    async unreadCount() { const m = await me(); if (!m.user) return 0; const { count } = await sb.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', m.user.id).eq('read', false); return count || 0; },

    // ----- earnings -----
    async earnings() {
      const m = await me();
      const [e, pays, done] = await Promise.all([
        rpc('earnings'),
        one(sb.from('payouts').select('*').eq('user_id', m.user.id).order('created_at', { ascending: false }).limit(20)),
        one(sb.from('bookings').select(BOOKING_COLS).eq('owner_id', m.user.id).eq('status', 'returned').order('updated_at', { ascending: false }).limit(20)),
      ]);
      const tx = [
        ...done.map((b) => ({ at: b.updated_at, what: (b.item && b.item.name) + ' · ' + ((b.renter && b.renter.name) || ''), days: b.days, amt: Number(b.rent) + Number(b.deduction), cash: b.method === 'cash' })),
        ...pays.map((p) => ({ at: p.created_at, what: 'payout', amt: -Number(p.amount) })),
      ].sort((a, b) => (a.at < b.at ? 1 : -1));
      return { balance: Number(e.earned) - Number(e.paid_out), month: Number(e.month), monthCount: e.month_count, tx, bank: m.profile.bank_last4 ? (m.profile.bank_name || 'Bank') + ' ••••' + m.profile.bank_last4 : null };
    },
    async payout() { return rpc('request_payout'); },

    // ----- safety -----
    async report({ itemId, userId, reason, note }) {
      const m = await me();
      return one(sb.from('reports').insert({ reporter_id: m.user.id, community_id: m.community.id, item_id: itemId || null, user_id: userId || null, reason, note: note || '' }));
    },
    async block(userId) { const m = await me(); return one(sb.from('blocks').upsert({ blocker_id: m.user.id, blocked_id: userId })); },
    async unblock(userId) { const m = await me(); return one(sb.from('blocks').delete().eq('blocker_id', m.user.id).eq('blocked_id', userId)); },
    async blocked() { const m = await me(); return one(sb.from('blocks').select('blocked_id, who:profiles!blocks_blocked_id_fkey(name)').eq('blocker_id', m.user.id)); },
  };

  // ----- small UI helpers shared by every screen -----
  const UI_CSS = '@keyframes sw-up{from{opacity:0;transform:translate(-50%,16px)}}@keyframes sw-sheet{from{transform:translateY(100%)}}@keyframes sw-fade{from{opacity:0}}'
    + '.sw-veil{animation:sw-fade 220ms ease both}.sw-sheet{animation:sw-sheet 380ms cubic-bezier(.22,1,.36,1) both}.sw-toast{animation:sw-up 320ms cubic-bezier(.22,1,.36,1) both}'
    + '@media (prefers-reduced-motion: reduce){.sw-veil,.sw-sheet,.sw-toast{animation:none}}'
    + '.sw-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);max-width:340px;padding:12px 16px;border-radius:14px;background:#0F1B1E;color:#FFFFFF;font:600 14px/1.4 "Nunito Sans",system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.25);z-index:1000}'
    + '.sw-veil{position:fixed;inset:0;background:rgba(15,27,30,.4);z-index:999;display:flex;align-items:flex-end;justify-content:center}'
    + '.sw-sheet{width:min(390px,100vw);box-sizing:border-box;padding:20px 20px 28px;border-radius:28px 28px 0 0;background:rgba(255,255,255,.92);-webkit-backdrop-filter:blur(28px);backdrop-filter:blur(28px);font-family:"Nunito Sans",system-ui,sans-serif;color:#0F1B1E;display:flex;flex-direction:column;gap:10px}'
    + '.sw-sheet h2{margin:0 0 4px;font-size:20px;font-weight:800}.sw-sheet p{margin:0;font-size:14px;color:#5A686B}'
    + '.sw-sheet button,.sw-sheet textarea{font:inherit}.sw-sheet button{min-height:52px;border-radius:14px;border:1.5px solid #DBE3E3;background:#FFFFFF;font-size:16px;font-weight:700;cursor:pointer;color:#0F1B1E}'
    + '.sw-sheet button.sw-main{background:#FF6B4A;border-color:#FF6B4A;color:#2A0D06}.sw-sheet button.sw-danger{color:#B23A1E;border-color:#F2542F}'
    + '.sw-sheet textarea{border:1px solid #DBE3E3;border-radius:14px;padding:12px 14px;font-size:16px;resize:none}'
    + '.sw-sheet button:focus-visible,.sw-sheet textarea:focus-visible{outline:2px solid #FF6B4A;outline-offset:2px}';
  function css() { if (!document.getElementById('sw-ui')) { const st = document.createElement('style'); st.id = 'sw-ui'; st.textContent = UI_CSS; document.head.appendChild(st); } }
  SW.toast = (msg) => {
    css();
    const el = document.createElement('div'); el.className = 'sw-toast'; el.setAttribute('role', 'status'); el.textContent = msg;
    document.body.appendChild(el); setTimeout(() => el.remove(), 3800);
  };
  // A bottom sheet with choices. options: [{ label, value, kind: 'main' | 'danger' }]. With note: true it adds a text box.
  // Resolves to { value, note } or null when closed.
  SW.choose = (title, options, { text = '', note = false, cancel = 'Cancel' } = {}) => new Promise((done) => {
    css();
    const prev = document.activeElement;
    const veil = document.createElement('div'); veil.className = 'sw-veil';
    const sheet = document.createElement('div'); sheet.className = 'sw-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
    const h = document.createElement('h2'); h.textContent = title; h.id = 'sw-sheet-h'; sheet.setAttribute('aria-labelledby', 'sw-sheet-h'); sheet.appendChild(h);
    if (text) { const p = document.createElement('p'); p.textContent = text; sheet.appendChild(p); }
    let area = null;
    if (note) { area = document.createElement('textarea'); area.rows = 3; area.setAttribute('aria-label', typeof note === 'string' ? note : 'Note'); area.placeholder = typeof note === 'string' ? note : ''; sheet.appendChild(area); }
    const close = (v) => { veil.remove(); document.removeEventListener('keydown', key); if (prev && prev.focus) prev.focus(); done(v); };
    const key = (e) => { if (e.key === 'Escape') close(null); };
    options.forEach((o) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = o.label; if (o.kind) b.className = 'sw-' + o.kind; b.onclick = () => close({ value: o.value, note: area ? area.value.trim() : '' }); sheet.appendChild(b); });
    const c = document.createElement('button'); c.type = 'button'; c.textContent = cancel; c.onclick = () => close(null); sheet.appendChild(c);
    veil.onclick = (e) => { if (e.target === veil) close(null); };
    document.addEventListener('keydown', key);
    veil.appendChild(sheet); document.body.appendChild(veil);
    (sheet.querySelector('textarea, button') || c).focus();
  });
  // Run an action, show its error as a toast. Returns the result or undefined.
  SW.run = async (fn, okMsg) => { try { const r = await fn(); if (okMsg) SW.toast(okMsg); return r; } catch (e) { SW.toast(e.message || 'Something went wrong. Try again.'); return undefined; } };
  SW.lang = () => { try { return localStorage.getItem('sewalah-lang') === 'ms' ? 'ms' : 'en'; } catch (_) { return 'en'; } };
  SW.fmtDate = (iso, lang) => new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString(lang === 'ms' ? 'ms-MY' : 'en-MY', { day: 'numeric', month: 'short' });
  SW.ago = (iso, lang) => {
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000), ms = lang === 'ms';
    if (m < 1) return ms ? 'Baru sahaja' : 'Just now';
    if (m < 60) return m + (ms ? ' minit lalu' : ' min ago');
    if (m < 1440) { const h = Math.round(m / 60); return h + (ms ? ' jam lalu' : (h === 1 ? ' hour ago' : ' hours ago')); }
    const d = Math.round(m / 1440); return d === 1 ? (ms ? 'Semalam' : 'Yesterday') : d + (ms ? ' hari lalu' : ' days ago');
  };
  // Share a link with the phone's share sheet, or copy it.
  SW.share = async (title, url) => {
    const ms = SW.lang() === 'ms';
    try { if (navigator.share) { await navigator.share({ title, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); SW.toast(ms ? 'Pautan disalin.' : 'Link copied.'); } catch (_) { SW.toast(url); }
  };
  // Pick a photo file from the device.
  SW.pickFile = (accept = 'image/*') => new Promise((done) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept;
    inp.onchange = () => done(inp.files && inp.files[0] ? inp.files[0] : null); inp.click();
  });
  window.SW = SW;
})();
