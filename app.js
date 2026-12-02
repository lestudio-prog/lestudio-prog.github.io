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
    .map(p => ({ id: p.id, nom: p.nom || p.id, court: p.court || String(p.nom || p.id).replace(/^Sp[ée]\s+/i, ''), types: Array.isArray(p.types) ? p.types.filter(Boolean) : [] }));
  if (!PROGS.length) PROGS.push({ id: 'prog', nom: 'Programmation', court: 'Prog', types: [] });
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
  // Le mot du coach d'une séance est rangé comme un bloc spécial (type « mot ») : pas besoin de toucher au script Google.
  const MOT = 'mot';
  const blocsOf = s => ((s && s.sections) || []).filter(x => x && x.type !== MOT);
  const motOf = s => { const m = ((s && s.sections) || []).find(x => x && x.type === MOT); return m ? String(m.contenu || '').trim() : ''; };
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
  const F_MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'short' });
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
    if (s.getMonth() === e.getMonth()) return s.getDate() + '–' + e.getDate() + ' ' + F_MONTH.format(e);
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
    clip: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4',
    calendar: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18',
    list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
    user: 'M20 21a8 8 0 1 0-16 0M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
    sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
    cycle: 'M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5',
    close: 'M18 6L6 18M6 6l12 12',
    dots: 'M12 5.5v.01M12 12v.01M12 18.5v.01',
    check: 'M20 6L9 17l-5-5',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01'
  };
  function icon(name, cls) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'icon' + (cls ? ' ' + cls : '')); svg.setAttribute('aria-hidden', 'true');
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
      // Une relance automatique si Google a un raté passager
      // (jamais pour une duplication ou un changement de code : pas de double action).
      const essais = action === 'dupliquer' || action === 'changerPins' ? 1 : 2;
      for (let n = 1; ; n++) {
        try { return await this.once(body); }
        catch (e) {
          const passager = e.code === 'reseau' || e.code === 'serveur' || e.code === 'occupe';
          if (!passager || n >= essais) throw e;
          await new Promise(r => setTimeout(r, 1500));
        }
      }
    },
    async once(body) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 20000) : null;
      try {
        let res;
        try {
          res = await fetch(CFG.API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // évite le « preflight » refusé par Apps Script
            body: JSON.stringify(body), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined
          });
        } catch (e) { throw apiError('reseau', 'Connexion impossible. Réessaie dans un instant.'); }
        let json;
        try { json = await res.json(); } catch (e) { throw apiError('serveur', 'Le serveur ne répond pas. Réessaie dans un instant.'); }
        if (!json || !json.ok) throw apiError((json && json.code) || 'erreur', (json && json.error) || 'Erreur inconnue.');
        return json;
      } finally { if (timer) clearTimeout(timer); }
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
        { type: 'mot', contenu: 'Notez votre temps ce soir, on le refait en fin de cycle 💪' },
        { type: 'echauffement', titre: '', format: "12'", contenu: '- 1 km footing\n- Technique du burpee broad jump' },
        { type: 'stations', titre: 'Shotout', format: "For time · Cap 40'", contenu: '5 tours :\n- 1 km run\n- 20 burpees broad jump\n- 200 m SkiErg\n\nRégularité : le même temps sur chaque km.',
          niveaux: { n1: '3 tours · 600 m run · 10 BBJ', n2: '4 tours · 20 BBJ', n3: '5 tours · gilet 5 kg' } },
        { type: 'mobilite', titre: '', format: "8'", contenu: '- Étirements hanches et mollets\n- Respiration lente' }
      ] });
    put('hyrox', t_1, { type: 'Conditioning', horaire: '12h30', titre: 'Engine EMOM',
      sections: [{ type: 'metcon', titre: '', format: "EMOM 24'", contenu: "Min 1 : 15 cal rameur\nMin 2 : 12 wall balls\nMin 3 : 40 m sandbag lunges\nMin 4 : repos",
        niveaux: { n1: '10 cal · 8 wall balls 4 kg', n2: '15 cal · 12 wall balls 6 / 4 kg', n3: '18 cal · 15 wall balls 9 / 6 kg' } }] });
    put('hyrox', t1, { type: 'Compromised Running', horaire: '9h00', titre: 'Run + stations',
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
    sel: null, draft: null, draftKey: null, dirty: false, saving: false, justSaved: false,
    notesDraft: null, notesKey: null, notesDirty: false, notesSaving: false, notesExpanded: false,
    pinsParDefaut: false, reglages: null, pinInputs: { a: '', c: '', c2: '' }, cycleInput: '',
    niveau: NIVEAUX.some(n => n.id === store.get('niveau')) ? store.get('niveau') : '',
    profil: savedProfil && HY && HY.profils.some(p => p.id === savedProfil.id) ? savedProfil : null,
    sheet: null, sheetData: null
  };
  const login = { entry: '', error: '', busy: false, msg: '' };
  let loadSeq = 0;
  let sheetAnim = false;
  let savedTimer = null;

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
    const sem = ((n - 1) % 4) + 1;
    return { n: n, w: sem, short: 'S' + sem + '/4', cycle: Math.floor(diff / 12) + 1, bloc: bloc, label: HY.semainesBloc[sem - 1], cle: HY.semainesCles[String(n)] || null };
  }
  function planActuel() {
    if (!HY || !S.profil) return null;
    const pr = HY.profils.find(p => p.id === S.profil.id);
    return pr ? { profil: pr, freq: S.profil.freq, plan: pr.plans[S.profil.freq] || null } : null;
  }
  const ALIAS_TYPES = { 'Running Specific': 'Compromised Running' };
  function isReco(s, p) {
    if (!HY || p !== HY.programme || !s.type) return false;
    const pa = planActuel();
    return !!(pa && pa.plan && pa.plan.types.indexOf(ALIAS_TYPES[s.type] || s.type) >= 0);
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
      S.weeks = {}; S.apercu = false; S.onglet = 'prog'; S.draftKey = null; S.notesKey = null; S.sel = null; S.sheet = null;
      if (S.role === 'coach') S.ecran = 'prog';
      saveSession();
      login.entry = ''; login.msg = ''; login.busy = false;
      updateHash();
      loadWeek();
      loadGuideCoach();
    } catch (e) {
      login.busy = false; login.entry = '';
      login.error = e.code === 'auth' ? 'Code incorrect' : e.message;
      render();
    }
  }
  function logout(msg) {
    S.role = null; S.pin = null; S.weeks = {}; S.dirty = false; S.notesDirty = false; S.draft = null; S.draftKey = null; S.reglages = null; S.sel = null; S.sheet = null; S.apercu = false;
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
    S.day = date; S.weekStart = ws; S.draftKey = null; S.sel = null; S.notesExpanded = false;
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
  function goClient(ecran, vue) {
    S.ecran = ecran;
    if (vue) { S.vue = vue; store.set('vue', vue); }
    S.sheet = null;
    updateHash(); render(); window.scrollTo({ top: 0 });
  }
  function setVue(v) { goClient('prog', v); }
  function setEcran(e) { goClient(e); }
  function openSheet(name, data) { S.sheet = name; S.sheetData = data || null; sheetAnim = true; render(); }
  function closeSheet() {
    if (S.sheet === 'notes' && S.notesDirty && !window.confirm('Abandonner le mot du coach en cours ?')) return;
    if (S.sheet === 'notes') { S.notesDirty = false; S.notesKey = null; }
    S.sheet = null; S.sheetData = null; render();
  }

  // ---------- Rendu ----------
  function render() {
    const app = document.getElementById('app');
    const a = document.activeElement;
    const focus = a && a.dataset && a.dataset.fid ? { fid: a.dataset.fid, s: a.selectionStart, e: a.selectionEnd } : null;
    const sheetScroll = (app.querySelector('.sheet') || {}).scrollTop || 0;
    let view;
    try {
      if (!S.role) view = viewLogin();
      else if (S.role === 'coach' && !S.apercu) view = viewCoach();
      else view = viewClient();
    } catch (err) {
      // Filet de sécurité : un écran qui plante ne doit jamais bloquer l'appli.
      console.error(err);
      if (S.role === 'coach' && !S.apercu && S.onglet !== 'prog') { S.onglet = 'prog'; S.sheet = null; toast('Cet écran n’a pas pu s’afficher.'); return render(); }
      if (S.role && S.sheet) { S.sheet = null; return render(); }
      if (S.role && S.ecran !== 'prog') { S.ecran = 'prog'; return render(); }
      throw err;
    }
    app.replaceChildren(view);
    document.body.classList.toggle('has-sheet', !!(S.role && S.sheet));
    const sh = app.querySelector('.sheet');
    if (sh && !sheetAnim) sh.scrollTop = sheetScroll;
    sheetAnim = false;
    if (focus) {
      const el = app.querySelector('[data-fid="' + (window.CSS && CSS.escape ? CSS.escape(focus.fid) : focus.fid) + '"]');
      if (el) { el.focus({ preventScroll: true }); try { if (focus.s != null) el.setSelectionRange(focus.s, focus.e); } catch (e) { /* ignore */ } }
    }
    app.querySelectorAll('textarea').forEach(autoGrow);
    const sel = app.querySelector('.day.is-selected');
    const strip = sel && sel.closest('.days');
    if (strip && strip.scrollWidth > strip.clientWidth) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  function autoGrow(t) { if (!t.offsetParent) return; t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }

  function wordmark(size, sub) {
    if (CFG.LOGO) return h('div', { class: 'brand brand-' + size }, h('img', { class: 'brand-logo', src: CFG.LOGO, alt: CFG.NOM_STUDIO }));
    const s = sub || CFG.SOUS_TITRE;
    return h('div', { class: 'brand brand-' + size },
      h(size === 'xl' ? 'h1' : 'span', { class: 'brand-name' }, CFG.NOM_STUDIO),
      s && h('span', { class: 'brand-sub' + (sub ? ' is-alt' : '') }, h('i'), s, h('i')));
  }
  function levelPill(n) {
    return h('span', { class: 'lvl-pill', style: '--lvl:' + n.couleur }, h('i', { class: 'lvl-dot' }), 'N' + n.num + ' · ' + n.nom);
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
        h('p', { class: 'login-hint' }, 'Code d’accès'),
        h('div', { class: 'pin-dots' + (login.error ? ' shake' : ''), role: 'img', 'aria-label': login.entry.length + ' chiffre(s) saisi(s)' }, dots),
        h('p', { class: 'login-error', role: 'alert' }, login.error),
        h('div', { class: 'pinpad' }, keys),
        DEMO && h('p', { class: 'demo-hint' }, 'Démo · adhérent 1234 · coach 0000')));
  }
  function pinKey(d) { return h('button', { class: 'pin-key', type: 'button', onclick: () => pressDigit(d) }, d); }
  function pressDigit(d) { if (login.busy || login.entry.length >= 8) return; login.entry += d; login.error = ''; render(); }

  // ----- En-tête, barre de dates, barre du bas -----
  function topbar() {
    const coach = S.role === 'coach' && !S.apercu;
    const client = isClientView();
    let right = null;
    if (client && S.ecran === 'guide') right = h('span', { class: 'topbar-title' }, 'Le guide');
    else if (coach && S.onglet === 'methode') right = h('span', { class: 'topbar-title' }, 'Méthode');
    else if (coach && S.onglet === 'reglages') right = h('span', { class: 'topbar-title' }, 'Réglages');
    else right = progSwitch();
    return h('header', { class: 'topbar' },
      h('div', { class: 'topbar-inner' },
        h('button', { class: 'brand-btn', type: 'button', 'aria-label': 'Accueil', onclick: () => { if (client) goClient('prog', 'jour'); else { S.onglet = 'prog'; S.sheet = null; render(); window.scrollTo({ top: 0 }); } } },
          wordmark('sm', coach ? 'Espace coach' : null)),
        right));
  }
  function progSwitch() {
    if (PROGS.length < 2) return h('span', { class: 'topbar-title' }, PROGS[0].court);
    return h('div', { class: 'prog-switch', role: 'group', 'aria-label': 'Programme' },
      PROGS.map(p => h('button', { type: 'button', 'aria-pressed': String(p.id === S.programme), title: p.nom, onclick: () => setProgramme(p.id) }, p.court)));
  }
  function datebar(coach) {
    const today = todayISO();
    const onToday = S.day === today;
    return h('div', { class: 'datebar' },
      h('div', { class: 'datebar-inner' },
        h('div', { class: 'week-row' },
          h('button', { class: 'week-arrow', type: 'button', 'aria-label': 'Semaine précédente', onclick: () => shiftWeek(-1) }, icon('left')),
          h('div', { class: 'week-label' },
            h('b', null, 'Semaine ' + isoWeek(parseISO(S.weekStart))),
            h('span', null, weekRange(S.weekStart)),
            S.syncing && !S.loading && h('i', { class: 'sync-dot', title: 'Mise à jour…' })),
          !onToday && h('button', { class: 'today-btn', type: 'button', onclick: () => goDay(today) }, "Aujourd'hui"),
          h('button', { class: 'week-arrow', type: 'button', 'aria-label': 'Semaine suivante', onclick: () => shiftWeek(1) }, icon('right'))),
        dayStrip(coach)));
  }
  function dayStrip(coach) {
    const today = todayISO();
    return h('div', { class: 'days' }, range(0, 6).map(i => {
      const date = iso(addDays(parseISO(S.weekStart), i));
      const list = sessionsOf(S.programme, date, !coach);
      const reco = !coach && list.some(s => isReco(s, S.programme));
      const selected = date === S.day && (coach || S.vue === 'jour');
      const cls = 'day' + (selected ? ' is-selected' : '') + (date === today ? ' is-today' : '') + (list.length ? ' has-session' : '');
      return h('button', {
        class: cls, type: 'button',
        'aria-label': longDate(date) + (list.length ? ', ' + list.length + ' séance' + (list.length > 1 ? 's' : '') : ', pas de séance') + (reco ? ', conseillée pour toi' : ''),
        'aria-current': date === S.day ? 'date' : null,
        onclick: () => { if (!coach && S.vue === 'semaine') { S.vue = 'jour'; store.set('vue', 'jour'); if (date === S.day) { render(); return; } } goDay(date); window.scrollTo({ top: 0 }); }
      },
        h('span', { class: 'day-letter' }, DAY_LETTERS[i]),
        h('span', { class: 'day-num' }, String(parseISO(date).getDate())),
        h('span', { class: 'day-dots' },
          list.slice(0, 3).map(s => h('i', { class: 'day-dot' + (s.publie === false ? ' is-draft' : '') + (!coach && isReco(s, S.programme) ? ' is-reco' : '') }))));
    }));
  }
  function bottomNav() {
    let items;
    if (isClientView()) {
      items = [
        { ic: 'calendar', label: 'Jour', on: S.ecran === 'prog' && S.vue === 'jour' && S.sheet !== 'profil', go: () => setVue('jour') },
        { ic: 'list', label: 'Semaine', on: S.ecran === 'prog' && S.vue === 'semaine' && S.sheet !== 'profil', go: () => setVue('semaine') },
        { ic: 'book', label: 'Guide', on: S.ecran === 'guide' && S.sheet !== 'profil', go: () => setEcran('guide') },
        { ic: 'user', label: 'Profil', on: S.sheet === 'profil', go: () => (S.sheet === 'profil' ? closeSheet() : openSheet('profil')) }
      ];
      if (S.apercu) items.push({ ic: 'edit', label: 'Coach', on: false, go: togglePreview });
    } else {
      const tab = t => () => { if (S.onglet === t) return; if (S.onglet === 'prog' && !confirmLeave()) return; if (t === 'reglages') return openSettings(); S.onglet = t; S.sheet = null; render(); window.scrollTo({ top: 0 }); };
      items = [
        { ic: 'edit', label: 'Programmer', on: S.onglet === 'prog', go: tab('prog') },
        CO && { ic: 'book', label: 'Méthode', on: S.onglet === 'methode', go: tab('methode') },
        { ic: 'sliders', label: 'Réglages', on: S.onglet === 'reglages', go: tab('reglages') },
        { ic: 'eye', label: 'Aperçu', on: false, go: togglePreview }
      ].filter(Boolean);
    }
    return h('nav', { class: 'bottomnav', 'aria-label': 'Navigation principale' },
      h('div', { class: 'bottomnav-inner', style: 'grid-template-columns:repeat(' + items.length + ',1fr)' },
        items.map(it => h('button', { class: 'nav-item' + (it.on ? ' is-on' : ''), type: 'button', 'aria-current': it.on ? 'page' : null, onclick: it.go },
          icon(it.ic), h('span', null, it.label)))));
  }
  function togglePreview() {
    if (!S.apercu && !confirmLeave()) return;
    S.apercu = !S.apercu; S.draftKey = null; S.notesKey = null; S.ecran = 'prog'; S.sheet = null;
    if (!S.apercu) S.onglet = 'prog';
    render();
    window.scrollTo({ top: 0 });
  }
  function banner(kind, children) { return h('div', { class: 'banner banner-' + kind }, h('div', { class: 'banner-inner' }, children)); }
  function demoBanner() { return banner('info', [h('span', null, 'Mode démo')]); }
  function skeleton() {
    return h('div', { class: 'skeleton', 'aria-label': 'Chargement' },
      h('div', { class: 'sk', style: 'height:72px' }), h('div', { class: 'sk', style: 'height:160px' }), h('div', { class: 'sk', style: 'height:160px' }));
  }
  function errorBox() {
    return h('div', { class: 'error-box', role: 'alert' }, h('p', null, S.error || 'Erreur de chargement.'),
      h('button', { class: 'btn', type: 'button', onclick: () => loadWeek() }, 'Réessayer'));
  }
  function ctxChip(opts) {
    return h('button', { class: 'ctx-chip' + (opts.cta ? ' is-cta' : ''), type: 'button', style: opts.style || null, onclick: opts.go },
      opts.icon, h('span', null, opts.content), h('span', { class: 'ctx-chev' }, icon('chevron')));
  }

  // ----- Panneaux (bottom sheets) -----
  function sheetView() {
    if (!S.sheet) return null;
    let title = '', body = null;
    switch (S.sheet) {
      case 'profil': title = 'Mon profil'; body = profilSheet(); break;
      case 'cycle': title = 'Le cycle'; body = cycleSheet(); break;
      case 'frame': title = 'Cette semaine'; body = frameSheet(); break;
      case 'notes': title = 'Mot du coach'; body = notesSheet(); break;
      case 'addBloc': title = 'Ajouter un bloc'; body = addBlocSheet(); break;
      case 'blocMenu': title = 'Bloc ' + letter(S.sheetData ? S.sheetData.i : 0); body = blocMenuSheet(); break;
      default: return null;
    }
    return h('div', { class: 'sheet-wrap' + (sheetAnim ? ' is-enter' : ''), onclick: e => { if (e.target === e.currentTarget) closeSheet(); } },
      h('section', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { class: 'sheet-grab', 'aria-hidden': 'true' }),
        h('header', { class: 'sheet-head' }, h('h2', null, title),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Fermer', onclick: closeSheet }, icon('close'))),
        h('div', { class: 'sheet-body' }, body)));
  }
  function profilSheet() {
    const isHy = !!HY;
    const pa = planActuel();
    return [
      h('p', { class: 'field-label' }, 'Mon niveau'),
      h('div', { class: 'opt-list', role: 'radiogroup', 'aria-label': 'Mon niveau' },
        h('button', { class: 'opt' + (!S.niveau ? ' is-on' : ''), type: 'button', role: 'radio', 'aria-label': 'Tous les niveaux', 'aria-checked': String(!S.niveau), onclick: () => setNiveau('') },
          h('i', { class: 'lvl-dot lvl-all' }), h('span', { class: 'opt-text' }, h('b', null, 'Tous les niveaux')), S.niveau ? null : icon('check')),
        NIVEAUX.map(n => h('button', { class: 'opt' + (S.niveau === n.id ? ' is-on' : ''), style: '--lvl:' + n.couleur, type: 'button', role: 'radio', 'aria-label': 'Niveau ' + n.num + ' ' + n.nom + (n.sous ? ', ' + n.sous : ''), 'aria-checked': String(S.niveau === n.id), onclick: () => setNiveau(n.id) },
          h('i', { class: 'lvl-dot' }), h('span', { class: 'opt-text' }, h('b', null, 'N' + n.num + ' · ' + n.nom), h('small', null, n.sous)), S.niveau === n.id ? icon('check') : null))),
      isHy && [
        h('p', { class: 'field-label' }, 'Mon profil HYROX'),
        h('div', { class: 'seg-opts', role: 'radiogroup', 'aria-label': 'Profil HYROX' }, HY.profils.map(p => h('button', { type: 'button', role: 'radio', 'aria-checked': String(!!(S.profil && S.profil.id === p.id)), onclick: () => setProfil(p.id) }, p.nom))),
        h('p', { class: 'field-label' }, 'Séances par semaine'),
        h('div', { class: 'seg-opts', role: 'radiogroup', 'aria-label': 'Séances par semaine' }, ['2', '3', '4'].map(f => h('button', { type: 'button', role: 'radio', 'aria-checked': String(!!(S.profil && S.profil.freq === f)), onclick: () => setProfil(S.profil ? S.profil.id : HY.profils[HY.profils.length - 1].id, f) }, f === '4' ? '4+' : f))),
        pa && pa.plan && h('div', { class: 'plan-box' }, icon('star'), h('div', null, h('b', null, 'Pour toi'), h('p', null, pa.plan.texte)))
      ],
      h('button', { class: 'btn btn-ghost btn-block', type: 'button', onclick: () => setEcran('guide') }, icon('book'), 'Le guide'),
      S.apercu
        ? h('button', { class: 'btn btn-block', type: 'button', onclick: togglePreview }, icon('eye'), 'Revenir au mode coach')
        : h('button', { class: 'btn btn-danger btn-block', type: 'button', onclick: () => { if (window.confirm('Se déconnecter de ce téléphone ?')) logout(); } }, icon('logout'), 'Se déconnecter')
    ];
  }
  function cycleSheet() {
    const ci = cycleInfo(S.programme, S.weekStart);
    if (!ci) return h('p', { class: 'g-text' }, 'Cycle pas encore réglé.');
    if (ci.avant) return h('p', { class: 'g-text' }, 'Prochain cycle : ' + longDate(ci.debut).toLowerCase() + '.');
    const b = ci.bloc;
    return [
      h('div', { class: 'cycle-hero' },
        h('div', { class: 'cycle-top' }, h('span', { class: 'eyebrow' }, ci.bloc.phase), h('span', { class: 'cycle-num' }, 'S' + ci.w, h('small', null, '/4'))),
        cycleBar(ci),
        h('p', { class: 'cycle-phase' }, h('strong', null, 'Semaine ' + ci.w), ' · ', ci.label)),
      h('dl', { class: 'g-list' },
        h('dt', null, 'Skills'), h('dd', null, h('b', null, b.skills), h('br'), h('span', { class: 'muted' }, b.skillsTexte)),
        ci.cle && ci.cle.texte && [h('dt', null, ci.cle.titre), h('dd', null, ci.cle.texte)]),
      h('button', { class: 'btn btn-ghost btn-block', type: 'button', onclick: () => setEcran('guide') }, icon('book'), 'Le guide')
    ];
  }
  function frameSheet() {
    const ci = cycleInfo(S.programme, S.weekStart);
    if (!ci || ci.avant) return h('p', { class: 'g-text' }, 'Pas de cycle en cours.');
    const b = ci.bloc;
    const repere = ci.cle && ci.cle.coach ? ci.cle.coach : b.coach;
    return [
      h('div', { class: 'cycle-hero' },
        h('div', { class: 'cycle-top' }, h('span', { class: 'eyebrow' }, ci.bloc.phase + ' · semaine ' + ci.n + ' du trimestre'), h('span', { class: 'cycle-num' }, 'S' + ci.w, h('small', null, '/4'))),
        cycleBar(ci),
        h('p', { class: 'cycle-phase' }, h('strong', null, 'Semaine ' + ci.w), ' · ', ci.label)),
      h('dl', { class: 'g-list' },
        repere && [h('dt', null, 'Objectif collectif'), h('dd', null, repere.objectif), h('dt', null, 'Vigilance'), h('dd', null, repere.vigilance)],
        ci.cle && [h('dt', null, 'Bilan S' + ci.n), h('dd', null, ci.cle.bilan)],
        h('dt', null, 'Skills du bloc'), h('dd', null, b.skills + ' — ' + b.skillsTexte)),
      b.domaines && h('p', { class: 'field-label' }, 'Objectifs par domaine · ' + b.phase),
      b.domaines && h('dl', { class: 'g-list' }, Object.keys(b.domaines).map(k => [h('dt', null, k), h('dd', null, b.domaines[k])])),
      !b.coach && h('p', { class: 'hint' }, 'Chargement…')
    ];
  }
  function notesSheet() {
    const key = S.programme + '|' + S.weekStart;
    const saved = (week() && week().notes && week().notes[S.programme]) || '';
    if (S.notesKey !== key) { S.notesKey = key; S.notesDraft = saved; S.notesDirty = false; }
    const btn = h('button', { class: 'btn btn-primary', type: 'button', disabled: !S.notesDirty || S.notesSaving, onclick: () => saveNotes(true) }, S.notesSaving ? 'Enregistrement…' : 'Publier');
    return [
      h('p', { class: 'hint' }, 'Semaine ' + isoWeek(parseISO(S.weekStart)) + ' · ' + prog(S.programme).court),
      h('textarea', {
        'data-fid': 'notes', rows: 5, maxlength: 2000, 'aria-label': 'Mot du coach de la semaine',
        placeholder: 'Objectif, consignes, infos…', value: S.notesDraft,
        oninput: e => { S.notesDraft = e.target.value; S.notesDirty = S.notesDraft !== saved; btn.disabled = !S.notesDirty; autoGrow(e.target); }
      }),
      h('div', { class: 'row-end' },
        saved && h('button', { class: 'btn btn-danger', type: 'button', disabled: S.notesSaving, onclick: () => { S.notesDraft = ''; S.notesDirty = true; saveNotes(true); } }, 'Retirer'),
        btn)
    ];
  }
  function addBlocSheet() {
    return h('div', { class: 'type-grid' }, BLOCS.map(t => h('button', { class: 'type-btn', type: 'button', onclick: () => { S.sheet = null; addSection(t.id); } }, icon('plus'), t.label)));
  }
  function blocMenuSheet() {
    const i = S.sheetData ? S.sheetData.i : 0;
    const arr = S.draft ? S.draft.sections : [];
    const sec = arr[i];
    if (!sec) return h('p', { class: 'hint' }, 'Bloc introuvable.');
    const act = (ic, label, fn, opts) => h('button', { class: 'action' + (opts && opts.danger ? ' is-danger' : ''), type: 'button', disabled: !!(opts && opts.disabled), onclick: () => { S.sheet = null; fn(); } }, icon(ic), label);
    return h('div', { class: 'action-list' },
      h('p', { class: 'hint' }, blocLabel(sec.type) + (sec.titre ? ' · ' + sec.titre : '')),
      act('up', 'Monter', () => moveSection(i, -1), { disabled: i === 0 }),
      act('down', 'Descendre', () => moveSection(i, 1), { disabled: i === arr.length - 1 }),
      act('copy', 'Dupliquer ce bloc', () => duplicateSection(i)),
      act('trash', 'Supprimer ce bloc', () => removeSection(i), { danger: true }));
  }

  // ----- Bandeau du cycle -----
  function cycleBar(ci) {
    return h('div', { class: 'cycle-bar cycle-bar-4', 'aria-hidden': 'true' }, range(1, 4).map(i => h('span', { class: 'cycle-cell' + (i < ci.w ? ' is-done' : '') + (i === ci.w ? ' is-now' : '') })));
  }

  // ----- Vue adhérent -----
  function viewClient() {
    const isProg = S.ecran !== 'guide';
    return h('div', { class: 'shell has-nav' },
      topbar(),
      S.apercu && banner('preview', [h('span', null, 'Aperçu adhérent'), h('button', { class: 'linklike', type: 'button', onclick: togglePreview }, 'Quitter')]),
      DEMO && demoBanner(),
      isProg && datebar(false),
      h('main', { class: 'content' }, isProg ? clientProg() : viewGuide()),
      bottomNav(),
      sheetView());
  }
  function clientChips() {
    const chips = [];
    const ci = cycleInfo(S.programme, S.weekStart);
    if (ci && !ci.avant) chips.push(ctxChip({ icon: icon('cycle'), content: [h('b', null, ci.bloc.phase), ' · S' + ci.w + ' · ' + ci.label], go: () => openSheet('cycle') }));
    else if (ci && ci.avant) chips.push(ctxChip({ icon: icon('cycle'), content: 'Cycle : ' + shortDate(ci.debut), go: () => openSheet('cycle') }));
    const niv = NIVEAUX.find(n => n.id === S.niveau);
    const pa = HY && S.programme === HY.programme ? planActuel() : null;
    const parts = [];
    if (niv) parts.push(niv.nom);
    if (pa) parts.push(pa.profil.nom + ' ' + (pa.freq === '4' ? '4+' : pa.freq) + '/sem');
    chips.push(ctxChip({
      icon: niv ? h('i', { class: 'lvl-dot' }) : icon('user'),
      style: niv ? '--lvl:' + niv.couleur : null,
      content: parts.length ? parts.join(' · ') : 'Mon niveau',
      cta: !parts.length,
      go: () => openSheet('profil')
    }));
    return h('div', { class: 'ctx-row' }, chips);
  }
  function clientProg() {
    const w = week();
    const notes = w && w.notes && w.notes[S.programme];
    const long = notes && notes.length > 120;
    return [
      clientChips(),
      notes && h('section', { class: 'notes' + (long && !S.notesExpanded ? ' is-clamped' : '') },
        h('p', { class: 'eyebrow' }, 'Le mot du coach'),
        h('div', { class: 'notes-body' }, formatContent(notes)),
        long && h('button', { class: 'linklike', type: 'button', onclick: () => { S.notesExpanded = !S.notesExpanded; render(); } }, S.notesExpanded ? 'Réduire' : 'Lire la suite')),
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
        h('p', { class: 'empty-date' }, longDate(S.day)),
        h('h3', null, future ? 'Bientôt en ligne' : 'Repos'),
        future && h('p', null, 'Séance pas encore publiée.'),
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => setVue('semaine') }, icon('list'), 'La semaine'));
    }
    return h('div', { class: 'day-sessions' },
      h('p', { class: 'day-title' }, longDate(S.day), list.length > 1 && h('span', null, ' · ' + list.length + ' séances')),
      list.length > 1 && h('div', { class: 'jump-row' }, list.map((s, i) => h('a', { class: 'jump', href: '#s-' + i, onclick: e => { e.preventDefault(); const el = document.getElementById('s-' + i); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
        s.horaire && h('b', null, s.horaire), s.type || s.titre || 'Séance'))),
      list.map((s, i) => sessionCard(s, S.day, i)));
  }
  function sessionCard(s, date, i) {
    const reco = isReco(s, S.programme);
    const mot = motOf(s);
    return h('article', { class: 'session' + (reco ? ' is-reco' : ''), id: 's-' + i },
      h('header', { class: 'session-head' },
        h('div', { class: 'session-tags' },
          s.type && h('span', { class: 'type-tag' }, s.type),
          s.horaire && h('span', { class: 'time-tag' }, s.horaire),
          reco && h('span', { class: 'reco-tag' }, icon('star'), 'Pour toi')),
        h('h2', { class: 'session-title' }, s.titre || s.type || 'Séance du jour')),
      mot && h('section', { class: 'notes session-mot' },
        h('p', { class: 'eyebrow' }, 'Le mot du coach'),
        h('div', { class: 'notes-body' }, formatContent(mot))),
      blocsOf(s).map((sec, j) => bloc(sec, j)),
      h('div', { class: 'share' },
        h('button', { class: 'btn btn-primary', type: 'button', onclick: () => shareWhatsApp(s, date) }, icon('chat'), 'Partager sur WhatsApp'),
        h('button', { class: 'btn btn-ghost btn-square', type: 'button', title: 'Copier le lien', 'aria-label': 'Copier le lien de la séance', onclick: () => copyText(deepLink(S.programme, date), 'Lien copié ✓') }, icon('link'))));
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
        onclick: () => { S.vue = 'jour'; store.set('vue', 'jour'); if (date === S.day) render(); else goDay(date); window.scrollTo({ top: 0 }); }
      },
        h('div', { class: 'wd-date' }, h('span', { class: 'wd-letter' }, DAY_SHORT[i]), h('span', { class: 'wd-num' }, String(parseISO(date).getDate()))),
        list.length ? h('div', { class: 'wd-body' }, list.map(s => h('div', { class: 'wd-session' },
          h('div', { class: 'wd-tags' }, s.type && h('span', { class: 'type-tag' }, s.type), s.horaire && h('span', { class: 'time-tag' }, s.horaire),
            isReco(s, S.programme) && h('span', { class: 'reco-star', title: 'Conseillée pour toi' }, icon('star'))),
          h('div', { class: 'wd-title' }, s.titre || s.type || 'Séance'),
          motOf(s) && h('div', { class: 'wd-mot' }, icon('note'), 'Mot du coach'),
          h('div', { class: 'wd-blocs' }, blocsOf(s).map((sec, j) => letter(j) + ' ' + blocLabel(sec.type)).join(' · ')))))
          : h('div', { class: 'wd-body wd-none' }, 'Repos'),
        h('span', { class: 'wd-chev' }, icon('chevron')));
    }));
  }
  function shareWhatsApp(s, date) {
    const lines = ['🔥 *' + CFG.NOM_STUDIO + ' · ' + progName(S.programme) + '* — ' + shortDate(date)];
    lines.push('*' + [s.type, s.horaire].filter(Boolean).join(' · ') + (s.titre ? (s.type || s.horaire ? ' — ' : '') + s.titre : '') + '*');
    lines.push('');
    const mot = motOf(s);
    if (mot) lines.push('💬 ' + mot, '');
    blocsOf(s).forEach((sec, i) => lines.push(letter(i) + ' · ' + blocLabel(sec.type) + (sec.titre ? ' – ' + sec.titre : '') + (sec.format ? ' (' + sec.format + ')' : '')));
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
  // Section repliable (guide coach)
  function gFold(eyebrow, title, children, open) {
    return h('details', { class: 'g-section g-fold', open: !!open },
      h('summary', null, h('span', null, eyebrow && h('span', { class: 'eyebrow' }, eyebrow), h('span', { class: 'g-title' }, title)), h('span', { class: 'chev' }, icon('chevron'))),
      h('div', { class: 'g-fold-body' }, children));
  }
  function viewGuide() {
    const ci = HY ? cycleInfo(HY.programme, mondayISO(todayISO())) : null;
    const pa = planActuel();
    return h('div', { class: 'guide' },
      h('section', { class: 'g-hero' },
        wordmark('lg'),
        MQ.accroche && h('p', { class: 'g-tagline' }, h('span', null, MQ.accroche), h('em', null, MQ.accrocheRouge)),
        MQ.devise && h('p', { class: 'g-devise' }, MQ.devise.map(d => h('span', null, d)))),
      gSection('Les niveaux', C.niveauxTitre || 'Trois niveaux', [
        h('div', { class: 'g-levels' }, NIVEAUX.map(n => {
          const mine = S.niveau === n.id;
          return h('button', { class: 'g-level' + (mine ? ' is-mine' : ''), style: '--lvl:' + n.couleur, type: 'button', 'aria-pressed': String(mine),
            onclick: () => { setNiveau(mine ? '' : n.id); toast(mine ? 'Tous les niveaux' : 'Niveau : ' + n.nom); } },
            h('span', { class: 'g-level-num' }, 'N' + n.num + (n.sous ? ' · ' + n.sous : '')),
            h('b', { class: 'g-level-name' }, n.nom),
            n.texte && h('span', { class: 'g-level-txt' }, n.texte),
            h('span', { class: 'g-pick' }, mine ? icon('check') : null, mine ? 'Mon niveau' : 'Choisir'));
        })),
        C.niveauxTexte && h('p', { class: 'g-text' }, C.niveauxTexte)
      ]),
      HY && [
        gSection(HY.sousTitre, HY.titre, [
          (HY.accueil || []).map(t => h('p', { class: 'g-text' }, t)),
          ci && !ci.avant && h('div', { class: 'g-now' },
            h('p', null, h('span', { class: 'eyebrow' }, 'Cette semaine'), h('b', null, ci.bloc.phase + ' · semaine ' + ci.w + ' · ' + ci.label)),
            cycleBar(ci))
        ]),
        gSection('Ton profil', 'Identifier son profil', [
          h('div', { class: 'g-profiles' }, HY.profils.map(p => {
            const mine = !!(S.profil && S.profil.id === p.id);
            return h('button', { class: 'g-profile' + (mine ? ' is-mine' : ''), type: 'button', 'aria-pressed': String(mine), onclick: () => setProfil(p.id) },
              h('b', null, p.nom), h('span', null, p.texte), p.priorite && h('span', { class: 'g-prio' }, p.priorite), mine && h('span', { class: 'g-pick' }, icon('check'), 'Mon profil'));
          })),
          HY.noteProfil && h('p', { class: 'hint' }, HY.noteProfil)
        ]),
        gSection('Ta semaine', 'Construire sa semaine', [
          S.profil ? h('div', { class: 'seg-opts', role: 'radiogroup', 'aria-label': 'Séances par semaine' }, ['2', '3', '4'].map(f =>
            h('button', { type: 'button', role: 'radio', 'aria-checked': String(S.profil.freq === f), onclick: () => setProfil(S.profil.id, f) }, (f === '4' ? '4+' : f) + ' / sem.'))) : null,
          pa && pa.plan
            ? h('div', { class: 'plan-box' }, icon('star'), h('div', null, h('b', null, pa.profil.nom + ' · ' + (pa.freq === '4' ? '4 séances et +' : pa.freq + ' séances')), h('p', null, pa.plan.texte)))
            : h('p', { class: 'hint' }, 'Choisis ton profil ci-dessus pour voir ta semaine type.'),
          HY.conseilSemaine && h('p', { class: 'g-text' }, HY.conseilSemaine)
        ]),
        gSection('Les cours', 'Les quatre formats', h('dl', { class: 'g-list' }, HY.typesSeance.filter(t => !t.horsCours).map(t => [h('dt', null, t.nom, t.duree && h('small', { class: 'g-duree' }, t.duree)), h('dd', null, t.texte)]))),
        HY.zone2 && gSection('Endurance', 'La zone 2', HY.zone2.map(t => h('p', { class: 'g-text' }, t))),
        gSection('Le cycle', 'Cycles de 4 semaines', [
          HY.cycleIntro && h('p', { class: 'g-text' }, HY.cycleIntro),
          h('ol', { class: 'g-steps' }, HY.semainesBloc.map((s, i) => h('li', null, h('b', null, 'S' + (i + 1)), s))),
          h('div', { class: 'g-blocs' }, HY.blocs.map(b => h('article', { class: 'g-bloc' + (ci && !ci.avant && ci.bloc === b ? ' is-now' : '') },
            h('h3', null, b.phase),
            h('p', null, h('b', null, b.skills)),
            b.aConfirmer && h('p', { class: 'muted' }, 'À confirmer'))))
        ]),
        gSection('Notre état d’esprit', 'La culture de l’entraînement', [
          (HY.culture || []).map(t => h('p', { class: 'g-text' }, t)),
          HY.devise && h('p', { class: 'g-serif' }, HY.devise)
        ])
      ]);
  }

  // ----- Vue coach -----
  function viewCoach() {
    const isProg = S.onglet === 'prog';
    return h('div', { class: 'shell has-nav' + (isProg ? ' has-save' : '') },
      topbar(),
      DEMO && demoBanner(),
      S.pinsParDefaut && banner('warn', [h('span', null, 'Codes par défaut'), h('button', { class: 'linklike', type: 'button', onclick: () => openSettings() }, 'Changer')]),
      isProg && datebar(true),
      h('main', { class: 'content' }, isProg ? [coachChips(), editor()] : S.onglet === 'methode' && CO ? viewMethode() : settingsView()),
      isProg && floatSave(),
      bottomNav(),
      sheetView());
  }
  function coachChips() {
    const chips = [];
    if (HY && S.programme === HY.programme) {
      const ci = cycleInfo(S.programme, S.weekStart);
      if (ci && !ci.avant) chips.push(ctxChip({ icon: icon('target'), content: [h('b', null, ci.bloc.phase), ' · S' + ci.w + ' · ' + ci.label], go: () => openSheet('frame') }));
      else if (ci && ci.avant) chips.push(ctxChip({ icon: icon('cycle'), content: 'Cycle : ' + shortDate(ci.debut), go: () => openSettings() }));
      else chips.push(ctxChip({ icon: icon('cycle'), content: 'Régler le cycle', cta: true, go: () => openSettings() }));
    }
    // L'ancien mot de la semaine : la pastille ne reste que s'il en existe un, pour pouvoir le retirer.
    const saved = week() && week().notes && week().notes[S.programme];
    if (saved) chips.push(ctxChip({ icon: icon('note'), content: [saved ? h('i', { class: 'ok-dot' }) : null, 'Mot du coach'], go: () => openSheet('notes') }));
    return h('div', { class: 'ctx-row' }, chips);
  }

  function emptyCoach() { return { objectif: '', qualite: '', intensite: '', securite: '', indicateur: '' }; }
  const hasText = o => !!o && Object.keys(o).some(k => String(o[k] || '').trim());
  function emptyDraft() { return { id: null, cree: '', type: '', horaire: '', titre: '', mot: '', publie: true, coach: emptyCoach(), coachOpen: false, sections: [] }; }
  function fromSession(s) {
    return {
      id: s.id, cree: s.cree || '', type: s.type || '', horaire: s.horaire || '', titre: s.titre || '', mot: motOf(s), publie: s.publie !== false,
      coach: Object.assign(emptyCoach(), s.coach || {}), coachOpen: hasText(s.coach),
      sections: blocsOf(s).map(x => ({ uid: uid(), type: x.type || 'libre', titre: x.titre || '', format: x.format || '', contenu: x.contenu || '',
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
  function markDirty() { S.dirty = true; S.justSaved = false; refreshSavebar(); }
  function refreshSavebar() { const old = document.getElementById('savebar'); if (old) old.replaceWith(floatSave()); }
  function selectSession(id) {
    if (id === S.sel) return;
    if (!confirmLeave()) return;
    S.sel = id; S.draftKey = null; render();
  }

  async function saveNotes(fromSheet) {
    if (S.notesSaving) return;
    S.notesSaving = true; render();
    const texte = String(S.notesDraft || '').trim();
    try {
      await API.call('enregistrerNotes', { pin: S.pin, programme: S.programme, semaine: S.weekStart, texte: texte });
      const w = week();
      if (w) { w.notes = w.notes || {}; if (texte) w.notes[S.programme] = texte; else delete w.notes[S.programme]; store.set(cacheKey(S.weekStart), w); }
      S.notesDirty = false; S.notesKey = null;
      if (fromSheet) S.sheet = null;
      toast(texte ? 'Mot publié' : 'Mot retiré');
    } catch (e) { handleError(e); }
    finally { S.notesSaving = false; render(); }
  }

  function editor() {
    if (S.loading && !week()) return skeleton();
    if (S.error && !week()) return errorBox();
    ensureDraft();
    const d = S.draft;
    const exists = S.sel !== 'new';
    const types = prog(S.programme).types;
    return h('section', { class: 'editor' },
      h('div', { class: 'editor-top' },
        h('h2', { class: 'editor-date' }, longDate(S.day)),
        sessionPills()),
      h('div', { class: 'card editor-card' },
        h('div', { class: 'editor-grid' },
          types.length > 0 && h('label', { class: 'field' }, h('span', null, 'Type'),
            h('select', { 'data-fid': 'stype', value: d.type, onchange: e => { d.type = e.target.value; markDirty(); } },
              h('option', { value: '' }, '—'), types.map(t => h('option', { value: t }, t)),
              d.type && types.indexOf(d.type) < 0 && h('option', { value: d.type }, d.type))),
          h('label', { class: 'field' }, h('span', null, 'Horaire'),
            h('input', { 'data-fid': 'horaire', type: 'text', maxlength: 20, placeholder: 'ex. 7h00', value: d.horaire, oninput: e => { d.horaire = e.target.value; markDirty(); } }))),
        h('label', { class: 'field' }, h('span', null, 'Titre de la séance'),
          h('input', { 'data-fid': 'titre', type: 'text', maxlength: 120, placeholder: 'ex. Force & grip', value: d.titre, oninput: e => { d.titre = e.target.value; markDirty(); } })),
        h('label', { class: 'field' }, h('span', null, 'Mot du coach · visible par les adhérents'),
          h('textarea', { 'data-fid': 'mot', rows: 2, maxlength: 2000, placeholder: 'Info, consigne, rappel… (optionnel)', value: d.mot, oninput: e => { d.mot = e.target.value; autoGrow(e.target); markDirty(); } })),
        h('label', { class: 'switch', title: 'Brouillon : visible seulement par les coachs' },
          h('input', { type: 'checkbox', checked: d.publie, onchange: e => { d.publie = e.target.checked; markDirty(); render(); } }),
          h('span', { class: 'switch-track', 'aria-hidden': 'true' }),
          h('span', null, d.publie ? 'Visible' : 'Brouillon'))),
      d.sections.length ? h('div', { class: 'sections-edit' }, d.sections.map((sec, i) => sectionEditor(sec, i)))
        : h('p', { class: 'muted empty-sections' }, 'Aucun bloc'),
      h('button', { class: 'add-bloc', type: 'button', onclick: () => openSheet('addBloc') }, icon('plus'), 'Ajouter un bloc'),
      coachSheet(d),
      h('div', { class: 'editor-foot' },
        h('button', { class: 'btn btn-ghost', type: 'button', disabled: !exists, title: exists ? '' : "Enregistre d'abord la séance", onclick: openDuplicate }, icon('copy'), 'Dupliquer'),
        h('button', { class: 'btn btn-danger', type: 'button', disabled: !exists, onclick: deleteSession }, icon('trash'), 'Supprimer')));
  }
  function sessionPills() {
    const list = sessionsOf(S.programme, S.day, false);
    return h('div', { class: 'pills', role: 'group', 'aria-label': 'Séances du jour' },
      list.map(s => h('button', { class: 'pill-btn' + (S.sel === s.id ? ' is-on' : '') + (s.publie === false ? ' is-draft' : ''), type: 'button', 'aria-pressed': String(S.sel === s.id), onclick: () => selectSession(s.id) },
        h('b', null, s.type || s.titre || 'Séance'), s.horaire && h('span', null, s.horaire), s.publie === false && h('em', null, 'brouillon'))),
      h('button', { class: 'pill-btn pill-add' + (S.sel === 'new' ? ' is-on' : ''), type: 'button', 'aria-label': 'Nouvelle séance', onclick: () => selectSession('new') }, icon('plus'), list.length ? null : 'Nouvelle séance'));
  }
  function coachSheet(d) {
    const det = h('details', { class: 'coach-sheet', open: d.coachOpen },
      h('summary', null, h('span', { class: 'sum-left' }, icon('clip'), 'Fiche coach'), h('span', { class: 'sum-right' }, h('span', { class: 'pill pill-muted' }, 'Privée'), h('span', { class: 'chev' }, icon('chevron')))),
      h('div', { class: 'details-body' },
        COACH_FIELDS.map(f => h('label', { class: 'field' }, h('span', null, f[1]),
          h('input', { 'data-fid': 'coach-' + f[0], type: 'text', maxlength: 200, value: d.coach[f[0]], oninput: e => { d.coach[f[0]] = e.target.value; markDirty(); } })))));
    det.addEventListener('toggle', () => { d.coachOpen = det.open; });
    return det;
  }
  function sectionEditor(sec, i) {
    const fid = k => k + '-' + sec.uid;
    const lv = h('div', { class: 'lvl-edit' }, NIVEAUX.map(n => h('label', { class: 'lvl-field', style: '--lvl:' + n.couleur },
      h('span', null, h('i', { class: 'lvl-dot' }), 'N' + n.num + ' · ' + n.nom),
      h('textarea', { 'data-fid': fid(n.id), rows: 1, maxlength: 1000, placeholder: 'Charge, reps…', value: sec.niveaux[n.id] || '', oninput: e => { sec.niveaux[n.id] = e.target.value; autoGrow(e.target); markDirty(); } }))));
    return h('div', { class: 'sec-edit' },
      h('div', { class: 'sec-edit-head' },
        h('span', { class: 'bloc-letter', 'aria-hidden': 'true' }, letter(i)),
        h('select', { class: 'input', 'data-fid': fid('type'), 'aria-label': 'Type du bloc ' + letter(i), value: sec.type, onchange: e => { sec.type = e.target.value; markDirty(); } },
          BLOCS.map(t => h('option', { value: t.id }, t.label))),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Actions du bloc ' + letter(i), title: 'Monter, descendre, dupliquer, supprimer', onclick: () => openSheet('blocMenu', { i: i }) }, icon('dots', 'icon-dots'))),
      h('div', { class: 'sec-edit-row' },
        h('input', { class: 'input', 'data-fid': fid('titre'), type: 'text', maxlength: 120, 'aria-label': 'Titre du bloc', placeholder: 'Titre (optionnel)', value: sec.titre, oninput: e => { sec.titre = e.target.value; markDirty(); } }),
        h('input', { class: 'input', 'data-fid': fid('format'), type: 'text', maxlength: 60, 'aria-label': 'Format du bloc', placeholder: 'Format', value: sec.format, oninput: e => { sec.format = e.target.value; markDirty(); } })),
      h('textarea', { 'data-fid': fid('contenu'), rows: 3, maxlength: 4000, 'aria-label': 'Contenu du bloc', placeholder: 'Exercices (« - » = liste)', value: sec.contenu, oninput: e => { sec.contenu = e.target.value; autoGrow(e.target); markDirty(); } }),
      sec.showNiv ? lv : h('button', { class: 'lvl-toggle', type: 'button', onclick: () => { sec.showNiv = true; render(); const el = document.querySelector('[data-fid="' + fid('n1') + '"]'); if (el) el.focus(); } },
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
    if (j < 0 || j >= arr.length) { render(); return; }
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    markDirty(); render();
  }
  function duplicateSection(i) {
    const src = S.draft.sections[i];
    const copy = Object.assign({}, src, { uid: uid(), niveaux: Object.assign({}, src.niveaux) });
    S.draft.sections.splice(i + 1, 0, copy); markDirty(); render();
    toast('Bloc dupliqué');
  }
  function removeSection(i) {
    const sec = S.draft.sections[i];
    if ((sec.contenu || sec.titre || sec.format || hasText(sec.niveaux)) && !window.confirm('Supprimer le bloc ' + letter(i) + ' (' + blocLabel(sec.type) + ') ?')) { render(); return; }
    S.draft.sections.splice(i, 1); markDirty(); render();
  }

  function floatSave() {
    const exists = S.sel && S.sel !== 'new';
    const show = S.dirty || S.saving || S.justSaved;
    let status;
    if (S.saving) status = 'Enregistrement…';
    else if (S.dirty) status = 'Non enregistré';
    else status = S.draft && !S.draft.publie ? 'Brouillon enregistré' : exists ? 'Séance en ligne' : 'Enregistré';
    return h('div', { id: 'savebar', class: 'floatsave' + (show ? ' is-show' : '') + (S.dirty ? ' is-dirty' : '') + (S.justSaved && !S.dirty ? ' is-saved' : ''), 'aria-live': 'polite' },
      h('div', { class: 'floatsave-inner' },
        h('span', { class: 'save-status' }, h('span', { class: 'dot' }), status),
        (S.dirty || S.saving) && h('button', { class: 'btn btn-primary', type: 'button', disabled: !S.dirty || S.saving, onclick: saveDraft }, S.saving ? '…' : 'Enregistrer')));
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
    const mot = String(d.mot || '').trim();
    if (mot) sections.unshift({ type: MOT, titre: '', format: '', contenu: mot });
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
      S.justSaved = true;
      clearTimeout(savedTimer);
      savedTimer = setTimeout(() => { S.justSaved = false; refreshSavebar(); }, 2200);
      toast(seance ? (seance.publie ? 'Publiée' : 'Brouillon enregistré') : 'Séance supprimée');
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
    return h('div', { class: 'guide' },
      h('section', { class: 'g-hero g-hero-sm' },
        h('p', { class: 'eyebrow' }, 'Guide coachs'),
        h('h2', { class: 'g-title' }, HY ? HY.titre : 'Méthode'),
        h('p', { class: 'g-serif' }, CO.engagement)),
      ci && !ci.avant && ci.bloc.coach && h('div', { class: 'g-now' }, h('span', { class: 'eyebrow' }, 'Semaine affichée'),
        h('p', null, h('b', null, 'S' + ci.n + ' / 12 · ' + ci.bloc.phase + ' · ' + ci.label), ' — ' + (ci.cle && ci.cle.coach ? ci.cle.coach.objectif : ci.bloc.coach.objectif)), cycleBar(ci)),
      gFold('01', 'Notre méthode', [
        h('p', { class: 'g-text' }, CO.methodeIntro),
        h('div', { class: 'g-two' },
          h('div', null, h('h3', { class: 'g-sub' }, 'Ce qui est fixé'), h('ul', { class: 'g-bullets' }, CO.fixe.map(t => h('li', null, t)))),
          h('div', null, h('h3', { class: 'g-sub' }, 'Ce qui reste libre'), h('ul', { class: 'g-bullets' }, CO.libre.map(t => h('li', null, t))))),
        h('h3', { class: 'g-sub' }, 'Règle de fonctionnement'), h('p', { class: 'g-text' }, CO.regle)
      ]),
      HY && HY.blocs[0].coach && gFold('02', 'Architecture des 12 semaines', [
        h('div', { class: 'g-phases' }, phasesRows().map(r => h('article', { class: 'g-phase' + (ci && !ci.avant && r.semaines.indexOf(ci.n) >= 0 ? ' is-now' : '') },
          h('div', { class: 'g-phase-head' }, h('b', null, r.phase), h('span', null, r.label)),
          h('p', null, r.objectif), h('p', { class: 'muted' }, '⚠ ' + r.vigilance)))),
        h('p', { class: 'hint' }, CO.architectureNote),
        h('h3', { class: 'g-sub' }, 'Logique de renouvellement'), h('p', { class: 'g-text' }, CO.renouvellement)
      ]),
      HY && HY.blocs[0].domaines && gFold('03', 'Objectifs par domaine', [
        Object.keys(HY.blocs[0].domaines).map(nom => h('div', { class: 'g-domain' }, h('h3', { class: 'g-sub' }, nom),
          h('dl', { class: 'g-list' }, HY.blocs.map(b => [h('dt', null, b.phase + ' · S' + b.debut + '–' + b.fin), h('dd', null, (b.domaines && b.domaines[nom]) || '—')])))),
        h('h3', { class: 'g-sub' }, 'Repères communs'), h('ul', { class: 'g-bullets' }, (CO.reperes || []).map(t => h('li', null, t)))
      ]),
      gFold('04', 'Accueillir tous les niveaux', [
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
      gFold('05', 'Validation des programmations', [
        h('p', { class: 'g-text' }, CO.validationIntro),
        h('dl', { class: 'g-list' }, CO.validation.map(v => [h('dt', null, v[0]), h('dd', null, v[1])])),
        h('h3', { class: 'g-sub' }, 'Circuit de validation'),
        h('dl', { class: 'g-list' }, CO.circuit.map(v => [h('dt', null, v[0]), h('dd', null, v[1])])),
        h('p', { class: 'hint' }, 'La trame est dans chaque séance : « Fiche coach » et « Adapter par niveau ».')
      ]),
      gFold('06', 'Suivi et bilan du cycle', [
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
        if (k && k.coach) rows.push({ phase: b.fin === 12 ? 'Review' : 'Consolidate', label: 'S' + b.fin, semaines: [b.fin], objectif: k.coach.objectif, vigilance: k.coach.vigilance });
      });
      return rows;
    }
  }

  // ----- Réglages -----
  function openSettings() {
    if (S.onglet === 'prog' && !confirmLeave()) return;
    S.onglet = 'reglages'; S.sheet = null; render(); window.scrollTo({ top: 0 });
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
    const a1 = pinField('a', 'Nouveau code');
    const c1 = pinField('c', 'Nouveau code');
    const c2 = pinField('c2', 'Confirmer');
    const inputOf = l => l.querySelector('input');
    const link = baseUrl();
    const cyc = HY && S.reglages && S.reglages.cycles ? S.reglages.cycles[HY.programme] : null;
    const thisMonday = mondayISO(todayISO());
    return h('div', { class: 'settings' },
      HY && h('section', { class: 'card' },
        h('h2', null, 'Cycle HYROX'),
        h('p', null, 'Date de la semaine 1. Le cycle repart seul après S12.'),
        h('div', { class: 'kv' }, h('span', null, 'Semaine 1'), h('b', null, !S.reglages ? '…' : cyc ? longDate(cyc) : 'Non réglée')),
        h('div', { class: 'settings-form' },
          h('label', { class: 'field' }, h('span', null, 'Nouvelle date'),
            h('input', { 'data-fid': 'cycle', type: 'date', value: S.cycleInput || cyc || thisMonday, oninput: e => { S.cycleInput = e.target.value; } })),
          h('button', { class: 'btn btn-primary', type: 'button', onclick: () => saveCycle(S.cycleInput || cyc || thisMonday) }, 'Enregistrer')),
        h('button', { class: 'btn btn-ghost btn-block', type: 'button', style: 'margin-top:10px', onclick: () => { if (window.confirm('Démarrer un nouveau cycle : cette semaine devient la semaine 1 ?')) saveCycle(thisMonday); } }, 'Cette semaine = S1')),
      h('section', { class: 'card' },
        h('h2', null, 'Code adhérents'),
        h('p', null, 'À donner aux clients.'),
        h('div', { class: 'kv' }, h('span', null, 'Code actuel'), h('span', { class: 'current-pin' }, S.reglages ? S.reglages.pinAdherents : '····')),
        h('div', { class: 'settings-form' }, a1,
          h('button', { class: 'btn btn-primary', type: 'button', onclick: () => changePins({ pinAdherents: inputOf(a1).value }, inputOf(a1)) }, 'Changer'))),
      h('section', { class: 'card' },
        h('h2', null, 'Code coach'),
        h('p', null, 'Réservé aux coachs.'),
        h('div', { class: 'settings-form' }, c1, h('span')),
        h('div', { class: 'settings-form', style: 'margin-top:10px' }, c2,
          h('button', { class: 'btn btn-primary', type: 'button', onclick: () => {
            const v = inputOf(c1).value;
            if (v !== inputOf(c2).value) return toast('Les deux codes coach ne sont pas identiques.', 'error');
            changePins({ pinCoach: v }, inputOf(c1), inputOf(c2));
          } }, 'Changer'))),
      h('section', { class: 'card' },
        h('h2', null, 'Le site'),
        h('div', { class: 'kv' }, h('span', null, 'Données'), DEMO ? h('span', { class: 'status-demo' }, 'Mode démo') : h('span', { class: 'status-ok' }, 'Google Sheet connecté')),
        h('div', { class: 'kv' }, h('code', null, link)),
        h('div', { class: 'stack' },
          h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => {
            const txt = '💪 Toute la programmation ' + CFG.NOM_STUDIO + ' est ici : ' + link + (S.reglages ? '\nCode d’accès : ' + S.reglages.pinAdherents : '') + '\nAstuce : ajoute la page à ton écran d’accueil 📲';
            window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
          } }, icon('chat'), 'Envoyer lien + code'),
          h('button', { class: 'btn btn-block', type: 'button', onclick: () => copyText(link, 'Lien du site copié ✓') }, icon('link'), 'Copier le lien'))),
      h('button', { class: 'btn btn-danger btn-block', type: 'button', onclick: () => { if (window.confirm('Se déconnecter de l’espace coach ?')) logout(); } }, icon('logout'), 'Se déconnecter'));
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
      if (e.key === 'Escape' && S.sheet) { closeSheet(); return; }
      if (S.role === 'coach' && !S.apercu && S.onglet === 'prog' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault(); if (S.dirty) saveDraft();
      }
    });
    // Glisser à gauche / à droite pour changer de jour (vue adhérent, jour)
    let tx = null, ty = 0, tt = 0;
    document.addEventListener('touchstart', e => {
      if (!S.role || !isClientView() || S.ecran !== 'prog' || S.vue !== 'jour' || S.sheet || e.touches.length !== 1) { tx = null; return; }
      if (e.target.closest('.days, .ctx-row, .jump-row, input, textarea, select, .bottomnav, .topbar')) { tx = null; return; }
      tx = e.touches[0].clientX; ty = e.touches[0].clientY; tt = Date.now();
    }, { passive: true });
    document.addEventListener('touchend', e => {
      if (tx == null) return;
      const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
      tx = null;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 45 && Date.now() - tt < 600) {
        goDay(iso(addDays(parseISO(S.day), dx < 0 ? 1 : -1)));
        window.scrollTo({ top: 0 });
      }
    }, { passive: true });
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
