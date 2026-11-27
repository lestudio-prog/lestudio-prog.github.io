/* ============================================================
   Le Studio — programmation
   Vue adhérent + vue coach, accès par code PIN.
   Données : Google Sheet (via Apps Script) ou mode démo local.
   ============================================================ */
(function () {
  'use strict';

  // ---------- Configuration & contenu ----------
  const CFG = Object.assign({
    API_URL: '', NOM_STUDIO: 'Le Studio', SOUS_TITRE: '', COULEUR: '', LOGO: '',
    PROGRAMMES: [{ id: 'hyrox', nom: 'Spé HYROX', types: [] }]
  }, window.STUDIO_CONFIG || {});
  const C = window.STUDIO_CONTENU || {};
  const DEMO = !String(CFG.API_URL || '').trim();
  const PROGS = (CFG.PROGRAMMES || [])
    .filter(p => p && /^[a-z0-9_-]{1,30}$/i.test(p.id))
    .map(p => ({ id: p.id, nom: p.nom || p.id, types: Array.isArray(p.types) ? p.types.filter(Boolean) : [] }));
  if (!PROGS.length) PROGS.push({ id: 'prog', nom: 'Programmation', types: [] });
  const NIVEAUX = (C.niveaux && C.niveaux.length) ? C.niveaux : [
    { id: 'n1', num: 1, nom: 'Niveau 1', sous: '', couleur: '#7FA142', texte: '' },
    { id: 'n2', num: 2, nom: 'Niveau 2', sous: '', couleur: '#EE7F2D', texte: '' },
    { id: 'n3', num: 3, nom: 'Niveau 3', sous: '', couleur: '#E63A35', texte: '' }
  ];
  const HY = C.hyrox && PROGS.some(p => p.id === C.hyrox.programme) ? C.hyrox : null;
  let CO = null; // guide coachs : chargé depuis le script, uniquement avec le code coach
  const MQ = C.marque || {};

  const BLOCS = [
    { id: 'echauffement', label: 'Échauffement' },
    { id: 'force', label: 'Force' },
    { id: 'endurance', label: 'Run / Endurance' },
    { id: 'metcon', label: 'Metcon / WOD' },
    { id: 'stations', label: 'Stations / Simulation' },
    { id: 'skills', label: 'Skills / Technique' },
    { id: 'accessoires', label: 'Accessoires' },
    { id: 'mobilite', label: 'Mobilité / Retour au calme' },
    { id: 'libre', label: 'Bloc libre' }
  ];
  const blocLabel = id => (BLOCS.find(t => t.id === id) || BLOCS[BLOCS.length - 1]).label;
  const prog = id => PROGS.find(p => p.id === id) || PROGS[0];
  const progName = id => prog(id).nom;
  const letter = i => String.fromCharCode(65 + (i % 26));
  const typeDesc = t => (HY && HY.typesSeance || []).find(x => x.nom === t);
  const COACH_FIELDS = [
    ['objectif', 'Objectif prioritaire'], ['qualite', 'Qualité travaillée'], ['intensite', 'Intensité cible / volume'],
    ['securite', 'Point sécurité'], ['indicateur', 'Indicateur de réussite']
  ];

  // ---------- Stockage local (toujours protégé) ----------
  const store = {
    get(k, d = null) { try { const v = localStorage.getItem('prog:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('prog:' + k, JSON.stringify(v)); } catch (e) { /* indisponible */ } },
    del(k) { try { localStorage.removeItem('prog:' + k); } catch (e) { /* idem */ } },
    clearCache() {
      try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('prog:cache:') === 0) keys.push(k); }
        keys.forEach(k => localStorage.removeItem(k));
      } catch (e) { /* idem */ }
    }
  };

  // ---------- Dates ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseISO = s => { const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  const isISO = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !isNaN(parseISO(s));
  const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
  const mondayOf = d => addDays(d, -((d.getDay() + 6) % 7));
  const mondayISO = s => iso(mondayOf(parseISO(s)));
  const todayISO = () => iso(new Date());
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const F_LONG = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const F_SHORT = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  const F_DM = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
  const F_MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'long' });
  const DAY_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const DAY_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const longDate = s => cap(F_LONG.format(parseISO(s)));
  const shortDate = s => cap(F_SHORT.format(parseISO(s)));
  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 86400000 + 1) / 7);
  }
  function weekRange(ws) {
    const s = parseISO(ws), e = addDays(s, 6);
    if (s.getMonth() === e.getMonth()) return s.getDate() + ' – ' + e.getDate() + ' ' + F_MONTH.format(e);
    return F_DM.format(s) + ' – ' + F_DM.format(e);
  }
  function minutesOf(hr) {
    const m = String(hr || '').match(/(\d{1,2})\s*(?:h|:)\s*(\d{2})?/i);
    return m ? (+m[1]) * 60 + (+(m[2] || 0)) : 99999;
  }

  // ---------- DOM (tout passe par textContent : pas d'injection HTML) ----------
  function h(tag, props) {
    const el = document.createElement(tag);
    const kids = Array.prototype.slice.call(arguments, 2);
    (function add(list) {
      list.forEach(k => {
        if (k == null || k === false || k === '') return;
        if (Array.isArray(k)) return add(k);
        el.append(k instanceof Node ? k : document.createTextNode(String(k)));
      });
    })(kids);
    if (props) {
      Object.keys(props).forEach(k => {
        const v = props[k];
        if (v == null || v === false) return;
        if (k === 'class') el.className = v;
        else if (k === 'style') el.style.cssText = v;
        else if (k === 'value') el.value = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (typeof v === 'boolean' || typeof v === 'number') { if (k in el) el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
        else el.setAttribute(k, v);
      });
    }
    return el;
  }
  const ICONS = {
    left: 'M15 18l-6-6 6-6', right: 'M9 18l6-6-6-6', chevron: 'M9 18l6-6-6-6', down: 'M12 5v14M19 12l-7 7-7-7', up: 'M12 19V5M5 12l7-7 7 7',
    logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
    plus: 'M12 5v14M5 12h14',
    trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6',
    copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
    eye: 'M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
    back: 'M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM18 9l-6 6M12 9l6 6',
    chat: 'M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z',
    note: 'M4 4h16v16H4zM8 9h8M8 13h8M8 17h5',
    book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
    clip: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4'
  };
  function icon(name) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'icon'); svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', ICONS[name] || ''); svg.appendChild(p);
    return svg;
  }
  function toast(msg, type) {
    const box = document.getElementById('toasts'); if (!box) return;
    const t = h('div', { class: 'toast' + (type === 'error' ? ' is-error' : ''), role: 'status' }, msg);
    box.appendChild(t);
    setTimeout(() => t.remove(), type === 'error' ? 5000 : 2600);
  }
  const uid = () => Math.random().toString(36).slice(2, 10);
  const range = (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; };

  // ---------- Accès aux données ----------
  function apiError(code, message) { const e = new Error(message); e.code = code; return e; }
  const API = {
    async call(action, data) {
      const body = Object.assign({ action: action }, data || {});
      if (DEMO) return Demo.handle(action, body);
      let res;
      try {
        res = await fetch(CFG.API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // évite le « preflight » refusé par Apps Script
          body: JSON.stringify(body), redirect: 'follow'
        });
      } catch (e) { throw apiError('reseau', 'Connexion impossible. Vérifie ta connexion internet.'); }
      let json;
      try { json = await res.json(); } catch (e) {
        throw apiError('serveur', "Le Google Sheet ne répond pas correctement. Vérifie l'URL dans config.js et le déploiement (accès : Tout le monde).");
      }
      if (!json || !json.ok) throw apiError((json && json.code) || 'erreur', (json && json.error) || 'Erreur inconnue.');
      return json;
    }
  };

  // ---------- Mode démo : mêmes règles que le Google Sheet, stockées sur l'appareil ----------
  const Demo = {
    load() {
      let db = store.get('demo');
      if (!db || db.v !== 2) { db = seedDemo(); store.set('demo', db); }
      return db;
    },
    save(db) { store.set('demo', db); },
    async handle(action, b) {
      await new Promise(r => setTimeout(r, 200));
      const db = this.load(), cfg = db.config;
      const pin = String(b.pin || '');
      const role = pin && pin === cfg.pin_coach ? 'coach' : pin && pin === cfg.pin_adherents ? 'client' : null;
      if (!role) throw apiError('auth', 'Code PIN incorrect.');
      const coachOnly = () => { if (role !== 'coach') throw apiError('interdit', 'Réservé aux coachs.'); };
      const cycles = () => { const c = {}; Object.keys(cfg).forEach(k => { if (k.indexOf('cycle_') === 0 && cfg[k]) c[k.slice(6)] = cfg[k]; }); return c; };
      const key = (p, d, id) => 'seance|' + p + '|' + d + '|' + id;
      switch (action) {
        case 'connexion': return { ok: true, role: role, pinsParDefaut: false };
        case 'semaine': {
          const dates = {};
          for (let i = 0; i < 7; i++) dates[iso(addDays(parseISO(b.semaine), i))] = true;
          const seances = {}, notes = {};
          Object.keys(db.data).forEach(k => {
            const p = k.split('|');
            const v = JSON.parse(JSON.stringify(db.data[k]));
            if (p[0] === 'seance' && dates[p[2]]) {
              if (role !== 'coach') { if (v.publie === false) return; delete v.coach; }
              v.id = p[3];
              ((seances[p[1]] = seances[p[1]] || {})[p[2]] = seances[p[1]][p[2]] || []).push(v);
            } else if (p[0] === 'notes' && p[2] === b.semaine && v.texte) notes[p[1]] = v.texte;
          });
          return { ok: true, role: role, pinsParDefaut: false, seances: seances, notes: notes, cycles: cycles() };
        }
        case 'enregistrerSeance':
          coachOnly();
          if (b.seance) db.data[key(b.programme, b.date, b.id)] = Object.assign({}, b.seance, { maj: new Date().toISOString() });
          else delete db.data[key(b.programme, b.date, b.id)];
          this.save(db); return { ok: true };
        case 'dupliquer': {
          coachOnly();
          const src = db.data[key(b.programme, b.date, b.id)];
          if (!src) throw apiError('introuvable', "Il n'y a pas de séance enregistrée à copier.");
          const nid = uid();
          db.data[key(b.versProgramme || b.programme, b.versDate, nid)] = Object.assign({}, src, { cree: new Date().toISOString(), maj: new Date().toISOString() });
          this.save(db); return { ok: true, id: nid };
        }
        case 'enregistrerNotes':
          coachOnly();
          if (String(b.texte || '').trim()) db.data['notes|' + b.programme + '|' + b.semaine] = { texte: String(b.texte).trim() };
          else delete db.data['notes|' + b.programme + '|' + b.semaine];
          this.save(db); return { ok: true };
        case 'reglages': coachOnly(); return { ok: true, pinAdherents: cfg.pin_adherents, cycles: cycles() };
        case 'guideCoach': coachOnly(); return { ok: true, guide: null }; // le guide coach vit dans le script Google
        case 'reglerCycle':
          coachOnly();
          if (b.debut && !isISO(b.debut)) throw apiError('requete', 'Date invalide.');
          cfg['cycle_' + b.programme] = b.debut ? mondayISO(b.debut) : '';
          this.save(db); return { ok: true, cycles: cycles() };
        case 'changerPins': {
          coachOnly();
          const a = b.pinAdherents != null ? String(b.pinAdherents) : cfg.pin_adherents;
          const c = b.pinCoach != null ? String(b.pinCoach) : cfg.pin_coach;
          if (!/^\d{4,8}$/.test(a) || !/^\d{4,8}$/.test(c)) throw apiError('requete', 'Un code PIN fait de 4 à 8 chiffres.');
          if (a === c) throw apiError('requete', 'Le code adhérents et le code coach doivent être différents.');
          cfg.pin_adherents = a; cfg.pin_coach = c;
          this.save(db); return { ok: true, pinsParDefaut: false };
        }
        default: throw apiError('requete', 'Action inconnue.');
      }
    }
  };

  function seedDemo() {
    const now = new Date();
    const t = iso(now), t1 = iso(addDays(now, 1)), t_1 = iso(addDays(now, -1));
    const sun = iso(addDays(mondayOf(now), 6));
    const ws = iso(mondayOf(now));
    const stamp = new Date().toISOString();
    const data = {};
    const put = (p, d, s) => { data['seance|' + p + '|' + d + '|' + uid()] = Object.assign({ publie: true, cree: stamp }, s); };
    put('hyrox', t, { type: 'Strength', horaire: '7h00', titre: 'Force & grip',
      coach: { objectif: 'Endurance de préhension', qualite: 'Grip sous fatigue', intensite: 'RPE 7 · volume modéré', securite: 'Dos neutre sur les deadlifts', indicateur: "Tenir 30'' de hang après les carries" },
      sections: [
        { type: 'echauffement', titre: '', format: "10'", contenu: "- 500 m rameur facile\n- 2 tours : 10 good mornings, 10 fentes arrière, 20'' dead hang" },
        { type: 'force', titre: 'Deadlift', format: '5 x 5', contenu: "Tempo contrôlé, 2' de repos entre les séries.",
          niveaux: { n1: 'Kettlebell deadlift, charge confortable', n2: 'Barre à 70 % du 1RM', n3: 'Barre à 80 % du 1RM' } },
        { type: 'skills', titre: 'Grip : farmer carry', format: '4 tours', contenu: "- 50 m farmer carry\n- 30'' dead hang\nRepos 1'",
          niveaux: { n1: "2 x 16 / 12 kg · 20'' de hang", n2: '2 x 24 / 16 kg', n3: '2 x 32 / 24 kg · hang lesté' } }
      ] });
    put('hyrox', t, { type: 'Shotout', horaire: '19h00', titre: 'Long format BBJ',
      sections: [
        { type: 'echauffement', titre: '', format: "12'", contenu: '- 1 km footing\n- Technique du burpee broad jump' },
        { type: 'stations', titre: 'Shotout', format: "For time · Cap 40'", contenu: '5 tours :\n- 1 km run\n- 20 burpees broad jump\n- 200 m SkiErg\n\nRégularité : le même temps sur chaque km.',
          niveaux: { n1: '3 tours · 600 m run · 10 BBJ', n2: '4 tours · 20 BBJ', n3: '5 tours · gilet 5 kg' } },
        { type: 'mobilite', titre: '', format: "8'", contenu: '- Étirements hanches et mollets\n- Respiration lente' }
      ] });
    put('hyrox', t_1, { type: 'Conditioning', horaire: '12h30', titre: 'Engine EMOM',
      sections: [{ type: 'metcon', titre: '', format: "EMOM 24'", contenu: "Min 1 : 15 cal rameur\nMin 2 : 12 wall balls\nMin 3 : 40 m sandbag lunges\nMin 4 : repos",
        niveaux: { n1: '10 cal · 8 wall balls 4 kg', n2: '15 cal · 12 wall balls 6 / 4 kg', n3: '18 cal · 15 wall balls 9 / 6 kg' } }] });
    put('hyrox', t1, { type: 'Running Specific', horaire: '9h00', titre: 'Run + stations',
      sections: [
        { type: 'endurance', titre: 'Compromised running', format: '4 tours', contenu: '- 800 m run allure HYROX\n- 15 burpees broad jump\n- 100 m farmer carry\nRécup 2\'',
          niveaux: { n1: '400 m · 8 BBJ', n2: '800 m · 15 BBJ', n3: '1 km · 20 BBJ' } }
      ] });
    put('hyrox', t1, { type: 'Strength', horaire: '11h00', titre: 'Brouillon : sled day', publie: false,
      sections: [{ type: 'force', titre: 'Sled push / pull', format: '6 x 25 m', contenu: 'À préparer' }] });
    put('hyrox', sun, { type: 'Running', horaire: '9h30', titre: 'Sortie zone 2',
      sections: [{ type: 'endurance', titre: 'Endurance fondamentale', format: "45–60'", contenu: 'Allure conversationnelle, zone 2.\nDépart groupé devant le studio, café après ☕',
        niveaux: { n1: "30–40' · marche autorisée", n2: "45' en continu", n3: "60' · 10' allure semi en fin" } }] });
    put('athx', t, { type: '', horaire: '18h00', titre: 'Strength + Metcon',
      sections: [
        { type: 'echauffement', titre: '', format: "10'", contenu: "- 3' corde à sauter\n- 2 tours : 8 good mornings, 8 pompes, 10 jumping lunges" },
        { type: 'force', titre: 'Back squat', format: "EMOM 10'", contenu: '3 reps lourdes, technique propre avant tout',
          niveaux: { n1: 'Goblet squat', n2: '75 % du 1RM', n3: '82 % du 1RM' } },
        { type: 'metcon', titre: 'Le moteur', format: "AMRAP 14'", contenu: '- 12 cal assault bike\n- 10 burpees box jump over\n- 8 kettlebell swings' }
      ] });
    put('athx', t1, { type: '', horaire: '10h00', titre: 'Endurance zone',
      sections: [{ type: 'endurance', titre: 'Rameur + run', format: "EMOM 20'", contenu: 'Min impaires : 15 cal rameur\nMin paires : 200 m run' }] });
    data['notes|hyrox|' + ws] = { texte: 'Bloc Develop, semaine Volume : on garde la technique propre sur les BBJ même quand ça pique. Pensez à noter votre temps sur le Shotout de ce soir 💪' };
    data['notes|athx|' + ws] = { texte: 'Focus technique sur le squat cette semaine.' };
    return { v: 2, config: { pin_adherents: '1234', pin_coach: '0000', cycle_hyrox: iso(addDays(mondayOf(now), -35)) }, data: data };
  }

  // ---------- État ----------
  const savedProg = store.get('programme');
  const savedProfil = store.get('profil');
  const S = {
    role: null, pin: null,
    programme: PROGS.some(p => p.id === savedProg) ? savedProg : PROGS[0].id,
    day: todayISO(), weekStart: mondayISO(todayISO()),
    vue: store.get('vue') === 'semaine' ? 'semaine' : 'jour',
    ecran: 'prog', onglet: 'prog', apercu: false,
    weeks: {}, loading: false, syncing: false, error: null,
    sel: null, draft: null, draftKey: null, dirty: false, saving: false,
    notesDraft: null, notesKey: null, notesDirty: false, notesOpen: null, notesSaving: false,
    pinsParDefaut: false, reglages: null, pinInputs: { a: '', c: '', c2: '' }, cycleInput: '',
    niveau: NIVEAUX.some(n => n.id === store.get('niveau')) ? store.get('niveau') : '',
    profil: savedProfil && HY && HY.profils.some(p => p.id === savedProfil.id) ? savedProfil : null,
    profilOpen: false
  };
  const login = { entry: '', error: '', busy: false, msg: '' };
  let loadSeq = 0;

  function parseHash() {
    if (/^#\/guide$/.test(location.hash)) { S.ecran = 'guide'; return true; }
    const m = location.hash.match(/^#\/([a-z0-9_-]+)\/(\d{4}-\d{2}-\d{2})$/i);
    if (!m) return false;
    S.ecran = 'prog';
    if (PROGS.some(p => p.id === m[1])) S.programme = m[1];
    if (isISO(m[2])) { S.day = m[2]; S.weekStart = mondayISO(m[2]); }
    return true;
  }
  function updateHash() {
    const hsh = S.ecran === 'guide' && isClientView() ? '#/guide' : '#/' + S.programme + '/' + S.day;
    try { history.replaceState(null, '', hsh); } catch (e) { /* ignore */ }
  }
  const baseUrl = () => location.href.split('#')[0];
  const deepLink = (p, date) => baseUrl() + '#/' + p + '/' + date;

  const week = () => S.weeks[S.weekStart];
  function sortSessions(list) {
    return list.slice().sort((a, b) => minutesOf(a.horaire) - minutesOf(b.horaire)
      || String(a.cree || '').localeCompare(String(b.cree || '')) || String(a.id).localeCompare(String(b.id)));
  }
  function sessionsOf(p, date, publicOnly) {
    const w = S.weeks[mondayISO(date)];
    let l = (w && w.seances && w.seances[p] && w.seances[p][date]) || [];
    if (!Array.isArray(l)) l = [];
    if (publicOnly) l = l.filter(s => s.publie !== false);
    return sortSessions(l);
  }
  const isClientView = () => S.role !== 'coach' || S.apercu;

  // ---------- Cycle 12 semaines & profil ----------
  function cycleInfo(p, ws) {
    if (!HY || HY.programme !== p) return null;
    const w = S.weeks[ws];
    const debut = w && w.cycles && w.cycles[p];
    if (!isISO(debut)) return null;
    const diff = Math.round((parseISO(ws) - parseISO(mondayISO(debut))) / (7 * 86400000));
    if (diff < 0) return { avant: true, debut: mondayISO(debut) };
    const n = (diff % 12) + 1;
    const bloc = HY.blocs.find(b => n >= b.debut && n <= b.fin) || HY.blocs[0];
    return { n: n, cycle: Math.floor(diff / 12) + 1, bloc: bloc, label: n === 12 ? 'Évaluer' : HY.semainesBloc[(n - 1) % 4], cle: HY.semainesCles[String(n)] || null };
  }
  function planActuel() {
    if (!HY || !S.profil) return null;
    const pr = HY.profils.find(p => p.id === S.profil.id);
    return pr ? { profil: pr, freq: S.profil.freq, plan: pr.plans[S.profil.freq] || null } : null;
  }
  function isReco(s, p) {
    if (!HY || p !== HY.programme || !s.type) return false;
    const pa = planActuel();
    return !!(pa && pa.plan && pa.plan.types.indexOf(s.type) >= 0);
  }
  function setProfil(id, freq) {
    S.profil = { id: id, freq: freq || (S.profil && S.profil.freq) || '3' };
    store.set('profil', S.profil); render();
  }
  function setNiveau(id) { S.niveau = id; store.set('niveau', id); render(); }

  // ---------- Chargement ----------
  const cacheKey = ws => 'cache:v2:' + S.role + ':' + ws;
  async function loadWeek(ws) {
    ws = ws || S.weekStart;
    const seq = ++loadSeq;
    if (!S.weeks[ws]) { const c = store.get(cacheKey(ws)); if (c) S.weeks[ws] = c; }
    S.loading = !S.weeks[ws]; S.syncing = true; S.error = null;
    render();
    try {
      const r = await API.call('semaine', { pin: S.pin, semaine: ws });
      if (seq !== loadSeq) return;
      if (r.role && r.role !== S.role) { S.role = r.role; saveSession(); }
      S.pinsParDefaut = !!r.pinsParDefaut;
      S.weeks[ws] = { seances: r.seances || {}, notes: r.notes || {}, cycles: r.cycles || {} };
      store.set(cacheKey(ws), S.weeks[ws]);
      if (!S.dirty) S.draftKey = null;
      if (!S.notesDirty) S.notesKey = null;
    } catch (e) {
      if (seq !== loadSeq) return;
      if (e.code === 'auth') return logout(S.role === 'coach' ? 'Ton code coach a changé. Reconnecte-toi.' : 'Le code a changé : demande le nouveau code à ton coach.');
      if (S.weeks[ws]) toast('Hors connexion : dernière version enregistrée affichée.', 'error');
      else S.error = e.message;
    } finally {
      if (seq === loadSeq) { S.loading = false; S.syncing = false; render(); }
    }
  }
  function saveSession() { store.set('session', { pin: S.pin, role: S.role }); }

  // Guide coachs : privé, envoyé par le script seulement avec le code coach.
  function applyGuideCoach(g) {
    if (!g || !g.coach) return false;
    CO = g.coach;
    if (HY) {
      (g.blocs || []).forEach((x, i) => { if (HY.blocs[i]) { HY.blocs[i].coach = x.coach; HY.blocs[i].domaines = x.domaines; } });
      Object.keys(g.semainesCles || {}).forEach(k => { if (HY.semainesCles[k]) HY.semainesCles[k].coach = g.semainesCles[k].coach; });
    }
    return true;
  }
  function forgetGuideCoach() {
    CO = null;
    if (HY) {
      HY.blocs.forEach(b => { delete b.coach; delete b.domaines; });
      Object.keys(HY.semainesCles).forEach(k => { delete HY.semainesCles[k].coach; });
    }
  }
  async function loadGuideCoach() {
    if (S.role !== 'coach') return;
    if (!CO && applyGuideCoach(store.get('cache:guidecoach'))) render();
    try {
      const r = await API.call('guideCoach', { pin: S.pin });
      if (S.role !== 'coach') return;
      if (r.guide && applyGuideCoach(r.guide)) { store.set('cache:guidecoach', r.guide); render(); }
    } catch (e) { /* pas bloquant : la programmation reste utilisable */ }
  }

  async function submitPin() {
    if (login.busy) return;
    if (login.entry.length < 4) { login.error = 'Le code fait au moins 4 chiffres.'; render(); return; }
    login.busy = true; login.error = ''; render();
    try {
      const r = await API.call('connexion', { pin: login.entry });
      S.pin = login.entry; S.role = r.role; S.pinsParDefaut = !!r.pinsParDefaut;
      S.weeks = {}; S.apercu = false; S.onglet = 'prog'; S.draftKey = null; S.notesKey = null; S.sel = null;
      if (S.role === 'coach') S.ecran = 'prog';
      saveSession();
      login.entry = ''; login.msg = ''; login.busy = false;
      updateHash();
      loadWeek();
      loadGuideCoach();
    } catch (e) {
      login.busy = false; login.entry = '';
      login.error = e.code === 'auth' ? 'Code incorrect. Réessaie.' : e.message;
      render();
    }
  }
  function logout(msg) {
    S.role = null; S.pin = null; S.weeks = {}; S.dirty = false; S.notesDirty = false; S.draft = null; S.draftKey = null; S.reglages = null; S.sel = null;
    store.del('session'); store.clearCache(); forgetGuideCoach();
    login.msg = msg || ''; login.entry = ''; login.error = '';
    render();
  }

  // ---------- Navigation ----------
  function confirmLeave() {
    if (!S.dirty && !S.notesDirty) return true;
    if (!window.confirm('Tu as des modifications non enregistrées. Les abandonner ?')) return false;
    S.dirty = false; S.notesDirty = false; S.draftKey = null; S.notesKey = null;
    return true;
  }
  function goDay(date) {
    if (date === S.day) return;
    if (!confirmLeave()) return;
    const ws = mondayISO(date), changed = ws !== S.weekStart;
    S.day = date; S.weekStart = ws; S.draftKey = null; S.sel = null;
    if (changed) S.notesKey = null;
    updateHash();
    if (changed) loadWeek(); else render();
  }
  const shiftWeek = n => goDay(iso(addDays(parseISO(S.day), 7 * n)));
  function setProgramme(id) {
    if (id === S.programme || !confirmLeave()) return;
    S.programme = id; S.draftKey = null; S.notesKey = null; S.sel = null;
    store.set('programme', id); updateHash(); render();
  }
  function setVue(v) { S.vue = v; store.set('vue', v); render(); }
  function setEcran(e) { S.ecran = e; updateHash(); render(); window.scrollTo({ top: 0 }); }

  // ---------- Rendu ----------
  function render() {
    const app = document.getElementById('app');
    const a = document.activeElement;
    const focus = a && a.dataset && a.dataset.fid ? { fid: a.dataset.fid, s: a.selectionStart, e: a.selectionEnd } : null;
    let view;
    if (!S.role) view = viewLogin();
    else if (S.role === 'coach' && !S.apercu) view = viewCoach();
    else view = viewClient();
    app.replaceChildren(view);
    if (focus) {
      const el = app.querySelector('[data-fid="' + (window.CSS && CSS.escape ? CSS.escape(focus.fid) : focus.fid) + '"]');
      if (el) { el.focus({ preventScroll: true }); try { if (focus.s != null) el.setSelectionRange(focus.s, focus.e); } catch (e) { /* ignore */ } }
    }
    app.querySelectorAll('textarea').forEach(autoGrow);
  }
  function autoGrow(t) { if (!t.offsetParent) return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }

  function wordmark(size) {
    if (CFG.LOGO) return h('div', { class: 'brand brand-' + size }, h('img', { class: 'brand-logo', src: CFG.LOGO, alt: CFG.NOM_STUDIO }));
    return h('div', { class: 'brand brand-' + size },
      h(size === 'xl' ? 'h1' : 'span', { class: 'brand-name' }, CFG.NOM_STUDIO),
      CFG.SOUS_TITRE && h('span', { class: 'brand-sub' }, h('i'), CFG.SOUS_TITRE, h('i')));
  }
  function levelPill(n, extra) {
    return h('span', { class: 'lvl-pill', style: '--lvl:' + n.couleur }, h('i', { class: 'lvl-dot' }), 'N' + n.num + ' · ' + n.nom, extra);
  }
  function formatContent(text) {
    const out = [];
    let ul = null;
    String(text || '').split(/\r?\n/).forEach(raw => {
      const line = raw.replace(/\s+$/, '');
      const m = line.match(/^\s*[-•*·–]\s+(.*)$/);
      if (m) { if (!ul) { ul = h('ul'); out.push(ul); } ul.append(h('li', null, m[1])); return; }
      ul = null;
      if (!line.trim()) { out.push(h('div', { class: 'gap' })); return; }
      out.push(h('p', { class: /:\s*$/.test(line) ? 'is-strong' : null }, line.trim()));
    });
    return out;
  }

  // ----- Écran code PIN -----
  function viewLogin() {
    const n = Math.max(4, login.entry.length);
    const dots = range(1, n).map(i => h('span', { class: 'pin-dot' + (i <= login.entry.length ? ' is-on' : '') }));
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(pinKey);
    keys.push(h('button', { class: 'pin-key is-back', type: 'button', 'aria-label': 'Effacer', onclick: () => { login.entry = login.entry.slice(0, -1); login.error = ''; render(); } }, icon('back')));
    keys.push(pinKey('0'));
    keys.push(h('button', { class: 'pin-key is-ok', type: 'button', disabled: login.busy || login.entry.length < 4, onclick: submitPin }, login.busy ? '…' : 'OK'));
    return h('main', { class: 'login' },
      h('div', { class: 'login-card' },
        h('div', { class: 'login-brand' }, wordmark('xl')),
        MQ.accroche && h('p', { class: 'login-tagline' }, h('span', null, MQ.accroche), h('em', null, MQ.accrocheRouge)),
        login.msg && h('p', { class: 'login-msg', role: 'alert' }, login.msg),
        h('p', { class: 'login-hint' }, 'Entre ton code PIN pour accéder à la programmation.'),
        h('div', { class: 'pin-dots' + (login.error ? ' shake' : ''), role: 'img', 'aria-label': login.entry.length + ' chiffre(s) saisi(s)' }, dots),
        h('p', { class: 'login-error', role: 'alert' }, login.error),
        h('div', { class: 'pinpad' }, keys),
        DEMO && h('p', { class: 'demo-hint' }, 'Mode démo · adhérent : 1234 · coach : 0000'),
        MQ.devise && h('p', { class: 'login-devise' }, MQ.devise.map(d => h('span', null, d)))));
  }
  function pinKey(d) { return h('button', { class: 'pin-key', type: 'button', onclick: () => pressDigit(d) }, d); }
  function pressDigit(d) { if (login.busy || login.entry.length >= 8) return; login.entry += d; login.error = ''; render(); }

  // ----- Éléments communs -----
  function topbar() {
    const coach = S.role === 'coach';
    const client = isClientView();
    return h('header', { class: 'topbar' },
      h('div', { class: 'topbar-inner' },
        h('button', { class: 'brand-btn', type: 'button', 'aria-label': 'Accueil', onclick: () => { if (client) setEcran('prog'); else { S.onglet = 'prog'; render(); } } }, wordmark('sm')),
        h('div', { class: 'topbar-actions' },
          client && h('button', { class: 'btn btn-ghost btn-sm' + (S.ecran === 'guide' ? ' is-active' : ''), type: 'button', 'aria-pressed': String(S.ecran === 'guide'), onclick: () => setEcran(S.ecran === 'guide' ? 'prog' : 'guide') }, icon('book'), 'Guide'),
          coach && !S.apercu && h('span', { class: 'role-badge' }, 'Coach'),
          coach && h('button', { class: 'icon-btn' + (S.apercu ? ' is-active' : ''), type: 'button', title: S.apercu ? 'Revenir au mode coach' : 'Voir comme un adhérent', 'aria-label': S.apercu ? 'Revenir au mode coach' : 'Voir comme un adhérent', 'aria-pressed': String(S.apercu), onclick: togglePreview }, icon('eye')),
          h('button', { class: 'icon-btn', type: 'button', title: 'Se déconnecter', 'aria-label': 'Se déconnecter', onclick: () => { if (confirmLeave()) logout(); } }, icon('logout')))));
  }
  function togglePreview() {
    if (!S.apercu && !confirmLeave()) return;
    S.apercu = !S.apercu; S.draftKey = null; S.notesKey = null; S.ecran = 'prog'; render();
    window.scrollTo({ top: 0 });
  }
  function banner(kind, children) { return h('div', { class: 'banner banner-' + kind }, h('div', { class: 'banner-inner' }, children)); }
  function demoBanner() { return banner('info', [h('span', null, 'Mode démo : les données restent sur cet appareil. Branche ton Google Sheet pour les partager (voir GUIDE.md).')]); }
  function programmeTabs(small) {
    if (PROGS.length < 2) return null;
    return h('div', { class: 'seg' + (small ? ' seg-sm' : ''), role: 'group', 'aria-label': 'Programme' },
      PROGS.map(p => h('button', { type: 'button', 'aria-pressed': String(p.id === S.programme), onclick: () => setProgramme(p.id) }, p.nom)));
  }
  function weekNav() {
    const isCurrent = S.weekStart === mondayISO(todayISO());
    return h('div', null,
      h('div', { class: 'weeknav' },
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Semaine précédente', onclick: () => shiftWeek(-1) }, icon('left')),
        h('div', { class: 'weeknav-title' },
          h('h2', null, 'Semaine ' + isoWeek(parseISO(S.weekStart)), S.syncing && !S.loading && h('span', { class: 'sync-dot', title: 'Mise à jour…' })),
          h('p', null, weekRange(S.weekStart))),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Semaine suivante', onclick: () => shiftWeek(1) }, icon('right'))),
      (!isCurrent || S.day !== todayISO()) && h('div', { class: 'today-row' }, h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => goDay(todayISO()) }, "Revenir à aujourd'hui")));
  }
  function dayStrip(coach) {
    const today = todayISO();
    return h('div', { class: 'days' }, range(0, 6).map(i => {
      const date = iso(addDays(parseISO(S.weekStart), i));
      const list = sessionsOf(S.programme, date, !coach);
      const drafts = list.filter(s => s.publie === false).length;
      const reco = !coach && list.some(s => isReco(s, S.programme));
      const cls = 'day' + (date === S.day && (coach || S.vue === 'jour') ? ' is-selected' : '') + (date === today ? ' is-today' : '');
      return h('button', {
        class: cls, type: 'button',
        'aria-label': longDate(date) + (list.length ? ', ' + list.length + ' séance' + (list.length > 1 ? 's' : '') : ', pas de séance'),
        'aria-current': date === S.day ? 'date' : null,
        onclick: () => { if (!coach && S.vue === 'semaine') { S.vue = 'jour'; store.set('vue', 'jour'); if (date === S.day) return render(); } goDay(date); }
      },
        h('span', { class: 'day-letter' }, DAY_LETTERS[i]),
        h('span', { class: 'day-num' }, String(parseISO(date).getDate())),
        list.length > 0 && h('span', { class: 'day-dots' },
          list.slice(0, 3).map(s => h('i', { class: 'day-dot' + (s.publie === false ? ' is-draft' : '') + (isReco(s, S.programme) && !coach ? ' is-reco' : '') }))),
        reco && h('span', { class: 'sr-only' }, 'conseillée pour toi'),
        coach && drafts > 0 && h('span', { class: 'sr-only' }, drafts + ' brouillon(s)'));
    }));
  }
  function skeleton() {
    return h('div', { class: 'skeleton', 'aria-label': 'Chargement' },
      h('div', { class: 'sk', style: 'height:64px' }), h('div', { class: 'sk', style: 'height:150px' }), h('div', { class: 'sk', style: 'height:150px' }));
  }
  function errorBox() {
    return h('div', { class: 'error-box', role: 'alert' }, h('p', null, S.error || 'Erreur de chargement.'),
      h('button', { class: 'btn', type: 'button', onclick: () => loadWeek() }, 'Réessayer'));
  }

  // ----- Bandeau du cycle -----
  function cycleBar(ci) {
    return h('div', { class: 'cycle-bar', 'aria-hidden': 'true' }, HY.blocs.map(b =>
      h('div', { class: 'cycle-grp' }, range(b.debut, b.fin).map(i => h('span', { class: 'cycle-cell' + (i < ci.n ? ' is-done' : '') + (i === ci.n ? ' is-now' : '') })))));
  }
  function cycleCard(ci, coach) {
    if (!ci) return null;
    if (ci.avant) {
      return h('section', { class: 'card cycle' },
        h('p', { class: 'eyebrow' }, HY.titre),
        h('p', { class: 'cycle-phase' }, 'Le prochain cycle de 12 semaines démarre le ' + longDate(ci.debut).toLowerCase() + '.'));
    }
    const b = ci.bloc;
    return h('section', { class: 'card cycle', 'aria-label': 'Cycle HYROX : semaine ' + ci.n + ' sur 12' },
      h('div', { class: 'cycle-top' },
        h('span', { class: 'eyebrow' }, 'Cycle HYROX' + (ci.cycle > 1 ? ' · ' + pad(ci.cycle) : '')),
        h('span', { class: 'cycle-num' }, 'S' + ci.n, h('small', null, ' / 12'))),
      cycleBar(ci),
      h('p', { class: 'cycle-phase' }, h('strong', null, b.phase), ' · ', ci.label),
      h('p', { class: 'cycle-skills' }, h('span', null, 'Skills du bloc'), b.skills),
      ci.cle && h('p', { class: 'cycle-note' }, ci.cle.titre + ' : ' + ci.cle.texte.charAt(0).toLowerCase() + ci.cle.texte.slice(1)),
      !coach && h('button', { class: 'linklike cycle-more', type: 'button', onclick: () => setEcran('guide') }, 'Comprendre le cycle'));
  }

  // ----- Profil adhérent -----
  function profileCard() {
    const niv = NIVEAUX.find(n => n.id === S.niveau);
    const isHy = HY && S.programme === HY.programme;
    const pa = isHy ? planActuel() : null;
    const head = h('button', { class: 'profil-head', type: 'button', 'aria-expanded': String(S.profilOpen), onclick: () => { S.profilOpen = !S.profilOpen; render(); } },
      h('span', { class: 'eyebrow' }, 'Mon profil'),
      h('span', { class: 'profil-sum' },
        niv ? levelPill(niv) : h('span', { class: 'muted' }, 'Tous niveaux'),
        isHy && (pa ? h('span', { class: 'profil-chip' }, pa.profil.nom + ' · ' + (pa.freq === '4' ? '4+' : pa.freq) + '/sem.') : h('span', { class: 'profil-cta' }, 'Personnaliser'))),
      h('span', { class: 'chev' }, icon('chevron')));
    const body = S.profilOpen && h('div', { class: 'profil-body' },
      h('p', { class: 'field-label' }, 'Mon niveau'),
      h('div', { class: 'chips' },
        h('button', { class: 'chip' + (!S.niveau ? ' is-on' : ''), type: 'button', 'aria-pressed': String(!S.niveau), onclick: () => setNiveau('') }, 'Tous'),
        NIVEAUX.map(n => h('button', { class: 'chip chip-lvl' + (S.niveau === n.id ? ' is-on' : ''), style: '--lvl:' + n.couleur, type: 'button', 'aria-pressed': String(S.niveau === n.id), onclick: () => setNiveau(n.id) },
          h('i', { class: 'lvl-dot' }), n.nom, n.sous && h('small', null, n.sous)))),
      isHy && [
        h('p', { class: 'field-label' }, 'Mon profil HYROX'),
        h('div', { class: 'chips' }, HY.profils.map(p => h('button', { class: 'chip' + (S.profil && S.profil.id === p.id ? ' is-on' : ''), type: 'button', 'aria-pressed': String(!!(S.profil && S.profil.id === p.id)), onclick: () => setProfil(p.id) }, p.nom))),
        pa && h('p', { class: 'hint' }, pa.profil.texte),
        h('p', { class: 'field-label' }, 'Séances par semaine'),
        h('div', { class: 'chips' }, ['2', '3', '4'].map(f => h('button', { class: 'chip' + (S.profil && S.profil.freq === f ? ' is-on' : ''), type: 'button', 'aria-pressed': String(!!(S.profil && S.profil.freq === f)), onclick: () => setProfil(S.profil ? S.profil.id : HY.profils[2 % HY.profils.length].id, f) }, f === '4' ? '4 et +' : f)))
      ],
      h('button', { class: 'linklike', type: 'button', onclick: () => setEcran('guide') }, 'Comment choisir ? Voir le guide'));
    return h('section', { class: 'card profil' + (S.profilOpen ? ' is-open' : '') }, head,
      pa && pa.plan && h('p', { class: 'profil-plan' }, icon('star'), h('span', null, h('b', null, 'Conseillé pour toi : '), pa.plan.texte)),
      pa && pa.plan && S.profilOpen && HY.noteProfils && h('p', { class: 'hint' }, HY.noteProfils),
      body);
  }

  // ----- Vue adhérent -----
  function viewClient() {
    return h('div', { class: 'shell' },
      topbar(),
      S.apercu && banner('preview', [h('span', null, 'Aperçu adhérent : tu vois exactement ce que voient tes clients.'), h('button', { class: 'linklike', type: 'button', onclick: togglePreview }, 'Revenir au mode coach')]),
      DEMO && demoBanner(),
      h('main', { class: 'content' }, S.ecran === 'guide' ? viewGuide() : clientProg()));
  }
  function clientProg() {
    const w = week();
    const notes = w && w.notes && w.notes[S.programme];
    return [
      programmeTabs(),
      weekNav(),
      dayStrip(false),
      cycleCard(cycleInfo(S.programme, S.weekStart), false),
      profileCard(),
      h('div', { class: 'viewbar' },
        h('span', { class: 'eyebrow' }, progName(S.programme)),
        h('div', { class: 'seg seg-sm', role: 'group', 'aria-label': 'Affichage' },
          h('button', { type: 'button', 'aria-pressed': String(S.vue === 'jour'), onclick: () => setVue('jour') }, 'Jour'),
          h('button', { type: 'button', 'aria-pressed': String(S.vue === 'semaine'), onclick: () => setVue('semaine') }, 'Semaine'))),
      notes && h('section', { class: 'card notes' },
        h('p', { class: 'eyebrow' }, 'Le mot du coach'),
        h('div', { class: 'notes-body' }, formatContent(notes))),
      S.vue === 'jour' ? dayView() : weekView()
    ];
  }
  function dayView() {
    if (S.loading && !week()) return skeleton();
    if (S.error && !week()) return errorBox();
    const list = sessionsOf(S.programme, S.day, true);
    if (!list.length) {
      const future = S.day >= todayISO();
      return h('div', { class: 'empty' },
        h('div', { class: 'empty-mark', 'aria-hidden': 'true' }),
        h('h3', null, future ? 'Pas encore de séance' : 'Pas de séance ce jour-là'),
        h('p', null, future ? "Le coach ne l'a pas encore publiée. Reviens un peu plus tard !" : 'Jour de repos, ou rien de programmé.'),
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => setVue('semaine') }, 'Voir toute la semaine'));
    }
    return h('div', { class: 'day-sessions' },
      h('p', { class: 'day-title' }, longDate(S.day), list.length > 1 && h('span', null, ' · ' + list.length + ' séances')),
      list.map(s => sessionCard(s, S.day)));
  }
  function sessionCard(s, date) {
    const reco = isReco(s, S.programme);
    const td = typeDesc(s.type);
    const n = (s.sections || []).length;
    return h('article', { class: 'session' + (reco ? ' is-reco' : '') },
      h('header', { class: 'session-head' },
        h('div', { class: 'session-tags' },
          s.type && h('span', { class: 'type-tag' }, s.type),
          s.horaire && h('span', { class: 'time-tag' }, s.horaire),
          reco && h('span', { class: 'reco-tag' }, icon('star'), 'Conseillée pour toi')),
        h('h2', { class: 'session-title' }, s.titre || s.type || 'Séance du jour'),
        h('p', { class: 'session-meta' }, [td ? td.texte : null, n ? n + (n > 1 ? ' blocs' : ' bloc') : null].filter(Boolean).join(' · '))),
      (s.sections || []).map((sec, i) => bloc(sec, i)),
      h('div', { class: 'share' },
        h('button', { class: 'btn btn-primary', type: 'button', onclick: () => shareWhatsApp(s, date) }, icon('chat'), 'Partager sur WhatsApp'),
        h('button', { class: 'btn btn-ghost', type: 'button', title: 'Copier le lien', 'aria-label': 'Copier le lien de la séance', onclick: () => copyText(deepLink(S.programme, date), 'Lien copié ✓') }, icon('link'))));
  }
  function bloc(sec, i) {
    return h('section', { class: 'bloc' },
      h('div', { class: 'bloc-head' },
        h('span', { class: 'bloc-letter', 'aria-hidden': 'true' }, letter(i)),
        h('div', { class: 'bloc-heading' },
          h('span', { class: 'bloc-type' }, blocLabel(sec.type)),
          sec.titre && h('h3', { class: 'bloc-title' }, sec.titre)),
        sec.format && h('span', { class: 'bloc-format' }, sec.format)),
      sec.contenu && h('div', { class: 'bloc-body' }, formatContent(sec.contenu)),
      levelsBlock(sec.niveaux));
  }
  function levelsBlock(niv) {
    const entries = NIVEAUX.filter(n => niv && String(niv[n.id] || '').trim());
    if (!entries.length) return null;
    const mine = S.niveau && entries.find(n => n.id === S.niveau);
    const list = mine ? [mine] : entries;
    return h('div', { class: 'lvls' }, list.map(n => h('div', { class: 'lvl' + (S.niveau === n.id ? ' is-mine' : ''), style: '--lvl:' + n.couleur },
      h('span', { class: 'lvl-tag' }, h('i', { class: 'lvl-dot' }), 'N' + n.num + ' · ' + n.nom),
      h('div', { class: 'lvl-text' }, formatContent(niv[n.id])))));
  }
  function weekView() {
    if (S.loading && !week()) return skeleton();
    if (S.error && !week()) return errorBox();
    const today = todayISO();
    return h('div', { class: 'week-list' }, range(0, 6).map(i => {
      const date = iso(addDays(parseISO(S.weekStart), i));
      const list = sessionsOf(S.programme, date, true);
      return h('button', {
        class: 'week-day' + (date === today ? ' is-today' : '') + (list.length ? '' : ' is-empty'), type: 'button',
        onclick: () => { S.vue = 'jour'; store.set('vue', 'jour'); if (date === S.day) { render(); window.scrollTo({ top: 0, behavior: 'smooth' }); } else goDay(date); }
      },
        h('div', { class: 'wd-date' }, h('span', { class: 'wd-letter' }, DAY_SHORT[i]), h('span', { class: 'wd-num' }, String(parseISO(date).getDate()))),
        list.length ? h('div', { class: 'wd-body' }, list.map(s => h('div', { class: 'wd-session' },
          h('div', { class: 'wd-tags' }, s.type && h('span', { class: 'type-tag' }, s.type), s.horaire && h('span', { class: 'time-tag' }, s.horaire),
            isReco(s, S.programme) && h('span', { class: 'reco-star', title: 'Conseillée pour toi' }, icon('star'))),
          h('div', { class: 'wd-title' }, s.titre || s.type || 'Séance'),
          h('div', { class: 'wd-blocs' }, (s.sections || []).map((sec, j) => letter(j) + ' ' + blocLabel(sec.type) + (sec.format ? ' (' + sec.format + ')' : '')).join(' · ')))))
          : h('div', { class: 'wd-body wd-none' }, 'Repos / pas de séance'));
    }));
  }
  function shareWhatsApp(s, date) {
    const lines = ['🔥 *' + CFG.NOM_STUDIO + ' · ' + progName(S.programme) + '* — ' + shortDate(date)];
    lines.push('*' + [s.type, s.horaire].filter(Boolean).join(' · ') + (s.titre ? (s.type || s.horaire ? ' — ' : '') + s.titre : '') + '*');
    lines.push('');
    (s.sections || []).forEach((sec, i) => lines.push(letter(i) + ' · ' + blocLabel(sec.type) + (sec.titre ? ' – ' + sec.titre : '') + (sec.format ? ' (' + sec.format + ')' : '')));
    lines.push('', '👉 La séance complète : ' + deepLink(S.programme, date));
    window.open('https://wa.me/?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
  }
  async function copyText(text, okMsg) {
    try { await navigator.clipboard.writeText(text); toast(okMsg); }
    catch (e) { window.prompt('Copie ce lien :', text); }
  }

  // ----- Le guide (adhérents) -----
  function gSection(eyebrow, title, children, cls) {
    return h('section', { class: 'g-section' + (cls ? ' ' + cls : '') },
      eyebrow && h('p', { class: 'eyebrow' }, eyebrow),
      title && h('h2', { class: 'g-title' }, title), children);
  }
  function viewGuide() {
    const ci = HY ? cycleInfo(HY.programme, mondayISO(todayISO())) : null;
    return h('div', { class: 'guide' },
      h('button', { class: 'linklike g-back', type: 'button', onclick: () => setEcran('prog') }, '← Retour à la programmation'),
      h('section', { class: 'g-hero' },
        wordmark('lg'),
        MQ.accroche && h('p', { class: 'g-tagline' }, h('span', null, MQ.accroche), h('em', null, MQ.accrocheRouge)),
        (MQ.texte || []).map(t => h('p', { class: 'g-lead' }, t)),
        MQ.devise && h('p', { class: 'g-devise' }, MQ.devise.map(d => h('span', null, d)))),
      gSection('The Club Guide', null, [
        h('p', { class: 'g-serif' }, C.niveauxTitre || ''),
        h('div', { class: 'g-levels' }, NIVEAUX.map(n => h('article', { class: 'g-level' + (S.niveau === n.id ? ' is-mine' : ''), style: '--lvl:' + n.couleur },
          h('p', { class: 'g-level-num' }, 'Level ' + pad(n.num) + (n.sous ? ' · ' + n.sous : '')),
          h('h3', null, n.nom),
          h('p', null, n.texte),
          h('button', { class: 'chip chip-lvl' + (S.niveau === n.id ? ' is-on' : ''), style: '--lvl:' + n.couleur, type: 'button', onclick: () => { setNiveau(S.niveau === n.id ? '' : n.id); toast(S.niveau ? 'Niveau enregistré : ' + n.nom : 'Tous les niveaux affichés'); } },
            h('i', { class: 'lvl-dot' }), S.niveau === n.id ? 'Mon niveau ✓' : "C'est mon niveau")))),
        h('h3', { class: 'g-sub' }, 'Comment ça fonctionne ?'),
        (C.niveauxTexte || []).map(t => h('p', { class: 'g-text' }, t))
      ]),
      HY && guideHyrox(ci));
  }
  function guideHyrox(ci) {
    const pa = planActuel();
    return [
      gSection(HY.sousTitre, HY.titre, [
        h('p', { class: 'g-text' }, HY.intro),
        ci && !ci.avant && h('div', { class: 'g-now' }, h('span', { class: 'eyebrow' }, 'Cette semaine au studio'),
          h('p', null, h('b', null, 'S' + ci.n + ' / 12 · ' + ci.bloc.phase + ' · ' + ci.label), ' — Skills : ' + ci.bloc.skills), cycleBar(ci)),
        h('h3', { class: 'g-sub' }, 'Ce que vous allez développer'),
        h('div', { class: 'g-grid' }, HY.axes.map(a => h('div', { class: 'g-tile' }, h('b', null, a.nom), h('span', null, a.texte))))
      ]),
      gSection('03', 'Les 5 types de séances', h('dl', { class: 'g-list' }, HY.typesSeance.map(t => [h('dt', null, t.nom), h('dd', null, t.texte)]))),
      gSection('01 · 02', 'Les 3 profils & tes séances', [
        h('p', { class: 'g-text' }, 'Choisis ton profil : les séances conseillées sont mises en avant dans la programmation.'),
        h('div', { class: 'g-profiles' }, HY.profils.map(p => {
          const mine = S.profil && S.profil.id === p.id;
          return h('article', { class: 'g-profile' + (mine ? ' is-mine' : '') },
            h('h3', null, p.nom), h('p', { class: 'muted' }, p.texte),
            h('dl', { class: 'g-plan' }, ['2', '3', '4'].map(f => [h('dt', null, f === '4' ? '4 séances et +' : f + ' séances / sem.'), h('dd', { class: mine && S.profil.freq === f ? 'is-mine' : null }, p.plans[f].texte)])),
            h('button', { class: 'btn btn-sm ' + (mine ? 'btn-primary' : 'btn-ghost'), type: 'button', onclick: () => { setProfil(p.id); toast('Profil ' + p.nom + ' enregistré'); } }, mine ? 'Mon profil ✓' : "C'est moi"));
        })),
        HY.noteProfils && h('p', { class: 'hint' }, HY.noteProfils),
        pa && pa.plan && h('p', { class: 'profil-plan' }, icon('star'), h('span', null, h('b', null, 'Ton plan : '), pa.plan.texte))
      ]),
      gSection('04 · 05', 'Les 12 semaines', [
        h('div', { class: 'g-blocs' }, HY.blocs.map(b => h('article', { class: 'g-bloc' + (ci && !ci.avant && ci.bloc === b ? ' is-now' : '') },
          h('p', { class: 'g-level-num' }, 'S' + b.debut + '–' + b.fin), h('h3', null, b.phase), h('p', { class: 'g-serif-sm' }, b.objectif),
          h('p', null, h('b', null, b.skills)), h('p', { class: 'muted' }, b.skillsTexte)))),
        h('h3', { class: 'g-sub' }, 'Progression sur 4 semaines'),
        h('ol', { class: 'g-steps' }, HY.semainesBloc.map((s, i) => h('li', null, h('b', null, 'S' + (i + 1)), s))),
        h('h3', { class: 'g-sub' }, 'Comment fonctionnent les 12 semaines'),
        h('dl', { class: 'g-list' }, HY.periodes.map(p => [h('dt', null, p[0] + ' · ' + p[1]), h('dd', null, p[2])])),
        h('h3', { class: 'g-sub' }, 'Rejoindre le cycle à n’importe quel moment'), h('p', { class: 'g-text' }, HY.rejoindre),
        h('h3', { class: 'g-sub' }, 'Le cycle suivant'), h('p', { class: 'g-text' }, HY.cycleSuivant)
      ]),
      gSection('Conseils', 'Quelle priorité pour moi ?', [
        h('ul', { class: 'g-bullets' }, HY.priorites.map(p => h('li', null, p))),
        h('h3', { class: 'g-sub' }, 'Règles simples'), h('p', { class: 'g-text' }, HY.regles)
      ]),
      gSection('Suivi', 'Mesurer sa progression', [
        h('p', { class: 'g-text' }, HY.mesureIntro),
        h('dl', { class: 'g-list' }, HY.mesure.map(m => [h('dt', null, m[0]), h('dd', null, m[1])])),
        h('div', { class: 'g-quote' }, h('p', { class: 'eyebrow' }, 'Le bon objectif'), h('p', { class: 'g-serif' }, HY.bonObjectif))
      ])
    ];
  }

  // ----- Vue coach -----
  function viewCoach() {
    return h('div', { class: 'shell' },
      topbar(),
      DEMO && demoBanner(),
      S.pinsParDefaut && banner('warn', [h('span', null, 'Tu utilises encore les codes PIN par défaut.'), h('button', { class: 'linklike', type: 'button', onclick: () => openSettings() }, 'Les changer maintenant')]),
      h('main', { class: 'content' + (S.onglet === 'prog' ? ' has-savebar' : '') },
        h('div', { class: 'tabs', role: 'group', 'aria-label': 'Espace coach' },
          h('button', { type: 'button', 'aria-pressed': String(S.onglet === 'prog'), onclick: () => { S.onglet = 'prog'; render(); } }, 'Programmer'),
          CO && h('button', { type: 'button', 'aria-pressed': String(S.onglet === 'methode'), onclick: () => { if (S.onglet === 'prog' && !confirmLeave()) return; S.onglet = 'methode'; render(); window.scrollTo({ top: 0 }); } }, 'Méthode'),
          h('button', { type: 'button', 'aria-pressed': String(S.onglet === 'reglages'), onclick: () => openSettings() }, 'Réglages')),
        S.onglet === 'prog' ? [programmeTabs(true), weekNav(), coachFrame(), notesEditor(), dayStrip(true), editor()]
          : S.onglet === 'methode' ? viewMethode() : settingsView()),
      S.onglet === 'prog' && savebar());
  }
  function coachFrame() {
    const ci = cycleInfo(S.programme, S.weekStart);
    if (!ci) {
      if (HY && S.programme === HY.programme) {
        return h('p', { class: 'hint hint-box' }, 'Indique le début du cycle de 12 semaines dans Réglages pour afficher la phase et les repères de chaque semaine. ',
          h('button', { class: 'linklike', type: 'button', onclick: () => openSettings() }, 'Régler le cycle'));
      }
      return null;
    }
    if (ci.avant) return cycleCard(ci, true);
    const b = ci.bloc;
    if (!b.coach) return cycleCard(ci, true); // guide coach pas encore chargé
    const repere = ci.cle && ci.cle.coach ? ci.cle.coach : b.coach;
    const objectif = repere.objectif;
    const vigilance = repere.vigilance;
    return h('details', { class: 'card frame' },
      h('summary', null,
        h('span', { class: 'frame-sum' }, h('span', { class: 'eyebrow' }, 'Cadre de la semaine'),
          h('span', { class: 'frame-line' }, h('b', null, 'S' + ci.n + '/12 · ' + b.phase + ' · ' + ci.label), ' — ' + b.skills)),
        h('span', { class: 'chev' }, icon('chevron'))),
      h('div', { class: 'frame-body' },
        cycleBar(ci),
        h('dl', { class: 'g-list' },
          h('dt', null, 'Objectif collectif'), h('dd', null, objectif),
          h('dt', null, 'Point de vigilance'), h('dd', null, vigilance),
          ci.cle && [h('dt', null, 'Bilan ' + 'S' + ci.n), h('dd', null, ci.cle.bilan)],
          h('dt', null, 'Skills du bloc'), h('dd', null, b.skills + ' — ' + b.skillsTexte)),
        b.domaines && h('p', { class: 'field-label' }, 'Objectifs par domaine · ' + b.phase),
        b.domaines && h('dl', { class: 'g-list' }, Object.keys(b.domaines).map(k => [h('dt', null, k), h('dd', null, b.domaines[k])]))));
  }

  function emptyCoach() { return { objectif: '', qualite: '', intensite: '', securite: '', indicateur: '' }; }
  const hasText = o => !!o && Object.keys(o).some(k => String(o[k] || '').trim());
  function emptyDraft() { return { id: null, cree: '', type: '', horaire: '', titre: '', publie: true, coach: emptyCoach(), coachOpen: false, sections: [] }; }
  function fromSession(s) {
    return {
      id: s.id, cree: s.cree || '', type: s.type || '', horaire: s.horaire || '', titre: s.titre || '', publie: s.publie !== false,
      coach: Object.assign(emptyCoach(), s.coach || {}), coachOpen: hasText(s.coach),
      sections: (s.sections || []).map(x => ({ uid: uid(), type: x.type || 'libre', titre: x.titre || '', format: x.format || '', contenu: x.contenu || '',
        niveaux: Object.assign({ n1: '', n2: '', n3: '' }, x.niveaux || {}), showNiv: hasText(x.niveaux) }))
    };
  }
  function ensureDraft() {
    const list = sessionsOf(S.programme, S.day, false);
    if (S.sel !== 'new' && (!S.sel || !list.some(s => s.id === S.sel))) S.sel = list.length ? list[0].id : 'new';
    const key = S.programme + '|' + S.day + '|' + S.sel;
    if (S.draftKey === key && S.draft) return;
    const s = S.sel !== 'new' ? list.find(x => x.id === S.sel) : null;
    S.draft = s ? fromSession(s) : emptyDraft();
    S.draftKey = key; S.dirty = false;
  }
  function markDirty() { S.dirty = true; refreshSavebar(); }
  function refreshSavebar() { const old = document.getElementById('savebar'); if (old) old.replaceWith(savebar()); }
  function selectSession(id) {
    if (id === S.sel) return;
    if (!confirmLeave()) return;
    S.sel = id; S.draftKey = null; render();
  }

  function notesEditor() {
    const key = S.programme + '|' + S.weekStart;
    const saved = (week() && week().notes && week().notes[S.programme]) || '';
    if (S.notesKey !== key) { S.notesKey = key; S.notesDraft = saved; S.notesDirty = false; }
    const btn = h('button', { class: 'btn btn-sm', type: 'button', disabled: !S.notesDirty || S.notesSaving, onclick: saveNotes }, S.notesSaving ? 'Enregistrement…' : 'Enregistrer le mot');
    const ta = h('textarea', {
      'data-fid': 'notes', rows: 3, maxlength: 2000, 'aria-label': 'Mot du coach de la semaine',
      placeholder: 'Objectifs de la semaine, consignes, infos du studio…', value: S.notesDraft,
      oninput: e => { S.notesDraft = e.target.value; S.notesDirty = S.notesDraft !== saved; btn.disabled = !S.notesDirty; autoGrow(e.target); }
    });
    const d = h('details', { class: 'card notes-editor', open: S.notesOpen == null ? !!saved : S.notesOpen },
      h('summary', null,
        h('span', { class: 'sum-left' }, icon('note'), 'Mot du coach · ' + progName(S.programme)),
        h('span', { class: 'sum-right' }, saved ? h('span', { class: 'pill' }, 'Publié') : h('span', { class: 'pill pill-muted' }, 'Optionnel'), h('span', { class: 'chev' }, icon('chevron')))),
      h('div', { class: 'details-body' }, ta, h('div', { class: 'row-end' }, btn)));
    d.addEventListener('toggle', () => { S.notesOpen = d.open; if (d.open) autoGrow(ta); });
    return d;
  }
  async function saveNotes() {
    if (S.notesSaving) return;
    S.notesSaving = true; render();
    const texte = String(S.notesDraft || '').trim();
    try {
      await API.call('enregistrerNotes', { pin: S.pin, programme: S.programme, semaine: S.weekStart, texte: texte });
      const w = week();
      if (w) { w.notes = w.notes || {}; if (texte) w.notes[S.programme] = texte; else delete w.notes[S.programme]; store.set(cacheKey(S.weekStart), w); }
      S.notesDirty = false; S.notesKey = null;
      toast(texte ? 'Mot du coach publié ✓' : 'Mot du coach retiré');
    } catch (e) { handleError(e); }
    finally { S.notesSaving = false; render(); }
  }

  function sessionPills() {
    const list = sessionsOf(S.programme, S.day, false);
    return h('div', { class: 'pills', role: 'group', 'aria-label': 'Séances du jour' },
      list.map(s => h('button', { class: 'pill-btn' + (S.sel === s.id ? ' is-on' : '') + (s.publie === false ? ' is-draft' : ''), type: 'button', 'aria-pressed': String(S.sel === s.id), onclick: () => selectSession(s.id) },
        h('b', null, s.type || s.titre || 'Séance'), s.horaire && h('span', null, s.horaire), s.publie === false && h('em', null, 'brouillon'))),
      h('button', { class: 'pill-btn pill-add' + (S.sel === 'new' ? ' is-on' : ''), type: 'button', onclick: () => selectSession('new') }, icon('plus'), list.length ? 'Ajouter une séance' : 'Nouvelle séance'));
  }
  function editor() {
    if (S.loading && !week()) return skeleton();
    if (S.error && !week()) return errorBox();
    ensureDraft();
    const d = S.draft;
    const exists = S.sel !== 'new';
    const types = prog(S.programme).types;
    const last = d.sections.length - 1;
    return h('section', { class: 'card editor' },
      h('div', null,
        h('p', { class: 'eyebrow' }, progName(S.programme)),
        h('h2', { class: 'editor-date' }, longDate(S.day))),
      sessionPills(),
      h('div', { class: 'editor-grid' },
        types.length > 0 && h('label', { class: 'field' }, h('span', null, 'Type de séance'),
          h('select', { 'data-fid': 'stype', value: d.type, onchange: e => { d.type = e.target.value; markDirty(); } },
            h('option', { value: '' }, '—'), types.map(t => h('option', { value: t }, t)),
            d.type && types.indexOf(d.type) < 0 && h('option', { value: d.type }, d.type))),
        h('label', { class: 'field' }, h('span', null, 'Horaire'),
          h('input', { 'data-fid': 'horaire', type: 'text', maxlength: 20, placeholder: 'ex. 7h00', value: d.horaire, oninput: e => { d.horaire = e.target.value; markDirty(); } }))),
      h('label', { class: 'field' }, h('span', null, 'Titre de la séance'),
        h('input', { 'data-fid': 'titre', type: 'text', maxlength: 120, placeholder: 'ex. Force & grip, Simulation…', value: d.titre, oninput: e => { d.titre = e.target.value; markDirty(); } })),
      h('label', { class: 'switch', title: 'Si désactivé, la séance reste en brouillon : seuls les coachs la voient.' },
        h('input', { type: 'checkbox', checked: d.publie, onchange: e => { d.publie = e.target.checked; markDirty(); render(); } }),
        h('span', { class: 'switch-track', 'aria-hidden': 'true' }),
        h('span', null, d.publie ? 'Visible par les adhérents' : 'Brouillon (coachs seulement)')),
      d.sections.length ? h('div', { class: 'sections-edit' }, d.sections.map((sec, i) => sectionEditor(sec, i, last)))
        : h('p', { class: 'muted empty-sections' }, 'Ajoute un premier bloc pour construire la séance.'),
      h('div', null,
        h('p', { class: 'field-label' }, 'Ajouter un bloc'),
        h('div', { class: 'chips' }, BLOCS.map(t => h('button', { class: 'chip', type: 'button', onclick: () => addSection(t.id) }, icon('plus'), t.label)))),
      coachSheet(d),
      h('div', { class: 'editor-foot' },
        h('button', { class: 'btn btn-ghost btn-sm', type: 'button', disabled: !exists, title: exists ? '' : "Enregistre d'abord la séance", onclick: openDuplicate }, icon('copy'), 'Dupliquer'),
        h('button', { class: 'btn btn-danger btn-sm', type: 'button', disabled: !exists, onclick: deleteSession }, icon('trash'), 'Supprimer')));
  }
  function coachSheet(d) {
    const det = h('details', { class: 'coach-sheet', open: d.coachOpen },
      h('summary', null, h('span', { class: 'sum-left' }, icon('clip'), 'Fiche coach'), h('span', { class: 'sum-right' }, h('span', { class: 'pill pill-muted' }, 'Invisible pour les adhérents'), h('span', { class: 'chev' }, icon('chevron')))),
      h('div', { class: 'details-body' },
        COACH_FIELDS.map(f => h('label', { class: 'field' }, h('span', null, f[1]),
          h('input', { 'data-fid': 'coach-' + f[0], type: 'text', maxlength: 200, value: d.coach[f[0]], oninput: e => { d.coach[f[0]] = e.target.value; markDirty(); } })))));
    det.addEventListener('toggle', () => { d.coachOpen = det.open; });
    return det;
  }
  function sectionEditor(sec, i, last) {
    const fid = k => k + '-' + sec.uid;
    const lv = h('div', { class: 'lvl-edit' }, NIVEAUX.map(n => h('label', { class: 'lvl-field', style: '--lvl:' + n.couleur },
      h('span', null, h('i', { class: 'lvl-dot' }), 'N' + n.num + ' · ' + n.nom),
      h('textarea', { 'data-fid': fid(n.id), rows: 1, maxlength: 1000, placeholder: 'Charge, volume, variante…', value: sec.niveaux[n.id] || '', oninput: e => { sec.niveaux[n.id] = e.target.value; autoGrow(e.target); markDirty(); } }))));
    return h('div', { class: 'sec-edit' },
      h('div', { class: 'sec-edit-head' },
        h('span', { class: 'bloc-letter', 'aria-hidden': 'true' }, letter(i)),
        h('select', { class: 'input', 'data-fid': fid('type'), 'aria-label': 'Type du bloc ' + letter(i), value: sec.type, onchange: e => { sec.type = e.target.value; markDirty(); } },
          BLOCS.map(t => h('option', { value: t.id }, t.label))),
        h('div', { class: 'sec-tools' },
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Monter le bloc', title: 'Monter', disabled: i === 0, onclick: () => moveSection(i, -1) }, icon('up')),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Descendre le bloc', title: 'Descendre', disabled: i === last, onclick: () => moveSection(i, 1) }, icon('down')),
          h('button', { class: 'icon-btn is-danger', type: 'button', 'aria-label': 'Supprimer le bloc', title: 'Supprimer le bloc', onclick: () => removeSection(i) }, icon('trash')))),
      h('div', { class: 'sec-edit-row' },
        h('input', { class: 'input', 'data-fid': fid('titre'), type: 'text', maxlength: 120, 'aria-label': 'Titre du bloc', placeholder: 'Titre (optionnel) ex. Deadlift', value: sec.titre, oninput: e => { sec.titre = e.target.value; markDirty(); } }),
        h('input', { class: 'input', 'data-fid': fid('format'), type: 'text', maxlength: 60, 'aria-label': 'Format du bloc', placeholder: "Format ex. AMRAP 20', 5 x 5", value: sec.format, oninput: e => { sec.format = e.target.value; markDirty(); } })),
      h('textarea', { 'data-fid': fid('contenu'), rows: 3, maxlength: 4000, 'aria-label': 'Contenu du bloc', placeholder: 'Une ligne par exercice. Commence une ligne par « - » pour faire une liste.', value: sec.contenu, oninput: e => { sec.contenu = e.target.value; autoGrow(e.target); markDirty(); } }),
      sec.showNiv ? lv : h('button', { class: 'linklike lvl-toggle', type: 'button', onclick: () => { sec.showNiv = true; render(); const el = document.querySelector('[data-fid="' + fid('n1') + '"]'); if (el) el.focus(); } },
        h('span', { class: 'lvl-dots' }, NIVEAUX.map(n => h('i', { class: 'lvl-dot', style: '--lvl:' + n.couleur }))), 'Adapter par niveau'));
  }
  function addSection(type) {
    const sec = { uid: uid(), type: type, titre: '', format: '', contenu: '', niveaux: { n1: '', n2: '', n3: '' }, showNiv: false };
    S.draft.sections.push(sec); markDirty(); render();
    const el = document.querySelector('[data-fid="contenu-' + sec.uid + '"]');
    if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }
  function moveSection(i, dir) {
    const arr = S.draft.sections, j = i + dir;
    if (j < 0 || j >= arr.length) return;
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    markDirty(); render();
  }
  function removeSection(i) {
    const sec = S.draft.sections[i];
    if ((sec.contenu || sec.titre || sec.format || hasText(sec.niveaux)) && !window.confirm('Supprimer le bloc ' + letter(i) + ' (' + blocLabel(sec.type) + ') ?')) return;
    S.draft.sections.splice(i, 1); markDirty(); render();
  }

  function savebar() {
    const exists = S.sel && S.sel !== 'new';
    let status;
    if (S.saving) status = 'Enregistrement…';
    else if (S.dirty) status = 'Modifications non enregistrées';
    else status = exists ? (S.draft && !S.draft.publie ? 'Brouillon enregistré (invisible pour les adhérents)' : 'Séance en ligne') : 'Nouvelle séance';
    return h('div', { id: 'savebar', class: 'savebar' + (S.dirty ? ' is-dirty' : '') },
      h('div', { class: 'savebar-inner' },
        h('div', { class: 'save-status' }, h('span', { class: 'dot', style: !S.dirty && !exists ? 'background:var(--faint)' : null }), h('span', null, status)),
        h('button', { class: 'btn btn-primary', type: 'button', disabled: !S.dirty || S.saving, onclick: saveDraft }, S.saving ? 'Enregistrement…' : 'Enregistrer')));
  }
  async function saveDraft() {
    if (S.saving || !S.draft) return;
    const d = S.draft;
    const sections = d.sections.map(x => {
      const niv = {};
      NIVEAUX.forEach(n => { const v = String(x.niveaux[n.id] || '').replace(/\s+$/, ''); if (v.trim()) niv[n.id] = v; });
      const out = { type: x.type, titre: x.titre.trim(), format: x.format.trim(), contenu: x.contenu.replace(/\s+$/, '') };
      if (Object.keys(niv).length) out.niveaux = niv;
      return out;
    }).filter(x => x.titre || x.format || x.contenu.trim() || x.niveaux);
    const coach = {};
    COACH_FIELDS.forEach(f => { const v = String(d.coach[f[0]] || '').trim(); if (v) coach[f[0]] = v; });
    const empty = !d.titre.trim() && !sections.length;
    if (empty && !d.id) { toast('Ajoute au moins un titre ou un bloc.', 'error'); return; }
    if (empty && !window.confirm('La séance est vide : la supprimer ?')) return;
    const id = d.id || uid();
    const seance = empty ? null : { type: d.type, horaire: d.horaire.trim(), titre: d.titre.trim(), publie: d.publie, cree: d.cree || new Date().toISOString(), sections: sections, coach: Object.keys(coach).length ? coach : undefined };
    S.saving = true; refreshSavebar();
    try {
      await API.call('enregistrerSeance', { pin: S.pin, programme: S.programme, date: S.day, id: id, seance: seance });
      const w = week() || (S.weeks[S.weekStart] = { seances: {}, notes: {}, cycles: {} });
      const byProg = w.seances[S.programme] = w.seances[S.programme] || {};
      const list = (byProg[S.day] || []).filter(s => s.id !== id);
      if (seance) list.push(Object.assign({ id: id, maj: new Date().toISOString() }, JSON.parse(JSON.stringify(seance))));
      byProg[S.day] = list;
      store.set(cacheKey(S.weekStart), w);
      S.dirty = false; S.draftKey = null; S.sel = seance ? id : null;
      toast(seance ? (seance.publie ? 'Séance publiée ✓' : 'Brouillon enregistré ✓') : 'Séance supprimée');
    } catch (e) { handleError(e); }
    finally { S.saving = false; render(); }
  }
  async function deleteSession() {
    const d = S.draft;
    if (!d || !d.id) return;
    if (!window.confirm('Supprimer la séance « ' + (d.titre || d.type || 'sans titre') + ' » du ' + longDate(S.day).toLowerCase() + ' ? Cette action est définitive.')) return;
    S.saving = true; refreshSavebar();
    try {
      await API.call('enregistrerSeance', { pin: S.pin, programme: S.programme, date: S.day, id: d.id, seance: null });
      const w = week();
      if (w && w.seances[S.programme] && w.seances[S.programme][S.day]) {
        w.seances[S.programme][S.day] = w.seances[S.programme][S.day].filter(s => s.id !== d.id);
        store.set(cacheKey(S.weekStart), w);
      }
      S.dirty = false; S.draftKey = null; S.sel = null;
      toast('Séance supprimée');
    } catch (e) { handleError(e); }
    finally { S.saving = false; render(); }
  }
  function openDuplicate() {
    const d = S.draft;
    if (!d || !d.id) return;
    if (S.dirty && !window.confirm('La copie utilisera la version enregistrée, pas tes modifications en cours. Continuer ?')) return;
    const dateInput = h('input', { type: 'date', value: iso(addDays(parseISO(S.day), 7)), required: true });
    const progSelect = h('select', null, PROGS.map(p => h('option', { value: p.id }, p.nom)));
    const err = h('p', { class: 'login-error', role: 'alert' });
    const dlg = h('dialog', { class: 'modal' });
    const close = () => { dlg.close(); dlg.remove(); };
    const okBtn = h('button', { class: 'btn btn-primary', type: 'button' }, 'Dupliquer');
    okBtn.addEventListener('click', async () => {
      const versDate = dateInput.value, versProgramme = progSelect.value;
      if (!isISO(versDate)) { err.textContent = 'Choisis une date.'; return; }
      okBtn.disabled = true; okBtn.textContent = 'Copie…'; err.textContent = '';
      try {
        await API.call('dupliquer', { pin: S.pin, programme: S.programme, date: S.day, id: d.id, versProgramme: versProgramme, versDate: versDate });
        const ws = mondayISO(versDate);
        delete S.weeks[ws]; store.del(cacheKey(ws));
        close();
        toast('Copiée vers ' + progName(versProgramme) + ' · ' + shortDate(versDate) + ' ✓');
        if (ws === S.weekStart) loadWeek();
      } catch (e) {
        okBtn.disabled = false; okBtn.textContent = 'Dupliquer';
        if (e.code === 'auth') { close(); return handleError(e); }
        err.textContent = e.message;
      }
    });
    dlg.append(h('div', { class: 'modal-body' },
      h('h2', null, 'Dupliquer la séance'),
      h('p', { class: 'muted' }, '« ' + (d.titre || d.type || 'Séance') + ' » du ' + longDate(S.day).toLowerCase() + ' vers :'),
      h('label', { class: 'field' }, h('span', null, 'Date'), dateInput),
      h('label', { class: 'field' }, h('span', null, 'Programme'), progSelect),
      err,
      h('div', { class: 'modal-actions' }, h('button', { class: 'btn btn-ghost', type: 'button', onclick: close }, 'Annuler'), okBtn)));
    dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
    document.body.appendChild(dlg);
    progSelect.value = S.programme;
    dlg.showModal();
  }

  // ----- Méthode (guide coachs) -----
  function viewMethode() {
    const ci = HY ? cycleInfo(HY.programme, S.weekStart) : null;
    const lvl = id => NIVEAUX.find(n => n.id === id);
    return h('div', { class: 'guide' },
      h('section', { class: 'g-hero g-hero-sm' },
        h('p', { class: 'eyebrow' }, 'Guide coachs · Référentiel de programmation'),
        h('h2', { class: 'g-title' }, HY ? HY.titre : 'Méthode'),
        h('p', { class: 'g-serif' }, CO.engagement)),
      ci && !ci.avant && h('div', { class: 'g-now' }, h('span', { class: 'eyebrow' }, 'Semaine affichée'),
        h('p', null, h('b', null, 'S' + ci.n + ' / 12 · ' + ci.bloc.phase + ' · ' + ci.label), ' — ' + (ci.cle ? ci.cle.coach.objectif : ci.bloc.coach.objectif)), cycleBar(ci)),
      gSection('01', 'Notre méthode', [
        h('p', { class: 'g-text' }, CO.methodeIntro),
        h('div', { class: 'g-two' },
          h('div', null, h('h3', { class: 'g-sub' }, 'Ce qui est fixé'), h('ul', { class: 'g-bullets' }, CO.fixe.map(t => h('li', null, t)))),
          h('div', null, h('h3', { class: 'g-sub' }, 'Ce qui reste libre'), h('ul', { class: 'g-bullets' }, CO.libre.map(t => h('li', null, t))))),
        h('h3', { class: 'g-sub' }, 'Règle de fonctionnement'), h('p', { class: 'g-text' }, CO.regle)
      ]),
      HY && gSection('02', 'Architecture des 12 semaines', [
        h('div', { class: 'g-phases' }, phasesRows().map(r => h('article', { class: 'g-phase' + (ci && !ci.avant && r.semaines.indexOf(ci.n) >= 0 ? ' is-now' : '') },
          h('div', { class: 'g-phase-head' }, h('b', null, r.phase), h('span', null, r.label)),
          h('p', null, r.objectif), h('p', { class: 'muted' }, '⚠ ' + r.vigilance)))),
        h('p', { class: 'hint' }, CO.architectureNote),
        h('h3', { class: 'g-sub' }, 'Logique de renouvellement'), h('p', { class: 'g-text' }, CO.renouvellement)
      ]),
      HY && gSection('03', 'Objectifs par domaine', [
        HY.axes.map(a => h('div', { class: 'g-domain' }, h('h3', { class: 'g-sub' }, a.nom),
          h('dl', { class: 'g-list' }, HY.blocs.map(b => [h('dt', null, b.phase + ' · S' + b.debut + '–' + b.fin), h('dd', null, b.domaines[a.nom] || '—')])))),
        h('h3', { class: 'g-sub' }, 'Repères communs'), h('ul', { class: 'g-bullets' }, CO.reperes.map(t => h('li', null, t)))
      ]),
      gSection('04', 'Accueillir tous les niveaux', [
        h('div', { class: 'g-levels' }, NIVEAUX.map(n => {
          const c = CO.niveaux[n.id] || {};
          return h('article', { class: 'g-level', style: '--lvl:' + n.couleur },
            h('p', { class: 'g-level-num' }, 'N' + n.num + ' · ' + (c.profil || n.sous)), h('h3', null, n.nom),
            h('p', null, h('b', null, 'Objectif : '), c.objectif || ''), h('p', { class: 'muted' }, c.adaptations || ''));
        })),
        h('h3', { class: 'g-sub' }, 'Entrée en cours de cycle'), h('p', { class: 'g-text' }, CO.entree),
        h('h3', { class: 'g-sub' }, 'Avant une séance spécifique'), h('ul', { class: 'g-bullets' }, CO.avantSpecifique.map(t => h('li', null, t))),
        h('h3', { class: 'g-sub' }, 'Sécurité'), h('p', { class: 'g-text' }, CO.securite)
      ]),
      gSection('05', 'Validation des programmations', [
        h('p', { class: 'g-text' }, CO.validationIntro),
        h('dl', { class: 'g-list' }, CO.validation.map(v => [h('dt', null, v[0]), h('dd', null, v[1])])),
        h('h3', { class: 'g-sub' }, 'Circuit de validation'),
        h('dl', { class: 'g-list' }, CO.circuit.map(v => [h('dt', null, v[0]), h('dd', null, v[1])])),
        h('p', { class: 'hint' }, 'La trame à compléter est intégrée à chaque séance : ouvre « Fiche coach » dans l’éditeur, et utilise « Adapter par niveau » sur chaque bloc.')
      ]),
      gSection('06', 'Suivi et bilan du cycle', [
        h('p', { class: 'g-text' }, CO.suiviIntro),
        h('dl', { class: 'g-list' }, CO.suivi.map(v => [h('dt', null, v[0]), h('dd', null, v[1])])),
        h('h3', { class: 'g-sub' }, 'Indicateurs possibles'),
        h('dl', { class: 'g-list' }, CO.indicateurs.map(v => [h('dt', null, v[0]), h('dd', null, v[1])])),
        h('h3', { class: 'g-sub' }, 'Réunion de fin de cycle'), h('p', { class: 'g-text' }, CO.reunion),
        h('div', { class: 'g-quote' }, h('p', { class: 'eyebrow' }, 'Notre engagement'), h('p', { class: 'g-serif' }, CO.engagement))
      ]));
    function phasesRows() {
      const rows = [];
      HY.blocs.forEach(b => {
        rows.push({ phase: b.phase, label: 'S' + b.debut + '–' + (b.fin - 1), semaines: range(b.debut, b.fin - 1), objectif: b.coach.objectif, vigilance: b.coach.vigilance });
        const k = HY.semainesCles[String(b.fin)];
        if (k) rows.push({ phase: b.fin === 12 ? 'Review' : 'Consolidate', label: 'S' + b.fin, semaines: [b.fin], objectif: k.coach.objectif, vigilance: k.coach.vigilance });
      });
      return rows;
    }
    // (lvl gardé pour d'éventuelles évolutions)
    void lvl;
  }

  // ----- Réglages -----
  function openSettings() {
    if (S.onglet === 'prog' && !confirmLeave()) return;
    S.onglet = 'reglages'; render(); window.scrollTo({ top: 0 });
    API.call('reglages', { pin: S.pin }).then(r => {
      S.reglages = { pinAdherents: r.pinAdherents, cycles: r.cycles || {} };
      if (S.onglet === 'reglages') render();
    }).catch(handleError);
  }
  function pinField(key, label) {
    return h('label', { class: 'field' }, h('span', null, label),
      h('input', { 'data-fid': 'pin-' + key, type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: 8, pattern: '[0-9]*', placeholder: '4 à 8 chiffres', value: S.pinInputs[key],
        oninput: e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 8); S.pinInputs[key] = e.target.value; } }));
  }
  function settingsView() {
    const a1 = pinField('a', 'Nouveau code adhérents');
    const c1 = pinField('c', 'Nouveau code coach');
    const c2 = pinField('c2', 'Confirme le code coach');
    const inputOf = l => l.querySelector('input');
    const link = baseUrl();
    const cyc = HY && S.reglages && S.reglages.cycles ? S.reglages.cycles[HY.programme] : null;
    const thisMonday = mondayISO(todayISO());
    return h('div', { class: 'settings' },
      HY && h('section', { class: 'card' },
        h('h2', null, 'Cycle HYROX'),
        h('p', null, 'Le lundi de la semaine 1. Le site calcule ensuite la phase de chaque semaine (Build, Develop, Specific) et les skills du bloc. Après la semaine 12, un nouveau cycle repart automatiquement.'),
        h('div', { class: 'kv' }, h('span', null, 'Semaine 1 actuelle'), h('b', null, !S.reglages ? '…' : cyc ? longDate(cyc) : 'Non réglé')),
        h('div', { class: 'settings-form' },
          h('label', { class: 'field' }, h('span', null, 'Nouveau début (n’importe quel jour de la semaine 1)'),
            h('input', { 'data-fid': 'cycle', type: 'date', value: S.cycleInput || cyc || thisMonday, oninput: e => { S.cycleInput = e.target.value; } })),
          h('button', { class: 'btn btn-primary', type: 'button', onclick: () => saveCycle(S.cycleInput || cyc || thisMonday) }, 'Enregistrer')),
        h('div', { class: 'row-end', style: 'margin-top:10px' },
          h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { if (window.confirm('Démarrer un nouveau cycle : cette semaine devient la semaine 1 ?')) saveCycle(thisMonday); } }, 'Cette semaine = semaine 1'))),
      h('section', { class: 'card' },
        h('h2', null, 'Code adhérents'),
        h('p', null, "C'est le code que tu donnes à tes clients. Si tu le changes, tous les adhérents devront entrer le nouveau code (pratique quand l'ancien a trop circulé)."),
        h('div', { class: 'kv' }, h('span', null, 'Code actuel'), h('span', { class: 'current-pin' }, S.reglages ? S.reglages.pinAdherents : '····')),
        h('div', { class: 'settings-form' }, a1,
          h('button', { class: 'btn btn-primary', type: 'button', onclick: () => changePins({ pinAdherents: inputOf(a1).value }, inputOf(a1)) }, 'Changer le code'))),
      h('section', { class: 'card' },
        h('h2', null, 'Code coach'),
        h('p', null, 'Ce code ouvre l’espace coach (programmation, méthode et réglages). Ne le partage qu’avec les coachs.'),
        h('div', { class: 'settings-form' }, c1, h('span')),
        h('div', { class: 'settings-form', style: 'margin-top:10px' }, c2,
          h('button', { class: 'btn btn-primary', type: 'button', onclick: () => {
            const v = inputOf(c1).value;
            if (v !== inputOf(c2).value) return toast('Les deux codes coach ne sont pas identiques.', 'error');
            changePins({ pinCoach: v }, inputOf(c1), inputOf(c2));
          } }, 'Changer le code'))),
      h('section', { class: 'card' },
        h('h2', null, 'Le site'),
        h('div', { class: 'kv' }, h('span', null, 'Données'), DEMO ? h('span', { class: 'status-demo' }, 'Mode démo (sur cet appareil)') : h('span', { class: 'status-ok' }, 'Google Sheet connecté')),
        h('div', { class: 'kv' }, h('code', null, link), h('button', { class: 'btn btn-sm', type: 'button', onclick: () => copyText(link, 'Lien du site copié ✓') }, icon('link'), 'Copier le lien')),
        h('div', { class: 'kv' }, h('span', null, 'Partage'), h('button', { class: 'btn btn-sm', type: 'button', onclick: () => {
          const txt = '💪 Toute la programmation ' + CFG.NOM_STUDIO + ' est ici : ' + link + (S.reglages ? '\nCode d’accès : ' + S.reglages.pinAdherents : '') + '\nAstuce : ajoute la page à ton écran d’accueil 📲';
          window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
        } }, icon('chat'), 'Envoyer le lien + code sur WhatsApp'))));
  }
  async function saveCycle(date) {
    if (!isISO(date)) return toast('Choisis une date.', 'error');
    try {
      const r = await API.call('reglerCycle', { pin: S.pin, programme: HY.programme, debut: mondayISO(date) });
      S.reglages = Object.assign({}, S.reglages, { cycles: r.cycles || {} });
      Object.keys(S.weeks).forEach(ws => { S.weeks[ws].cycles = r.cycles || {}; store.set(cacheKey(ws), S.weeks[ws]); });
      S.cycleInput = '';
      toast('Cycle enregistré : semaine 1 = ' + shortDate(mondayISO(date)));
      render();
    } catch (e) { handleError(e); }
  }
  async function changePins(change, ...inputs) {
    const v = change.pinAdherents != null ? change.pinAdherents : change.pinCoach;
    if (!/^\d{4,8}$/.test(v || '')) return toast('Un code PIN fait de 4 à 8 chiffres.', 'error');
    try {
      const r = await API.call('changerPins', Object.assign({ pin: S.pin }, change));
      if (change.pinCoach) { S.pin = change.pinCoach; saveSession(); }
      if (change.pinAdherents) S.reglages = Object.assign({}, S.reglages, { pinAdherents: change.pinAdherents });
      S.pinsParDefaut = !!r.pinsParDefaut;
      inputs.forEach(i => { i.value = ''; });
      if (change.pinAdherents) S.pinInputs.a = '';
      if (change.pinCoach) { S.pinInputs.c = ''; S.pinInputs.c2 = ''; }
      toast(change.pinCoach ? 'Code coach changé ✓' : 'Code adhérents changé ✓');
      render();
    } catch (e) { handleError(e); }
  }
  function handleError(e) {
    if (e && e.code === 'auth') return logout('Ton code n’est plus valide. Reconnecte-toi.');
    toast((e && e.message) || 'Erreur', 'error');
  }

  // ---------- Démarrage ----------
  function boot() {
    document.title = CFG.NOM_STUDIO + ' · Programmation';
    if (/^#[0-9a-f]{6}$/i.test(CFG.COULEUR || '')) document.documentElement.style.setProperty('--red', CFG.COULEUR);
    parseHash();
    const saved = store.get('session');
    if (saved && saved.pin && (saved.role === 'coach' || saved.role === 'client')) {
      S.pin = String(saved.pin); S.role = saved.role;
      if (S.role === 'coach') S.ecran = 'prog';
      updateHash();
      loadWeek();
      loadGuideCoach();
    } else render();

    document.addEventListener('keydown', e => {
      if (!S.role) {
        if (/^\d$/.test(e.key)) { pressDigit(e.key); e.preventDefault(); }
        else if (e.key === 'Backspace') { login.entry = login.entry.slice(0, -1); login.error = ''; render(); }
        else if (e.key === 'Enter') submitPin();
        return;
      }
      if (S.role === 'coach' && !S.apercu && S.onglet === 'prog' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault(); if (S.dirty) saveDraft();
      }
    });
    window.addEventListener('hashchange', () => {
      if (!S.role) { parseHash(); return; }
      const prev = { ws: S.weekStart, p: S.programme, d: S.day, e: S.ecran };
      if (!parseHash()) return;
      if (S.programme === prev.p && S.day === prev.d && S.ecran === prev.e) return;
      if (!confirmLeave()) { S.programme = prev.p; S.day = prev.d; S.weekStart = prev.ws; S.ecran = prev.e; updateHash(); return; }
      S.draftKey = null; S.notesKey = null; S.sel = null;
      if (S.weekStart !== prev.ws) loadWeek(); else render();
    });
    window.addEventListener('beforeunload', e => { if (S.dirty || S.notesDirty) { e.preventDefault(); e.returnValue = ''; } });
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (S.role && hiddenAt && Date.now() - hiddenAt > 60000 && !S.dirty && !S.notesDirty) loadWeek();
    });
  }
  boot();
})();
