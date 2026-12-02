/* Juna & Matti – Version 1.0
   Unten zwei Punkte:
   1. „Start“: Uhrzeit, Datum und die anderen Personen. Auf der Seite einer Person stehen die Geschenke
      (Plus/Minus, Kaufen, Leihen), das Geld, das sie dir schuldet, und eine Liste zum Abhaken.
   2. „Ich schulde“: was du anderen noch schuldest (nur Geliehenes, Geld und offene Sachen, keine Käufe).
   Admin (mit dem bisherigen Admin-Passwort): legt Namen, Emojis, Preise und Anzahl der Geschenke für alle fest.
   Jede Person kann die Namen unter „Erweiterte Einstellungen“ nur für sich ändern.
   „Anmelden als“ (nur Admin): ein Tipp, und man sieht die App wie ein anderes Konto; Änderungen gehen an dieses Konto.
   Schulden lassen sich in Teilen bezahlen (der Betrag wird von den ältesten Einträgen abgezogen).
   Funktionen (in den Einstellungen ein- und ausschaltbar, je ein Reiter unten):
   3. „Konsumieren“: Vorrat aus Gekauftem und Geliehenem, konsumieren, Tagesziele, die langsam sinken können.
   4. „Zigaretten“: zählen mit Tagesziel, das langsam sinken kann, Woche, Serie, Kosten.
   5. „Notizen“: Notizen schreiben, auf Wunsch mit anderen teilen (ge_notes, je Notiz ein Dokument).
   Zählerdaten je Konto in ge_track/<Konto>. Admin: „Alles zurücksetzen“ löscht Einträge und Zähler,
   Namen, Konten, Notizen und Einstellungen bleiben.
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
  const PREFS = 'ge.prefs'; // Einstellungen je Konto, bis sie sicher im Konto stehen (mit Zeitpunkt der Änderung)
  const OLD_LOCAL = 'finanzappox.v1'; // bisheriger Stand im Browser
  const META = 'ge/meta', ENTRIES = 'ge_entries', OLD = 'app/state', TRACK = 'ge_track', NOTES = 'ge_notes';
  const VERSION = '1.0'; // wird unter dem Datum („V. 1.0“) und in den Einstellungen angezeigt
  // Neuigkeiten: jede erscheint einmal je Konto auf der Startseite
  const NEWS = [
    { id: 'neu-0.6', de: 'Die App ist neu aufgebaut. Unten gibt es zwei Punkte: Hier unter „Start“ tippst du auf eine Person und trägst Geschenke, Geld und offene Sachen ein. Unter „Ich schulde“ siehst du, was du anderen noch schuldest.', en: 'The app has been rebuilt. There are two items at the bottom: here under “Home” tap a person to add gifts, money and open things. “I owe” shows what you still owe others.' },
    { id: 'admin-0.7', de: 'Neu: Die Geschenke haben Emojis. Der Admin legt Namen, Emojis und Preise für alle fest. Unter Einstellungen › Erweiterte Einstellungen kannst du die Namen nur für dich ändern.', en: 'New: gifts have emojis. The admin sets names, emojis and prices for everyone. Under Settings › Advanced settings you can change the names just for yourself.' },
    { id: 'teilzahlung', de: 'Neu: Schulden kannst du jetzt auch in Teilen bezahlen. Trag unter „Ich schulde“ einen Teilbetrag ein, dann steht dort nur noch der Rest.', en: 'New: you can now pay debts in parts. Enter a partial amount under “I owe” and only the rest remains.' },
    { id: 'funktionen', de: 'Neu in den Einstellungen unter „Funktionen“: Konsumieren und Zigaretten zählen, jeweils mit Zielen, die langsam sinken können. Jede Funktion bekommt unten einen eigenen Reiter.', en: 'New in Settings under “Features”: Consume and Count cigarettes, each with goals that can slowly go down. Each feature gets its own tab at the bottom.' },
    { id: 'ver-label', de: 'Neu: Unter dem Datum steht jetzt ganz klein die Version.', en: 'New: the version is now shown in small print under the date.' },
    { id: 'umzug', when: (a) => a.mig, de: 'Aus der alten App übernommen: Konten, Namen, Notizen, offene Schulden und Kontostände, Vorrat und Zigaretten. Unter Einstellungen › Funktionen schaltest du Reiter ein und aus.', en: 'Carried over from the old app: accounts, names, notes, open debts and balances, stock and cigarettes. Under Settings › Features you can switch tabs on and off.' },
    { id: 'notizen', de: 'Neu in den Einstellungen unter „Funktionen“: Notizen. Schreib Notizen und teile sie, wenn du willst, mit anderen.', en: 'New in Settings under “Features”: Notes. Write notes and share them with others if you like.' },
    { id: 'sync', de: 'Neu: Ist ein Handy nicht verbunden oder darf es nur lesen, steht das jetzt ganz oben, und es wird nichts mehr nur scheinbar gespeichert. Unter Einstellungen › Synchronisierung steht, was hilft. Beim Öffnen der App wird sofort aktualisiert, und auf der Startseite steht jetzt auch, was du jemandem schuldest.', en: 'New: if a phone is not connected or may only read, the very top now says so, and nothing looks saved when it isn’t. Settings › Sync says what helps. The app refreshes as soon as you open it, and the start page now also shows what you owe someone.' },
    { id: 'prefs', de: 'Neu: Alle Einstellungen gehören zu deinem Konto: Sprache, Uhr, Menü-Höhe, Funktionen wie Notizen, eigene Namen, Ziele und mehr. Sie gelten auf jedem Handy, auf dem du dich anmeldest. Kann ein Handy gerade nicht speichern, merkt es sie sich und überträgt sie später.', en: 'New: all settings belong to your account: language, clock, menu height, features like notes, your own names, goals and more. They apply on every phone you sign in on. If a phone can’t save right now, it remembers them and transfers them later.' },
    { id: 'v1', de: 'Das ist jetzt Version 1.0. Neues App-Symbol: eine Kreditkarte. Damit es auf dem Home-Bildschirm erscheint, lösch das alte Symbol und füge die App in Safari über Teilen › „Zum Home-Bildschirm“ neu hinzu.', en: 'This is now version 1.0. New app icon: a credit card. To see it on your home screen, delete the old icon and add the app again in Safari via Share › “Add to Home Screen”.' },
    { id: 'reset', admin: true, de: 'Neu für Admins: In den Einstellungen über „Abmelden“ steht „Alles zurücksetzen“ (zweimal tippen). Es löscht alle Käufe, Leihen, Geld, offenen Sachen und Zähler. Namen, Konten, Notizen und Einstellungen bleiben.', en: 'New for admins: “Reset everything” is in Settings above “Log out” (tap twice). It deletes all purchases, loans, money, open items and counters. Names, accounts, notes and settings stay.' },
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
  // Tage als „JJJJ-MM-TT“ in Ortszeit (für Zähler und Ziele)
  const pad2 = (n) => String(n).padStart(2, '0');
  const dayKey = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  const keyDate = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = keyDate(k); d.setDate(d.getDate() + n); return dayKey(d.getTime()); };
  const daysBetween = (a, b) => Math.round((keyDate(b) - keyDate(a)) / 86400000);
  const lastDays = (n) => { const t = dayKey(Date.now()); return Array.from({ length: n }, (_, i) => addDays(t, i - n + 1)); };
  const wdShort = (k) => new Intl.DateTimeFormat(LOC(), { weekday: 'short' }).format(keyDate(k)).replace('.', '').slice(0, 2);
  const dateShort = (k) => new Intl.DateTimeFormat(LOC(), { weekday: 'short', day: 'numeric', month: 'short' }).format(keyDate(k));
  const clampNum = (v, lo, hi, def) => { const n = Number(v); return v !== null && v !== '' && Number.isFinite(n) ? Math.max(lo, Math.min(hi, qn(n))) : def; };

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
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    use: '<svg viewBox="0 0 24 24"><path d="M4.6 9.5h14.8l-1.1 9.2a2.2 2.2 0 0 1-2.2 1.9H7.9a2.2 2.2 0 0 1-2.2-1.9z"/><path d="M3.5 6.2h17v3.3h-17z"/><path d="M12 17.4v-5M9.8 14.4l2.2-2.2 2.2 2.2"/></svg>',
    cig: '<svg viewBox="0 0 24 24"><rect x="2.5" y="13.5" width="16" height="4" rx="1.2"/><path d="M14 13.5v4M21 13.5v4"/><path d="M18.6 10.8c0-1.6 2-1.6 2-3.2s-1.4-2-1.4-3.3"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    undo: '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
    warn: '<svg viewBox="0 0 24 24"><path d="M12 3.6L2.6 19.8h18.8z"/><path d="M12 10v4.3M12 17.1v.2"/></svg>',
    cloud: '<svg viewBox="0 0 24 24"><path d="M7.5 18.5h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.6 9.6 4.5 4.5 0 0 0 7.5 18.5z"/><path d="M9.5 13.8l2 2 3.5-3.6"/></svg>',
    note: '<svg viewBox="0 0 24 24"><path d="M14.5 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.5z"/><path d="M14.5 3v4.5H19M9 12.5h6M9 16.5h4"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9.5 7V4.8h5V7M6.5 7l.9 12.2a1.9 1.9 0 0 0 1.9 1.8h5.4a1.9 1.9 0 0 0 1.9-1.8L17.5 7M10 11v6M14 11v6"/></svg>'
  };

  /* ---------- Zustand ---------- */
  let meta = null; // { people: {id: {name, photo, order}}, accounts: {id: {..., names: {giftId: eigener Name}}}, gifts: [{id, name, emoji, price}] }
  let entries = new Map(); // Einträge (Käufe und bezahltes Geliehenes bleiben für den Vorrat gespeichert)
  let tracks = {}; // Zähler je Konto: { smoke: {...}, use: {...} }
  let notes = new Map(); // Notizen: { by: Person, shared: [Personen], text, ts, up }
  const noteTimers = {}, notePend = new Set(), noteChains = {};
  const trackSeen = {}, trackQ = {};
  let session = readSession();
  let ready = false, mode = 'local', failMsg = '';
  // Verbindung: 'ok' = gemeinsamer Speicher mit Schreibrecht, 'readonly' = nur lesen, 'local' = nur dieses Gerät
  let sync = 'ok', localOffer = null, lastRefresh = 0, gen = 0;
  let prefStore = null, heldNoted = false, prefRetry = null;
  const sentPrefs = {}; // schon abgeschickte Einstellungen (Konto|Einstellung → Zeitpunkt)
  let preview = false; // Übernahme ging nicht (z. B. nur lesen): der bisherige Stand wird nur angezeigt, bis ihn jemand übernimmt
  const firstSnaps = { entries: false, notes: false, tracks: false };
  let db = null, metaRef = null, col = null, cloudUid = null, migrating = false;
  const drafts = {}; // Eingaben, die beim Neuzeichnen erhalten bleiben
  const ui = { tab: 'start', person: null, sheet: null, qty: {}, anim: null, pwOpen: false, pwErr: '', pwOk: '', photoSure: false, loginPick: null, loginMode: 'login', loginErr: '', slow: false, page: 'main', adminOpen: false, adminErr: '', picker: null, pickGroup: 0, useQty: {}, note: null, newNote: null, noteDelSure: false, swiped: null, resetSure: false, uploadSure: false };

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

  // Übernahme aus der bisherigen App (app/state wird nur gelesen): Personen, Konten mit Passwörtern und Einstellungen,
  // Geschenke mit Namen, Emojis und Preisen, eigene Namen, offene Leihen und Kontostände, Vorrat, Zigaretten, Notizen
  // und die Schulden-Liste (als Notiz der Person). Die neuen Dokumente haben feste Kennungen: doppelt übernehmen schadet nicht.
  function migrateOld(old) {
    const o = isObj(old) ? old : {}, now = Date.now();
    const m = { v: 2, people: {}, accounts: {}, gifts: [], oldItems: [], ts: now };
    const items = Array.isArray(o.items) ? o.items.filter((it) => it && it.id) : [];
    m.oldItems = items.map((it) => ({ price: Number(it.price) }));
    (Array.isArray(o.people) ? o.people : []).forEach((x, i) => { if (x && x.id) m.people[x.id] = { name: String(x.name || ''), photo: typeof x.photo === 'string' ? x.photo : '', order: i }; });
    const gid = {};
    m.gifts = items.length ? items.slice(0, 20).map((it, i) => {
      gid[it.id] = 'g' + (i + 1);
      const pr = Number(it.price);
      return { id: 'g' + (i + 1), name: String(it.name || '').slice(0, 24), emoji: typeof it.emoji === 'string' && it.emoji.trim() ? it.emoji.trim().slice(0, 16) : GIFT_EMOJI, price: Number.isFinite(pr) && pr >= 0 ? Math.round(pr * 100) : 1000 };
    }) : defaultCatalog([]);
    const olds = (Array.isArray(o.accounts) ? o.accounts : []).filter((a) => a && a.id && a.salt && a.hash && m.people[a.personId]);
    const seen = NEWS.filter((n) => !n.admin && !['neu-0.6', 'umzug', 'v1'].includes(n.id)).map((n) => n.id);
    olds.forEach((a) => {
      const names = {};
      Object.keys(isObj(a.names) ? a.names : {}).forEach((k) => { const v = String(a.names[k] || '').trim().slice(0, 24); if (gid[k] && v) names[gid[k]] = v; });
      m.accounts[a.id] = { user: String(a.user || ''), personId: a.personId, salt: a.salt, hash: a.hash, lang: a.lang === 'en' ? 'en' : 'de', clock: a.clock === '12' ? '12' : '24', lift: typeof a.dockLift === 'number' ? a.dockLift : LIFT_DEFAULT, seen: seen.slice(), names, mig: true, feat: { use: false, smoke: !!(a.feat && a.feat.zig), notes: false } };
    });
    // Buchungen wie in der bisherigen App: verwehrte und unbestätigte Leihen zählen nicht
    const tx = (Array.isArray(o.tx) ? o.tx : []).filter((t) => t && t.st !== 'denied' && !(t.type === 'loan' && t.st === 'pending'));
    const r2 = (x) => Math.round(x * 100) / 100;
    const tval = (t) => Math.ceil(Math.round((Number(t.qty) || 0) * (Number(t.price) || 0) * 100 * 1e4) / 1e4 - 1e-9) / 100;
    const sumQ = (i, f, type, to) => qn(tx.reduce((x, t) => x + (t.itemId === i && t.from === f && t.type === type && (!to || t.to === to) ? Number(t.qty) || 0 : 0), 0));
    const sumM = (i, f, type, to) => tx.reduce((x, t) => x + (t.itemId === i && t.from === f && t.type === type && t.to === to ? tval(t) : 0), 0);
    const held = (i, k) => qn(sumQ(i, k, 'buy') + sumQ(i, k, 'loan') - sumQ(i, k, 'eat') - sumQ(i, k, 'ret') - sumQ(i, k, 'retl') - sumQ(i, k, 'del'));
    const balance = (k) => r2(tx.reduce((sum, t) => {
      const v = tval(t);
      if (t.type === 'cash') return sum + (t.from === k ? v : 0);
      if (t.type === 'schuldpay') return sum - (t.from === k ? v : 0);
      if (t.type === 'buy' || t.type === 'settle' || t.type === 'transfer') return sum + (t.to === k ? v : 0) - (t.from === k ? v : 0);
      if (t.type === 'ret') return sum + (t.from === k ? v : 0) - (t.to === k ? v : 0);
      return sum;
    }, 0));
    const pids = Object.keys(m.people), entries = [], tracks = {}, notes = [];
    // Offene Leihen (geliehen, weder bezahlt noch zurückgegeben): wer hat bei wem was offen
    pids.forEach((a) => pids.forEach((b) => {
      if (a === b) return;
      items.slice(0, 20).forEach((it, idx) => {
        const u = qn(sumQ(it.id, a, 'loan', b) - sumQ(it.id, a, 'settle', b) - sumQ(it.id, a, 'retl', b));
        const eur = r2(sumM(it.id, a, 'loan', b) - sumM(it.id, a, 'settle', b) - sumM(it.id, a, 'retl', b));
        if (u <= 1e-9 || eur < 0.01) return;
        const last = tx.filter((t) => t.type === 'loan' && t.from === a && t.to === b && t.itemId === it.id).reduce((x, t) => Math.max(x, Number(t.ts) || 0), 0) || now;
        entries.push({ id: `m-loan-${a}-${b}-${it.id}`, kind: 'loan', from: b, to: a, gift: 'g' + (idx + 1), no: idx + 1, name: String(it.name || '').slice(0, 24), emoji: it.emoji || GIFT_EMOJI, price: Math.round((eur / u) * 100), qty: u, amount: Math.round(eur * 100), text: '', ts: last, by: b, mig: 1 });
      });
    }));
    // Kontostände (Finanzen): wer im Minus ist, schuldet denen im Plus
    const debt = pids.map((x) => ({ p: x, v: -balance(x) })).filter((x) => x.v >= 0.01).sort((x, y) => y.v - x.v);
    const cred = pids.map((x) => ({ p: x, v: balance(x) })).filter((x) => x.v >= 0.01).sort((x, y) => y.v - x.v);
    while (debt.length && cred.length) {
      const d = debt[0], c = cred[0], amt = r2(Math.min(d.v, c.v));
      if (amt >= 0.01) entries.push({ id: `m-bal-${d.p}-${c.p}`, kind: 'money', from: c.p, to: d.p, gift: '', no: 0, name: '', emoji: '', price: 0, qty: 0, amount: Math.round(amt * 100), text: '@bal', ts: now, by: c.p, mig: 1 });
      d.v = r2(d.v - amt); c.v = r2(c.v - amt);
      if (d.v < 0.01) debt.shift();
      if (c.v < 0.01) cred.shift();
    }
    // Vorrat und Zigaretten je Konto
    olds.forEach((a) => {
      const pid = a.personId, z = isObj(o.zig) && isObj(o.zig[pid]) ? o.zig[pid] : null, days = {}, add = {};
      if (z && isObj(z.days)) Object.keys(z.days).forEach((k) => {
        const n = Math.max(0, Math.min(200, Math.round(Number(z.days[k]) || 0)));
        if (DAY_RE.test(k) && n > 0) { const noon = keyDate(k).getTime() + 12 * 3600000; days[k] = Array.from({ length: n }, (_, j) => noon + j * 60000); }
      });
      items.slice(0, 20).forEach((it, idx) => { const h = held(it.id, pid); if (h > 0) add['g' + (idx + 1)] = h; });
      const goal = z && z.goal != null && Number.isFinite(Number(z.goal)) ? Math.max(0, Math.min(200, Number(z.goal))) : null;
      if (Object.keys(days).length || Object.keys(add).length || goal != null) {
        tracks[a.id] = { acc: a.id, smoke: { goal: goal != null ? goal : 10, taper: { on: false, step: 1, every: 3, min: 0, from: '' }, pack: { price: 0, size: 20 }, days }, use: { goals: {}, add, days: {} } };
      }
      if (Object.keys(add).length) m.accounts[a.id].feat.use = true;
    });
    // Notizen (Aufgaben werden zu Zeilen mit ☑ oder ☐) und die Schulden-Liste als Notiz
    (Array.isArray(o.notes) ? o.notes : []).forEach((n) => {
      if (!n || !n.id || !m.people[n.by]) return;
      const text = [String(n.text || '').trim(), ...(Array.isArray(n.tasks) ? n.tasks : []).filter((t) => t && t.t).map((t) => (t.done ? '☑ ' : '☐ ') + String(t.t).trim())].filter(Boolean).join('\n');
      if (text) notes.push({ id: 'm-' + n.id, by: n.by, shared: [...new Set((Array.isArray(n.shared) ? n.shared : []).filter((x) => m.people[x] && x !== n.by))], text: text.slice(0, 20000), ts: Number(n.ts) || now, up: Number(n.ts) || now });
    });
    pids.forEach((pid) => {
      const list = isObj(o.schulden) && Array.isArray(o.schulden[pid]) ? o.schulden[pid].filter((x) => x && Number(x.cents) > 0) : [];
      if (!list.length) return;
      const en = olds.some((a) => a.personId === pid && a.lang === 'en');
      const eur = (c) => new Intl.NumberFormat(en ? 'en-GB' : 'de-DE', { style: 'currency', currency: 'EUR' }).format(c / 100);
      notes.push({ id: 'm-schulden-' + pid, by: pid, shared: [], text: [en ? 'Debts (from the old app)' : 'Schulden (aus der alten App)', ...list.map((x) => `${String(x.name || '').trim() || '?'}: ${eur(Number(x.cents))}`)].join('\n'), ts: now, up: now });
    });
    olds.forEach((a) => { if (notes.some((n) => n.by === a.personId || n.shared.includes(a.personId))) m.accounts[a.id].feat.notes = true; });
    return { meta: m, entries, tracks, notes };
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
      m.accounts[id] = { user: String(a.user || ''), personId: String(a.personId), salt: String(a.salt), hash: String(a.hash), lang: a.lang === 'en' ? 'en' : 'de', clock: a.clock === '12' ? '12' : '24', lift: a.lift != null && Number.isFinite(l) ? Math.max(LIFT_MIN, Math.min(LIFT_MAX, Math.round(l))) : LIFT_DEFAULT, seen: Array.isArray(a.seen) ? a.seen.map(String) : [], names: {}, feat: { use: !!obj(a.feat).use, smoke: !!obj(a.feat).smoke, notes: !!obj(a.feat).notes }, mig: !!a.mig, pts: numMap(a.pts) };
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
    return { id, kind: b.kind, from: String(b.from), to: String(b.to), gift: String(b.gift || ''), no: Number(b.no) || 0, name: String(b.name || ''), emoji: String(b.emoji || ''), price: Math.round(Number(b.price) || 0), qty: qn(Number(b.qty) || 0), amount: Math.max(0, Math.round(Number(b.amount) || 0)), text: String(b.text || ''), ts: Number(b.ts) || 0, by: String(b.by || ''), done: Number(b.done) || 0, orig: Math.max(0, Math.round(Number(b.orig) || 0)), mig: b.mig ? 1 : 0 };
  }
  function normNote(id, b) {
    if (!isObj(b) || !b.by) return null;
    return { id, by: String(b.by), shared: Array.isArray(b.shared) ? [...new Set(b.shared.map(String))] : [], text: String(b.text == null ? '' : b.text).slice(0, 20000), ts: Number(b.ts) || 0, up: Number(b.up) || Number(b.ts) || 0 };
  }
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const deepMerge = (a, b) => { const out = Object.assign({}, a); Object.keys(b).forEach((k) => { out[k] = isObj(b[k]) && isObj(out[k]) ? deepMerge(out[k], b[k]) : b[k]; }); return out; };

  // Was eine Person mir schuldet (Geliehenes und Geld) und was sie mir noch bringen soll (Liste)
  const all = () => [...entries.values()];
  const owedItems = (debtor, creditor) => all().filter((e) => !e.done && e.from === creditor && e.to === debtor && (e.kind === 'loan' || e.kind === 'money')).sort((a, b) => a.ts - b.ts);
  const todosOf = (debtor, creditor) => all().filter((e) => !e.done && e.from === creditor && e.to === debtor && e.kind === 'todo').sort((a, b) => a.ts - b.ts);
  const sumOf = (list) => list.reduce((s, e) => s + (e.kind === 'todo' ? 0 : e.amount), 0);
  const iOwe = (me) => all().filter((e) => !e.done && e.to === me && e.kind !== 'buy' && meta.people[e.from]);
  /* ---------- Ziele, die langsam sinken (Zigaretten und Konsumieren) ---------- */
  const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
  const normTaper = (t) => { const o = isObj(t) ? t : {}; return { on: !!o.on, step: clampNum(o.step, 0.5, 50, 1), every: Math.round(clampNum(o.every, 1, 60, 3)), min: clampNum(o.min, 0, 200, 0), from: DAY_RE.test(String(o.from || '')) ? String(o.from) : '' }; };
  // Ziel an einem Tag: Startziel, alle `every` Tage um `step` weniger, nie unter `min`
  function goalOn(cfg, day) {
    if (!cfg || cfg.goal == null) return null;
    const t = cfg.taper;
    if (!t || !t.on || !t.from) return cfg.goal;
    const n = Math.max(0, Math.floor(daysBetween(t.from, day) / t.every));
    return Math.max(Math.min(t.min, cfg.goal), qn(cfg.goal - n * t.step));
  }
  // Nächste Stufe (Datum, neues Ziel) und wann das Endziel erreicht ist
  function nextDrop(cfg, day) {
    if (!cfg || cfg.goal == null || !cfg.taper.on || !cfg.taper.from) return null;
    const floor = Math.min(cfg.taper.min, cfg.goal);
    if (goalOn(cfg, day) <= floor) return null;
    const n = Math.max(0, Math.floor(daysBetween(cfg.taper.from, day) / cfg.taper.every)) + 1;
    const date = addDays(cfg.taper.from, n * cfg.taper.every);
    const steps = Math.ceil(qn(cfg.goal - floor) / cfg.taper.step - 1e-9);
    return { date, goal: goalOn(cfg, date), end: addDays(cfg.taper.from, steps * cfg.taper.every), floor };
  }
  function planText(cfg) {
    const today = dayKey(Date.now()), g = goalOn(cfg, today), nd = nextDrop(cfg, today);
    if (g == null) return '';
    if (!cfg.taper.on) return T(`Ziel jeden Tag: ${fmtQty(g)}`, `Goal every day: ${fmtQty(g)}`);
    if (!nd) return T(`Endziel erreicht: ${fmtQty(g)} pro Tag`, `Final goal reached: ${fmtQty(g)} per day`);
    return T(`Heute ${fmtQty(g)} · ab ${dateShort(nd.date)}: ${fmtQty(nd.goal)} · Endziel ${fmtQty(nd.floor)} ab ${dateShort(nd.end)}`,
      `Today ${fmtQty(g)} · from ${dateShort(nd.date)}: ${fmtQty(nd.goal)} · final goal ${fmtQty(nd.floor)} from ${dateShort(nd.end)}`);
  }
  // Zähler eines Kontos (Dokument ge_track/<Konto>)
  function normTrack(d) {
    const o = isObj(d) ? d : {}, S = isObj(o.smoke) ? o.smoke : {}, U = isObj(o.use) ? o.use : {};
    const SD = isObj(S.days) ? S.days : {}, UD = isObj(U.days) ? U.days : {}, UG = isObj(U.goals) ? U.goals : {}, UA = isObj(U.add) ? U.add : {}, P = isObj(S.pack) ? S.pack : {};
    const t = { smoke: { goal: clampNum(S.goal, 0, 200, 10), taper: normTaper(S.taper), pack: { price: Math.max(0, Math.round(Number(P.price) || 0)), size: Math.round(clampNum(P.size, 1, 100, 20)) }, days: {} }, use: { goals: {}, add: {}, days: {} }, pts: numMap(o.pts) };
    Object.keys(SD).forEach((k) => { if (DAY_RE.test(k) && Array.isArray(SD[k])) t.smoke.days[k] = SD[k].map(Number).filter((x) => x > 0).sort((a, b) => a - b); });
    Object.keys(UD).forEach((k) => { if (DAY_RE.test(k) && Array.isArray(UD[k])) t.use.days[k] = UD[k].filter((x) => isObj(x) && x.g && Number(x.q) > 0).map((x) => ({ g: String(x.g), q: qn(Number(x.q)), t: Number(x.t) || 0 })); });
    Object.keys(UG).forEach((g) => { const c = isObj(UG[g]) ? UG[g] : {}; t.use.goals[g] = { goal: c.goal == null ? null : clampNum(c.goal, 0, 99, null), taper: normTaper(c.taper) }; });
    Object.keys(UA).forEach((g) => { const q = Number(UA[g]); if (Number.isFinite(q)) t.use.add[g] = qn(q); });
    return t;
  }
  const trackOf = (aid) => tracks[aid] || normTrack(null);
  const feat = () => { const a = account(); return (a && a.feat) || { use: false, smoke: false, notes: false }; };
  const useCfg = (u, g) => u.goals[g] || { goal: null, taper: normTaper(null) };
  // Vorrat je Geschenk: gekauft oder geliehen (auch schon bezahlt) plus selbst eingetragen, minus konsumiert
  function stockMap(pid, aid) {
    const map = new Map(), add = (k, f, q) => { const o = map.get(k) || { acq: 0, used: 0 }; o[f] = qn(o[f] + q); map.set(k, o); };
    all().forEach((e) => { if (e.to === pid && (e.kind === 'buy' || e.kind === 'loan') && e.gift && e.qty > 0 && !e.mig) add(e.gift, 'acq', e.qty); }); // Übernommenes steckt schon im Vorrat
    const u = trackOf(aid).use;
    Object.keys(u.add).forEach((g) => add(g, 'acq', u.add[g]));
    Object.keys(u.days).forEach((k) => u.days[k].forEach((x) => add(x.g, 'used', x.q)));
    return map;
  }
  const leftOf = (map, g) => { const v = map.get(g); return v ? Math.max(0, qn(v.acq - v.used)) : 0; };
  // Name und Emoji eines Geschenks, auch wenn der Admin es inzwischen entfernt hat
  function giftInfo(gid) {
    const list = giftList(), i = list.findIndex((g) => g.id === gid);
    if (i >= 0) return { label: giftLabel(list[i], i), emoji: list[i].emoji };
    const e = all().find((x) => x.gift === gid);
    return e ? entryGift(e) : { label: T('Geschenk', 'Gift'), emoji: GIFT_EMOJI };
  }
  const useKeys = (map) => { const keys = giftList().map((g) => g.id); map.forEach((v, k) => { if (!keys.includes(k) && qn(v.acq - v.used) > 0) keys.push(k); }); return keys; };
  const useOn = (u, k, g) => qn((u.days[k] || []).filter((x) => !g || x.g === g).reduce((sum, x) => sum + x.q, 0));
  const smokeOn = (sm, k) => (sm.days[k] || []).length;
  const lastSmoke = (sm) => Object.keys(sm.days).reduce((m, k) => Math.max(m, sm.days[k].length ? sm.days[k][sm.days[k].length - 1] : 0), 0);
  const timeOf = (ts) => new Intl.DateTimeFormat(LOC(), { hour: '2-digit', minute: '2-digit', hour12: clock12() }).format(new Date(ts));
  function sinceText(ts) {
    if (!ts) return T('Noch keine eingetragen', 'None logged yet');
    const m = Math.floor((Date.now() - ts) / 60000);
    if (m < 1) return T('Letzte gerade eben', 'Last one just now');
    if (m < 60) return T(`Letzte vor ${m} Min.`, `Last one ${m} min ago`);
    const h = Math.floor(m / 60);
    if (h < 24) return T(`Letzte vor ${h} Std. ${m % 60} Min.`, `Last one ${h} h ${m % 60} min ago`);
    const d = Math.floor(h / 24);
    return T(`Letzte vor ${d} ${d === 1 ? 'Tag' : 'Tagen'}`, `Last one ${d} ${d === 1 ? 'day' : 'days'} ago`);
  }
  const visibleNews = (acc) => (isViewing() || !acc ? [] : NEWS.filter((n) => !(acc.seen || []).includes(n.id) && (!n.admin || isAdmin()) && (!n.when || n.when(acc))));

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
  function persistLocal() { if (mode === 'local') ls.set(LOCAL, JSON.stringify({ meta, entries: all(), tracks, notes: [...notes.values()] })); }
  function startLocal() {
    mode = 'local';
    let saved = null;
    try { saved = JSON.parse(ls.get(LOCAL) || 'null'); } catch { saved = null; }
    const mg = saved && saved.meta ? null : migrateOld(readOldLocal());
    meta = mg ? normalizeMeta(mg.meta) : normalizeMeta(saved.meta);
    entries = new Map(((mg ? mg.entries : saved.entries) || []).map((e) => [e.id, normEntry(e.id, e)]).filter(([, e]) => e));
    tracks = {};
    const tr = mg ? mg.tracks : (isObj(saved.tracks) ? saved.tracks : {});
    Object.keys(tr).forEach((aid) => { tracks[aid] = normTrack(tr[aid]); });
    notes = new Map(((mg ? mg.notes : saved.notes) || []).map((n) => [n.id, normNote(n.id, n)]).filter(([, n]) => n));
    meta = overlayMeta(meta, null, false); // Einstellungen, die dieses Handy für ein Konto gemerkt hat
    Object.keys(tracks).forEach((aid) => { tracks[aid] = overlayTrack(aid, tracks[aid], null, false); });
    overlayMissingTracks(new Set(Object.keys(tracks)));
    ready = true;
    persistLocal();
    render();
  }
  async function connect() {
    if (!(window.claude && window.claude.use)) { sync = 'local'; startLocal(); return; }
    let d = null;
    try { d = await window.claude.use('db'); } catch { d = null; }
    if (!d) { sync = 'local'; startLocal(); return; } // nicht auf claude.ai angemeldet oder nicht freigegeben: nur dieses Gerät
    let u = null;
    try { u = await window.claude.use('user'); } catch { u = null; }
    try { cloudUid = u ? await u.id() : null; } catch { cloudUid = null; }
    // Darf dieses Konto schreiben? false = nur lesen; null = unbekannt (dann entscheidet ein abgelehnter Schreibvorgang)
    try { if (u && typeof u.can === 'function' && (await u.can('data.write')) === false) sync = 'readonly'; } catch { /* unbekannt */ }
    db = d; mode = 'cloud';
    metaRef = db.doc(META);
    col = db.collection(ENTRIES);
    await restoreCloudSession();
    if (session && session.keep !== false) saveSession(); // Kopie der Anmeldung aktuell halten
    metaRef.onSnapshot(async (snap) => {
      if (!snap.exists) {
        if ((snap.metadata && snap.metadata.fromCache) || migrating || (preview && sync === 'readonly')) return;
        migrating = true; // erster Start: aus dem bisherigen Stand übernehmen (app/state wird nur gelesen)
        try {
          // Nur ein Gerät übernimmt: kurze Sperre auf einem eigenen Dokument, danach nochmal nachsehen
          const lock = db.doc('ge/migrate');
          const got = typeof lock.acquire === 'function' ? await lock.acquire({ holder: 'tab-' + uid(), ttlMs: 20000 }).catch(() => null) : null;
          if (!got || got.acquired !== false) {
            let old = null;
            try { const o = await db.doc(OLD).get(); old = o.exists ? o.data() : null; } catch { old = null; }
            const mg = migrateOld(old || readOldLocal());
            try {
              const again = await metaRef.get();
              if (!again.exists) {
                // erst Einträge, Zähler und Notizen, zuletzt ge/meta: ge/meta heißt „übernommen“
                for (const e of mg.entries) { const data = Object.assign({}, e); delete data.id; await col.doc(e.id).set(data); }
                for (const aid of Object.keys(mg.tracks)) { await db.doc(TRACK + '/' + aid).set(mg.tracks[aid]); trackSeen[aid] = true; }
                for (const n of mg.notes) { const data = Object.assign({}, n); delete data.id; await db.doc(NOTES + '/' + n.id).set(data); }
                await metaRef.set(mg.meta);
              }
            } catch (err) {
              // Übernahme ging nicht: den bisherigen Stand nur zum Ansehen zeigen (Schulden, Vorrat, Notizen)
              meta = overlayMeta(normalizeMeta(mg.meta), null, false); ready = true; preview = true;
              entries = new Map(mg.entries.map((e) => [e.id, normEntry(e.id, e)]).filter(([, e]) => e));
              tracks = {}; Object.keys(mg.tracks).forEach((aid) => { tracks[aid] = overlayTrack(aid, normTrack(mg.tracks[aid]), null, false); });
              overlayMissingTracks(new Set(Object.keys(tracks)));
              notes = new Map(mg.notes.map((n) => [n.id, normNote(n.id, n)]).filter(([, n]) => n));
              if (isRefusal(err)) sync = 'readonly';
              render();
            }
          }
        } finally { migrating = false; }
        return;
      }
      gen++;
      applyMeta(snap);
    }, () => { failMsg = T('Keine Verbindung zum Online-Speicher.', 'No connection to the online storage.'); render(); });
    col.onSnapshot((snap) => { gen++; applyEntries(snap); }, () => {});
    db.collection(NOTES).onSnapshot((snap) => { gen++; applyNotes(snap); }, () => {});
    db.collection(TRACK).onSnapshot((snap) => { gen++; applyTracks(snap, false); }, () => {});
  }
  function applyMeta(snap) {
    if (preview) { preview = false; setTimeout(() => refreshNow('force'), 0); } // inzwischen übernommen: richtige Daten laden
    const base = normalizeMeta(snap.data());
    meta = overlayMeta(metaPending ? normalizeMeta(deepMerge(snap.data(), metaPending)) : base, base, !(snap.metadata && snap.metadata.hasPendingWrites));
    ready = true;
    if (session && !meta.accounts[session.accountId]) { session = null; saveSession(); }
    syncLang();
    checkLocalOffer();
    render();
    flushPrefs();
  }
  function applyEntries(snap) { // eigene Schreibvorgänge, die noch laufen, bleiben sichtbar
    if (preview) return;
    const next = new Map(snap.docs.filter((x) => x.exists).map((x) => [x.id, normEntry(x.id, x.data())]).filter(([, e]) => e));
    entryPend.forEach((n, id) => { if (entries.has(id)) next.set(id, entries.get(id)); else next.delete(id); });
    entries = next;
    if (!(snap.metadata && snap.metadata.fromCache)) firstSnaps.entries = true;
    checkLocalOffer();
    render();
  }
  function applyNotes(snap) { // was gerade getippt und noch nicht gespeichert ist, bleibt
    if (preview) return;
    const next = new Map();
    snap.docs.forEach((x) => { if (!x.exists) return; const n = normNote(x.id, x.data()); if (n) next.set(x.id, n); });
    notePend.forEach((id) => { if (notes.has(id)) next.set(id, notes.get(id)); else next.delete(id); });
    notes = next;
    if (!(snap.metadata && snap.metadata.fromCache)) firstSnaps.notes = true;
    checkLocalOffer();
    render();
  }
  function applyTracks(snap, fromGet) {
    if (preview) return;
    const ids = new Set();
    snap.docs.forEach((x) => {
      if (!x.exists) return;
      ids.add(x.id);
      const q = trackQ[x.id];
      if (q && (q.full || (fromGet && q.busy))) return; // gleich wird ganz ersetzt oder ein Schreibvorgang läuft
      const base = normTrack(x.data());
      tracks[x.id] = overlayTrack(x.id, q && q.pending ? normTrack(deepMerge(x.data(), q.pending)) : base, base, !(x.metadata && x.metadata.hasPendingWrites));
      trackSeen[x.id] = true;
    });
    overlayMissingTracks(ids);
    if (!(snap.metadata && snap.metadata.fromCache)) firstSnaps.tracks = true;
    checkLocalOffer();
    render();
    flushPrefs();
  }
  // Sofort aktualisieren (beim Zurückkehren in die App und mit „Jetzt aktualisieren“): einmal alles lesen.
  // how: 'manual' = mit Rückmeldung, 'force' = still, aber ohne Wartezeit (nach einem Fehler), sonst höchstens alle 4 s
  async function refreshNow(how) {
    const manual = how === 'manual';
    if (mode !== 'cloud' || !db || !metaRef || !ready) { if (manual) showToast(T('Nicht verbunden.', 'Not connected.')); return; }
    if (!how && Date.now() - lastRefresh < 4000) return;
    lastRefresh = Date.now();
    if (how !== 'force') clearSent(); // guter Zeitpunkt, gemerkte Einstellungen nochmal zu schicken
    const g = gen;
    try {
      const [m, e, t, n] = await Promise.all([metaRef.get(), col.get(), db.collection(TRACK).get(), db.collection(NOTES).get()]);
      if (g === gen) { // sonst ist schon Neueres da
        if (m.exists && !metaBusy && !metaPending) applyMeta(m);
        applyEntries(e); applyTracks(t, true); applyNotes(n);
      }
      if (manual) showToast(T('Aktualisiert', 'Updated'));
    } catch { if (manual) showToast(T('Gerade keine Verbindung. Bitte gleich nochmal versuchen.', 'No connection right now. Please try again in a moment.')); }
  }
  // Was ohne Verbindung auf diesem Gerät gespeichert wurde und im gemeinsamen Speicher fehlt
  function checkLocalOffer() {
    if (localOffer !== null || mode !== 'cloud' || sync !== 'ok' || !meta || !firstSnaps.entries || !firstSnaps.notes || !firstSnaps.tracks) return;
    localOffer = false;
    let saved = null;
    try { saved = JSON.parse(ls.get(LOCAL) || 'null'); } catch { saved = null; }
    if (!saved) return;
    const has = (x) => !!meta.people[x];
    const es = (Array.isArray(saved.entries) ? saved.entries : []).map((e) => e && normEntry(e.id, e)).filter((e) => e && !e.mig && !String(e.id).startsWith('m-') && !entries.has(e.id) && has(e.from) && has(e.to));
    const ns = (Array.isArray(saved.notes) ? saved.notes : []).map((n) => n && normNote(n.id, n)).filter((n) => n && !String(n.id).startsWith('m-') && !notes.has(n.id) && has(n.by) && n.text.trim());
    const ts = {};
    let tn = 0, oldTr = {};
    try { const mg = migrateOld(readOldLocal()); oldTr = mg && isObj(mg.tracks) ? mg.tracks : {}; } catch { oldTr = {}; }
    Object.keys(isObj(saved.tracks) ? saved.tracks : {}).forEach((aid) => {
      if (!meta.accounts[aid]) return;
      const lt = normTrack(saved.tracks[aid]), ct = trackOf(aid), sd = {}, ud = {}, ot = normTrack(oldTr[aid] || null);
      Object.keys(lt.smoke.days).forEach((k) => { const have = new Set((ct.smoke.days[k] || []).concat(ot.smoke.days[k] || [])), extra = lt.smoke.days[k].filter((x) => !have.has(x)); if (extra.length) { sd[k] = (ct.smoke.days[k] || []).concat(extra).sort((a, b) => a - b); tn += extra.length; } });
      Object.keys(lt.use.days).forEach((k) => { const have = new Set((ct.use.days[k] || []).map((x) => x.t)), extra = lt.use.days[k].filter((x) => !have.has(x.t)); if (extra.length) { ud[k] = (ct.use.days[k] || []).concat(extra).sort((a, b) => a.t - b.t); tn += extra.length; } });
      if (Object.keys(sd).length || Object.keys(ud).length) ts[aid] = { smoke: { days: sd }, use: { days: ud } };
    });
    if (es.length || ns.length || tn) localOffer = { entries: es, notes: ns, tracks: ts, count: es.length + ns.length + tn };
  }
  const failSave = () => showToast(T('Das konnte gerade nicht gespeichert werden.', 'That could not be saved right now.'));
  const canWrite = () => sync !== 'readonly';
  const blocked = () => { showToast(T('Auf diesem Gerät wird nichts gespeichert (nur lesen). Tippe oben auf den Hinweis.', 'Nothing is saved on this device (read only). Tap the notice at the top.')); return false; };
  const isRefusal = (err) => !!err && ['invalid_argument', 'not_granted', 'revoked'].includes(err.code);
  function markReadonly() {
    if (sync === 'readonly') return;
    sync = 'readonly';
    render();
    showToast(T('Dieses claude.ai-Konto darf hier nichts speichern. Tippe oben auf den Hinweis.', 'This claude.ai account may not save anything here. Tap the notice at the top.'));
  }
  function writeFailed(err) {
    if (isRefusal(err)) return markReadonly();
    if (err && err.code === 'quota_exceeded') return showToast(T('Der gemeinsame Speicher ist voll. Bitte alte Einträge löschen.', 'The shared storage is full. Please delete old entries.'));
    showToast(T('Nicht gespeichert: gerade keine Verbindung. Bitte nochmal versuchen.', 'Not saved: no connection right now. Please try again.'));
  }
  // Antwortet der Speicher gerade nicht, einmal kurz später nochmal versuchen
  const tryTwice = (fn) => Promise.resolve().then(fn).catch((err) => (isRefusal(err) || (err && err.code === 'quota_exceeded') ? Promise.reject(err) : new Promise((r) => setTimeout(r, 400 + Math.random() * 600)).then(fn)));
  // Immer nur ein Schreibvorgang je Dokument: Änderungen, die währenddessen kommen, werden gesammelt und danach in einem Rutsch geschrieben
  let metaPending = null, metaBusy = false, metaPrefOnly = true;
  async function flushMeta() {
    let failed = false;
    metaBusy = true;
    while (metaPending) {
      const p = metaPending, pref = metaPrefOnly;
      metaPending = null; metaPrefOnly = true;
      try { await tryTwice(() => metaRef.update(Object.assign({}, p, { ts: Date.now() }))); } catch (err) { if (pref) prefFailed(err); else writeFailed(err); metaPending = null; metaPrefOnly = true; failed = true; }
    }
    metaBusy = false;
    if (failed) refreshNow('force'); // zurück auf den gespeicherten Stand
  }
  function patchMeta(patch, pref) {
    if (!canWrite()) { blocked(); render(); return false; }
    gen++;
    meta = normalizeMeta(deepMerge(meta, patch));
    meta.ts = Date.now();
    if (mode === 'cloud') { metaPending = metaPending ? deepMerge(metaPending, patch) : patch; metaPrefOnly = metaPrefOnly && !!pref; if (!metaBusy) flushMeta(); } else persistLocal();
    render();
    return true;
  }
  const chains = {};
  const entryPend = new Map(); // Einträge mit laufenden Schreibvorgängen (Anzahl)
  const writeEntry = (id, fn, mine, prev) => {
    gen++;
    entryPend.set(id, (entryPend.get(id) || 0) + 1);
    chains[id] = (chains[id] || Promise.resolve()).then(() => tryTwice(fn)).then(() => true, (err) => { writeFailed(err); return false; })
      .then((ok) => {
        const n = (entryPend.get(id) || 1) - 1;
        if (n > 0) entryPend.set(id, n); else entryPend.delete(id);
        if (!ok) return restoreEntry(id, mine, prev);
      });
  };
  // Nicht gespeichert: den Eintrag so zeigen, wie er wirklich gespeichert ist (laufen noch weitere Schreibvorgänge, entscheiden die)
  function restoreEntry(id, mine, prev) {
    if (entryPend.has(id)) return;
    const local = () => { if (entries.get(id) === mine) { if (prev) entries.set(id, prev); else entries.delete(id); } };
    return col.doc(id).get().then((x) => {
      if (entryPend.has(id)) return;
      const n = x.exists ? normEntry(id, x.data()) : null;
      if (n) entries.set(id, n); else entries.delete(id);
    }, local).then(render);
  }
  function putEntry(e) {
    if (!canWrite()) return blocked();
    const prev = entries.get(e.id);
    entries.set(e.id, e);
    if (mode === 'cloud') { const data = Object.assign({}, e); delete data.id; writeEntry(e.id, () => col.doc(e.id).set(data), e, prev); } else persistLocal();
    render();
    return true;
  }
  // Zähler schreiben: wie bei ge/meta immer nur ein Schreibvorgang je Dokument
  function patchTrack(aid, patch, pref) {
    if (!canWrite()) { blocked(); render(); return false; }
    gen++;
    tracks[aid] = normTrack(deepMerge(trackOf(aid), patch));
    if (mode === 'cloud') {
      const q = trackQ[aid] || (trackQ[aid] = { pending: null, busy: false });
      q.pending = q.pending ? deepMerge(q.pending, patch) : patch;
      q.pref = q.pref !== false && !!pref;
      if (!q.busy) flushTrack(aid);
    } else persistLocal();
    render();
  }
  async function flushTrack(aid) {
    const q = trackQ[aid], ref = db.doc(TRACK + '/' + aid);
    q.busy = true;
    while (q.pending || q.full) {
      const full = q.full || !trackSeen[aid], p = q.pending, pref = q.pref !== false && !q.full;
      q.pending = null; q.full = false; q.pref = true;
      try {
        if (full) { await tryTwice(() => ref.set(Object.assign({ acc: aid }, trackOf(aid)))); trackSeen[aid] = true; }
        else await tryTwice(() => ref.update(p));
      } catch (err) { if (pref) prefFailed(err); else writeFailed(err); q.pending = null; q.full = false; q.pref = true; q.failed = true; }
    }
    q.busy = false;
    if (q.failed) { q.failed = false; refreshNow('force'); }
  }
  // Zähler eines Kontos ganz ersetzen (beim Zurücksetzen und Rückgängig)
  function replaceTrack(aid, data) {
    if (!canWrite()) return blocked();
    gen++;
    tracks[aid] = normTrack(data && data.pts ? data : Object.assign({}, data, { pts: trackOf(aid).pts })); // Zeitpunkte der Einstellungen bleiben
    if (mode !== 'cloud') { persistLocal(); return; }
    const q = trackQ[aid] || (trackQ[aid] = { pending: null, busy: false });
    q.pending = null; q.full = true; q.pref = false;
    if (!q.busy) flushTrack(aid);
  }

  /* ---------- Einstellungen: gehören zum Konto und werden immer gespeichert ---------- */
  // Jede Einstellung wird zuerst für ihr Konto auf dem Handy gemerkt (mit Zeitpunkt) und dann mit diesem Zeitpunkt
  // ins Konto geschrieben. Erst wenn der Speicher sie bestätigt, wird sie auf dem Handy vergessen. Kann das Handy gerade
  // nicht speichern (nicht verbunden, nur lesen, keine Verbindung), gilt sie hier trotzdem und wird übertragen, sobald
  // es geht. Wurde dieselbe Einstellung inzwischen woanders neuer gespeichert, gilt die neuere.
  // Einstellungen: lang, clock, lift, seen, feat_<use|smoke|notes>, names_<Geschenk>, name, photo (Person des Kontos),
  // smoke (Ziel und Senken), pack (Schachtel), use_<Geschenk> (Ziel und Senken beim Konsumieren)
  function numMap(o) { const r = {}; if (o && typeof o === 'object' && !Array.isArray(o)) Object.keys(o).forEach((k) => { const n = Number(o[k]); if (n > 0) r[k] = n; }); return r; }
  const prefs = () => {
    if (!prefStore) { try { const o = JSON.parse(ls.get(PREFS) || 'null'); prefStore = isObj(o) ? o : {}; } catch { prefStore = {}; } }
    return prefStore;
  };
  function savePrefs() {
    const st = prefs();
    Object.keys(st).forEach((aid) => { if (!isObj(st[aid]) || !Object.keys(st[aid]).length) delete st[aid]; });
    if (Object.keys(st).length) ls.set(PREFS, JSON.stringify(st)); else ls.del(PREFS);
  }
  const clearSent = () => Object.keys(sentPrefs).forEach((k) => { delete sentPrefs[k]; });
  const prefDoc = (u) => (u === 'smoke' || u === 'pack' || u.startsWith('use_') ? 't' : 'm'); // Zähler-Dokument oder ge/meta
  const heldCount = (aid) => Object.keys(prefs()[aid] || {}).length;
  // Was eine Einstellung im gespeicherten Stand ändert
  function prefPatch(m, aid, u, v) {
    const pid = m && m.accounts[aid] ? m.accounts[aid].personId : null;
    if (u === 'name' || u === 'photo') return pid ? { people: { [pid]: { [u]: String(v || '') } } } : null;
    if (u === 'lang' || u === 'clock' || u === 'lift' || u === 'seen') return { accounts: { [aid]: { [u]: v } } };
    if (u.startsWith('feat_')) return { accounts: { [aid]: { feat: { [u.slice(5)]: !!v } } } };
    if (u.startsWith('names_')) return { accounts: { [aid]: { names: { [u.slice(6)]: String(v || '') } } } };
    if (u === 'smoke') return isObj(v) ? { smoke: { goal: v.goal, taper: v.taper } } : null;
    if (u === 'pack') return isObj(v) ? { smoke: { pack: v } } : null;
    if (u.startsWith('use_')) return isObj(v) ? { use: { goals: { [u.slice(4)]: v } } } : null;
    return null;
  }
  const withSeen = (a, v) => [...new Set([...((a && a.seen) || []), ...(Array.isArray(v) ? v : [])])];
  // Einstellungen eines Kontos ändern, z. B. setPrefs({ lang: 'en' }); ohne Konto-Angabe das angezeigte Konto
  function setPrefs(changes, aidArg) {
    const aid = aidArg || (account() || {}).id, units = Object.keys(changes || {});
    if (!aid || !meta || !meta.accounts[aid] || !units.length) return false;
    const now = Date.now(), st = prefs(), mine = st[aid] || (st[aid] = {});
    units.forEach((u) => { mine[u] = { v: changes[u], t: now }; });
    savePrefs();
    gen++;
    const direct = mode === 'cloud' && sync === 'ok' && !preview;
    let m = null, t = null;
    const mp = {}, tp = {};
    units.forEach((u) => {
      const pt = prefPatch(meta, aid, u, changes[u]);
      if (!pt) return;
      if (prefDoc(u) === 't') { t = deepMerge(t || {}, pt); tp[u] = now; } else { m = deepMerge(m || {}, pt); mp[u] = now; }
      if (direct) sentPrefs[aid + '|' + u] = now;
    });
    if (direct) { // gleich ins Konto, mit dem Zeitpunkt der Änderung
      if (m) patchMeta(deepMerge(m, { accounts: { [aid]: { pts: mp } } }), true);
      if (t) patchTrack(aid, deepMerge(t, { pts: tp }), true);
      return true;
    }
    // Nicht verbunden oder nur lesen: gilt hier sofort und wird übertragen, sobald es geht
    if (mode === 'local') { if (m) patchMeta(m, true); if (t) patchTrack(aid, t, true); }
    else {
      if (m) meta = normalizeMeta(deepMerge(meta, m));
      if (t) tracks[aid] = normTrack(deepMerge(trackOf(aid), t));
      syncLang();
      render();
    }
    noteHeld();
    return true;
  }
  function noteHeld() {
    if (heldNoted) return;
    heldNoted = true;
    setTimeout(() => showToast(sync === 'local'
      ? T('Für dein Konto auf diesem Handy gespeichert. Es wird übertragen, sobald das Handy verbunden ist.', 'Saved for your account on this phone. It will be transferred once the phone is connected.')
      : T('Für dein Konto auf diesem Handy gespeichert. Es wird übertragen, sobald dieses Handy speichern darf.', 'Saved for your account on this phone. It will be transferred as soon as this phone may save.')), 60);
  }
  // Gemerkte Einstellungen über den Stand legen (m: zum Anzeigen, base: bestätigter Stand aus dem Speicher oder null).
  // Steht eine Einstellung dort schon so (oder neuer) und ist das bestätigt, wird sie auf dem Handy vergessen.
  function overlayMeta(m, base, confirmed) {
    const st = prefs();
    let out = m, drop = false;
    Object.keys(st).forEach((aid) => {
      if (!out.accounts[aid]) return;
      Object.keys(st[aid]).forEach((u) => {
        if (prefDoc(u) !== 'm') return;
        const h = st[aid][u], saved = base && base.accounts[aid] ? (base.accounts[aid].pts[u] || 0) : 0;
        if (saved >= h.t) { if (confirmed) { delete st[aid][u]; drop = true; } return; }
        if ((out.accounts[aid].pts[u] || 0) >= h.t) return; // wird gerade gespeichert und steht schon so da
        const pt = prefPatch(out, aid, u, u === 'seen' ? withSeen(out.accounts[aid], h.v) : h.v);
        if (pt) out = normalizeMeta(deepMerge(out, pt));
      });
    });
    if (drop) savePrefs();
    return out;
  }
  function overlayTrack(aid, t, base, confirmed) {
    const mine = prefs()[aid];
    if (!mine) return t;
    let out = t, drop = false;
    Object.keys(mine).forEach((u) => {
      if (prefDoc(u) !== 't') return;
      const h = mine[u], saved = base ? (base.pts[u] || 0) : 0;
      if (saved >= h.t) { if (confirmed) { delete mine[u]; drop = true; } return; }
      if ((out.pts[u] || 0) >= h.t) return;
      const pt = prefPatch(meta, aid, u, h.v);
      if (pt) out = normTrack(deepMerge(out, pt));
    });
    if (drop) savePrefs();
    return out;
  }
  // Konten mit gemerkten Ziel-Einstellungen, die noch kein Zähler-Dokument haben
  function overlayMissingTracks(have) {
    const st = prefs();
    Object.keys(st).forEach((aid) => {
      if (have.has(aid) || !Object.keys(st[aid]).some((u) => prefDoc(u) === 't')) return;
      tracks[aid] = overlayTrack(aid, tracks[aid] || normTrack(null), null, false);
    });
  }
  // Gemerkte Einstellungen ins Konto übertragen, sobald dieses Handy speichern darf
  function flushPrefs() {
    if (mode !== 'cloud' || sync !== 'ok' || preview || !ready || !meta || !firstSnaps.tracks) return;
    const st = prefs();
    let sent = 0;
    Object.keys(st).forEach((aid) => {
      const a = meta.accounts[aid];
      if (!a) return;
      let m = null, t = null;
      const mp = {}, tp = {};
      Object.keys(st[aid]).forEach((u) => {
        const h = st[aid][u], key = aid + '|' + u, doc = prefDoc(u);
        if (sentPrefs[key] === h.t) return; // ist schon unterwegs
        if (((doc === 't' ? trackOf(aid).pts : a.pts)[u] || 0) >= h.t) return; // steht schon so (oder neuer) im Konto
        const pt = prefPatch(meta, aid, u, u === 'seen' ? withSeen(a, h.v) : h.v);
        if (!pt) return;
        if (doc === 't') { t = deepMerge(t || {}, pt); tp[u] = h.t; } else { m = deepMerge(m || {}, pt); mp[u] = h.t; }
        sentPrefs[key] = h.t; sent++;
      });
      if (m) patchMeta(deepMerge(m, { accounts: { [aid]: { pts: mp } } }), true);
      if (t) patchTrack(aid, deepMerge(t, { pts: tp }), true);
    });
    if (sent) showToast(T('Deine Einstellungen sind jetzt im Konto gespeichert.', 'Your settings are now saved in your account.'));
  }
  // Einstellung konnte gerade nicht ins Konto: sie bleibt auf dem Handy und wird bald nochmal geschickt
  function prefFailed(err) {
    if (isRefusal(err)) { writeFailed(err); noteHeld(); return; }
    if (err && err.code === 'quota_exceeded') return writeFailed(err);
    showToast(T('Gerade keine Verbindung. Die Einstellung ist auf diesem Handy gespeichert und wird übertragen, sobald es geht.', 'No connection right now. The setting is saved on this phone and will be transferred as soon as possible.'));
    clearTimeout(prefRetry);
    prefRetry = setTimeout(() => { prefRetry = null; clearSent(); flushPrefs(); }, 8000);
  }
  // Notizen: nach dem Tippen kurz warten, dann speichern; immer nur ein Schreibvorgang je Notiz
  const writeNote = (id, fn) => { gen++; notePend.add(id); noteChains[id] = (noteChains[id] || Promise.resolve()).then(() => tryTwice(fn)).catch((err) => { writeFailed(err); notePend.delete(id); refreshNow('force'); }).then(() => { if (!noteTimers[id]) notePend.delete(id); }); };
  function saveNote(id) {
    clearTimeout(noteTimers[id]); noteTimers[id] = null;
    if (!canWrite()) { notePend.delete(id); return blocked(); }
    const n = notes.get(id);
    if (!n) return;
    if (mode === 'cloud') { const data = { by: n.by, shared: n.shared.slice(), text: n.text, ts: n.ts, up: n.up }; writeNote(id, () => db.doc(NOTES + '/' + id).set(data)); } else persistLocal();
  }
  function queueNote(id) { notePend.add(id); clearTimeout(noteTimers[id]); noteTimers[id] = setTimeout(() => saveNote(id), 600); }
  function removeNote(id) {
    if (!canWrite()) return blocked();
    clearTimeout(noteTimers[id]); noteTimers[id] = null;
    notes.delete(id);
    if (mode === 'cloud') writeNote(id, () => db.doc(NOTES + '/' + id).delete()); else persistLocal();
  }
  function dropEntry(id) {
    if (!canWrite()) return blocked();
    const prev = entries.get(id);
    entries.delete(id);
    if (mode === 'cloud') writeEntry(id, () => col.doc(id).delete(), undefined, prev); else persistLocal();
    render();
    return true;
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
    const f = feat();
    if ((ui.tab === 'use' && !f.use) || (ui.tab === 'smoke' && !f.smoke) || (ui.tab === 'notes' && !f.notes)) ui.tab = 'start';
    if (ui.tab !== 'notes') { ui.note = null; ui.newNote = null; }
    const page = ui.tab === 'owe' ? oweHtml(me) : ui.tab === 'use' ? useHtml(me) : ui.tab === 'smoke' ? smokeHtml(me) : ui.tab === 'notes' ? notesHtml(me) : ui.person ? personHtml(me, ui.person) : startHtml(me);
    const owe = iOwe(me).length, v = viewedAccount();
    const tabs = [['start', ICON.people, T('Start', 'Home'), 0], ['owe', ICON.owe, T('Ich schulde', 'I owe'), owe], f.use && ['use', ICON.use, T('Konsumieren', 'Consume'), 0], f.smoke && ['smoke', ICON.cig, T('Zigaretten', 'Cigarettes'), 0], f.notes && ['notes', ICON.note, T('Notizen', 'Notes'), 0]].filter(Boolean);
    const bar = !(ui.tab === 'notes' && ui.note); // beim Schreiben einer Notiz ohne Leiste
    return `${v ? `<button class="view-banner" data-key="vb" data-a="view-end">${ICON.eye}<span>${T('Admin-Ansicht', 'Admin view')}: <b>${esc(nameOf(v.personId))}</b></span><span class="vb-back">${T('Zurück', 'Back')}</span></button>` : ''}${page}
    ${bar ? `<nav class="tabbar" data-key="tabbar" data-n="${tabs.length}" aria-label="${T('Menü', 'Menu')}">${tabs.map(([k, ico, label, badge]) => `
      <button class="tab${ui.tab === k ? ' on' : ''}" data-key="t-${k}" data-a="tab" data-k="${k}" aria-current="${ui.tab === k}">${ico}<span>${label}</span>${badge ? `<i class="badge">${badge}</i>` : ''}</button>`).join('')}
    </nav>` : ''}`;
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
      ${localOffer && localOffer.count && sync === 'ok' ? `
      <div class="upload-card" data-key="up">${ICON.cloud}<div><p>${esc(localOffer.count === 1 ? T('Auf diesem Gerät ist 1 Eintrag gespeichert, den die anderen noch nicht sehen (ohne Verbindung eingetragen).', 'This device has 1 entry the others can’t see yet (entered without a connection).') : T(`Auf diesem Gerät sind ${localOffer.count} Einträge gespeichert, die die anderen noch nicht sehen (ohne Verbindung eingetragen).`, `This device has ${localOffer.count} entries the others can’t see yet (entered without a connection).`))}</p>
        <div class="up-btns"><button class="pill up" data-a="upload-local">${T('Hochladen', 'Upload')}</button><button class="pill danger${ui.uploadSure ? ' sure' : ''}" data-a="upload-drop">${ui.uploadSure ? T('Wirklich verwerfen?', 'Really discard?') : T('Verwerfen', 'Discard')}</button></div></div></div>` : ''}
      <div class="people">${others.length ? others.map((pid) => {
        const owes = sumOf(owedItems(pid, me)), mine = sumOf(owedItems(me, pid)), todos = todosOf(pid, me).length;
        const parts = [];
        if (owes > 0) parts.push(['owes', T(`schuldet dir ${money(owes)}`, `owes you ${money(owes)}`)]);
        if (mine > 0) parts.push(['iowe', T(`du schuldest ${money(mine)}`, `you owe ${money(mine)}`)]);
        if (todos) parts.push(['', T(`${todos} offen`, `${todos} open`)]);
        return `
        <button class="pcard" data-key="p-${esc(pid)}" data-a="open-person" data-k="${esc(pid)}">${avatar(pid, 'lg')}
          <span class="pc-txt"><b>${esc(nameOf(pid))}</b><small>${parts.length ? parts.map(([c, t]) => `<span class="${c}">${esc(t)}</span>`).join(' · ') : esc(T('Nichts offen', 'Nothing open'))}</small></span>${ICON.chev}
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
        ${total > 0 ? partHtml(pid, me, T('Teilbetrag bekommen (€)', 'Partial payment received (€)')) : ''}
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
    const label = eg ? `${fmtQty(e.qty)}× ${esc(eg.emoji)} ${esc(eg.label)}` : e.kind === 'money' && e.text === '@bal' ? T('Kontostand aus der alten App', 'Balance from the old app') : T('Geld', 'Money');
    const sub = (e.kind === 'loan' ? (e.to === myPid() ? T('geliehen', 'borrowed') : T('geliehen', 'lent')) + ' · ' : '') + dayStr(e.ts) + (e.orig > e.amount ? ' · ' + T(`${money(e.orig - e.amount)} bezahlt`, `${money(e.orig - e.amount)} paid`) : '');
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
        ${sumOf(list) > 0 ? partHtml(me, pid, T('Teilbetrag zahlen (€)', 'Pay part of it (€)')) : ''}
      </div>`;
      }).join('')}` : `
      <div class="empty-big">${ICON.done}<p>${T('Du schuldest gerade niemandem etwas.', 'You don’t owe anyone anything right now.')}</p></div>`}
    </section>`;
  }

  // Teilbetrag: Feld und Knopf (Schuldner und Gläubiger können beide abziehen)
  const partHtml = (dr, cr, ph) => `<div class="part"><input class="field" data-part="${esc(dr)}:${esc(cr)}" inputmode="decimal" enterkeyhint="done" placeholder="${esc(ph)}" value="${esc(drafts['part-' + dr + ':' + cr] || '')}" aria-label="${esc(ph)}"><button class="part-btn" data-a="pay-part" data-dr="${esc(dr)}" data-cr="${esc(cr)}">${T('Abziehen', 'Subtract')}</button></div>`;

  /* ---------- Diagramme ---------- */
  // Balken der letzten Tage mit Ziel-Strichen; heute hervorgehoben, über dem Ziel rot
  function weekChart(vals, goals, keys, small, id) {
    const W = 320, H = small ? 52 : 150, top = small ? 6 : 22, base = small ? 46 : 118, slot = W / keys.length, bw = small ? 22 : 26, today = dayKey(Date.now());
    const max = Math.max(1, ...vals, ...goals.filter((g) => g != null)) * 1.08;
    const y = (v) => base - (v / max) * (base - top);
    let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('Letzte 7 Tage', 'Last 7 days'))}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="c1"/><stop offset="1" class="c2"/></linearGradient></defs>`;
    keys.forEach((k, i) => {
      const x = i * slot + (slot - bw) / 2, v = vals[i], g = goals[i], isT = k === today, h = v > 0 ? Math.max(4, base - y(v)) : 3;
      if (g != null) out += `<line class="gl" x1="${(x - 7).toFixed(1)}" x2="${(x + bw + 7).toFixed(1)}" y1="${y(g).toFixed(1)}" y2="${y(g).toFixed(1)}"/>`; // Ziel hinter dem Balken
      out += `<rect class="b${isT ? ' today' : ''}${g != null && v > g ? ' over' : ''}${v > 0 ? '' : ' zero'}" x="${x.toFixed(1)}" y="${(base - h).toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="${small ? 5 : 7}"${isT && !(g != null && v > g) ? ` style="fill:url(#${id})"` : ''}/>`;
      if (!small) {
        const inside = h >= 26;
        if (v > 0) out += `<text class="v${inside ? ' in' : ''}" x="${(x + bw / 2).toFixed(1)}" y="${(inside ? base - h + 17 : base - h - 6).toFixed(1)}">${fmtQty(v)}</text>`;
        out += `<text class="${isT ? 'today' : ''}" x="${(x + bw / 2).toFixed(1)}" y="${base + 22}">${esc(wdShort(k))}</text>`;
      }
    });
    return out + '</svg>';
  }
  // Ring für den Tagesfortschritt
  function ringHtml(p, status, center) {
    const r = 84, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, p));
    return `<div class="ring ${status}"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="s1"/><stop offset="1" class="s2"/></linearGradient></defs><circle class="ring-track" cx="100" cy="100" r="${r}"/><circle class="ring-bar" cx="100" cy="100" r="${r}" stroke="url(#rg)" stroke-dasharray="${c.toFixed(1)}" transform="rotate(-90 100 100)" style="stroke-dashoffset:${(c * (1 - f)).toFixed(1)};opacity:${f > 0 ? 1 : 0}"/></svg><div class="ring-c">${center}</div></div>`;
  }
  const featTop = (me, title, k, label) => `<div class="topbar"><h1>${title}</h1><div class="tb-r"><button class="icon-btn" data-a="open-feat" data-k="${k}" aria-label="${label}">${ICON.gear}</button><button class="me-btn" data-a="sheet-account" aria-label="${T('Einstellungen', 'Settings')}">${avatar(me, 'sm')}</button></div></div>`;

  /* ---------- Reiter 3: Konsumieren ---------- */
  function useHtml(me) {
    const acc = account(), u = trackOf(acc.id).use, today = dayKey(Date.now()), map = stockMap(me, acc.id), keys = useKeys(map), d7 = lastDays(7);
    const sumToday = useOn(u, today), totals = d7.map((k) => useOn(u, k));
    const chips = keys.filter((g) => useOn(u, today, g) > 0).map((g) => { const i = giftInfo(g); return `<span class="u-chip">${esc(i.emoji)} ${fmtQty(useOn(u, today, g))}</span>`; }).join('');
    const hist = [today, addDays(today, -1)].flatMap((k) => (u.days[k] || []).map((x) => Object.assign({ k }, x))).sort((a, b) => b.t - a.t).slice(0, 8);
    const isActive = (g) => leftOf(map, g) > 0 || useCfg(u, g).goal != null || d7.some((k) => useOn(u, k, g) > 0);
    const active = keys.filter(isActive), rest = keys.filter((g) => !isActive(g));
    return `
    <section class="page usep" data-key="use">
      ${featTop(me, T('Konsumieren', 'Consume'), 'use', T('Ziele einstellen', 'Set goals'))}
      <div class="u-sum">
        <div class="u-sum-top"><div class="u-big"><b>${fmtQty(sumToday)}</b><small>${T('heute konsumiert', 'used today')}</small></div><div class="u-chips">${chips || `<span class="u-chip dim">${T('Noch nichts', 'Nothing yet')}</span>`}</div></div>
        <div class="u-week">${weekChart(totals, totals.map(() => null), d7, false, 'cg-use')}</div>
      </div>
      ${active.length ? active.map((g) => useCardHtml(g, map, u, today, d7)).join('') : `
      <div class="u-empty">${ICON.use}<p>${T('Noch nichts im Vorrat. Wenn dir jemand ein Geschenk verkauft oder leiht, erscheint es hier. Du kannst es auch selbst eintragen.', 'Nothing in stock yet. When someone sells or lends you a gift, it shows up here. You can also add it yourself.')}</p></div>`}
      ${rest.length ? `
      <div class="sec">${T('Nicht im Vorrat', 'Not in stock')}</div>
      <div class="card u-rest">${rest.map((g) => { const i = giftInfo(g); return `<div class="line u-r" data-key="r-${esc(g)}"><span class="g-emo sm" aria-hidden="true">${esc(i.emoji)}</span><div class="l-txt"><b>${esc(i.label)}</b></div><button class="u-add" data-a="stock-add" data-g="${esc(g)}">+ ${T('Vorrat', 'Stock')}</button></div>`; }).join('')}</div>` : ''}
      ${hist.length ? `
      <div class="sec">${T('Zuletzt', 'Recent')}</div>
      <div class="card">${hist.map((x) => { const i = giftInfo(x.g); return `<div class="line u-h" data-key="h-${x.k}-${x.t}"><span class="g-emo sm" aria-hidden="true">${esc(i.emoji)}</span><div class="l-txt"><b>${fmtQty(x.q)}× ${esc(i.label)}</b><small>${esc((x.k === today ? T('Heute', 'Today') : T('Gestern', 'Yesterday')) + ' · ' + timeOf(x.t))}</small></div><button class="u-x" data-a="use-del" data-k="${x.k}|${x.t}" aria-label="${T('Entfernen', 'Remove')}">×</button></div>`; }).join('')}</div>` : ''}
    </section>`;
  }
  function useCardHtml(g, map, u, today, d7) {
    const i = giftInfo(g), left = leftOf(map, g), cfg = useCfg(u, g), goal = goalOn(cfg, today), used = useOn(u, today, g), q = ui.useQty[g] || 1;
    const status = goal == null ? '' : used > goal ? 'over' : used > 0 && used >= goal * 0.8 ? 'near' : 'good';
    const pct = goal == null ? 0 : goal > 0 ? Math.min(100, (used / goal) * 100) : (used > 0 ? 100 : 0);
    const nd = nextDrop(cfg, today);
    return `
      <div class="ucard${left <= 0 ? ' no-stock' : ''}" data-key="u-${esc(g)}" data-ug="${esc(g)}">
        <div class="u-top"><span class="u-emo" aria-hidden="true">${esc(i.emoji)}</span><div class="u-txt"><b>${esc(i.label)}</b><small>${T('Vorrat', 'In stock')}: <span class="${left > 0 ? 'has' : ''}">${fmtQty(left)}</span></small></div><button class="u-add" data-a="stock-add" data-g="${esc(g)}">+ ${T('Vorrat', 'Stock')}</button></div>
        ${goal != null ? `
        <div class="u-goal"><div class="bar"><i class="${status}" style="width:${pct.toFixed(1)}%"></i></div>
          <div class="u-gl"><span>${T('Heute', 'Today')} <b>${fmtQty(used)}</b> ${T('von', 'of')} ${fmtQty(goal)}</span><span>${nd ? esc(T(`ab ${dateShort(nd.date)}: ${fmtQty(nd.goal)}`, `from ${dateShort(nd.date)}: ${fmtQty(nd.goal)}`)) : ''}</span></div></div>` : `
        <div class="u-none"><span>${T('Heute', 'Today')} <b>${fmtQty(used)}</b></span><button class="link-sm" data-a="open-feat" data-k="use">${T('Ziel setzen', 'Set goal')}</button></div>`}
        <div class="u-act">
          <div class="step"><button data-a="uqty" data-d="-1" aria-label="${T('Weniger', 'Less')}">−</button><input class="qty" data-uqty="${esc(g)}" inputmode="decimal" enterkeyhint="done" value="${fmtQty(q)}" aria-label="${T('Anzahl', 'Quantity')}"><button data-a="uqty" data-d="1" aria-label="${T('Mehr', 'More')}">+</button></div>
          <button class="act use" data-a="consume" data-g="${esc(g)}"${left <= 0 ? ' disabled' : ''}>${T('Konsumieren', 'Consume')}</button>
        </div>
        ${d7.some((k) => useOn(u, k, g) > 0) ? `<div class="u-mini">${weekChart(d7.map((k) => useOn(u, k, g)), d7.map((k) => goalOn(cfg, k)), d7, true, 'cg-u-' + g.replace(/[^\w-]/g, ''))}</div>` : ''}
      </div>`;
  }

  /* ---------- Reiter 4: Zigaretten ---------- */
  function smokeStats(sm, today) {
    const d7 = lastDays(7), prev = d7.map((k) => addDays(k, -7));
    const sum7 = d7.reduce((a, k) => a + smokeOn(sm, k), 0), sumPrev = prev.reduce((a, k) => a + smokeOn(sm, k), 0);
    const first = Object.keys(sm.days).filter((k) => sm.days[k].length).sort()[0];
    const tracked = first ? Math.max(1, Math.min(7, daysBetween(first, today) + 1)) : 1;
    let streak = 0;
    if (first) for (let i = 1; i <= 400; i++) { const k = addDays(today, -i); if (k < first) break; if (smokeOn(sm, k) <= goalOn(sm, k)) streak++; else break; }
    return { sum7, avg: sum7 / tracked, trend: sumPrev > 0 && first && daysBetween(first, today) >= 13 ? Math.round(((sum7 - sumPrev) / sumPrev) * 100) : null, streak };
  }
  function smokeHtml(me) {
    const acc = account(), sm = trackOf(acc.id).smoke, today = dayKey(Date.now()), keys = lastDays(7);
    const n = smokeOn(sm, today), goal = goalOn(sm, today), nd = nextDrop(sm, today), st = smokeStats(sm, today);
    const status = n > goal ? 'over' : n > 0 && n >= goal * 0.8 ? 'near' : 'good';
    const msg = n === 0 ? T('Heute noch keine. Stark!', 'None yet today. Great!') : n < goal ? T(`Noch ${fmtQty(goal - n)} bis zum Ziel`, `${fmtQty(goal - n)} left until your goal`) : n === goal ? T('Ziel erreicht. Jede weitere wäre zu viel.', 'Goal reached. Any more would be too many.') : T(`${fmtQty(n - goal)} über dem Ziel`, `${fmtQty(n - goal)} over your goal`);
    const per = sm.pack.price / sm.pack.size, ev = sm.taper.every;
    return `
    <section class="page smoke" data-key="smoke">
      ${featTop(me, T('Zigaretten', 'Cigarettes'), 'smoke', T('Ziel einstellen', 'Set goal'))}
      <div class="s-hero">
        ${ringHtml(goal > 0 ? n / goal : (n > 0 ? 1 : 0), status, `<b id="smoke-n">${n}</b><span>${T('von', 'of')} ${fmtQty(goal)} ${T('heute', 'today')}</span>`)}
        <p class="s-msg ${status}">${esc(msg)}</p>
        <button class="s-add" data-a="smoke-add">${ICON.plus}<span>${T('Zigarette', 'Cigarette')}</span></button>
        <div class="s-sub"><span id="since-last">${esc(sinceText(lastSmoke(sm)))}</span>${n ? `<button class="s-undo" data-a="smoke-undo">${ICON.undo}<span>${T('Letzte zurück', 'Undo last')}</span></button>` : ''}</div>
      </div>
      <div class="sec">${T('Ziel', 'Goal')}</div>
      <div class="card">
        <div class="kv"><span>${T('Ziel heute', 'Goal today')}</span><b>${fmtQty(goal)}</b></div>${sm.taper.on ? `
        <div class="kv"><span>${T('Senkt sich', 'Goes down')}</span><b>${esc(T(`alle ${ev} ${ev === 1 ? 'Tag' : 'Tage'} um ${fmtQty(sm.taper.step)}`, `by ${fmtQty(sm.taper.step)} every ${ev} ${ev === 1 ? 'day' : 'days'}`))}</b></div>
        <div class="kv"><span>${T('Nächste Stufe', 'Next step')}</span><b>${nd ? esc(`${fmtQty(nd.goal)} · ${dateShort(nd.date)}`) : T('Endziel erreicht', 'Final goal reached')}</b></div>
        <div class="kv"><span>${T('Endziel', 'Final goal')}</span><b>${fmtQty(Math.min(sm.taper.min, sm.goal))}${nd ? ' · ' + esc(dateShort(nd.end)) : ''}</b></div>` : `
        <button class="row link inline" data-a="open-feat" data-k="smoke">${T('Ziel langsam senken', 'Lower the goal gradually')} ›</button>`}
      </div>
      <div class="sec">${T('Letzte 7 Tage', 'Last 7 days')}</div>
      <div class="card chart">${weekChart(keys.map((k) => smokeOn(sm, k)), keys.map((k) => goalOn(sm, k)), keys, false, 'cg-smoke')}</div>
      <div class="stats">
        <div class="stat"><small>${T('Ø pro Tag', 'Avg per day')}</small><b>${fmtQty(Math.round(st.avg * 10) / 10)}</b>${st.trend != null ? `<span class="${st.trend <= 0 ? 'down' : 'up'}">${st.trend > 0 ? '+' : ''}${st.trend} % ${T('zur Vorwoche', 'vs last week')}</span>` : `<span>${T('letzte 7 Tage', 'last 7 days')}</span>`}</div>
        <div class="stat"><small>${T('7 Tage', '7 days')}</small><b>${st.sum7}</b><span>${T('Zigaretten', 'cigarettes')}</span></div>
        <div class="stat"><small>${T('Im Ziel', 'On goal')}</small><b>${st.streak}</b><span>${st.streak === 1 ? T('Tag in Folge', 'day in a row') : T('Tage in Folge', 'days in a row')}</span></div>
        ${sm.pack.price ? `<div class="stat"><small>${T('Kosten 7 Tage', 'Cost 7 days')}</small><b>${money(Math.round(st.sum7 * per))}</b><span>${T('heute', 'today')} ${money(Math.round(n * per))}</span></div>` : `<button class="stat add" data-a="open-feat" data-k="smoke"><small>${T('Kosten', 'Cost')}</small><b>+</b><span>${T('Preis eintragen', 'Add price')}</span></button>`}
      </div>
    </section>`;
  }

  /* ---------- Reiter 5: Notizen ---------- */
  const noteParts = (n) => { const lines = String(n.text || '').split('\n'); return { title: lines[0] || '', body: lines.slice(1).join('\n') }; };
  const noteHead = (n) => { const l = String(n.text || '').split('\n').map((x) => x.trim()).filter(Boolean); return { title: l[0] || T('Neue Notiz', 'New note'), preview: l.slice(1).join(' ') }; };
  const myNotes = (me) => [...notes.values()].filter((n) => n.by === me || n.shared.includes(me)).sort((a, b) => b.up - a.up);
  const noteWhen = (ts) => { const k = dayKey(ts), today = dayKey(Date.now()); return k === today ? timeOf(ts) : k === addDays(today, -1) ? T('Gestern', 'Yesterday') : dateShort(k); };
  function notesHtml(me) {
    if (ui.note) return noteEditHtml(me);
    const list = myNotes(me);
    return `
    <section class="page notesp" data-key="notes">
      <div class="topbar"><h1>${T('Notizen', 'Notes')}</h1><div class="tb-r"><button class="icon-btn add" data-a="note-new" aria-label="${T('Neue Notiz', 'New note')}">${ICON.plus}</button><button class="me-btn" data-a="sheet-account" aria-label="${T('Einstellungen', 'Settings')}">${avatar(me, 'sm')}</button></div></div>
      ${list.length ? `
      <div class="n-count">${list.length === 1 ? T('1 Notiz', '1 note') : T(`${list.length} Notizen`, `${list.length} notes`)}</div>
      <div class="card nlist">${list.map((n) => { const h = noteHead(n), own = n.by === me; return `
        <div class="nrow${ui.swiped === n.id ? ' swiped' : ''}" data-key="n-${esc(n.id)}" data-note="${esc(n.id)}">
          <button class="nmain" data-a="note-open" data-k="${esc(n.id)}"><b>${esc(h.title)}</b><span><time>${esc(noteWhen(n.up))}</time>${esc(h.preview || T('Kein weiterer Text', 'No additional text'))}</span>${!own ? `<em class="ntag">${esc(T('von', 'from') + ' ' + nameOf(n.by))}</em>` : n.shared.length ? `<em class="ntag">${esc(T('geteilt mit', 'shared with') + ' ' + n.shared.filter((x) => meta.people[x]).map(nameOf).join(', '))}</em>` : ''}</button>
          <button class="ndel" data-a="note-swipe-del" data-k="${esc(n.id)}">${own ? T('Löschen', 'Delete') : T('Entfernen', 'Remove')}</button>
        </div>`; }).join('')}</div>
      <p class="hint">${T('Zum Löschen nach links wischen.', 'Swipe left to delete.')}</p>` : `
      <div class="empty-big notes-empty">${ICON.note}<p>${T('Noch keine Notizen.', 'No notes yet.')}</p><button class="btn ghost" data-a="note-new">${T('Notiz schreiben', 'Write a note')}</button></div>`}
    </section>`;
  }
  function noteEditHtml(me) {
    const n = notes.get(ui.note) || (ui.newNote && ui.newNote.id === ui.note ? ui.newNote : null);
    if (!n) { ui.note = null; return notesHtml(me); }
    const own = n.by === me, parts = noteParts(n), others = peopleIds().filter((x) => x !== n.by);
    return `
    <section class="page note-ed" data-key="note:${esc(n.id)}">
      <header class="ne-h">
        <button class="sh-back" data-a="note-close">${ICON.back}<span>${T('Notizen', 'Notes')}</span></button>
        ${own ? `<button class="icon-btn del${ui.noteDelSure ? ' sure' : ''}" data-a="note-del" aria-label="${T('Notiz löschen', 'Delete note')}">${ui.noteDelSure ? T('Löschen?', 'Delete?') : ICON.trash}</button>` : ''}
      </header>
      ${own ? (others.length ? `<div class="ne-share"><span>${T('Teilen mit', 'Share with')}</span>${others.map((x) => `<button class="who sm${n.shared.includes(x) ? ' on' : ''}" data-key="s-${esc(x)}" data-a="note-share" data-k="${esc(x)}" aria-pressed="${n.shared.includes(x)}">${avatar(x, 'xs')}<span>${esc(nameOf(x))}</span></button>`).join('')}</div>` : '') : `<div class="ne-share"><span>${esc(T('Geteilt von', 'Shared by') + ' ' + nameOf(n.by))}</span></div>`}
      <input id="note-title" class="note-title" data-note="${esc(n.id)}"${canWrite() ? '' : ' readonly'} maxlength="200" enterkeyhint="next" placeholder="${T('Titel', 'Title')}" value="${esc(parts.title)}" aria-label="${T('Titel', 'Title')}">
      <textarea id="note-body" class="note-body" data-note="${esc(n.id)}"${canWrite() ? '' : ' readonly'} placeholder="${T('Notiz', 'Note')}" aria-label="${T('Notiz', 'Note')}">${esc(parts.body)}</textarea>
      <p class="ne-meta">${notes.has(n.id) ? esc(T('Bearbeitet', 'Edited') + ' ' + noteWhen(n.up)) : T('Wird gespeichert, sobald du schreibst.', 'Saved as soon as you write.')}</p>
    </section>`;
  }
  function closeNote() {
    const id = ui.note;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    ui.note = null; ui.newNote = null; ui.noteDelSure = false;
    const n = notes.get(id);
    if (n) { if (!n.text.trim()) removeNote(id); else if (noteTimers[id]) saveNote(id); }
    ui.anim = 'back';
    render();
  }

  // Erklärung zur Synchronisierung: was los ist und was hilft
  function syncSetHtml() {
    const ok = sync === 'ok', ro = sync === 'readonly';
    const title = ok ? T('Verbunden', 'Connected') : ro ? T('Nur lesen', 'Read only') : T('Nicht verbunden', 'Not connected');
    const text = ok
      ? T('Alles wird über claude.ai gespeichert und auf allen Handys angezeigt. Neues erscheint meist sofort, spätestens nach etwa 30 Sekunden oder wenn du die App wieder öffnest.', 'Everything is saved via claude.ai and shown on every phone. New things usually appear right away, at the latest after about 30 seconds or when you open the app again.')
      : ro
        ? T('Du bist mit einem claude.ai-Konto angemeldet, das diese App nur ansehen darf. Darum wird auf diesem Handy nichts gespeichert, und die anderen sehen hier nichts Neues von dir.', 'You are signed in with a claude.ai account that may only view this app. So nothing is saved on this phone, and the others see nothing new from you.')
        : T('Diese Seite hat gerade keinen Zugang zum gemeinsamen Speicher. Das passiert, wenn du auf claude.ai nicht angemeldet bist oder die Seite nicht in der Claude-App bzw. auf claude.ai geöffnet ist. Was du jetzt einträgst, bleibt nur auf diesem Gerät.', 'This page has no access to the shared storage right now. That happens when you are not signed in to claude.ai or the page is not opened in the Claude app or on claude.ai. What you enter now stays on this device only.');
    const steps = ok ? [] : ro
      ? [T('Auf diesem Handy mit dem claude.ai-Konto anmelden, dem die App gehört, und neu laden.', 'On this phone, sign in with the claude.ai account that owns the app, and reload.'),
        T('Oder der Besitzer lädt dein claude.ai-Konto beim Teilen der App per E-Mail als Editor ein und schaltet das Teilen per Link aus. Solange die App auch per Link geteilt ist, dürfen eingeladene Konten nur lesen.', 'Or the owner invites your claude.ai account by email as an Editor when sharing the app, and turns off sharing by link. While the app is also shared by link, invited accounts can only view.')]
      : [T('In der Claude-App oder auf claude.ai anmelden.', 'Sign in in the Claude app or on claude.ai.'), T('Die App dort über deinen Link öffnen und neu laden.', 'Open the app there via your link and reload.'), T('Was auf diesem Gerät gespeichert ist, kannst du danach auf der Startseite hochladen.', 'Afterwards you can upload what is saved on this device from the start page.')];
    const held = heldCount((account() || {}).id);
    const heldTxt = !held ? '' : ok
      ? (held === 1 ? T('1 Einstellung wird gerade ins Konto übertragen.', '1 setting is being transferred to your account.') : T(`${held} Einstellungen werden gerade ins Konto übertragen.`, `${held} settings are being transferred to your account.`))
      : (held === 1 ? T('1 Einstellung ist auf diesem Handy für dein Konto gespeichert und wird übertragen, sobald es geht.', '1 setting is saved for your account on this phone and will be transferred as soon as possible.') : T(`${held} Einstellungen sind auf diesem Handy für dein Konto gespeichert und werden übertragen, sobald es geht.`, `${held} settings are saved for your account on this phone and will be transferred as soon as possible.`));
    return `
      <div class="sync-card ${sync}">${ok ? ICON.cloud : ICON.warn}<div><b>${title}</b><p>${esc(text)}</p></div></div>
      ${heldTxt ? `<p class="hint held">${esc(heldTxt)}</p>` : ''}
      ${steps.length ? `<div class="sec">${T('So klappt es', 'How to fix it')}</div><ol class="sync-steps">${steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
      <div class="group">${ok ? `<button class="row link" data-a="sync-now">${T('Jetzt aktualisieren', 'Refresh now')}</button>` : `<button class="row link" data-a="reload">${T('Neu laden', 'Reload')}</button>`}</div>`;
  }

  /* ---------- Einstellungen der Funktionen ---------- */
  const stepHtml = (a, label, g) => `<div class="mini-step"><button data-a="${a}" data-d="-1"${g ? ` data-g="${esc(g)}"` : ''} aria-label="${T('Weniger', 'Less')}">−</button><b>${esc(label)}</b><button data-a="${a}" data-d="1"${g ? ` data-g="${esc(g)}"` : ''} aria-label="${T('Mehr', 'More')}">+</button></div>`;
  const switchHtml = (a, on, g, label) => `<button class="switch${on ? ' on' : ''}" data-a="${a}"${g ? ` data-g="${esc(g)}"` : ''} role="switch" aria-checked="${!!on}"${label ? ` aria-label="${esc(label)}"` : ''}><i></i></button>`;
  const daysLabel = (n) => n + ' ' + (n === 1 ? T('Tag', 'day') : T('Tage', 'days'));
  function featHtml() {
    const f = feat();
    const row = (k, title, desc) => `
        <div class="row feat"><span class="f-ico ${k}" aria-hidden="true">${k === 'use' ? ICON.use : k === 'smoke' ? ICON.cig : ICON.note}</span><span class="f-txt"><b>${title}</b><small>${desc}</small></span>${switchHtml('feat', f[k], '', title).replace('data-a="feat"', `data-a="feat" data-k="${k}"`)}</div>${f[k] && k !== 'notes' ? `
        <button class="row nav sub" data-a="open-feat" data-k="${k}"><span>${T('Ziel und Einstellungen', 'Goal and settings')}</span>${ICON.chev}</button>` : ''}`;
    return `
      <div class="sec">${T('Funktionen', 'Features')}</div>
      <div class="group">${row('use', T('Konsumieren', 'Consume'), T('Was du von deinen Geschenken benutzt, mit Tageszielen.', 'What you use of your gifts, with daily goals.'))}${row('smoke', T('Zigaretten zählen', 'Count cigarettes'), T('Pro Tag mit einem Ziel, das langsam sinkt.', 'Per day, with a goal that slowly goes down.'))}${row('notes', T('Notizen', 'Notes'), T('Notizen schreiben und auf Wunsch teilen.', 'Write notes and share them if you like.'))}
      </div>
      <p class="hint">${T('Jede Funktion bekommt unten einen eigenen Reiter. Alle aus: zwei Reiter wie bisher.', 'Each feature gets its own tab at the bottom. All off: two tabs as before.')}</p>`;
  }
  function useSetHtml() {
    const acc = account(), u = trackOf(acc.id).use, keys = useKeys(stockMap(myPid(), acc.id));
    return `
      <p class="hint top">${T('Das Ziel ist die Höchstmenge pro Tag. Ohne Ziel zählt die App nur mit.', 'The goal is the most per day. Without a goal the app just counts.')}</p>
      ${keys.map((g) => { const i = giftInfo(g), cfg = useCfg(u, g), cur = goalOn(cfg, dayKey(Date.now())); return `
      <div class="group" data-key="ug-${esc(g)}">
        <div class="row"><span class="u-name"><span class="g-emo sm" aria-hidden="true">${esc(i.emoji)}</span><span>${esc(i.label)}</span></span>${stepHtml('use-goal', cur == null ? '—' : fmtQty(cur), g)}</div>${cfg.goal != null ? `
        <div class="row"><span>${T('Langsam senken', 'Lower gradually')}</span>${switchHtml('use-taper', cfg.taper.on, g, T('Langsam senken', 'Lower gradually'))}</div>${cfg.taper.on ? `
        <div class="row"><span>${T('um', 'by')}</span>${stepHtml('use-step', fmtQty(cfg.taper.step), g)}</div>
        <div class="row"><span>${T('alle', 'every')}</span>${stepHtml('use-every', daysLabel(cfg.taper.every), g)}</div>
        <div class="row"><span>${T('bis', 'down to')}</span>${stepHtml('use-min', fmtQty(Math.min(cfg.taper.min, cfg.goal)), g)}</div>` : ''}
        <p class="plan">${esc(planText(cfg))}</p>` : ''}
      </div>`; }).join('')}`;
  }
  function smokeSetHtml() {
    const sm = trackOf(account().id).smoke, t = sm.taper;
    return `
      <div class="sec">${T('Tagesziel', 'Daily goal')}</div>
      <div class="group"><div class="row"><span>${T('Zigaretten pro Tag', 'Cigarettes per day')}</span>${stepHtml('smoke-goal', fmtQty(goalOn(sm, dayKey(Date.now()))))}</div></div>
      <div class="sec">${T('Langsam weniger', 'Gradually less')}</div>
      <div class="group">
        <div class="row"><span>${T('Ziel automatisch senken', 'Lower the goal automatically')}</span>${switchHtml('smoke-taper', t.on, '', T('Ziel automatisch senken', 'Lower the goal automatically'))}</div>${t.on ? `
        <div class="row"><span>${T('um', 'by')}</span>${stepHtml('smoke-step', fmtQty(t.step))}</div>
        <div class="row"><span>${T('alle', 'every')}</span>${stepHtml('smoke-every', daysLabel(t.every))}</div>
        <div class="row"><span>${T('bis', 'down to')}</span>${stepHtml('smoke-min', fmtQty(Math.min(t.min, sm.goal)))}</div>
        <p class="plan">${esc(planText(sm))}</p>` : ''}
      </div>
      <p class="hint">${t.on ? T('Änderungen gelten ab heute; das heutige Ziel ist der neue Startwert.', 'Changes apply from today; today’s goal is the new starting point.') : T('Dann sinkt das Ziel von selbst, zum Beispiel alle 3 Tage um 1 Zigarette.', 'The goal then goes down by itself, for example by 1 cigarette every 3 days.')}</p>
      <div class="sec">${T('Kosten (freiwillig)', 'Cost (optional)')}</div>
      <div class="group">
        <label class="row"><span>${T('Preis pro Schachtel', 'Price per pack')}</span><span class="in-unit"><input class="row-in price" id="smoke-price" inputmode="decimal" enterkeyhint="done" placeholder="0,00" value="${sm.pack.price ? priceStr(sm.pack.price) : ''}" aria-label="${T('Preis pro Schachtel in Euro', 'Price per pack in euros')}"><span class="unit">€</span></span></label>
        <div class="row"><span>${T('Stück pro Schachtel', 'Cigarettes per pack')}</span>${stepHtml('smoke-size', String(sm.pack.size))}</div>
      </div>`;
  }

  /* ---------- Einstellungen (Fenster von unten): Start, Erweitert, Admin ---------- */
  function settingsHtml() {
    const page = ['adv', 'use', 'smoke', 'sync'].includes(ui.page) || (ui.page === 'admin' && adminOn()) ? ui.page : 'main';
    const title = { adv: T('Erweiterte Einstellungen', 'Advanced settings'), admin: 'Admin', use: T('Konsumieren', 'Consume'), smoke: T('Zigaretten', 'Cigarettes'), sync: T('Synchronisierung', 'Sync') }[page] || T('Einstellungen', 'Settings');
    return `
    <div class="grab"></div>
    <div class="sh-head">${page === 'main' ? `<h2>${title}</h2>` : `<button class="sh-back" data-a="set-page" data-k="main">${ICON.back}<span>${T('Einstellungen', 'Settings')}</span></button>`}<button class="done" data-a="sheet-close">${T('Fertig', 'Done')}</button></div>
    <div class="sh-body" data-key="sh-${page}">
      ${page === 'main' ? '' : `<h2 class="sh-title">${title}</h2>`}
      ${page === 'adv' ? advHtml() : page === 'admin' ? adminHtml() : page === 'use' ? useSetHtml() : page === 'smoke' ? smokeSetHtml() : page === 'sync' ? syncSetHtml() : mainSetHtml()}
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
      ${featHtml()}
      <div class="group">
        <button class="row nav" data-a="set-page" data-k="sync"><span>${T('Synchronisierung', 'Sync')}</span><span class="nav-r"><em class="sync-st ${sync}">${syncLabel()}</em>${ICON.chev}</span></button>
        <button class="row nav" data-a="set-page" data-k="adv"><span>${T('Erweiterte Einstellungen', 'Advanced settings')}</span>${ICON.chev}</button>
        ${adminOn() ? `<button class="row nav" data-a="set-page" data-k="admin"><span>${T('Admin-Bereich', 'Admin area')}</span>${ICON.chev}</button>` : ''}
      </div>
      ${isAdmin() ? `
      <div class="group"><button class="row link danger reset${ui.resetSure ? ' sure' : ''}" data-a="reset-all">${ui.resetSure ? T('Wirklich alles zurücksetzen? Nochmal tippen', 'Really reset everything? Tap again') : T('Alles zurücksetzen', 'Reset everything')}</button></div>
      <p class="hint">${T('Löscht alle Käufe, Leihen, Geld, offenen Sachen und Zähler für alle. Namen, Konten, Passwörter, Fotos, Geschenke, Notizen und Einstellungen bleiben.', 'Deletes all purchases, loans, money, open items and counters for everyone. Names, accounts, passwords, photos, gifts, notes and settings stay.')}</p>` : ''}
      <div class="group">${v ? `<button class="row link" data-a="view-end">${esc(T('Zurück zu', 'Back to') + ' ' + nameOf(realAccount().personId))}</button>` : `<button class="row link danger" data-a="logout">${T('Abmelden', 'Log out')}</button>`}</div>
      <p class="hint center">${T('Alle Einstellungen gehören zu deinem Konto und gelten auf jedem Handy, auf dem du dich anmeldest.', 'All settings belong to your account and apply on every phone you sign in on.')}</p>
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
    if (f.tagName === 'TEXTAREA') { const tv = t.value; if (f !== document.activeElement && f.value !== tv) f.value = tv; return; }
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
    patch(root, syncBannerHtml() + (!ready ? loadingHtml() : !myPid() ? loginHtml() : appHtml()));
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
    document.body.classList.toggle('nosync', !!(ready && sync !== 'ok'));
  }
  const syncLabel = () => (sync === 'ok' ? T('Verbunden', 'Connected') : sync === 'readonly' ? T('Nur lesen', 'Read only') : T('Nur dieses Gerät', 'This device only'));
  function syncBannerHtml() {
    if (!ready || sync === 'ok') return '';
    return `<button class="sync-banner ${sync}" data-key="sb" data-a="open-sync">${ICON.warn}<span>${sync === 'local' ? T('Nicht verbunden · nur dieses Gerät', 'Not connected · this device only') : T('Nur lesen · wird nicht gespeichert', 'Read only · not saved')}</span><span class="vb-back">${T('Warum?', 'Why?')}</span></button>`;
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
    ui.resetSure = false;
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
    if (!e || e.done || (e.from !== me && e.to !== me)) return;
    if (e.kind === 'loan') putEntry(Object.assign({}, e, { done: Date.now() })); else dropEntry(id); // Geliehenes zählt weiter zum Vorrat
    showToast(e.kind === 'todo' ? T(`Abgehakt: ${e.text}`, `Ticked off: ${e.text}`) : T(`Abgehakt: ${money(e.amount)}`, `Ticked off: ${money(e.amount)}`), () => putEntry(e));
  }
  // Teilbetrag: von den ältesten offenen Einträgen abziehen; was ganz bezahlt ist, wird abgehakt
  function payPart(dr, cr) {
    const me = myPid();
    if (dr !== me && cr !== me) return;
    const inp = Array.from(document.querySelectorAll('[data-part]')).find((x) => x.dataset.part === dr + ':' + cr);
    const c = parseCents(inp ? inp.value : ''), list = owedItems(dr, cr), total = sumOf(list);
    const bad = (msg) => { if (inp) { inp.classList.add('bad'); inp.focus(); setTimeout(() => inp.classList.remove('bad'), 600); } if (msg) showToast(msg); };
    if (!(c > 0)) return bad();
    if (c > total) return bad(T(`Das ist mehr als die Schuld (${money(total)}).`, `That is more than the debt (${money(total)}).`));
    const before = list.map((e) => Object.assign({}, e)), now = Date.now();
    let rest = c;
    list.forEach((e) => {
      if (rest <= 0) return;
      if (rest >= e.amount) { rest -= e.amount; if (e.kind === 'loan') putEntry(Object.assign({}, e, { done: now, orig: e.orig || e.amount })); else dropEntry(e.id); }
      else { putEntry(Object.assign({}, e, { amount: e.amount - rest, orig: e.orig || e.amount })); rest = 0; }
    });
    drafts['part-' + dr + ':' + cr] = '';
    if (inp) inp.value = '';
    const left = total - c, other = dr === me ? cr : dr;
    showToast(dr === me ? T(`${money(c)} an ${nameOf(other)} bezahlt · noch ${money(left)}`, `Paid ${money(c)} to ${nameOf(other)} · ${money(left)} left`)
      : T(`${money(c)} von ${nameOf(other)} bekommen · noch ${money(left)}`, `Got ${money(c)} from ${nameOf(other)} · ${money(left)} left`), () => before.forEach((e) => putEntry(e)));
  }
  // Zähler: Zigaretten und Konsumieren
  const todayKey = () => dayKey(Date.now());
  // Ziele beim Zigaretten-Zählen und Konsumieren sind Einstellungen des Kontos
  function setSmoke(fn) {
    const acc = account();
    if (!acc) return;
    const part = fn(trackOf(acc.id).smoke, todayKey()) || {}, next = normTrack(deepMerge(trackOf(acc.id), { smoke: part })).smoke, ch = {};
    if ('goal' in part || 'taper' in part) ch.smoke = { goal: next.goal, taper: next.taper };
    if ('pack' in part) ch.pack = next.pack;
    setPrefs(ch, acc.id);
  }
  function setUse(g, fn) {
    const acc = account();
    if (!acc || !g) return;
    const part = fn(useCfg(trackOf(acc.id).use, g), todayKey()) || {};
    setPrefs({ ['use_' + g]: normTrack(deepMerge(trackOf(acc.id), { use: { goals: { [g]: part } } })).use.goals[g] }, acc.id);
  }
  // Beim Ändern ist das heutige Ziel der neue Startwert (sonst spränge das Ziel wieder hoch)
  const rebase = (cfg, k, taper) => ({ goal: goalOn(cfg, k), taper: Object.assign({ from: k }, taper) });
  const dropSmoke = (aid, k, ts) => patchTrack(aid, { smoke: { days: { [k]: (trackOf(aid).smoke.days[k] || []).filter((x) => x !== ts) } } });
  const dropUse = (aid, k, t) => patchTrack(aid, { use: { days: { [k]: (trackOf(aid).use.days[k] || []).filter((x) => x.t !== t) } } });
  // Alles zurücksetzen (nur Admin): alle Einträge und Zählerstände weg; Namen, Konten, Notizen und Einstellungen bleiben
  function resetAll() {
    if (!isAdmin()) return;
    const snapE = all().map((e) => Object.assign({}, e)), snapT = JSON.parse(JSON.stringify(tracks)), ids = [...entries.keys()];
    entries = new Map();
    if (mode === 'cloud') ids.forEach((id) => writeEntry(id, () => col.doc(id).delete()));
    Object.keys(tracks).forEach((aid) => { const t = tracks[aid]; replaceTrack(aid, { smoke: { goal: t.smoke.goal, taper: t.smoke.taper, pack: t.smoke.pack, days: {} }, use: { goals: t.use.goals, add: {}, days: {} } }); });
    if (mode !== 'cloud') persistLocal();
    ui.resetSure = false; ui.person = null; ui.tab = 'start';
    closeSheet();
    showToast(T('Alles zurückgesetzt. Namen, Konten, Notizen und Einstellungen bleiben.', 'Everything reset. Names, accounts, notes and settings stay.'), () => {
      snapE.forEach((e) => putEntry(e));
      Object.keys(snapT).forEach((aid) => replaceTrack(aid, snapT[aid]));
      render();
    });
  }
  let resetTimer = null, noteDelTimer = null;
  function setLift(v) {
    const acc = account();
    if (!acc || !Number.isFinite(v)) { renderSheet(); return; }
    setPrefs({ lift: Math.max(LIFT_MIN, Math.min(LIFT_MAX, Math.round(v))) });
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
    if (!canWrite()) return blocked();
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
    if (!canWrite()) return blocked();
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
    tab: (el) => { const k = ['owe', 'use', 'smoke', 'notes'].includes(el.dataset.k) ? el.dataset.k : 'start'; ui.swiped = null; if (k === 'start' && ui.tab === 'start') ui.person = null; ui.tab = k; render(); scrollTop(); },
    'pay-part': (el) => payPart(el.dataset.dr, el.dataset.cr),
    'open-sync': () => openSettings('sync'),
    'sync-now': () => refreshNow('manual'),
    'upload-local': () => {
      const o = localOffer;
      if (!o || !canWrite()) return;
      o.entries.forEach((e) => putEntry(e));
      o.notes.forEach((n) => { notes.set(n.id, n); saveNote(n.id); });
      Object.keys(o.tracks).forEach((aid) => patchTrack(aid, o.tracks[aid]));
      ls.del(LOCAL);
      localOffer = false; ui.uploadSure = false;
      render();
      showToast(o.count === 1 ? T('1 Eintrag hochgeladen. Jetzt sehen ihn alle.', '1 entry uploaded. Now everyone can see it.') : T(`${o.count} Einträge hochgeladen. Jetzt sehen sie alle.`, `${o.count} entries uploaded. Now everyone can see them.`));
    },
    'upload-drop': () => {
      clearTimeout(resetTimer);
      if (!ui.uploadSure) { ui.uploadSure = true; render(); resetTimer = setTimeout(() => { ui.uploadSure = false; render(); }, 3000); return; }
      ls.del(LOCAL);
      localOffer = false; ui.uploadSure = false;
      render();
    },
    'reset-all': () => {
      if (!isAdmin()) return;
      clearTimeout(resetTimer);
      if (!ui.resetSure) { ui.resetSure = true; renderSheet(); resetTimer = setTimeout(() => { ui.resetSure = false; renderSheet(); }, 3000); return; }
      resetAll();
    },
    'note-new': () => {
      const me = myPid();
      if (!me) return;
      const now = Date.now();
      ui.newNote = { id: uid(), by: me, shared: [], text: '', ts: now, up: now };
      ui.note = ui.newNote.id; ui.noteDelSure = false; ui.swiped = null; ui.anim = 'push';
      render();
      const i = $('note-title');
      if (i) i.focus();
    },
    'note-open': (el) => {
      if (ui.swiped) { ui.swiped = null; render(); return; } // erst das Wischen zurücknehmen
      ui.note = el.dataset.k; ui.newNote = null; ui.noteDelSure = false; ui.anim = 'push';
      render();
    },
    'note-close': () => closeNote(),
    'note-del': () => {
      const n = notes.get(ui.note) || ui.newNote, me = myPid();
      if (!n || n.by !== me) return;
      clearTimeout(noteDelTimer);
      if (!ui.noteDelSure) { ui.noteDelSure = true; render(); noteDelTimer = setTimeout(() => { ui.noteDelSure = false; render(); }, 2500); return; }
      const copy = Object.assign({}, n, { shared: n.shared.slice() }), saved = notes.has(n.id);
      ui.noteDelSure = false; ui.note = null; ui.newNote = null; ui.anim = 'back';
      if (saved) removeNote(n.id);
      render();
      if (saved && copy.text.trim()) showToast(T('Notiz gelöscht', 'Note deleted'), () => { notes.set(copy.id, copy); saveNote(copy.id); render(); });
    },
    'note-swipe-del': (el) => {
      const id = el.dataset.k, n = notes.get(id), me = myPid();
      if (!n || !me) return;
      ui.swiped = null;
      const copy = Object.assign({}, n, { shared: n.shared.slice() });
      if (n.by === me) {
        removeNote(id);
        render();
        showToast(T('Notiz gelöscht', 'Note deleted'), () => { notes.set(id, copy); saveNote(id); render(); });
      } else { // geteilte Notiz: nur für mich entfernen
        n.shared = n.shared.filter((x) => x !== me);
        saveNote(id);
        render();
        showToast(T('Notiz entfernt', 'Note removed'), () => { const cur = notes.get(id); if (cur) { cur.shared = [...new Set(cur.shared.concat([me]))]; saveNote(id); } render(); });
      }
    },
    'note-share': (el) => {
      const n = notes.get(ui.note) || ui.newNote, me = myPid(), x = el.dataset.k;
      if (!n || n.by !== me || !meta.people[x]) return;
      n.shared = n.shared.includes(x) ? n.shared.filter((y) => y !== x) : n.shared.concat([x]);
      if (notes.has(n.id)) saveNote(n.id);
      render();
    },
    feat: (el) => {
      const acc = account();
      if (!acc) return;
      const k = ['smoke', 'notes'].includes(el.dataset.k) ? el.dataset.k : 'use', on = !feat()[k], name = k === 'smoke' ? T('Zigaretten zählen', 'Counting cigarettes') : k === 'notes' ? T('Notizen', 'Notes') : T('Konsumieren', 'Consume');
      if (!on && ui.tab === k) ui.tab = 'start';
      setPrefs({ ['feat_' + k]: on });
      showToast(on ? T(`${name} ist an. Unten gibt es jetzt einen eigenen Reiter.`, `${name} is on. There is now a tab for it at the bottom.`) : T(`${name} ist aus.`, `${name} is off.`));
    },
    'open-feat': (el) => openSettings(el.dataset.k === 'smoke' ? 'smoke' : 'use'),
    'smoke-add': () => {
      const acc = account();
      if (!acc) return;
      const now = Date.now(), k = dayKey(now), sm = trackOf(acc.id).smoke, list = (sm.days[k] || []).concat([now]), g = goalOn(sm, k), n = list.length;
      patchTrack(acc.id, { smoke: { days: { [k]: list } } });
      const b = $('smoke-n');
      if (b && b.animate) b.animate([{ transform: 'scale(1.2)' }, { transform: 'scale(1)' }], { duration: 340, easing: 'cubic-bezier(.32,.72,0,1)' });
      showToast(n > g ? T(`Nr. ${n} heute · ${fmtQty(n - g)} über dem Ziel`, `No. ${n} today · ${fmtQty(n - g)} over your goal`) : T(`Nr. ${n} heute eingetragen`, `No. ${n} logged today`), () => dropSmoke(acc.id, k, now));
    },
    'smoke-undo': () => {
      const acc = account();
      if (!acc) return;
      const k = todayKey(), list = trackOf(acc.id).smoke.days[k] || [];
      if (!list.length) return;
      const ts = list[list.length - 1];
      dropSmoke(acc.id, k, ts);
      showToast(T('Letzte Zigarette entfernt', 'Last cigarette removed'), () => patchTrack(acc.id, { smoke: { days: { [k]: (trackOf(acc.id).smoke.days[k] || []).concat([ts]).sort((a, b) => a - b) } } }));
    },
    'smoke-goal': (el) => setSmoke((sm, k) => ({ goal: Math.max(0, Math.min(200, goalOn(sm, k) + Number(el.dataset.d))), taper: { from: k } })),
    'smoke-taper': () => setSmoke((sm, k) => (sm.taper.on ? { goal: goalOn(sm, k), taper: { on: false } } : { taper: { on: true, from: k } })),
    'smoke-step': (el) => setSmoke((sm, k) => rebase(sm, k, { step: Math.max(1, Math.min(20, sm.taper.step + Number(el.dataset.d))) })),
    'smoke-every': (el) => setSmoke((sm, k) => rebase(sm, k, { every: Math.max(1, Math.min(60, sm.taper.every + Number(el.dataset.d))) })),
    'smoke-min': (el) => setSmoke((sm, k) => rebase(sm, k, { min: Math.max(0, Math.min(goalOn(sm, k), Math.min(sm.taper.min, sm.goal) + Number(el.dataset.d))) })),
    'smoke-size': (el) => setSmoke((sm) => ({ pack: { size: Math.max(1, Math.min(100, sm.pack.size + Number(el.dataset.d))) } })),
    'use-goal': (el) => setUse(el.dataset.g, (cfg, k) => {
      const cur = goalOn(cfg, k), d = Number(el.dataset.d), v = cur == null ? (d > 0 ? 1 : null) : qn(cur + d * 0.5);
      return { goal: v == null || v < 0 ? null : Math.min(99, v), taper: { from: k } };
    }),
    'use-taper': (el) => setUse(el.dataset.g, (cfg, k) => (cfg.taper.on ? { goal: goalOn(cfg, k), taper: { on: false } } : { taper: { on: true, from: k } })),
    'use-step': (el) => setUse(el.dataset.g, (cfg, k) => rebase(cfg, k, { step: Math.max(0.5, Math.min(20, qn(cfg.taper.step + Number(el.dataset.d) * 0.5))) })),
    'use-every': (el) => setUse(el.dataset.g, (cfg, k) => rebase(cfg, k, { every: Math.max(1, Math.min(60, cfg.taper.every + Number(el.dataset.d))) })),
    'use-min': (el) => setUse(el.dataset.g, (cfg, k) => rebase(cfg, k, { min: Math.max(0, Math.min(goalOn(cfg, k), qn(Math.min(cfg.taper.min, cfg.goal) + Number(el.dataset.d) * 0.5))) })),
    uqty: (el) => {
      const card = el.closest('[data-ug]');
      if (!card) return;
      const g = card.dataset.ug, cur = ui.useQty[g] || 1, next = qn(cur + Number(el.dataset.d));
      ui.useQty[g] = next >= 0.001 ? Math.min(99, next) : cur;
      render();
    },
    consume: (el) => {
      const acc = account(), me = myPid(), g = el.dataset.g;
      if (!acc || !me || !g) return;
      const q = ui.useQty[g] || 1, left = leftOf(stockMap(me, acc.id), g), i = giftInfo(g);
      if (q > left + 1e-9) { showToast(T(`Dafür reicht der Vorrat nicht (${fmtQty(left)}).`, `Not enough in stock (${fmtQty(left)}).`)); return; }
      const now = Date.now(), k = dayKey(now), list = (trackOf(acc.id).use.days[k] || []).concat([{ g, q, t: now }]);
      ui.useQty[g] = 1;
      patchTrack(acc.id, { use: { days: { [k]: list } } });
      showToast(T(`${fmtQty(q)}× ${i.emoji} ${i.label} konsumiert`, `${fmtQty(q)}× ${i.emoji} ${i.label} used`), () => dropUse(acc.id, k, now));
    },
    'stock-add': (el) => {
      const acc = account(), g = el.dataset.g;
      if (!acc || !g) return;
      const q = ui.useQty[g] || 1, cur = trackOf(acc.id).use.add[g] || 0, i = giftInfo(g);
      ui.useQty[g] = 1;
      patchTrack(acc.id, { use: { add: { [g]: qn(cur + q) } } });
      showToast(T(`+${fmtQty(q)} ${i.emoji} ${i.label} im Vorrat`, `+${fmtQty(q)} ${i.emoji} ${i.label} in stock`), () => patchTrack(acc.id, { use: { add: { [g]: qn((trackOf(acc.id).use.add[g] || 0) - q) } } }));
    },
    'use-del': (el) => {
      const acc = account(), [k, t] = String(el.dataset.k).split('|');
      if (!acc) return;
      const item = (trackOf(acc.id).use.days[k] || []).find((x) => x.t === Number(t));
      if (!item) return;
      dropUse(acc.id, k, item.t);
      const i = giftInfo(item.g);
      showToast(T(`Entfernt: ${fmtQty(item.q)}× ${i.label}`, `Removed: ${fmtQty(item.q)}× ${i.label}`), () => patchTrack(acc.id, { use: { days: { [k]: (trackOf(acc.id).use.days[k] || []).concat([item]).sort((a, b) => a.t - b.t) } } }));
    },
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
      ui.tab = 'start'; ui.person = null; ui.qty = {}; ui.note = null; ui.newNote = null;
      syncLang();
      closeSheet();
      if (!same) showToast(T(`Du siehst die App jetzt als ${nameOf(personOf(aid))}.`, `You now see the app as ${nameOf(personOf(aid))}.`));
    },
    'view-end': () => {
      if (session && session.viewAs) { session.viewAs = null; saveSession(); }
      ui.tab = 'start'; ui.person = null; ui.qty = {}; ui.note = null; ui.newNote = null;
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
    'news-ok': () => { const acc = account(), shown = visibleNews(acc).map((n) => n.id); if (acc && shown.length) setPrefs({ seen: withSeen(acc, shown) }); },
    'photo-pick': () => photoInput.click(),
    'photo-clear': () => {
      clearTimeout(photoTimer);
      if (!ui.photoSure) { ui.photoSure = true; renderSheet(); photoTimer = setTimeout(() => { ui.photoSure = false; renderSheet(); }, 2000); return; }
      ui.photoSure = false;
      setPrefs({ photo: '' });
    },
    lang: (el) => {
      lang = el.dataset.k === 'en' ? 'en' : 'de';
      ls.set(LKEY, lang); document.documentElement.lang = lang;
      if (!account() || !setPrefs({ lang })) render();
    },
    clock: (el) => { if (account()) setPrefs({ clock: el.dataset.k === '12' ? '12' : '24' }); },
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
  // Aktionen, die etwas speichern: ohne Schreibrecht gleich mit Hinweis abbrechen statt etwas vorzutäuschen
  // (Einstellungen gehören nicht dazu: sie werden für das Konto gemerkt und übertragen, sobald es geht)
  const WRITES = new Set(['buy', 'loan', 'add-money', 'add-todo', 'settle', 'pay-part', 'pw-save', 'gift-count', 'emoji-pick',
    'smoke-add', 'smoke-undo', 'consume', 'stock-add', 'use-del', 'reset-all', 'note-new', 'note-del', 'note-swipe-del', 'note-share', 'reg-submit', 'undo', 'upload-local']);
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || !actions[el.dataset.a]) return;
    if (!canWrite() && WRITES.has(el.dataset.a)) { blocked(); return; }
    actions[el.dataset.a](el, e);
  });
  // Zurück in die App: gleich aktualisieren (die Live-Verbindung braucht sonst bis zu 30 Sekunden)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshNow(); });
  window.addEventListener('focus', () => refreshNow());
  window.addEventListener('pageshow', () => refreshNow());
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'money-in' || t.id === 'todo-in' || t.id === 'reg-name') drafts[t.id] = t.value;
    if (t.dataset && t.dataset.part) drafts['part-' + t.dataset.part] = t.value;
    if (t.id === 'note-title' || t.id === 'note-body') { // Titel ist die erste Zeile der Notiz
      const id = t.dataset.note, ti = $('note-title'), bo = $('note-body');
      const text = ((ti ? ti.value.replace(/\n/g, ' ') : '') + '\n' + (bo ? bo.value : '')).slice(0, 20000);
      let n = notes.get(id);
      if (!n && ui.newNote && ui.newNote.id === id) { if (!text.trim()) return; n = ui.newNote; notes.set(id, n); ui.newNote = null; }
      if (!n) return;
      n.text = text.trim() ? text : '';
      n.up = Date.now();
      queueNote(id);
    }
    if (t.dataset && t.dataset.uqty) { const n = parseQty(t.value); if (Number.isFinite(n)) ui.useQty[t.dataset.uqty] = n; }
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
    if (t.dataset && t.dataset.uqty) { const n = parseQty(t.value); ui.useQty[t.dataset.uqty] = Number.isFinite(n) ? n : (ui.useQty[t.dataset.uqty] || 1); t.value = fmtQty(ui.useQty[t.dataset.uqty]); return; }
    if (t.id === 'smoke-price') { const c = t.value.trim() ? parseCents(t.value) : 0; if (Number.isFinite(c)) setSmoke(() => ({ pack: { price: c } })); else renderSheet(); return; }
    if (t.id === 'me-name') { const v = t.value.trim().slice(0, 24); if (!(v && v !== meta.people[me].name && setPrefs({ name: v }))) t.value = meta.people[me].name; return; }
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
      if (acc && !setPrefs({ ['names_' + t.dataset.myname]: t.value.trim().slice(0, 24) })) t.value = (acc.names || {})[t.dataset.myname] || '';
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const t = e.target, id = t.id;
    if ((id === 'money-in' || id === 'todo-in' || (t.dataset && t.dataset.part)) && !canWrite()) { e.preventDefault(); blocked(); return; }
    if (id === 'money-in') { e.preventDefault(); addMoney(); }
    else if (id === 'todo-in') { e.preventDefault(); addTodo(); }
    else if (id === 'login-pass') { e.preventDefault(); doLogin(); }
    else if (id === 'reg-name' || id === 'reg-pass') { e.preventDefault(); const n = $(id === 'reg-name' ? 'reg-pass' : 'reg-pass2'); if (n) n.focus(); }
    else if (id === 'reg-pass2') { e.preventDefault(); doRegister(); }
    else if (id === 'pw-new2') { e.preventDefault(); savePassword(); }
    else if (id === 'admin-pass') { e.preventDefault(); adminLogin(); }
    else if (t.dataset && t.dataset.part) { e.preventDefault(); const [dr, cr] = t.dataset.part.split(':'); payPart(dr, cr); }
    else if (id === 'note-title') { e.preventDefault(); const b = $('note-body'); if (b) b.focus(); }
    else if (id === 'note-body') return; // Zeilenumbruch in der Notiz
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
      setPrefs({ photo: c.toDataURL('image/jpeg', 0.85) });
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
      else if (ui.tab === 'notes' && ui.note) closeNote();
      else if (ui.person && ui.tab === 'start') actions.back();
    }, { passive: true });
  })();

  // Notiz in der Liste nach links wischen: „Löschen“ erscheint, ein Tipp löscht (ohne Rückfrage, mit Rückgängig)
  (() => {
    let row = null, x0 = 0, y0 = 0, dx = 0, horiz = null;
    document.addEventListener('touchstart', (e) => {
      const t = e.touches[0], r = t && e.target.closest ? e.target.closest('.nrow') : null;
      row = r && e.touches.length === 1 && t.clientX > 24 && !e.target.closest('.ndel') ? r : null;
      if (row) { x0 = t.clientX; y0 = t.clientY; dx = 0; horiz = null; }
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (!row) return;
      const t = e.touches[0];
      dx = t.clientX - x0;
      if (horiz === null && (Math.abs(dx) > 8 || Math.abs(t.clientY - y0) > 8)) horiz = Math.abs(dx) > Math.abs(t.clientY - y0);
      if (horiz) { const base = row.classList.contains('swiped') ? -92 : 0, main = row.querySelector('.nmain'); if (main) main.style.transform = `translateX(${Math.max(-120, Math.min(0, base + dx))}px)`; }
    }, { passive: true });
    document.addEventListener('touchend', () => {
      if (!row) return;
      const main = row.querySelector('.nmain'), id = row.dataset.note;
      if (main) main.style.transform = '';
      if (horiz) { const was = ui.swiped === id; ui.swiped = (was ? dx < 40 : dx < -40) ? id : null; render(); }
      row = null;
    }, { passive: true });
  })();

  // Uhr auf der Startseite
  let lastDayKey = dayKey(Date.now());
  setInterval(() => {
    const tEl = $('clock-time'), dEl = $('clock-date');
    const t = clockHtml(), d = dateStr();
    if (tEl && tEl.innerHTML !== t) tEl.innerHTML = t;
    if (dEl && dEl.textContent !== d) dEl.textContent = d;
    const sl = $('since-last'), acc = ready && meta ? account() : null;
    if (sl && acc) { const txt = sinceText(lastSmoke(trackOf(acc.id).smoke)); if (sl.textContent !== txt) sl.textContent = txt; }
    const dk = dayKey(Date.now());
    if (dk !== lastDayKey) { lastDayKey = dk; if (ready) render(); } // um Mitternacht: neuer Tag, neue Zähler
  }, 1000);
  setTimeout(() => { if (!ready) { ui.slow = true; render(); } }, 8000);

  document.documentElement.lang = lang;
  render();
  connect();
})();
