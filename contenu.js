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
  niveauxTexte: "Le niveau peut varier selon le mouvement et la séance. Demandez conseil à votre coach.",
  niveaux: [
    { id: "n1", num: 1, nom: "Foundation", sous: "Débutant", couleur: "#7FA142", texte: "Découvrir les mouvements, construire les bases, maîtriser la technique avec des adaptations." },
    { id: "n2", num: 2, nom: "Progress", sous: "Modéré", couleur: "#EE7F2D", texte: "Consolider les acquis et augmenter progressivement les exigences." },
    { id: "n3", num: 3, nom: "Performance", sous: "Expert", couleur: "#E63A35", texte: "Des exigences de pratique avancée, sans négliger la qualité technique." }
  ],

  // ---------- HYROX : textes officiels (document éditorial) ----------
  hyrox: {
    programme: "hyrox",          // id du programme concerné (voir config.js)
    titre: "Programmation HYROX",
    sousTitre: "Bienvenue",
    accueil: [
      "Une préparation structurée, progressive et adaptée à votre profil : développer les qualités de l’épreuve, apprendre à gérer vos efforts et progresser durablement, que vous prépariez votre premier HYROX ou cherchiez la performance.",
      "Identifiez votre profil, choisissez vos cours et construisez votre semaine. Nos coachs sont là pour vous accompagner."
    ],

    // Les formats (le Running zone 2 est une sortie, pas un cours)
    typesSeance: [
      { nom: "Strength", texte: "Développer la force et l’endurance musculaire nécessaires aux stations. Qualité du mouvement et charge adaptée, sans transformer la séance en épreuve cardio." },
      { nom: "Compromised Running", texte: "Courir efficacement sous fatigue, retrouver son allure après les stations, maîtriser les transitions." },
      { nom: "Conditioning", duree: "45 min", texte: "Développer les capacités cardiovasculaires et musculaires. L’intensité varie selon l’objectif de la séance." },
      { nom: "Shotout", duree: "1 h 15", texte: "Format long spécifique HYROX : enchaînements, gestion de l’effort, efficacité dans la durée." },
      { nom: "Running", horsCours: true, texte: "Sortie en zone 2, notamment le dimanche." }
    ],

    // Les 3 profils et la semaine type
    profils: [
      { id: "runner", nom: "Runner", texte: "À l’aise en course. Priorité : force, endurance musculaire et efficacité sur les stations.",
        priorite: "Strength · Compromised Running · Shotout",
        plans: {
          "2": { texte: "Strength + Shotout", types: ["Strength", "Shotout"] },
          "3": { texte: "Strength + Shotout + Compromised Running", types: ["Strength", "Shotout", "Compromised Running"] },
          "4": { texte: "Strength + Shotout + Compromised Running, puis Strength ou Conditioning selon les besoins", types: ["Strength", "Shotout", "Compromised Running", "Conditioning"] }
        } },
      { id: "strong", nom: "Strong", texte: "À l’aise sur les stations et la force. Priorité : endurance et capacité à courir sous fatigue.",
        priorite: "Compromised Running · Conditioning ou Shotout · zone 2",
        plans: {
          "2": { texte: "Compromised Running + Conditioning ou Shotout", types: ["Compromised Running", "Conditioning", "Shotout"] },
          "3": { texte: "Compromised Running + Conditioning ou Shotout + sortie Running en zone 2", types: ["Compromised Running", "Conditioning", "Shotout", "Running"] },
          "4": { texte: "La base à 3, puis Compromised Running ou Conditioning selon les besoins", types: ["Compromised Running", "Conditioning", "Shotout", "Running"] }
        } },
      { id: "hybrid", nom: "Hybrid", texte: "Profil équilibré. Priorité : toutes les qualités HYROX, en entretenant la force.",
        priorite: "Strength · Compromised Running · Conditioning · Shotout",
        plans: {
          "2": { texte: "Strength + Compromised Running", types: ["Strength", "Compromised Running"] },
          "3": { texte: "Strength + Compromised Running + Shotout ou Conditioning", types: ["Strength", "Compromised Running", "Shotout", "Conditioning"] },
          "4": { texte: "La base à 3, puis Conditioning ou Shotout et une sortie Running", types: ["Strength", "Compromised Running", "Shotout", "Conditioning", "Running"] }
        } }
    ],
    noteProfil: "Votre profil est un repère, pas une catégorie définitive. Il évolue avec votre progression.",
    noteProfils: "Pensez à une sortie en zone 2, notamment le dimanche.",
    conseilSemaine: "Adaptez vos séances à votre profil, vos objectifs et votre récupération. Une à deux séances cardio très intenses par semaine : c’est un repère, à individualiser.",

    zone2: [
      "Pensez à intégrer une sortie en zone 2 dans votre semaine, notamment le dimanche. Elle développe votre endurance aérobie à une intensité contrôlée.",
      "Elle peut compléter ou remplacer une séance selon votre volume et votre récupération. C’est une sortie, pas un cours collectif."
    ],

    // Cycles de 4 semaines (3 cycles = un trimestre, puis ça repart)
    cycleIntro: "Des objectifs techniques communs sont intégrés aux cours pour développer, cycle après cycle, la maîtrise des stations.",
    blocs: [
      { debut: 1, fin: 4, phase: "Cycle 1", skills: "Wall Balls et relance après Sled", skillsTexte: "Objectif technique commun du cycle" },
      { debut: 5, fin: 8, phase: "Cycle 2", skills: "Burpee Broad Jumps et Grip", skillsTexte: "À confirmer", aConfirmer: true },
      { debut: 9, fin: 12, phase: "Cycle 3", skills: "Ergs et Lunges", skillsTexte: "À confirmer", aConfirmer: true }
    ],
    semainesBloc: ["Technique et repères", "Volume", "Intensité", "Consolidation"],
    semainesCles: { "4": {}, "8": {}, "12": {} },

    culture: [
      "Chaque séance a une intention. Une zone 2 reste une zone 2, une allure seuil reste une allure seuil. Dépasser la consigne ne signifie pas mieux s’entraîner.",
      "En HYROX, la performance est globale : courir très vite pour perdre ensuite de longues minutes sur les Wall Balls n’est pas une stratégie efficace. Répartissez votre effort.",
      "La fatigue n’est pas à elle seule un indicateur de progression. Respectez la technique, adaptez-vous à votre forme et privilégiez la régularité."
    ],
    devise: "La performance se construit. Elle ne se précipite pas."
  }
};
