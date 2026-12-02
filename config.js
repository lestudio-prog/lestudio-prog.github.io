/*
 * ============================================================
 *  RÉGLAGES DU SITE
 *  (les textes des guides sont dans contenu.js)
 * ============================================================
 */
window.STUDIO_CONFIG = {
  // URL de ton Google Apps Script (elle finit par /exec). Voir GUIDE.md.
  // Vide = MODE DÉMO : données sur l'appareil, codes 1234 (adhérents) et 0000 (coach).
  API_URL: "https://script.google.com/macros/s/AKfycbwlhU4ohIPtwxXnE8LPZUj6tvDF4Wbw3HdXBCK7Xsg_RhRTSY4yOP1l1PS0gtkpZwgn/exec",

  NOM_STUDIO: "Le Studio",
  SOUS_TITRE: "Social Club",

  // Rouge du studio (#RRGGBB)
  COULEUR: "#D7262E",

  // Logo optionnel : mets le fichier dans ce dossier et écris son nom, ex. "logo.png".
  LOGO: "",

  // Programmes affichés en onglets. Ne change plus l'"id" une fois des séances enregistrées.
  // "types" = les types de séance proposés au coach (laisser [] pour aucun).
  PROGRAMMES: [
    { id: "hyrox", nom: "Spé HYROX", types: ["Strength", "Compromised Running", "Conditioning", "Shotout", "Running"] },
    { id: "athx", nom: "Spé ATHX", types: [] }
  ]
};
