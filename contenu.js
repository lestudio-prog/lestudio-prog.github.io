/*
 * ============================================================
 *  CONTENU DU STUDIO — textes du guide, niveaux, cycle HYROX.
 *  Garde les textes courts : une idée par ligne.
 * ============================================================
 */
window.STUDIO_CONTENU = {

  marque: {
    accroche: "Plus qu’une salle de sport.",
    accrocheRouge: "Un lieu où l’on se sent bien.",
    devise: ["Premium dans l’expérience.", "Accessible dans l’esprit.", "Exigeant dans le sport."]
  },

  // ---------- Un même cours, trois niveaux ----------
  niveauxTitre: "Un même cours. Trois niveaux.",
  niveauxTexte: "Même séance pour tous, charges adaptées. Tu peux changer de niveau à tout moment.",
  niveaux: [
    { id: "n1", num: 1, nom: "Foundation", sous: "Débutant", couleur: "#7FA142", texte: "Les bases et la confiance." },
    { id: "n2", num: 2, nom: "Progress", sous: "Modéré", couleur: "#EE7F2D", texte: "Plus d’autonomie, plus d’intensité." },
    { id: "n3", num: 3, nom: "Performance", sous: "Expert", couleur: "#E63A35", texte: "Technique fine, nouveaux défis." }
  ],

  // ---------- HYROX ----------
  hyrox: {
    programme: "hyrox",          // id du programme concerné (voir config.js)
    titre: "HYROX",
    sousTitre: "Cycle de 12 semaines",
    intro: "Rejoins le cycle quand tu veux : pas besoin de commencer en semaine 1.",

    axes: [
      { nom: "Strength", texte: "Force, portés, poussées" },
      { nom: "Running", texte: "Endurance et allures" },
      { nom: "Engine", texte: "Cardio, gestion de l’effort" },
      { nom: "HYROX Specific", texte: "Stations et transitions" }
    ],

    // Les 5 types de séances (proposés au coach et utilisés pour les conseils)
    typesSeance: [
      { nom: "Strength", texte: "Force spécifique HYROX" },
      { nom: "Running", texte: "Sortie zone 2 du dimanche" },
      { nom: "Running Specific", texte: "Course sous fatigue" },
      { nom: "Conditioning", texte: "Répéter les efforts" },
      { nom: "Shotout", texte: "Formats longs, régularité" }
    ],

    // Les 3 profils et les séances conseillées selon la fréquence
    profils: [
      { id: "runner", nom: "Runner", texte: "Tu cours bien : renforce la force et les stations.",
        plans: {
          "2": { texte: "Strength · Shotout", types: ["Strength", "Shotout"] },
          "3": { texte: "Strength · Shotout · Running Specific", types: ["Strength", "Shotout", "Running Specific"] },
          "4": { texte: "Strength · Shotout · Running Specific · Strength ou Conditioning", types: ["Strength", "Shotout", "Running Specific", "Conditioning"] }
        } },
      { id: "strong", nom: "Strong", texte: "Tu es fort : travaille la course.",
        plans: {
          "2": { texte: "Running Specific · Shotout ou Conditioning", types: ["Running Specific", "Shotout", "Conditioning"] },
          "3": { texte: "Running Specific · Shotout ou Conditioning · Running", types: ["Running Specific", "Shotout", "Conditioning", "Running"] },
          "4": { texte: "Running Specific · Shotout ou Conditioning · Running · Running Specific ou Conditioning", types: ["Running Specific", "Shotout", "Conditioning", "Running"] }
        } },
      { id: "hybrid", nom: "Hybrid", texte: "Profil équilibré : soigne les transitions.",
        plans: {
          "2": { texte: "Strength · Running Specific", types: ["Strength", "Running Specific"] },
          "3": { texte: "Strength · Running Specific · Shotout ou Conditioning", types: ["Strength", "Running Specific", "Shotout", "Conditioning"] },
          "4": { texte: "Strength · Running Specific · Shotout ou Conditioning · Running", types: ["Strength", "Running Specific", "Shotout", "Conditioning", "Running"] }
        } }
    ],
    noteProfils: "Dimanche : Running en zone 2, ouvert à tous.",

    // Les 3 blocs de 4 semaines (les repères coachs sont dans le script Google, privés)
    blocs: [
      { debut: 1, fin: 4, phase: "Build", objectif: "Construire", skills: "Wall balls + relance sled", skillsTexte: "Technique et relance après le sled", approche: "Technique, endurance facile" },
      { debut: 5, fin: 8, phase: "Develop", objectif: "Développer", skills: "BBJ + Grip", skillsTexte: "Économie de mouvement, grip sous fatigue", approche: "Charges, allure, enchaînements" },
      { debut: 9, fin: 12, phase: "Specific", objectif: "Spécifier", skills: "Ergs + Lunges", skillsTexte: "Ergos efficaces, lunges solides", approche: "Course après station, pacing" }
    ],

    // Progression dans chaque bloc de 4 semaines
    semainesBloc: ["Technique", "Volume", "Intensité", "Consolidation"],

    // Semaines repères (S4, S8, S12)
    semainesCles: {
      "4":  { titre: "Semaine bilan", texte: "Volume réduit, petit bilan.", bilan: "Qualité de mouvement, ressenti, régularité." },
      "8":  { titre: "Semaine bilan", texte: "Volume réduit, bilan intermédiaire.", bilan: "Repère de course ou d’effort ; maîtrise des stations." },
      "12": { titre: "Semaine test", texte: "Test adapté, puis récup.", bilan: "Même repère qu’avant ; objectif du cycle suivant." }
    },

    conseils: [
      "Tu ralentis aux stations → plus de Strength.",
      "La course te limite → plus de Running.",
      "Tu débutes → technique et régularité.",
      "Une course en vue → préviens les coachs."
    ],
    regles: [
      "Un jour de récup minimum. Une douleur ? Stop."
    ],
    bonObjectif: "Progresser à ton niveau. La régularité avant l’intensité."
  }
};
