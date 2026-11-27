/*
 * ============================================================
 *  CONTENU DU STUDIO — textes des guides, niveaux, cycle HYROX.
 *  Tu peux modifier les textes librement (garde les guillemets).
 * ============================================================
 */
window.STUDIO_CONTENU = {

  marque: {
    accroche: "Plus qu’une salle de sport.",
    accrocheRouge: "Un lieu où l’on se sent bien.",
    texte: [
      "Des espaces soignés, du matériel de qualité, un accompagnement personnalisé, un café partagé après l’entraînement…",
      "Nous faisons évoluer nos studios avec une ambition : vous offrir une expérience toujours meilleure, sans perdre notre convivialité."
    ],
    devise: ["Premium dans l’expérience.", "Accessible dans l’esprit.", "Exigeant dans le sport."]
  },

  // ---------- The Club Guide : un même cours, trois niveaux ----------
  niveauxTitre: "Un même cours. Trois niveaux.",
  niveauxTexte: [
    "Un entraînement commun, des charges, des mouvements et une intensité adaptés à chacun.",
    "Nos coachs vous accompagnent dans le choix de votre niveau, selon votre expérience, vos objectifs et votre forme du jour. Vous pouvez évoluer d’un niveau à l’autre, même au cours d’une séance."
  ],
  niveaux: [
    { id: "n1", num: 1, nom: "Foundation", sous: "Débutant", couleur: "#7FA142",
      texte: "Construire des bases solides, apprendre à maîtriser les mouvements et prendre confiance à chaque séance." },
    { id: "n2", num: 2, nom: "Progress", sous: "Modéré", couleur: "#EE7F2D",
      texte: "Développer ses capacités, gagner en autonomie et augmenter progressivement l’intensité." },
    { id: "n3", num: 3, nom: "Performance", sous: "Expert", couleur: "#E63A35",
      texte: "Affiner sa technique, optimiser ses performances et relever de nouveaux défis." }
  ],

  // ---------- HYROX Training System ----------
  hyrox: {
    programme: "hyrox",          // id du programme concerné (voir config.js)
    titre: "HYROX Training System",
    sousTitre: "Build & Progress · 12 semaines",
    intro: "Un cycle collectif de 12 semaines, renouvelable. Vous pouvez rejoindre les cours à tout moment : vous n’avez pas besoin de commencer en semaine 1.",

    axes: [
      { nom: "Strength", texte: "Force, stabilité, portés et poussées." },
      { nom: "Running", texte: "Endurance, allures et qualité de course." },
      { nom: "Engine", texte: "Capacité aérobie et gestion de l’effort." },
      { nom: "HYROX Specific", texte: "Stations, transitions et course sous fatigue." }
    ],

    // Les 5 types de séances (proposés au coach, et utilisés pour les conseils par profil)
    typesSeance: [
      { nom: "Strength", texte: "Force et renforcement spécifique HYROX." },
      { nom: "Running", texte: "Sortie du dimanche en zone 2 (endurance fondamentale)." },
      { nom: "Running Specific", texte: "Course sous fatigue et enchaînements course / stations." },
      { nom: "Conditioning", texte: "Capacité à répéter les efforts et à gérer la fatigue." },
      { nom: "Shotout", texte: "Formats longs, gestion des séries et régularité technique." }
    ],

    // Les 3 profils et les séances conseillées selon la fréquence
    profils: [
      { id: "runner", nom: "Runner", texte: "Dominante course : renforcer la force, les stations et l’endurance musculaire.",
        plans: {
          "2": { texte: "Strength + Shotout", types: ["Strength", "Shotout"] },
          "3": { texte: "Strength + Shotout + Running Specific", types: ["Strength", "Shotout", "Running Specific"] },
          "4": { texte: "Strength + Shotout + Running Specific, puis ajouter Strength ou Conditioning", types: ["Strength", "Shotout", "Running Specific", "Conditioning"] }
        } },
      { id: "strong", nom: "Strong", texte: "Dominante force : développer la course et le maintien de l’allure.",
        plans: {
          "2": { texte: "Running Specific + Shotout ou Conditioning", types: ["Running Specific", "Shotout", "Conditioning"] },
          "3": { texte: "Running Specific + Shotout ou Conditioning + Running", types: ["Running Specific", "Shotout", "Conditioning", "Running"] },
          "4": { texte: "Running Specific + Shotout ou Conditioning + Running, puis ajouter Running Specific ou Conditioning", types: ["Running Specific", "Shotout", "Conditioning", "Running"] }
        } },
      { id: "hybrid", nom: "Hybrid", texte: "Profil équilibré : optimiser les transitions et la gestion de l’effort.",
        plans: {
          "2": { texte: "Strength + Running Specific", types: ["Strength", "Running Specific"] },
          "3": { texte: "Strength + Running Specific + Shotout ou Conditioning", types: ["Strength", "Running Specific", "Shotout", "Conditioning"] },
          "4": { texte: "Strength + Running Specific + Shotout ou Conditioning, puis compléter avec Conditioning ou Shotout et Running", types: ["Strength", "Running Specific", "Shotout", "Conditioning", "Running"] }
        } }
    ],
    noteProfils: "Running du dimanche : zone 2 recommandée pour tous, selon la récupération. Au-delà de 3 séances, alterner les intensités et respecter les temps de récupération.",

    // Les 3 blocs de 4 semaines (skills roadmap). Les repères coachs sont dans le script Google (privés).
    blocs: [
      { debut: 1, fin: 4, phase: "Build", objectif: "Construire",
        skills: "Wall balls + relance sled", skillsTexte: "Technique, gestion des séries et reprise de course après le sled.",
        approche: "Technique, endurance facile, charges maîtrisées." },
      { debut: 5, fin: 8, phase: "Develop", objectif: "Développer",
        skills: "BBJ + Grip", skillsTexte: "Économie de mouvement et endurance de préhension sous fatigue.",
        approche: "Progression des charges, allure, enchaînements." },
      { debut: 9, fin: 12, phase: "Specific", objectif: "Spécifier",
        skills: "Ergs + Lunges", skillsTexte: "Efficacité sur les ergomètres et endurance musculaire pour mieux tenir les Lunges.",
        approche: "Course après station, pacing, transitions." }
    ],

    // Progression dans chaque bloc de 4 semaines
    semainesBloc: ["Technique", "Volume", "Intensité", "Consolidation"],

    // Semaines repères (gestion de la fatigue + bilans)
    semainesCles: {
      "4":  { titre: "Assimiler", texte: "Volume réduit et bilan court.",
              bilan: "Qualité de mouvement, ressenti, régularité." },
      "8":  { titre: "Assimiler", texte: "Volume réduit et bilan intermédiaire.",
              bilan: "Repère de course ou d’effort reproductible ; maîtrise des stations." },
      "12": { titre: "Évaluer", texte: "Test adapté et récupération.",
              bilan: "Même repère que précédemment ; bilan et objectif suivant." }
    },

    periodes: [
      ["S1–S3", "Construire", "Technique, endurance facile, charges maîtrisées"],
      ["S4", "Assimiler", "Volume réduit et bilan court"],
      ["S5–S7", "Développer", "Progression des charges, allure, enchaînements"],
      ["S8", "Assimiler", "Volume réduit et bilan intermédiaire"],
      ["S9–S11", "Spécifier", "Course après station, pacing, transitions"],
      ["S12", "Évaluer", "Test adapté et récupération"]
    ],
    rejoindre: "Un nouvel adhérent rejoint la semaine en cours. Le coach propose une version technique, un volume réduit et une intensité modérée si nécessaire. Il ne faut pas « rattraper » les semaines manquées.",
    cycleSuivant: "Un nouveau cycle de 12 semaines reprend les mêmes qualités avec des contenus et priorités renouvelés. Les acquis sont conservés ; les tests servent à ajuster les objectifs.",

    priorites: [
      "Je cours bien mais je ralentis aux stations : renforcer Strength et technique.",
      "Je suis fort mais la course me limite : renforcer Running et Engine.",
      "Je débute : privilégier la régularité, la technique et une intensité maîtrisée.",
      "Je prépare une course : signaler la date aux coachs pour ajuster la charge."
    ],
    regles: "Garder au moins une journée de récupération selon votre charge. Éviter de cumuler plusieurs séances très intenses sans récupération. En cas de douleur inhabituelle, arrêter l’exercice et prévenir le coach.",

    mesureIntro: "Des évaluations courtes, standardisées et adaptées au niveau sont proposées au fil du cycle. Ce ne sont pas des examens et elles ne nécessitent pas de simulation complète.",
    mesure: [
      ["Entrée dans le cycle", "Expérience, objectif, tolérance à l’effort, repères techniques."],
      ["S4", "Qualité de mouvement, ressenti, régularité."],
      ["S8", "Repère de course ou d’effort reproductible ; maîtrise des stations."],
      ["S12", "Même repère que précédemment ; bilan et objectif suivant."]
    ],
    bonObjectif: "Progresser durablement, à son niveau. La régularité et la qualité d’exécution comptent davantage que le fait de terminer chaque séance au maximum de ses capacités."
  }
};
