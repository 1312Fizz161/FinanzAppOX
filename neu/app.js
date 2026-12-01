/* Juna & Matti – neu aufgebaut (Version 0.5; 1.0 wird die Vollversion auf eigenem Server)
   Unten zwei Punkte:
   1. „Start“: Uhrzeit, Datum und die anderen Personen. Auf der Seite einer Person stehen die Geschenke
      (Plus/Minus, Kaufen, Leihen), das Geld, das sie dir schuldet, und eine Liste zum Abhaken.
   2. „Ich schulde“: was du anderen noch schuldest (nur Geliehenes, Geld und offene Sachen, keine Käufe).
   Admin (mit dem bisherigen Admin-Passwort): legt Namen, Emojis, Preise und Anzahl der Geschenke für alle fest.
   Jede Person kann die Namen unter „Erweiterte Einstellungen“ nur für sich ändern.
   „Anmelden als“ (nur Admin): ein Tipp, und man sieht die App wie ein anderes Konto; Änderungen gehen an dieses Konto.
   Daten: ge/meta (Personen, Konten, Geschenke für alle) und ge_entries (jeder Eintrag ein eigenes Dokument).
   Beim ersten Start werden Personen und Konten aus dem bisherigen Stand (app/state) übernommen;
   app/state wird dabei nur gelesen und nie verändert. */
(() => {
  'use strict';

  /* ---------- Grundlagen ---------- */
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* blockiert */ } }, del: (k) => { try { localStorage.removeItem(k); } catch { /* blockiert */ } } };
  const SKEY = 'finanzappox.session'; // dieselbe Anmeldung wie in der bisherigen App (die Konten werden übernommen)
  const LKEY = 'finanzappox.lang';
  const LOCAL = 'ge.local'; // Ablage im Browser, wenn kein Online-Speicher da ist
  const OLD_LOCAL = 'finanzappox.v1'; // bisheriger Stand im Browser
  const META = 'ge/meta', ENTRIES = 'ge_entries', OLD = 'app/state';
  const VERSION = '0.5'; // wird unter dem Datum („V. 0.5“) und in den Einstellungen angezeigt
  // Neuigkeiten: jede erscheint einmal je Konto auf der Startseite
  const NEWS = [
    { id: 'neu-0.6', de: 'Die App ist neu aufgebaut. Unten gibt es zwei Punkte: Hier unter „Start“ tippst du auf eine Person und trägst Geschenke, Geld und offene Sachen ein. Unter „Ich schulde“ siehst du, was du anderen noch schuldest.', en: 'The app has been rebuilt. There are two items at the bottom: here under “Home” tap a person to add gifts, money and open things. “I owe” shows what you still owe others.' },
    { id: 'admin-0.7', de: 'Neu: Die Geschenke haben Emojis. Der Admin legt Namen, Emojis und Preise für alle fest. Unter Einstellungen › Erweiterte Einstellungen kannst du die Namen nur für dich ändern.', en: 'New: gifts have emojis. The admin sets names, emojis and prices for everyone. Under Settings › Advanced settings you can change the names just for yourself.' },
    { id: 'ver-label', de: 'Neu: Unter dem Datum steht jetzt ganz klein die Version.', en: 'New: the version is now shown in small print under the date.' },
    { id: 'view-as-0.8', admin: true, de: 'Neu für Admins: Ganz oben in den Einstellungen steht „Anmelden als“. Ein Tipp auf ein Konto, und du bist sofort dort angemeldet und bleibst Admin. Oben siehst du, als wer du die App gerade siehst; ein Tipp darauf bringt dich zurück.', en: 'New for admins: “Sign in as” is at the very top of Settings. Tap an account and you are signed in there right away, and you stay admin. The bar at the top shows whose app you are seeing; tap it to come back.' }
  ];
  const ADMIN_HASH = '8a57b24a425eba4a232e88212eade47de5ab8e1510dae5e338b6417eb6e6572d'; // dasselbe Admin-Passwort wie bisher (Salz „fx1“)
  const GIFT_EMOJI = '🎁';
  // Emoji-Auswahl: alle Emojis nach Gruppen (emojis.js wie bisher), sonst eine kleine Auswahl
  const EMOJI_GROUPS = (Array.isArray(window.EMOJI_GROUPS) && window.EMOJI_GROUPS.length ? window.EMOJI_GROUPS
    : [['🎁', 'Auswahl', '🎁 🎀 🎉 🎈 🧸 🍫 🍬 🍭 🍪 🍰 🧁 🍩 ☕ 🍵 🧃 🥤 🍕 🍔 🍟 🥨 🥐 🍞 🧀 🍎 🍓 🍒 🍉 💐 🌹 🌸 🍀 ⭐ 💎 👕 👟 🎮 📚 🎧 📱 💡 🕯️']])
    .map(([icon, label, list]) => ({ icon: String(icon), label: String(label), list: String(list).split(' ').filter(Boolean) }));
  const LIFT_DEFAULT = 25, LIFT_MIN = -60, LIFT_MAX = 240;
  const DEFAULT_PRICES = [1500, 500, 300];

  let lang = ls.get(LKEY) === 'en' ? 'en' : 'de';
  const T = (de, en) => (lang === 'en' ? en : de);
  const LOC = () => (lang === 'en' ? 'en-GB' : 'de-DE');
  const money = (cents) => new Intl.NumberFormat(LOC(), { style: 'currency', currency: 'EUR' }).format((Number(cents) || 0) / 100);
  const qn = (x) => Math.round(Number(x) * 1000) / 1000;
  const fmtQty = (n) => new Intl.NumberFormat(LOC(), { maximumFractionDigits: 3 }).format(qn(n));
  // Betrag in Cent für q Stück; Bruchteile von Cent werden aufgerundet (z. B. 0,333 × 15 € = 5,00 €)
  const amountOf = (q, price) => Math.ceil(Math.round(q * price * 1e4) / 1e4 - 1e-9);
  // Anzahl: Komma oder Punkt, bis zu drei Nachkommastellen, 0,001 bis 99
  const parseQty = (s) => {
    const t = String(s).trim().replace(',', '.');
    if (!/^(\d{1,2}(\.\d{0,3})?|\.\d{1,3})$/.test(t)) return NaN;
    const n = qn(parseFloat(t));
    return n >= 0.001 && n <= 99 ? n : NaN;
  };
  // Geldbetrag in Cent: „5“, „5,50“, „5.5 €“
  const parseCents = (s) => {
    const t = String(s).trim().replace(/€|\s/g, '').replace(',', '.');
    if (!/^(\d{1,6}(\.\d{0,2})?|\.\d{1,2})$/.test(t)) return NaN;
    return Math.round(parseFloat(t) * 100);
  };
  const priceStr = (cents) => new Intl.NumberFormat(LOC(), { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }).format((Number(cents) || 0) / 100);
  const dayStr = (ts) => new Intl.DateTimeFormat(LOC(), { day: 'numeric', month: 'short' }).format(new Date(ts || Date.now()));

  // Passwort-Prüfsumme wie in der bisherigen App (SHA-256 aus Salz und Passwort), damit alle Passwörter gültig bleiben
  async function hashPw(salt, pw) {
    const text = salt + ':' + pw;
    if (window.crypto && crypto.subtle) {
      const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, '0')).join('');
    }
    let a = 0x811c9dc5, out = '';
    for (let r = 0; r < 8; r++) { for (const c of text) { a ^= c.codePointAt(0) + r; a = Math.imul(a, 0x01000193) >>> 0; } out += a.toString(16).padStart(8, '0'); }
    return 'x' + out;
  }

  /* ---------- Symbole ---------- */
  const ICON = {
    people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5c.6-3.3 2.8-5.2 5.5-5.2s4.9 1.9 5.5 5.2"/><circle cx="17.2" cy="9.2" r="2.6"/><path d="M15.6 14.6c2.6-.5 4.6 1.2 5.1 4.5"/></svg>',
    owe: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    gift: '<svg viewBox="0 0 24 24"><rect x="3.5" y="8" width="17" height="4.2" rx="1.2"/><path d="M5.2 12.2V20h13.6v-7.8M12 8v12M12 8c-1.6 0-4.6-.6-4.6-2.6 0-1.4 1.6-1.9 2.8-1.1C11.4 5.1 12 8 12 8zm0 0c1.6 0 4.6-.6 4.6-2.6 0-1.4-1.6-1.9-2.8-1.1C12.6 5.1 12 8 12 8z"/></svg>',
    done: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.8 2.8L16.2 9.6"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'
  };

  /* ---------- Zustand ---------- */
  let meta = null; // { people: {id: {name, photo, order}}, accounts: {id: {..., names: {giftId: eigener Name}}}, gifts: [{id, name, emoji, price}] }
  let entries = new Map(); // offene Einträge (Käufe bleiben als Verlauf gespeichert)
  let session = readSession();
  let ready = false, mode = 'local', failMsg = '';
  let db = null, metaRef = null, col = null, cloudUid = null, migrating = false;
  const drafts = {}; // Eingaben, die beim Neuzeichnen erhalten bleiben
  const ui = { tab: 'start', person: null, sheet: null, qty: {}, anim: null, pwOpen: false, pwErr: '', pwOk: '', photoSure: false, loginPick: null, loginMode: 'login', loginErr: '', slow: false, page: 'main', adminOpen: false, adminErr: '', picker: null, pickGroup: 0 };

  // Eigenes Konto der Anmeldung; im Admin-Modus kann man die App wie ein anderes Konto sehen („Anmelden als“, wie bisher)
  const realAccount = () => (session && meta && meta.accounts[session.accountId] ? Object.assign({ id: session.accountId }, meta.accounts[session.accountId]) : null);
  const viewedAccount = () => (session && session.admin && session.viewAs && session.viewAs !== session.accountId && meta && meta.accounts[session.viewAs] && realAccount() ? Object.assign({ id: session.viewAs }, meta.accounts[session.viewAs]) : null);
  const account = () => viewedAccount() || realAccount();
  const myPid = () => { const a = account(); return a && meta.people[a.personId] ? a.personId : null; };
  const order = (id) => Number((meta.people[id] || {}).order) || 0;
  const peopleIds = () => Object.keys(meta.people).sort((a, b) => order(a) - order(b) || a.localeCompare(b));
  const nameOf = (pid) => { const p = meta && meta.people[pid]; return (p && String(p.name || '').trim()) || T('Person', 'Person'); };
  const personOf = (aid) => (meta.accounts[aid] || {}).personId;
  const lift = () => { const a = realAccount(); return a ? a.lift : LIFT_DEFAULT; }; // Höhe der Leiste gehört zum Gerät des Admins, auch in der Admin-Ansicht
  const clock12 = () => { const a = account(); return !!(a && a.clock === '12'); };
  const adminOn = () => !!(session && session.admin && realAccount()); // Admin-Modus an (auch während „Anmelden als“)
  const isViewing = () => !!viewedAccount();
  const isAdmin = () => adminOn() && !isViewing(); // Admin-Rechte wirken nur als man selbst (wie bisher)
  const giftList = () => meta.gifts;
  const myNames = () => { const a = account(); return (a && a.names) || {}; };
  // Name, wie ihn der Admin festgelegt hat (sonst „Geschenk N“), und wie die angemeldete Person ihn sieht (eigener Name zuerst)
  const giftBase = (g, i) => String(g.name || '').trim() || T('Geschenk', 'Gift') + ' ' + (i + 1);
  const giftLabel = (g, i) => String(myNames()[g.id] || '').trim() || giftBase(g, i);
  // Name und Emoji eines Eintrags: das Geschenk von heute, sonst was beim Eintragen galt
  const entryGift = (e) => {
    const list = giftList(), i = list.findIndex((g) => g.id === e.gift);
    if (i >= 0) return { label: giftLabel(list[i], i), emoji: list[i].emoji };
    return { label: String(e.name || '').trim() || T('Geschenk', 'Gift') + ' ' + (e.no || 1), emoji: e.emoji || GIFT_EMOJI };
  };

  function defaultCatalog(items) {
    const list = Array.isArray(items) ? items : [];
    const n = Math.max(3, Math.min(list.length, 12));
    return Array.from({ length: n }, (_, i) => {
      const p = list[i] && Number(list[i].price);
      return { id: 'g' + (i + 1), name: '', emoji: GIFT_EMOJI, price: Number.isFinite(p) && p >= 0 ? Math.round(p * 100) : (DEFAULT_PRICES[i] || 1000) };
    });
  }

  // Übernahme aus dem bisherigen Stand: Personen (Name, Foto), Konten (Passwörter, Sprache, Uhr, Menü-Höhe) und Preise
  function metaFromOld(old) {
    const m = { v: 2, people: {}, accounts: {}, gifts: [], oldItems: [], ts: Date.now() };
    const items = old && Array.isArray(old.items) ? old.items.map((it) => ({ price: Number(it && it.price) })) : [];
    m.oldItems = items;
    (old && Array.isArray(old.people) ? old.people : []).forEach((p, i) => {
      if (p && p.id) m.people[p.id] = { name: String(p.name || ''), photo: typeof p.photo === 'string' ? p.photo : '', order: i };
    });
    (old && Array.isArray(old.accounts) ? old.accounts : []).forEach((a) => {
      if (!a || !a.id || !a.salt || !a.hash || !m.people[a.personId]) return;
      m.accounts[a.id] = { user: String(a.user || ''), personId: a.personId, salt: a.salt, hash: a.hash, lang: a.lang === 'en' ? 'en' : 'de', clock: a.clock === '12' ? '12' : '24', lift: typeof a.dockLift === 'number' ? a.dockLift : LIFT_DEFAULT, seen: [], names: {} };
    });
    m.gifts = defaultCatalog(items);
    return m;
  }
  function normalizeMeta(d) {
    const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const m = { v: 2, people: {}, accounts: {}, gifts: [], catalogs: {}, oldItems: Array.isArray(d && d.oldItems) ? d.oldItems : [], ts: Number(d && d.ts) || 0 };
    const P = obj(d && d.people), A = obj(d && d.accounts), C = obj(d && d.catalogs);
    Object.keys(P).forEach((id) => { const p = obj(P[id]); m.people[id] = { name: String(p.name || ''), photo: typeof p.photo === 'string' ? p.photo : '', order: Number(p.order) || 0 }; });
    Object.keys(A).forEach((id) => {
      const a = obj(A[id]);
      if (!a.salt || !a.hash || !a.personId) return;
      const l = Number(a.lift);
      m.accounts[id] = { user: String(a.user || ''), personId: String(a.personId), salt: String(a.salt), hash: String(a.hash), lang: a.lang === 'en' ? 'en' : 'de', clock: a.clock === '12' ? '12' : '24', lift: a.lift != null && Number.isFinite(l) ? Math.max(LIFT_MIN, Math.min(LIFT_MAX, Math.round(l))) : LIFT_DEFAULT, seen: Array.isArray(a.seen) ? a.seen.map(String) : [], names: {} };
      const N = obj(a.names); // eigene Namen; leer heißt: Name vom Admin
      Object.keys(N).forEach((k) => { const v = String(N[k] == null ? '' : N[k]).slice(0, 24); if (v.trim()) m.accounts[id].names[k] = v; });
    });
    Object.keys(C).forEach((pid) => {
      if (!Array.isArray(C[pid])) return;
      m.catalogs[pid] = C[pid].filter((g) => g && g.id).slice(0, 20).map((g) => ({ id: String(g.id), name: String(g.name || '').slice(0, 24), price: Math.max(0, Math.round(Number(g.price) || 0)) }));
    });
    // Geschenke für alle (legt der Admin fest). Stand 0.6 hatte sie je Person: dann gelten die der ersten Person
    let src = Array.isArray(d && d.gifts) ? d.gifts : null;
    if (!src) {
      const first = Object.keys(m.people).sort((a, b) => m.people[a].order - m.people[b].order).find((pid) => m.catalogs[pid] && m.catalogs[pid].length);
      src = first ? m.catalogs[first] : defaultCatalog(m.oldItems);
    }
    m.gifts = src.filter((g) => g && g.id).slice(0, 20).map((g) => ({ id: String(g.id), name: String(g.name || '').slice(0, 24), emoji: typeof g.emoji === 'string' && g.emoji.trim() ? g.emoji.trim().slice(0, 16) : GIFT_EMOJI, price: Math.max(0, Math.round(Number(g.price) || 0)) }));
    if (!m.gifts.length) m.gifts = defaultCatalog(m.oldItems);
    return m;
  }
  function normEntry(id, b) {
    if (!b || typeof b !== 'object' || !['buy', 'loan', 'money', 'todo'].includes(b.kind) || !b.from || !b.to) return null;
    return { id, kind: b.kind, from: String(b.from), to: String(b.to), gift: String(b.gift || ''), no: Number(b.no) || 0, name: String(b.name || ''), emoji: String(b.emoji || ''), price: Math.round(Number(b.price) || 0), qty: qn(Number(b.qty) || 0), amount: Math.max(0, Math.round(Number(b.amount) || 0)), text: String(b.text || ''), ts: Number(b.ts) || 0, by: String(b.by || '') };
  }
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const deepMerge = (a, b) => { const out = Object.assign({}, a); Object.keys(b).forEach((k) => { out[k] = isObj(b[k]) && isObj(out[k]) ? deepMerge(out[k], b[k]) : b[k]; }); return out; };

  // Was eine Person mir schuldet (Geliehenes und Geld) und was sie mir noch bringen soll (Liste)
  const all = () => [...entries.values()];
  const owedItems = (debtor, creditor) => all().filter((e) => e.from === creditor && e.to === debtor && (e.kind === 'loan' || e.kind === 'money')).sort((a, b) => a.ts - b.ts);
  const todosOf = (debtor, creditor) => all().filter((e) => e.from === creditor && e.to === debtor && e.kind === 'todo').sort((a, b) => a.ts - b.ts);
  const sumOf = (list) => list.reduce((s, e) => s + (e.kind === 'todo' ? 0 : e.amount), 0);
  const iOwe = (me) => all().filter((e) => e.to === me && e.kind !== 'buy' && meta.people[e.from]);
  const visibleNews = (acc) => (isViewing() || !acc ? [] : NEWS.filter((n) => !(acc.seen || []).includes(n.id) && (!n.admin || isAdmin())));

  /* ---------- Anmeldung ---------- */
  function readSession() {
    try { const s = JSON.parse(sessionStorage.getItem(SKEY) || 'null'); if (s && s.accountId) return s; } catch { /* leer */ }
    try { const s = JSON.parse(localStorage.getItem(SKEY) || 'null'); if (s && s.accountId) return s; } catch { /* leer */ }
    return null;
  }
  function saveSession() {
    try {
      localStorage.removeItem(SKEY); sessionStorage.removeItem(SKEY);
      if (session) (session.keep === false ? sessionStorage : localStorage).setItem(SKEY, JSON.stringify(session));
    } catch { /* Browser-Speicher blockiert: die Kopie im Online-Speicher hält die Anmeldung */ }
    if (!db || !cloudUid) return;
    const ref = db.doc('data/users/' + cloudUid + '/session'); // privater Bereich dieses claude.ai-Kontos, wie bisher
    if (session && session.keep !== false) ref.set({ accountId: session.accountId, user: session.user, admin: !!session.admin }).catch(() => {});
    else ref.delete().catch(() => {});
  }
  async function restoreCloudSession() {
    if (session || !db || !cloudUid) return;
    try {
      const s = await db.doc('data/users/' + cloudUid + '/session').get();
      const d = s.exists ? s.data() : null;
      if (d && d.accountId) { session = { accountId: d.accountId, user: d.user, admin: !!d.admin, keep: true }; ls.set(SKEY, JSON.stringify(session)); }
    } catch { /* keine gespeicherte Anmeldung */ }
  }

  /* ---------- Speicher ---------- */
  function readOldLocal() { try { return JSON.parse(ls.get(OLD_LOCAL) || 'null'); } catch { return null; } }
  function persistLocal() { if (mode === 'local') ls.set(LOCAL, JSON.stringify({ meta, entries: all() })); }
  function startLocal() {
    mode = 'local';
    let saved = null;
    try { saved = JSON.parse(ls.get(LOCAL) || 'null'); } catch { saved = null; }
    meta = saved && saved.meta ? normalizeMeta(saved.meta) : metaFromOld(readOldLocal());
    entries = new Map(((saved && saved.entries) || []).map((e) => [e.id, normEntry(e.id, e)]).filter(([, e]) => e));
    ready = true;
    persistLocal();
    render();
  }
  async function connect() {
    if (!(window.claude && window.claude.use)) { startLocal(); return; }
    let d = null;
    try { d = await window.claude.use('db'); } catch { d = null; }
    if (!d) { startLocal(); return; }
    try { const u = await window.claude.use('user'); cloudUid = u ? await u.id() : null; } catch { cloudUid = null; }
    db = d; mode = 'cloud';
    metaRef = db.doc(META);
    col = db.collection(ENTRIES);
    await restoreCloudSession();
    if (session && session.keep !== false) saveSession(); // Kopie der Anmeldung aktuell halten
    metaRef.onSnapshot(async (snap) => {
      if (!snap.exists) {
        if ((snap.metadata && snap.metadata.fromCache) || migrating) return;
        migrating = true; // erster Start: aus dem bisherigen Stand übernehmen (app/state wird nur gelesen)
        try {
          // Nur ein Gerät übernimmt: kurze Sperre auf einem eigenen Dokument, danach nochmal nachsehen
          const lock = db.doc('ge/migrate');
          const got = typeof lock.acquire === 'function' ? await lock.acquire({ holder: 'tab-' + uid(), ttlMs: 20000 }).catch(() => null) : null;
          if (!got || got.acquired !== false) {
            let old = null;
            try { const o = await db.doc(OLD).get(); old = o.exists ? o.data() : null; } catch { old = null; }
            const m = metaFromOld(old || readOldLocal());
            try { const again = await metaRef.get(); if (!again.exists) await metaRef.set(m); } catch { meta = normalizeMeta(m); ready = true; render(); }
          }
        } finally { migrating = false; }
        return;
      }
      meta = normalizeMeta(metaPending ? deepMerge(snap.data(), metaPending) : snap.data());
      ready = true;
      if (session && !meta.accounts[session.accountId]) { session = null; saveSession(); }
      syncLang();
      render();
    }, () => { failMsg = T('Keine Verbindung zum Online-Speicher.', 'No connection to the online storage.'); render(); });
    col.onSnapshot((snap) => {
      entries = new Map(snap.docs.filter((x) => x.exists).map((x) => [x.id, normEntry(x.id, x.data())]).filter(([, e]) => e));
      render();
    }, () => {});
  }
  const failSave = () => showToast(T('Das konnte gerade nicht gespeichert werden.', 'That could not be saved right now.'));
  // Immer nur ein Schreibvorgang je Dokument: Änderungen, die währenddessen kommen, werden gesammelt und danach in einem Rutsch geschrieben
  let metaPending = null, metaBusy = false;
  async function flushMeta() {
    metaBusy = true;
    while (metaPending) {
      const p = metaPending;
      metaPending = null;
      try { await metaRef.update(Object.assign({}, p, { ts: Date.now() })); } catch { failSave(); }
    }
    metaBusy = false;
  }
  function patchMeta(patch) {
    meta = normalizeMeta(deepMerge(meta, patch));
    meta.ts = Date.now();
    if (mode === 'cloud') { metaPending = metaPending ? deepMerge(metaPending, patch) : patch; if (!metaBusy) flushMeta(); } else persistLocal();
    render();
  }
  const chains = {};
  const writeEntry = (id, fn) => { chains[id] = (chains[id] || Promise.resolve()).then(fn).catch(failSave); };
  function putEntry(e) {
    entries.set(e.id, e);
    if (mode === 'cloud') { const data = Object.assign({}, e); delete data.id; writeEntry(e.id, () => col.doc(e.id).set(data)); } else persistLocal();
    render();
  }
  function dropEntry(id) {
    entries.delete(id);
    if (mode === 'cloud') writeEntry(id, () => col.doc(id).delete()); else persistLocal();
    render();
  }
  function syncLang() {
    const a = account();
    if (a && a.lang !== lang) { lang = a.lang; ls.set(LKEY, lang); document.documentElement.lang = lang; }
  }

  /* ---------- Darstellung ---------- */
  const COLORS = [['#ff8a65', '#ff5252'], ['#64b5f6', '#5c6bc0'], ['#81c784', '#26a69a'], ['#ba68c8', '#7e57c2'], ['#ffd54f', '#ffa726'], ['#4dd0e1', '#29b6f6']];
  function avatar(pid, cls) {
    const p = meta.people[pid] || {};
    if (p.photo) return `<span class="av ${cls} photo" style="background-image:url('${esc(p.photo)}')" aria-hidden="true"></span>`;
    const c = COLORS[Math.max(0, peopleIds().indexOf(pid)) % COLORS.length];
    return `<span class="av ${cls}" style="background:linear-gradient(145deg, ${c[0]}, ${c[1]})" aria-hidden="true">${esc(nameOf(pid).charAt(0).toUpperCase())}</span>`;
  }
  // Uhrzeit für die Startseite; bei 12 Stunden steht AM/PM klein dahinter, damit nichts umbricht
  const clockHtml = () => {
    const parts = new Intl.DateTimeFormat(LOC(), { hour: clock12() ? 'numeric' : '2-digit', minute: '2-digit', hour12: clock12() }).formatToParts(new Date());
    const ap = parts.filter((x) => x.type === 'dayPeriod').map((x) => x.value).join('').trim();
    const hm = parts.filter((x) => x.type !== 'dayPeriod').map((x) => x.value).join('').trim();
    return esc(hm) + (ap ? `<span class="ap">${esc(ap)}</span>` : '');
  };
  const dateStr = () => new Intl.DateTimeFormat(LOC(), { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  function loadingHtml() {
    return `<section class="center-screen" data-key="loading"><div class="spinner"></div><p>${esc(failMsg || T('Wird geladen …', 'Loading …'))}</p>
      ${failMsg || ui.slow ? `<button class="btn ghost" data-a="reload">${T('Nochmal versuchen', 'Try again')}</button>` : ''}</section>`;
  }

  function loginHtml() {
    const accs = Object.keys(meta.accounts).filter((aid) => meta.people[personOf(aid)]).sort((a, b) => order(personOf(a)) - order(personOf(b)));
    if (ui.loginMode === 'register' || !accs.length) return registerHtml(accs.length > 0);
    const pick = ui.loginPick && meta.accounts[ui.loginPick] ? ui.loginPick : null;
    return `
    <section class="login" data-key="login">
      <div class="lg-top"><div class="lg-logo">${ICON.gift}</div><h1>Juna &amp; Matti</h1><p>${pick ? T('Gib dein Passwort ein.', 'Enter your password.') : T('Wer bist du?', 'Who are you?')}</p></div>
      ${pick ? `
      <div class="lg-who">${avatar(personOf(pick), 'xl')}<b>${esc(nameOf(personOf(pick)))}</b></div>
      <input id="login-pass" class="field" type="password" placeholder="${T('Passwort', 'Password')}" autocomplete="current-password" enterkeyhint="go">
      <label class="keep"><input id="login-keep" type="checkbox" checked><span>${T('Angemeldet bleiben', 'Stay logged in')}</span></label>
      ${ui.loginErr ? `<p class="err">${esc(ui.loginErr)}</p>` : ''}
      <button class="btn" data-a="login-submit">${T('Anmelden', 'Log in')}</button>
      <button class="link" data-a="login-back">${T('Andere Person wählen', 'Choose someone else')}</button>` : `
      <div class="lg-list">${accs.map((aid) => `
        <button class="lg-acc" data-key="a-${esc(aid)}" data-a="login-pick" data-k="${esc(aid)}">${avatar(personOf(aid), 'lg')}<b>${esc(nameOf(personOf(aid)))}</b>${ICON.chev}</button>`).join('')}
      </div>
      <button class="link" data-a="reg-open">${T('Neues Konto erstellen', 'Create a new account')}</button>`}
    </section>`;
  }
  function registerHtml(canBack) {
    return `
    <section class="login" data-key="register">
      <div class="lg-top"><div class="lg-logo">${ICON.gift}</div><h1>Juna &amp; Matti</h1><p>${T('Neues Konto erstellen', 'Create a new account')}</p></div>
      <input id="reg-name" class="field" maxlength="24" placeholder="${T('Dein Name', 'Your name')}" autocomplete="username" value="${esc(drafts['reg-name'] || '')}">
      <input id="reg-pass" class="field" type="password" placeholder="${T('Passwort (mindestens 4 Zeichen)', 'Password (at least 4 characters)')}" autocomplete="new-password">
      <input id="reg-pass2" class="field" type="password" placeholder="${T('Passwort wiederholen', 'Repeat password')}" autocomplete="new-password" enterkeyhint="go">
      ${ui.loginErr ? `<p class="err">${esc(ui.loginErr)}</p>` : ''}
      <button class="btn" data-a="reg-submit">${T('Konto erstellen', 'Create account')}</button>
      ${canBack ? `<button class="link" data-a="login-back">${T('Zurück zur Anmeldung', 'Back to login')}</button>` : ''}
    </section>`;
  }

  function appHtml() {
    const me = myPid();
    if (ui.person && (!meta.people[ui.person] || ui.person === me)) ui.person = null;
    const page = ui.tab === 'owe' ? oweHtml(me) : ui.person ? personHtml(me, ui.person) : startHtml(me);
    const owe = iOwe(me).length, v = viewedAccount();
    return `${v ? `<button class="view-banner" data-key="vb" data-a="view-end">${ICON.eye}<span>${T('Admin-Ansicht', 'Admin view')}: <b>${esc(nameOf(v.personId))}</b></span><span class="vb-back">${T('Zurück', 'Back')}</span></button>` : ''}${page}
    <nav class="tabbar" data-key="tabbar" aria-label="${T('Menü', 'Menu')}">
      <button class="tab${ui.tab === 'start' ? ' on' : ''}" data-a="tab" data-k="start" aria-current="${ui.tab === 'start'}">${ICON.people}<span>${T('Start', 'Home')}</span></button>
      <button class="tab${ui.tab === 'owe' ? ' on' : ''}" data-a="tab" data-k="owe" aria-current="${ui.tab === 'owe'}">${ICON.owe}<span>${T('Ich schulde', 'I owe')}</span>${owe ? `<i class="badge">${owe}</i>` : ''}</button>
    </nav>`;
  }

  function startHtml(me) {
    const acc = account(), others = peopleIds().filter((p) => p !== me);
    const news = visibleNews(acc);
    return `
    <section class="page start" data-key="start">
      <div class="topbar"><span></span><button class="me-btn" data-a="sheet-account" aria-label="${T('Einstellungen', 'Settings')}">${avatar(me, 'sm')}</button></div>
      <div class="clock"><div class="time" id="clock-time">${clockHtml()}</div><div class="date" id="clock-date">${dateStr()}</div><div class="app-ver">V. ${VERSION}</div></div>
      ${news.length ? `
      <div class="news" data-key="news">${news.map((n) => `<p>${esc(T(n.de, n.en))}</p>`).join('')}
        <button class="pill" data-a="news-ok">${T('Verstanden', 'Got it')}</button></div>` : ''}
      <div class="people">${others.length ? others.map((pid) => {
        const owes = sumOf(owedItems(pid, me)), todos = todosOf(pid, me).length;
        const parts = [];
        if (owes > 0) parts.push(T(`schuldet dir ${money(owes)}`, `owes you ${money(owes)}`));
        if (todos) parts.push(T(`${todos} offen`, `${todos} open`));
        return `
        <button class="pcard" data-key="p-${esc(pid)}" data-a="open-person" data-k="${esc(pid)}">${avatar(pid, 'lg')}
          <span class="pc-txt"><b>${esc(nameOf(pid))}</b><small class="${owes > 0 ? 'owes' : ''}">${esc(parts.join(' · ') || T('Nichts offen', 'Nothing open'))}</small></span>${ICON.chev}
        </button>`;
      }).join('') : `<p class="empty">${T('Noch keine anderen Personen. Sie erscheinen hier, sobald sie ein Konto haben.', 'No other people yet. They appear here once they have an account.')}</p>`}</div>
    </section>`;
  }

  function personHtml(me, pid) {
    const gifts = giftList(), items = owedItems(pid, me), todos = todosOf(pid, me), total = sumOf(items);
    return `
    <section class="page person" data-key="person:${esc(pid)}">
      <header class="ph">
        <button class="icon-btn" data-a="back" aria-label="${T('Zurück', 'Back')}">${ICON.back}</button>
        <div class="ph-mid">${avatar(pid, 'md')}<b>${esc(nameOf(pid))}</b></div>
        <button class="icon-btn" data-a="sheet-gifts" aria-label="${isAdmin() ? T('Geschenke bearbeiten', 'Edit gifts') : T('Meine Geschenknamen', 'My gift names')}">${ICON.gear}</button>
      </header>
      <div class="sec">${T('Geschenke', 'Gifts')}</div>
      <div class="card gifts">${gifts.map((g, i) => {
        const q = ui.qty[g.id] || 1, amt = money(amountOf(q, g.price));
        return `
        <div class="gift" data-key="g-${esc(g.id)}" data-g="${esc(g.id)}">
          <div class="g-top"><span class="g-emo" aria-hidden="true">${esc(g.emoji)}</span><b>${esc(giftLabel(g, i))}</b><span class="g-price">${money(g.price)}</span></div>
          <div class="g-act">
            <div class="step"><button data-a="qty" data-d="-1" aria-label="${T('Weniger', 'Less')}">−</button><input class="qty" data-qty="${esc(g.id)}" inputmode="decimal" enterkeyhint="done" value="${fmtQty(q)}" aria-label="${T('Anzahl', 'Quantity')}"><button data-a="qty" data-d="1" aria-label="${T('Mehr', 'More')}">+</button></div>
            <button class="act buy" data-a="buy">${T('Kaufen', 'Buy')}<small>${amt}</small></button>
            <button class="act loan" data-a="loan">${T('Leihen', 'Lend')}<small>${amt}</small></button>
          </div>
        </div>`;
      }).join('')}</div>
      <div class="sec">${T('Geld', 'Money')}</div>
      <div class="card">
        <div class="total"><span>${esc(T(`${nameOf(pid)} schuldet dir insgesamt`, `${nameOf(pid)} owes you in total`))}</span><b class="${total > 0 ? 'owes' : ''}">${money(total)}</b></div>
        ${items.map((e) => lineHtml(e)).join('')}
        <div class="add"><input id="money-in" class="field" inputmode="decimal" enterkeyhint="done" placeholder="${T('Betrag in €', 'Amount in €')}" value="${esc(drafts['money-in'] || '')}" aria-label="${T('Betrag in Euro', 'Amount in euros')}"><button class="add-btn" data-a="add-money">${T('Bestätigen', 'Confirm')}</button></div>
      </div>
      <div class="sec">${T('Schuldet dir noch', 'Still owes you')}</div>
      <div class="card">
        <div class="add"><input id="todo-in" class="field" maxlength="80" enterkeyhint="done" placeholder="${T('z. B. Toast', 'e.g. toast')}" value="${esc(drafts['todo-in'] || '')}" aria-label="${T('Was schuldet die Person dir noch?', 'What does this person still owe you?')}"><button class="add-btn" data-a="add-todo">${T('Bestätigen', 'Confirm')}</button></div>
        ${todos.map((e) => lineHtml(e)).join('')}
      </div>
    </section>`;
  }
  // Eine offene Zeile (Geliehenes, Geld oder Sache); der Haken entfernt sie für beide
  function lineHtml(e) {
    if (e.kind === 'todo') {
      return `<div class="line todo" data-key="e-${esc(e.id)}"><button class="tick" data-a="settle" data-k="${esc(e.id)}" aria-label="${T('Abhaken', 'Tick off')}"></button><div class="l-txt"><b>${esc(e.text)}</b><small>${dayStr(e.ts)}</small></div></div>`;
    }
    const eg = e.kind === 'loan' ? entryGift(e) : null;
    const label = eg ? `${fmtQty(e.qty)}× ${esc(eg.emoji)} ${esc(eg.label)}` : T('Geld', 'Money');
    const sub = (e.kind === 'loan' ? (e.to === myPid() ? T('geliehen', 'borrowed') : T('geliehen', 'lent')) + ' · ' : '') + dayStr(e.ts);
    return `<div class="line" data-key="e-${esc(e.id)}"><div class="l-txt"><b>${label}</b><small>${sub}</small></div><span class="l-amt">${money(e.amount)}</span><button class="check" data-a="settle" data-k="${esc(e.id)}" aria-label="${T('Bezahlt, abhaken', 'Paid, tick off')}">${ICON.check}</button></div>`;
  }

  function oweHtml(me) {
    const mine = iOwe(me), byFrom = {};
    mine.forEach((e) => { (byFrom[e.from] = byFrom[e.from] || []).push(e); });
    const groups = peopleIds().filter((pid) => byFrom[pid]);
    return `
    <section class="page owe" data-key="owe">
      <div class="topbar"><h1>${T('Ich schulde', 'I owe')}</h1><button class="me-btn" data-a="sheet-account" aria-label="${T('Einstellungen', 'Settings')}">${avatar(me, 'sm')}</button></div>
      ${groups.length ? `
      <div class="owe-total"><span>${T('Insgesamt', 'In total')}</span><b>${money(sumOf(mine))}</b></div>
      ${groups.map((pid) => {
        const list = byFrom[pid].sort((a, b) => (a.kind === 'todo') - (b.kind === 'todo') || a.ts - b.ts);
        return `
      <div class="card owe-group" data-key="og-${esc(pid)}">
        <div class="og-head">${avatar(pid, 'md')}<b>${esc(nameOf(pid))}</b><span>${money(sumOf(list))}</span></div>
        ${list.map((e) => lineHtml(e)).join('')}
      </div>`;
      }).join('')}` : `
      <div class="empty-big">${ICON.done}<p>${T('Du schuldest gerade niemandem etwas.', 'You don’t owe anyone anything right now.')}</p></div>`}
    </section>`;
  }

  /* ---------- Einstellungen (Fenster von unten): Start, Erweitert, Admin ---------- */
  function settingsHtml() {
    const page = ui.page === 'adv' || (ui.page === 'admin' && adminOn()) ? ui.page : 'main';
    const title = page === 'adv' ? T('Erweiterte Einstellungen', 'Advanced settings') : page === 'admin' ? 'Admin' : T('Einstellungen', 'Settings');
    return `
    <div class="grab"></div>
    <div class="sh-head">${page === 'main' ? `<h2>${title}</h2>` : `<button class="sh-back" data-a="set-page" data-k="main">${ICON.back}<span>${T('Einstellungen', 'Settings')}</span></button>`}<button class="done" data-a="sheet-close">${T('Fertig', 'Done')}</button></div>
    <div class="sh-body" data-key="sh-${page}">
      ${page === 'main' ? '' : `<h2 class="sh-title">${title}</h2>`}
      ${page === 'adv' ? advHtml() : page === 'admin' ? adminHtml() : mainSetHtml()}
    </div>`;
  }
  // „Anmelden als“: alle Konten, das gerade gezeigte ist markiert; ein Tipp wechselt sofort (nur im Admin-Modus)
  function switcherHtml() {
    const real = realAccount(), cur = account();
    const accs = Object.keys(meta.accounts).filter((aid) => meta.people[personOf(aid)])
      .sort((a, b) => (a === real.id ? -1 : b === real.id ? 1 : order(personOf(a)) - order(personOf(b))));
    return `
      <div class="sec">${T('Anmelden als', 'Sign in as')}</div>
      <div class="who-list">${accs.map((aid) => `<button class="who${cur.id === aid ? ' on' : ''}" data-key="w-${esc(aid)}" data-a="view-as" data-k="${esc(aid)}" aria-pressed="${cur.id === aid}">${avatar(personOf(aid), 'xs')}<span>${esc(nameOf(personOf(aid)))}</span></button>`).join('')}</div>`;
  }
  // Hinweis in der Admin-Ansicht mit dem Weg zurück
  function viewNoteHtml() {
    const v = viewedAccount(), real = realAccount();
    return v ? `<div class="view-note"><span>${T('Du siehst die App als', 'You are seeing the app as')} <b>${esc(nameOf(v.personId))}</b> ${T('und bleibst Admin. Änderungen werden bei dieser Person gespeichert.', 'and stay admin. Changes are saved to this person.')}</span><button class="pill" data-a="view-end">${esc(T('Zurück zu', 'Back to') + ' ' + nameOf(real.personId))}</button></div>` : '';
  }
  function mainSetHtml() {
    const me = myPid(), acc = account(), p = meta.people[me], v = viewedAccount();
    return `
      ${viewNoteHtml()}
      ${adminOn() ? switcherHtml() : ''}
      <div class="profile">${avatar(me, 'xl')}
        <div class="pf-btns">
          <button class="pill" data-a="photo-pick">${p.photo ? T('Foto ändern', 'Change photo') : T('Foto wählen', 'Choose photo')}</button>
          ${p.photo ? `<button class="pill danger${ui.photoSure ? ' sure' : ''}" data-a="photo-clear">${ui.photoSure ? T('Löschen?', 'Delete?') : T('Entfernen', 'Remove')}</button>` : ''}
        </div>
      </div>
      <div class="group">
        <div class="row"><span>${T('Angemeldet als', 'Logged in as')} <b>${esc(acc.user)}</b></span>${v ? `<span class="tag">${T('Admin-Ansicht', 'Admin view')}</span>` : isAdmin() ? '<span class="tag">Admin</span>' : ''}</div>
        <label class="row"><span>${T('Name', 'Name')}</span><input id="me-name" class="row-in" maxlength="24" enterkeyhint="done" value="${esc(p.name)}"></label>
        <div class="row"><span>${T('Sprache', 'Language')}</span><div class="seg"><button class="${lang === 'de' ? 'on' : ''}" data-a="lang" data-k="de">Deutsch</button><button class="${lang === 'en' ? 'on' : ''}" data-a="lang" data-k="en">English</button></div></div>
        <div class="row"><span>${T('Uhr', 'Clock')}</span><div class="seg"><button class="${acc.clock === '12' ? 'on' : ''}" data-a="clock" data-k="12">12h</button><button class="${acc.clock !== '12' ? 'on' : ''}" data-a="clock" data-k="24">24h</button></div></div>
      </div>
      <div class="group">
        <button class="row nav" data-a="set-page" data-k="adv"><span>${T('Erweiterte Einstellungen', 'Advanced settings')}</span>${ICON.chev}</button>
        ${adminOn() ? `<button class="row nav" data-a="set-page" data-k="admin"><span>${T('Admin-Bereich', 'Admin area')}</span>${ICON.chev}</button>` : ''}
      </div>
      <div class="group">${v ? `<button class="row link" data-a="view-end">${esc(T('Zurück zu', 'Back to') + ' ' + nameOf(realAccount().personId))}</button>` : `<button class="row link danger" data-a="logout">${T('Abmelden', 'Log out')}</button>`}</div>
      <p class="ver">Version ${VERSION}</p>`;
  }
  function advHtml() {
    const acc = account(), names = myNames();
    return `
      <div class="sec">${T('Meine Geschenknamen', 'My gift names')}</div>
      <div class="group">${giftList().map((g, i) => `
        <label class="row gift-edit" data-key="mn-${esc(g.id)}"><span class="g-emo sm" aria-hidden="true">${esc(g.emoji)}</span><input class="row-in name" data-myname="${esc(g.id)}" maxlength="24" enterkeyhint="done" placeholder="${esc(giftBase(g, i))}" value="${esc(names[g.id] || '')}" aria-label="${esc(T('Eigener Name für', 'Own name for') + ' ' + giftBase(g, i))}"></label>`).join('')}
      </div>
      <p class="hint">${T('Nur du siehst diese Namen. Leer lassen = Name vom Admin.', 'Only you see these names. Leave empty to use the admin’s name.')}</p>
      ${isViewing() ? '' : `
      <div class="sec">${T('Menü unten', 'Bottom menu')}</div>
      <div class="group"><div class="row"><span>${T('Höhe', 'Height')}</span><div class="mini-step"><button data-a="lift" data-d="-1" aria-label="${T('Tiefer', 'Lower')}">−</button><input id="lift-px" inputmode="numeric" enterkeyhint="done" value="${acc.lift}" aria-label="${T('Höhe in Pixeln', 'Height in pixels')}"><span>px</span><button data-a="lift" data-d="1" aria-label="${T('Höher', 'Higher')}">+</button></div></div></div>
      <div class="sec">${T('Konto', 'Account')}</div>
      <div class="group">
        <button class="row link" data-a="pw-toggle">${T('Passwort ändern', 'Change password')}</button>
        ${ui.pwOpen ? `
        <div class="pw">
          <input id="pw-old" class="field" type="password" placeholder="${T('Aktuelles Passwort', 'Current password')}" autocomplete="current-password">
          <input id="pw-new" class="field" type="password" placeholder="${T('Neues Passwort', 'New password')}" autocomplete="new-password">
          <input id="pw-new2" class="field" type="password" placeholder="${T('Neues Passwort wiederholen', 'Repeat new password')}" autocomplete="new-password" enterkeyhint="done">
          ${ui.pwErr ? `<p class="err">${esc(ui.pwErr)}</p>` : ''}
          <button class="btn" data-a="pw-save">${T('Passwort speichern', 'Save password')}</button>
        </div>` : ''}
        ${ui.pwOk ? `<p class="ok">${esc(ui.pwOk)}</p>` : ''}
      </div>`}
      <div class="sec">Admin</div>
      <div class="group">${adminOn() ? `
        <button class="row nav" data-a="set-page" data-k="admin"><span>${T('Admin-Bereich öffnen', 'Open admin area')}</span>${ICON.chev}</button>
        ${isViewing() ? `<button class="row link" data-a="view-end">${esc(T('Zurück zu', 'Back to') + ' ' + nameOf(realAccount().personId))}</button>` : `<button class="row link danger" data-a="admin-exit">${T('Admin verlassen', 'Leave admin mode')}</button>`}` : `
        <button class="row link" data-a="admin-toggle">${T('Admin werden', 'Become admin')}</button>
        ${ui.adminOpen ? `
        <div class="pw">
          <input id="admin-pass" class="field" type="password" placeholder="${T('Admin-Passwort', 'Admin password')}" autocomplete="off" enterkeyhint="go">
          ${ui.adminErr ? `<p class="err">${esc(ui.adminErr)}</p>` : ''}
          <button class="btn" data-a="admin-submit">${T('Bestätigen', 'Confirm')}</button>
        </div>` : ''}`}
      </div>`;
  }
  function adminHtml() {
    const list = giftList();
    if (isViewing()) {
      return `
      ${viewNoteHtml()}
      ${switcherHtml()}
      <p class="hint">${T('Die Geschenke bearbeitest du, wenn du wieder bei dir bist.', 'You can edit the gifts once you are back in your own account.')}</p>`;
    }
    return `
      ${switcherHtml()}
      <p class="hint">${T('Ein Tipp genügt: Du siehst die App wie diese Person und bleibst Admin.', 'One tap is enough: you see the app as this person and stay admin.')}</p>
      <div class="sec">${T('Geschenke für alle', 'Gifts for everyone')}</div>
      <div class="group"><div class="row"><span>${T('Anzahl', 'Number')}</span><div class="mini-step"><button data-a="gift-count" data-d="-1" aria-label="${T('Ein Geschenk weniger', 'One gift less')}">−</button><b>${list.length}</b><button data-a="gift-count" data-d="1" aria-label="${T('Ein Geschenk mehr', 'One more gift')}">+</button></div></div></div>
      <div class="group">${list.map((g, i) => `
        <div class="row gift-edit" data-key="ge-${esc(g.id)}" data-g="${esc(g.id)}">
          <button class="g-emo pick-btn${ui.picker === g.id ? ' on' : ''}" data-a="emoji-open" data-k="${esc(g.id)}" aria-label="${T('Emoji wählen', 'Choose emoji')} ${i + 1}" aria-expanded="${ui.picker === g.id}">${esc(g.emoji)}</button>
          <input class="row-in name" data-gname="${esc(g.id)}" maxlength="24" enterkeyhint="done" placeholder="${esc(T('Geschenk', 'Gift') + ' ' + (i + 1))}" value="${esc(g.name)}" aria-label="${T('Name', 'Name')} ${i + 1}">
          <input class="row-in price" data-gprice="${esc(g.id)}" inputmode="decimal" enterkeyhint="done" value="${priceStr(g.price)}" aria-label="${T('Preis', 'Price')} ${i + 1}"><span class="unit">€</span>
        </div>${ui.picker === g.id ? pickerHtml(g) : ''}`).join('')}
      </div>
      <p class="hint">${T('Namen, Emojis und Preise gelten für alle Personen. Jede Person kann die Namen unter „Erweiterte Einstellungen“ für sich ändern.', 'Names, emojis and prices apply to everyone. Each person can change the names for themselves under “Advanced settings”.')}</p>
      <div class="group"><button class="row link danger" data-a="admin-exit">${T('Admin verlassen', 'Leave admin mode')}</button></div>`;
  }
  function pickerHtml(g) {
    const gi = Math.min(ui.pickGroup, EMOJI_GROUPS.length - 1), grp = EMOJI_GROUPS[gi];
    return `
        <div class="picker" data-key="pk-${esc(g.id)}">
          <div class="pk-tabs">${EMOJI_GROUPS.map((x, i) => `<button class="${i === gi ? 'on' : ''}" data-a="emoji-group" data-i="${i}" aria-label="${esc(x.label)}">${esc(x.icon)}</button>`).join('')}</div>
          <div class="pk-grid" data-key="pkg-${gi}">${grp.list.map((e) => `<button class="${e === g.emoji ? 'on' : ''}" data-a="emoji-pick" data-e="${esc(e)}">${esc(e)}</button>`).join('')}</div>
        </div>`;
  }

  /* ---------- Zeichnen ---------- */
  // Neuer Inhalt wird mit dem vorhandenen abgeglichen: was gleich bleibt, bleibt dasselbe Element.
  // So gehen Tipps, Fokus, Cursor und Scroll-Position nicht verloren, wenn gleichzeitig neue Daten ankommen.
  // Listen tragen data-key (z. B. die Eintrags-Kennung), damit ein Haken nie bei einem anderen Eintrag landet.
  const keyOf = (n) => (n.nodeType === 1 ? n.getAttribute('data-key') : null);
  function morph(f, t) {
    for (let i = f.attributes.length - 1; i >= 0; i--) { const n = f.attributes[i].name; if (!t.hasAttribute(n)) f.removeAttribute(n); }
    for (const { name, value } of Array.from(t.attributes)) if (f.getAttribute(name) !== value) f.setAttribute(name, value);
    if (f.tagName === 'INPUT') { // was gerade getippt wird, bleibt stehen; Passwörter haben keinen Wert in der Vorlage
      if (t.hasAttribute('value') && f !== document.activeElement && f.value !== t.getAttribute('value')) f.value = t.getAttribute('value');
      return;
    }
    morphKids(f, t);
  }
  function morphKids(from, to) {
    const byKey = new Map(), loose = [];
    Array.from(from.childNodes).forEach((n) => { const k = keyOf(n); if (k != null) byKey.set(k, n); else loose.push(n); });
    let u = 0;
    const next = Array.from(to.childNodes).map((t) => {
      const k = keyOf(t);
      let f = null;
      if (k != null) { const c = byKey.get(k); if (c && c.nodeName === t.nodeName) { f = c; byKey.delete(k); } }
      else {
        let j = u;
        while (j < loose.length && !(loose[j].nodeName === t.nodeName && (t.nodeType !== 1 || loose[j].getAttribute('class') === t.getAttribute('class')))) j++;
        if (j < loose.length) { f = loose[j]; u = j + 1; } else if (u < loose.length && loose[u].nodeName === t.nodeName) f = loose[u++];
      }
      if (!f) return t;
      if (f.nodeType === 1) morph(f, t); else if (f.nodeValue !== t.nodeValue) f.nodeValue = t.nodeValue;
      return f;
    });
    next.forEach((n, i) => { const at = from.childNodes[i]; if (at !== n) from.insertBefore(n, at || null); });
    while (from.childNodes.length > next.length) from.removeChild(from.lastChild);
  }
  const tpl = document.createElement('template');
  function patch(el, html) { tpl.innerHTML = html.replace(/>\s+</g, '><').trim(); morphKids(el, tpl.content); }
  function render() {
    const root = $('root'), before = root.querySelector('.page');
    patch(root, !ready ? loadingHtml() : !myPid() ? loginHtml() : appHtml());
    const page = root.querySelector('.page');
    if (page && page !== before && ui.anim && page.animate) {
      page.animate(ui.anim === 'push'
        ? [{ transform: 'translateX(32%)', opacity: 0 }, { transform: 'none', opacity: 1 }]
        : [{ transform: 'translateX(-18%)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.32,.72,0,1)' });
    }
    ui.anim = null;
    renderSheet();
    document.documentElement.style.setProperty('--lift', lift() + 'px');
    document.body.classList.toggle('viewing', !!(ready && myPid() && isViewing()));
  }
  function renderSheet() {
    const el = $('sheet'), open = !!(ready && ui.sheet && myPid());
    if (open) patch(el, settingsHtml());
    el.classList.toggle('open', open);
    $('sheet-bg').classList.toggle('open', open);
    el.setAttribute('aria-hidden', String(!open));
    el.inert = !open;
  }
  function closeSheet() {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    ui.sheet = null; ui.photoSure = false; ui.picker = null; ui.adminOpen = false; ui.adminErr = '';
    render();
  }
  function openSettings(page) {
    ui.sheet = 'settings'; ui.page = page; ui.pwOpen = false; ui.pwErr = ''; ui.pwOk = ''; ui.photoSure = false; ui.adminOpen = false; ui.adminErr = ''; ui.picker = null;
    renderSheet();
    const b = document.querySelector('#sheet .sh-body');
    if (b) b.scrollTop = 0;
  }
  function scrollTop() { const p = document.querySelector('#root .page'); if (p) p.scrollTop = 0; }

  let toastTimer = null, toastUndo = null;
  function showToast(text, undo) {
    const t = $('toast');
    t.querySelector('span').textContent = text;
    const b = t.querySelector('button');
    b.textContent = T('Rückgängig', 'Undo');
    b.hidden = !undo;
    toastUndo = undo || null;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, undo ? 5000 : 3000);
  }
  function hideToast() { $('toast').classList.remove('show'); toastUndo = null; }

  /* ---------- Aktionen ---------- */
  function record(el, kind) {
    const me = myPid(), pid = ui.person, row = el.closest('[data-g]');
    if (!me || !pid || !row) return;
    const gifts = giftList(), i = gifts.findIndex((g) => g.id === row.dataset.g);
    if (i < 0) return;
    const g = gifts[i], q = ui.qty[g.id] || 1;
    // Name und Emoji vom Admin werden mitgespeichert, falls das Geschenk später entfernt wird
    const e = { id: uid(), kind, from: me, to: pid, gift: g.id, no: i + 1, name: g.name, emoji: g.emoji, price: g.price, qty: q, amount: amountOf(q, g.price), text: '', ts: Date.now(), by: me };
    ui.qty[g.id] = 1;
    putEntry(e);
    const what = `${fmtQty(q)}× ${g.emoji} ${giftLabel(g, i)} · ${money(e.amount)}`;
    showToast(kind === 'buy' ? T(`${nameOf(pid)} kauft ${what}`, `${nameOf(pid)} buys ${what}`) : T(`${nameOf(pid)} leiht ${what}`, `${nameOf(pid)} borrows ${what}`), () => dropEntry(e.id));
  }
  function addMoney() {
    const me = myPid(), pid = ui.person, inp = $('money-in'), c = parseCents(inp ? inp.value : '');
    if (!me || !pid) return;
    if (!(c > 0)) { if (inp) { inp.classList.add('bad'); inp.focus(); setTimeout(() => inp.classList.remove('bad'), 600); } return; }
    const e = { id: uid(), kind: 'money', from: me, to: pid, gift: '', no: 0, name: '', price: 0, qty: 0, amount: c, text: '', ts: Date.now(), by: me };
    drafts['money-in'] = '';
    inp.value = '';
    putEntry(e);
    showToast(T(`${nameOf(pid)} schuldet dir ${money(c)} mehr`, `${nameOf(pid)} owes you ${money(c)} more`), () => dropEntry(e.id));
  }
  function addTodo() {
    const me = myPid(), pid = ui.person, inp = $('todo-in'), text = (inp ? inp.value : '').trim().slice(0, 80);
    if (!me || !pid) return;
    if (!text) { if (inp) { inp.classList.add('bad'); inp.focus(); setTimeout(() => inp.classList.remove('bad'), 600); } return; }
    const e = { id: uid(), kind: 'todo', from: me, to: pid, gift: '', no: 0, name: '', price: 0, qty: 0, amount: 0, text, ts: Date.now(), by: me };
    drafts['todo-in'] = '';
    inp.value = '';
    putEntry(e);
  }
  function settle(id) {
    const e = entries.get(id), me = myPid();
    if (!e || (e.from !== me && e.to !== me)) return;
    dropEntry(id);
    showToast(e.kind === 'todo' ? T(`Abgehakt: ${e.text}`, `Ticked off: ${e.text}`) : T(`Abgehakt: ${money(e.amount)}`, `Ticked off: ${money(e.amount)}`), () => putEntry(e));
  }
  function setLift(v) {
    const acc = account();
    if (!acc || !Number.isFinite(v)) { renderSheet(); return; }
    patchMeta({ accounts: { [acc.id]: { lift: Math.max(LIFT_MIN, Math.min(LIFT_MAX, Math.round(v))) } } });
  }
  // Nur der Admin ändert die Geschenke für alle
  function setGifts(list) { if (isAdmin()) patchMeta({ gifts: list.map((g) => ({ id: g.id, name: g.name, emoji: g.emoji, price: g.price })) }); }
  async function adminLogin() {
    const inp = $('admin-pass');
    if (!session || !inp) return;
    if ((await hashPw('fx1', inp.value)) !== ADMIN_HASH) {
      ui.adminErr = T('Falsches Admin-Passwort.', 'Wrong admin password.');
      renderSheet();
      const again = $('admin-pass');
      if (again) { again.value = ''; again.focus(); }
      return;
    }
    session.admin = true;
    saveSession();
    ui.adminOpen = false; ui.adminErr = ''; ui.page = 'admin'; ui.picker = null;
    render();
    showToast(T('Du bist jetzt Admin.', 'You are now admin.'));
  }

  async function doLogin() {
    const aid = ui.loginPick, acc = meta.accounts[aid], inp = $('login-pass');
    if (!acc || !inp) return;
    if (!inp.value) { inp.focus(); return; }
    if ((await hashPw(acc.salt, inp.value)) !== acc.hash) { ui.loginErr = T('Das Passwort stimmt nicht.', 'That password is not correct.'); render(); const again = $('login-pass'); if (again) { again.value = ''; again.focus(); } return; }
    const keep = $('login-keep') ? $('login-keep').checked : true;
    session = { accountId: aid, user: acc.user, keep };
    saveSession();
    ui.loginPick = null; ui.loginErr = ''; ui.tab = 'start'; ui.person = null;
    syncLang();
    render();
  }
  async function doRegister() {
    const name = ($('reg-name') || {}).value ? $('reg-name').value.trim() : '', pw = ($('reg-pass') || {}).value || '', pw2 = ($('reg-pass2') || {}).value || '';
    const err = (m) => { ui.loginErr = m; render(); };
    if (!name) return err(T('Bitte gib einen Namen ein.', 'Please enter a name.'));
    if (Object.values(meta.accounts).some((a) => a.user.toLowerCase() === name.toLowerCase())) return err(T('Diesen Namen gibt es schon.', 'That name already exists.'));
    if (pw.length < 4) return err(T('Das Passwort braucht mindestens 4 Zeichen.', 'The password needs at least 4 characters.'));
    if (pw !== pw2) return err(T('Die Passwörter sind nicht gleich.', 'The passwords do not match.'));
    const pid = uid(), aid = uid(), salt = uid(), hash = await hashPw(salt, pw);
    session = { accountId: aid, user: name, keep: true };
    patchMeta({ people: { [pid]: { name, photo: '', order: Object.keys(meta.people).length } }, accounts: { [aid]: { user: name, personId: pid, salt, hash, lang, clock: '24', lift: LIFT_DEFAULT, seen: NEWS.map((n) => n.id), names: {} } } });
    saveSession();
    delete drafts['reg-name'];
    ui.loginErr = ''; ui.loginMode = 'login'; ui.tab = 'start';
    render();
  }
  async function savePassword() {
    const acc = account(), o = ($('pw-old') || {}).value || '', n = ($('pw-new') || {}).value || '', n2 = ($('pw-new2') || {}).value || '';
    ui.pwOk = '';
    if (!acc) return;
    if ((await hashPw(acc.salt, o)) !== acc.hash) { ui.pwErr = T('Das aktuelle Passwort stimmt nicht.', 'The current password is not correct.'); renderSheet(); return; }
    if (n.length < 4) { ui.pwErr = T('Das neue Passwort braucht mindestens 4 Zeichen.', 'The new password needs at least 4 characters.'); renderSheet(); return; }
    if (n !== n2) { ui.pwErr = T('Die neuen Passwörter sind nicht gleich.', 'The new passwords do not match.'); renderSheet(); return; }
    const salt = uid(), hash = await hashPw(salt, n);
    ui.pwErr = ''; ui.pwOpen = false; ui.pwOk = T('Das neue Passwort ist gespeichert.', 'The new password is saved.');
    patchMeta({ accounts: { [acc.id]: { salt, hash } } });
  }
  let photoTimer = null;
  const actions = {
    reload: () => location.reload(),
    tab: (el) => { const k = el.dataset.k === 'owe' ? 'owe' : 'start'; if (k === 'start' && ui.tab === 'start') ui.person = null; ui.tab = k; render(); scrollTop(); },
    'open-person': (el) => { ui.person = el.dataset.k; ui.qty = {}; ui.anim = 'push'; render(); scrollTop(); },
    back: () => { ui.person = null; ui.anim = 'back'; render(); },
    'sheet-account': () => openSettings('main'),
    'sheet-gifts': () => openSettings(isAdmin() ? 'admin' : 'adv'), // Admin: Geschenke für alle; sonst die eigenen Namen
    'set-page': (el) => { ui.page = el.dataset.k; ui.picker = null; ui.adminOpen = false; ui.adminErr = ''; ui.pwOpen = false; ui.pwErr = ''; ui.pwOk = ''; renderSheet(); },
    'admin-toggle': () => { ui.adminOpen = !ui.adminOpen; ui.adminErr = ''; renderSheet(); if (ui.adminOpen) { const i = $('admin-pass'); if (i) i.focus(); } },
    'admin-submit': adminLogin,
    'admin-exit': () => { if (session) { session.admin = false; session.viewAs = null; saveSession(); } ui.page = 'main'; ui.picker = null; syncLang(); render(); showToast(T('Admin verlassen.', 'Left admin mode.')); },
    // „Anmelden als“: sofort als dieses Konto weiter, ohne Passwort (nur im Admin-Modus)
    'view-as': (el) => {
      if (!adminOn()) return;
      const aid = el.dataset.k, real = realAccount();
      if (aid === real.id) { actions['view-end'](); return; }
      if (!meta.accounts[aid] || !meta.people[personOf(aid)]) return;
      const same = session.viewAs === aid;
      session.viewAs = aid;
      saveSession();
      ui.tab = 'start'; ui.person = null; ui.qty = {};
      syncLang();
      closeSheet();
      if (!same) showToast(T(`Du siehst die App jetzt als ${nameOf(personOf(aid))}.`, `You now see the app as ${nameOf(personOf(aid))}.`));
    },
    'view-end': () => {
      if (session && session.viewAs) { session.viewAs = null; saveSession(); }
      ui.tab = 'start'; ui.person = null; ui.qty = {};
      syncLang();
      closeSheet();
      const real = realAccount();
      if (real) showToast(T(`Zurück bei ${nameOf(real.personId)}.`, `Back to ${nameOf(real.personId)}.`));
    },
    'emoji-open': (el) => { ui.picker = ui.picker === el.dataset.k ? null : el.dataset.k; renderSheet(); },
    'emoji-group': (el) => { ui.pickGroup = Number(el.dataset.i) || 0; renderSheet(); },
    'emoji-pick': (el) => {
      const id = ui.picker;
      if (!isAdmin() || !id) return;
      ui.picker = null;
      setGifts(giftList().map((g) => (g.id === id ? Object.assign({}, g, { emoji: el.dataset.e }) : g)));
    },
    'sheet-close': closeSheet,
    qty: (el) => {
      const row = el.closest('[data-g]');
      if (!row) return;
      const g = row.dataset.g, cur = ui.qty[g] || 1, next = qn(cur + Number(el.dataset.d));
      ui.qty[g] = next >= 0.001 ? Math.min(99, next) : cur;
      render();
    },
    buy: (el) => record(el, 'buy'),
    loan: (el) => record(el, 'loan'),
    'add-money': addMoney,
    'add-todo': addTodo,
    settle: (el) => settle(el.dataset.k),
    undo: () => { const f = toastUndo; hideToast(); if (f) f(); },
    'news-ok': () => { const acc = account(), shown = visibleNews(acc).map((n) => n.id); if (acc && shown.length) patchMeta({ accounts: { [acc.id]: { seen: [...new Set([...(acc.seen || []), ...shown])] } } }); },
    'photo-pick': () => photoInput.click(),
    'photo-clear': () => {
      clearTimeout(photoTimer);
      if (!ui.photoSure) { ui.photoSure = true; renderSheet(); photoTimer = setTimeout(() => { ui.photoSure = false; renderSheet(); }, 2000); return; }
      ui.photoSure = false;
      patchMeta({ people: { [myPid()]: { photo: '' } } });
    },
    lang: (el) => {
      lang = el.dataset.k === 'en' ? 'en' : 'de';
      ls.set(LKEY, lang); document.documentElement.lang = lang;
      const acc = account();
      if (acc) patchMeta({ accounts: { [acc.id]: { lang } } }); else render();
    },
    clock: (el) => { const acc = account(); if (acc) patchMeta({ accounts: { [acc.id]: { clock: el.dataset.k === '12' ? '12' : '24' } } }); },
    lift: (el) => setLift(lift() + Number(el.dataset.d)),
    'pw-toggle': () => { ui.pwOpen = !ui.pwOpen; ui.pwErr = ''; ui.pwOk = ''; renderSheet(); if (ui.pwOpen) { const i = $('pw-old'); if (i) i.focus(); } },
    'pw-save': savePassword,
    logout: () => { session = null; saveSession(); closeSheet(); ui.tab = 'start'; ui.person = null; ui.loginPick = null; ui.loginErr = ''; render(); },
    'gift-count': (el) => {
      if (!isAdmin()) return;
      const list = giftList().slice();
      if (Number(el.dataset.d) > 0 && list.length < 20) list.push({ id: 'g' + uid(), name: '', emoji: GIFT_EMOJI, price: 1000 });
      else if (Number(el.dataset.d) < 0 && list.length > 1) list.pop();
      else return;
      if (ui.picker && !list.some((g) => g.id === ui.picker)) ui.picker = null;
      setGifts(list);
    },
    'login-pick': (el) => { ui.loginPick = el.dataset.k; ui.loginErr = ''; render(); const i = $('login-pass'); if (i) i.focus(); },
    'login-back': () => { ui.loginPick = null; ui.loginMode = 'login'; ui.loginErr = ''; render(); },
    'login-submit': doLogin,
    'reg-open': () => { ui.loginMode = 'register'; ui.loginErr = ''; render(); const i = $('reg-name'); if (i) i.focus(); },
    'reg-submit': doRegister
  };

  function showAmounts(inp) {
    const id = inp.dataset.qty, g = meta && giftList().find((x) => x.id === id), row = inp.closest('[data-g]');
    if (g && row) row.querySelectorAll('.act small').forEach((s) => { s.textContent = money(amountOf(ui.qty[id] || 1, g.price)); });
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (el && actions[el.dataset.a]) actions[el.dataset.a](el, e);
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'money-in' || t.id === 'todo-in' || t.id === 'reg-name') drafts[t.id] = t.value;
    if (t.dataset && t.dataset.qty) { // Anzahl eintippen: Beträge auf den Knöpfen sofort anpassen
      const n = parseQty(t.value);
      if (!Number.isFinite(n)) return;
      ui.qty[t.dataset.qty] = n;
      showAmounts(t);
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target, me = myPid();
    if (!me) return;
    if (t.dataset && t.dataset.qty) { const n = parseQty(t.value); ui.qty[t.dataset.qty] = Number.isFinite(n) ? n : (ui.qty[t.dataset.qty] || 1); t.value = fmtQty(ui.qty[t.dataset.qty]); showAmounts(t); return; }
    if (t.id === 'me-name') { const v = t.value.trim().slice(0, 24); if (v && v !== meta.people[me].name) patchMeta({ people: { [me]: { name: v } } }); else t.value = meta.people[me].name; return; }
    if (t.id === 'lift-px') { setLift(parseInt(t.value, 10)); return; }
    if (t.dataset && t.dataset.gname) { setGifts(giftList().map((g) => (g.id === t.dataset.gname ? Object.assign({}, g, { name: t.value.trim().slice(0, 24) }) : g))); renderSheet(); return; }
    if (t.dataset && t.dataset.gprice) {
      const c = parseCents(t.value);
      if (Number.isFinite(c)) setGifts(giftList().map((g) => (g.id === t.dataset.gprice ? Object.assign({}, g, { price: c }) : g)));
      renderSheet();
      return;
    }
    if (t.dataset && t.dataset.myname) { // eigener Name, nur für dieses Konto
      const acc = account();
      if (acc) patchMeta({ accounts: { [acc.id]: { names: { [t.dataset.myname]: t.value.trim().slice(0, 24) } } } });
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const t = e.target, id = t.id;
    if (id === 'money-in') { e.preventDefault(); addMoney(); }
    else if (id === 'todo-in') { e.preventDefault(); addTodo(); }
    else if (id === 'login-pass') { e.preventDefault(); doLogin(); }
    else if (id === 'reg-name' || id === 'reg-pass') { e.preventDefault(); const n = $(id === 'reg-name' ? 'reg-pass' : 'reg-pass2'); if (n) n.focus(); }
    else if (id === 'reg-pass2') { e.preventDefault(); doRegister(); }
    else if (id === 'pw-new2') { e.preventDefault(); savePassword(); }
    else if (id === 'admin-pass') { e.preventDefault(); adminLogin(); }
    else if (t.tagName === 'INPUT') t.blur();
  });

  // Profilfoto: quadratisch auf 256 px verkleinert und als JPEG gespeichert (wie bisher)
  const photoInput = document.createElement('input');
  photoInput.type = 'file'; photoInput.accept = 'image/*'; photoInput.hidden = true;
  document.body.appendChild(photoInput);
  photoInput.addEventListener('change', () => {
    const file = photoInput.files && photoInput.files[0], me = myPid();
    photoInput.value = '';
    if (!file || !me) return;
    const src = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const S = 256, m = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas');
      c.width = c.height = S;
      c.getContext('2d').drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, S, S);
      URL.revokeObjectURL(src);
      patchMeta({ people: { [me]: { photo: c.toDataURL('image/jpeg', 0.85) } } });
    };
    img.onerror = () => { URL.revokeObjectURL(src); showToast(T('Das Bild konnte nicht geladen werden.', 'The picture could not be loaded.')); };
    img.src = src;
  });

  // Zurück per Wischen vom linken Rand: erst das Fenster schließen, dann die Personenseite
  (() => {
    let x0 = 0, y0 = 0, edge = false;
    document.addEventListener('touchstart', (e) => { const t = e.touches[0]; edge = !!t && e.touches.length === 1 && t.clientX <= 24; x0 = t ? t.clientX : 0; y0 = t ? t.clientY : 0; }, { passive: true });
    document.addEventListener('touchmove', (e) => { const t = e.touches[0]; if (edge && t && Math.abs(t.clientY - y0) > 60) edge = false; }, { passive: true });
    document.addEventListener('touchend', (e) => {
      if (!edge) return;
      edge = false;
      const t = e.changedTouches[0];
      if (!t || t.clientX - x0 < 80) return;
      if (ui.sheet && ui.page !== 'main') actions['set-page']({ dataset: { k: 'main' } });
      else if (ui.sheet) closeSheet();
      else if (ui.person && ui.tab === 'start') actions.back();
    }, { passive: true });
  })();

  // Uhr auf der Startseite
  setInterval(() => {
    const tEl = $('clock-time'), dEl = $('clock-date');
    const t = clockHtml(), d = dateStr();
    if (tEl && tEl.innerHTML !== t) tEl.innerHTML = t;
    if (dEl && dEl.textContent !== d) dEl.textContent = d;
  }, 1000);
  setTimeout(() => { if (!ready) { ui.slow = true; render(); } }, 8000);

  document.documentElement.lang = lang;
  render();
  connect();
})();
