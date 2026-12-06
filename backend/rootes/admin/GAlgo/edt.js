class EmploiDuTemps {
  constructor() {
    this.seance = [];
    this.professeurs = [];
    this.classes = [];
    this.matieres = [];
    this.salles = [];
    this.creneaux = [];
    // Matières prioritaires qui doivent avoir 2 séances par semaine
    this.matieresPrioritaires = ['arabe', 'mathématiques', 'français', 'sciences', 'anglais'];
  }

  ajouterSeance(seance) {
    if (!this.verifierConflits(seance)) {
      this.seance.push(seance);
      return true;
    }
    return false;
  }

  verifierConflits(nouvelleSeance) {
    return this.seance.some(seance =>
      seance.jour === nouvelleSeance.jour &&
      this.horairesSeRecoupent(seance, nouvelleSeance) &&
      (
        seance.professeur === nouvelleSeance.professeur ||
        seance.salle === nouvelleSeance.salle ||
        seance.classe === nouvelleSeance.classe
      )
    );
  }

  horairesSeRecoupent(seance1, seance2) {
    const debut1 = this.convertirHeureEnMinutes(seance1.heureDebut);
    const fin1 = this.convertirHeureEnMinutes(seance1.heureFin);
    const debut2 = this.convertirHeureEnMinutes(seance2.heureDebut);
    const fin2 = this.convertirHeureEnMinutes(seance2.heureFin);
    
    return debut1 < fin2 && fin1 > debut2;
  }

  convertirHeureEnMinutes(heure) {
    if (typeof heure === 'string') {
      const [h, m] = heure.split(':').map(Number);
      return h * 60 + m;
    }
    return parseFloat(heure) * 60;
  }

  // Compter combien de séances une matière a déjà pour une classe donnée
  compterSeancesMatiere(classeId, matiereId) {
    return this.seance.filter(seance => 
      seance.classe === classeId && seance.matiere === matiereId
    ).length;
  }

  // RÈGLE : une classe a UN SEUL professeur par matière.
  // Retourne l'id (texte) du professeur déjà affecté à (classe, matière), ou null si rien n'est placé.
  profFixe(classeId, matiereId) {
    const s = this.seance.find(x => String(x.classe) === String(classeId) && String(x.matiere) === String(matiereId));
    return s ? String(s.professeur) : null;
  }

  // Change le professeur de TOUTES les séances (classe, matière) d'un coup, tout ou rien :
  // si une seule séance entre en conflit avec le nouveau professeur, rien n'est modifié.
  reaffecterGroupe(classeId, matiereId, prof) {
    const profId = prof.id_prof || prof.id;
    const groupe = this.seance.filter(x => String(x.classe) === String(classeId) && String(x.matiere) === String(matiereId));
    if (!groupe.length) return true;
    const copie = this.seance.slice();
    this.seance = this.seance.filter(x => !groupe.includes(x));
    const modifiees = [];
    for (const x of groupe) {
      const n = { ...x, professeur: profId };
      if (this.verifierConflits(n)) { this.seance = copie; return false; }
      this.seance.push(n);
      modifiees.push(n);
    }
    return true;
  }

  // Filet de sécurité : si une (classe, matière) a quand même plusieurs professeurs, on les unifie.
  // Retourne le nombre de groupes qui restent impossibles à unifier (normalement 0).
  normaliserProfsParClasse() {
    let restants = 0;
    for (const classe of this.classes) {
      const classeId = classe.id_classe || classe.id;
      for (const matiere of this.matieres) {
        const matiereId = matiere.id_matiere || matiere.id;
        const groupe = this.seance.filter(x => String(x.classe) === String(classeId) && String(x.matiere) === String(matiereId));
        const profs = [...new Set(groupe.map(x => String(x.professeur)))];
        if (profs.length < 2) continue;
        // on essaie d'abord le professeur le plus présent, puis les autres
        profs.sort((a, b) => groupe.filter(x => String(x.professeur) === b).length - groupe.filter(x => String(x.professeur) === a).length);
        const ok = profs.some(id => {
          const p = this.professeurs.find(pp => String(pp.id_prof || pp.id) === id);
          return p && this.reaffecterGroupe(classeId, matiereId, p);
        });
        if (!ok) restants++;
      }
    }
    return restants;
  }

  // Nombre de (classe, matière) ayant plus d'un professeur (doit toujours être 0)
  compterClassesMultiProfs() {
    const m = new Map();
    for (const x of this.seance) {
      const k = `${x.classe}|${x.matiere}`;
      if (!m.has(k)) m.set(k, new Set());
      m.get(k).add(String(x.professeur));
    }
    return [...m.values()].filter(set => set.size > 1).length;
  }

  // Vérifier si une matière est prioritaire (doit avoir 2 séances)
  estMatierePrioritaire(nomMatiere) {
    const nom = nomMatiere.toLowerCase();
    return this.matieresPrioritaires.some(mp => nom.includes(mp));
  }

  // Calculer combien de séances sont nécessaires pour une matière
  getNombreSeancesNecessaires(matiere) {
    return this.estMatierePrioritaire(matiere.nom) ? 2 : 1;
  }

  static genererAleatoire(config) {
    const edt = new EmploiDuTemps();

    edt.professeurs = config.professeurs || [];
    edt.salles = config.salles || [];
    edt.classes = config.classes || [];
    edt.matieres = config.matieres || [];
    edt.creneaux = config.creneaux || [];

    if (!edt.matieres.length || !edt.professeurs.length || !edt.classes.length ||
        !edt.salles.length || !edt.creneaux.length) {
      console.warn("Configuration incomplète.");
      return edt;
    }

    console.log(`Génération EDT: ${edt.classes.length} classes, ${edt.matieres.length} matières`);

    // 1. Toutes les séances à placer, pour toutes les classes
    const taches = [];
    for (const classe of edt.classes) {
      for (const matiere of edt.matieres) {
        const nombreSeances = edt.getNombreSeancesNecessaires(matiere);
        for (let i = 0; i < nombreSeances; i++) {
          taches.push({ classe, matiere, numeroSeance: i + 1, alea: Math.random() });
        }
      }
    }

    // 2. Ordre de placement ÉQUITABLE : on place d'abord la 1re séance de chaque matière pour
    //    TOUTES les classes, puis la 2e. Un professeur n'a que 20 créneaux par semaine : si on
    //    remplissait classe après classe, les premières classes épuiseraient ses disponibilités
    //    et les dernières n'auraient plus rien. Ici, le manque éventuel est réparti entre les classes.
    taches.sort((a, b) => (a.numeroSeance - b.numeroSeance) || (a.alea - b.alea));

    let index = 0;
    let nonPlacees = 0;

    for (const { classe, matiere, numeroSeance } of taches) {
      if (edt.placerSeance(classe, matiere, numeroSeance, index)) {
        index++;
      } else {
        nonPlacees++;
      }
    }

    console.log(`\n=== Résumé de génération ===`);
    console.log(`Total séances créées: ${edt.seance.length} (non placées : ${nonPlacees})`);

    return edt;
  }

  // Place UNE séance (classe, matière) dans le premier créneau libre trouvé.
  // Retourne true si la séance a été placée. Ne supprime jamais une séance existante.
  placerSeance(classe, matiere, numeroSeance, index = this.seance.length, essaiReaffectation = true) {
    // Professeurs capables d'enseigner la matière : le titulaire d'abord, puis les suppléants
    const idsProfs = [matiere.professeur, ...(matiere.suppleants || [])].map(String);
    let profsMatiere = idsProfs
      .map(id => this.professeurs.find(p => String(p.id) === id || String(p.id_prof) === id))
      .filter(Boolean);
    if (!profsMatiere.length) {
      console.warn(`    ✗ Aucun professeur trouvé pour ${matiere.nom}`);
      return false;
    }
    this.trierProfsParCharge(profsMatiere, matiere);

    // Un seul professeur par matière et par classe : si la classe a déjà une séance de cette
    // matière, on garde forcément le même professeur.
    const classeIdPin = classe.id_classe || classe.id;
    const matiereIdPin = matiere.id_matiere || matiere.id;
    const fixe = this.profFixe(classeIdPin, matiereIdPin);
    if (fixe) profsMatiere = profsMatiere.filter(p => String(p.id_prof || p.id) === fixe);

    const sallesPossibles = this.sallesPossibles(matiere);
    if (!sallesPossibles.length) {
      console.warn(`    ✗ Aucune salle disponible pour ${matiere.nom}`);
      return false;
    }

    const creneauxMelanges = [...this.creneaux].sort(() => Math.random() - 0.5);
    // 2e séance d'une matière prioritaire : on préfère un autre jour que la 1re
    const creneauxFiltres = this.estMatierePrioritaire(matiere.nom) && numeroSeance > 1
      ? this.filtrerCreneauxPourMatierePrioritaire(classe, matiere, creneauxMelanges)
      : creneauxMelanges;

    for (const creneau of creneauxFiltres) {
      if (!creneau.h_début || !creneau.h_fin) continue;

      // On essaie toutes les salles adaptées et tous les professeurs de la matière
      const essais = [];
      for (const salle of [...sallesPossibles].sort(() => Math.random() - 0.5)) {
        for (const prof of profsMatiere) essais.push({ salle, prof });
      }
      for (const { salle, prof } of essais) {
        const tentativeSeance = {
          id: `seance_${index}_${Math.random().toString(36).slice(2, 8)}`,
          matiere: matiere.id_matiere || matiere.id,
          professeur: prof.id_prof || prof.id,
          salle: salle.id_salle || salle.id,
          classe: classe.id_classe || classe.id,
          jour: creneau.jour,
          heureDebut: creneau.h_début,
          heureFin: creneau.h_fin,
          id_creneau: creneau.id_créneau || creneau.id_creneau || null
        };
        if (this.ajouterSeance(tentativeSeance)) return true;
      }
    }

    // Le professeur déjà affecté n'a plus aucun créneau libre : on change de professeur pour TOUTE
    // la matière de cette classe (anciennes séances comprises), jamais pour une seule séance.
    if (fixe && essaiReaffectation) {
      const autres = idsProfs
        .filter(id => id !== fixe)
        .map(id => this.professeurs.find(p => String(p.id) === id || String(p.id_prof) === id))
        .filter(Boolean);
      for (const autre of autres) {
        if (this.reaffecterGroupe(classeIdPin, matiereIdPin, autre) &&
            this.placerSeance(classe, matiere, numeroSeance, index, false)) return true;
      }
    }

    console.warn(`    ✗ Aucun créneau libre pour ${classe.nom} - ${matiere.nom} (séance ${numeroSeance})`);
    return false;
  }

  // Réparation : place toutes les séances manquantes (après croisement, mutation ou génération).
  // Les matières prioritaires sont traitées en premier, puis les autres.
  completer() {
    const manquantes = [];
    for (const classe of this.classes) {
      const classeId = classe.id_classe || classe.id;
      for (const matiere of this.matieres) {
        const matiereId = matiere.id_matiere || matiere.id;
        const attendu = this.getNombreSeancesNecessaires(matiere);
        const actuel = this.compterSeancesMatiere(classeId, matiereId);
        for (let n = actuel; n < attendu; n++) {
          manquantes.push({ classe, matiere, numeroSeance: n + 1, alea: Math.random() });
        }
      }
    }
    manquantes.sort((a, b) => (a.numeroSeance - b.numeroSeance) || (a.alea - b.alea));
    let placees = 0;
    for (const { classe, matiere, numeroSeance } of manquantes) {
      if (this.placerSeance(classe, matiere, numeroSeance) ||
          this.placerAvecEjection(classe, matiere, numeroSeance)) placees++;
    }
    return { placees, restantes: manquantes.length - placees };
  }

  // Dernier recours quand aucun créneau n'est libre : on cherche un créneau où UNE seule séance
  // bloque (même professeur, salle ou classe), on la retire, on place la nouvelle séance, puis on
  // replace la séance retirée ailleurs. Si ce n'est pas possible, tout est annulé (rien n'est perdu).
  placerAvecEjection(classe, matiere, numeroSeance) {
    const idsProfs = [matiere.professeur, ...(matiere.suppleants || [])].map(String);
    let profsMatiere = idsProfs
      .map(id => this.professeurs.find(p => String(p.id) === id || String(p.id_prof) === id))
      .filter(Boolean);
    const sallesPossibles = this.sallesPossibles(matiere);
    if (!profsMatiere.length || !sallesPossibles.length) return false;
    this.trierProfsParCharge(profsMatiere, matiere);

    const classeId = classe.id_classe || classe.id;
    const matiereId = matiere.id_matiere || matiere.id;
    // un seul professeur par matière et par classe
    const fixe = this.profFixe(classeId, matiereId);
    if (fixe) profsMatiere = profsMatiere.filter(p => String(p.id_prof || p.id) === fixe);
    if (!profsMatiere.length) return false;
    const creneaux = [...this.creneaux].sort(() => Math.random() - 0.5);

    for (const creneau of creneaux) {
      if (!creneau.h_début || !creneau.h_fin) continue;
      // pas deux fois la même matière le même jour pour la même classe
      if (this.seance.some(x => x.classe === classeId && x.matiere === matiereId && x.jour === creneau.jour)) continue;

      for (const salle of [...sallesPossibles].sort(() => Math.random() - 0.5)) {
        for (const prof of profsMatiere) {
          const nouvelle = {
            id: `ejection_${Math.random().toString(36).slice(2, 10)}`,
            matiere: matiereId,
            professeur: prof.id_prof || prof.id,
            salle: salle.id_salle || salle.id,
            classe: classeId,
            jour: creneau.jour,
            heureDebut: creneau.h_début,
            heureFin: creneau.h_fin,
            id_creneau: creneau.id_créneau || creneau.id_creneau || null
          };
          const bloquantes = this.seance.filter(x =>
            x.jour === nouvelle.jour && this.horairesSeRecoupent(x, nouvelle) &&
            (x.professeur === nouvelle.professeur || x.salle === nouvelle.salle || x.classe === nouvelle.classe));
          if (bloquantes.length !== 1) continue;

          const bloquante = bloquantes[0];
          const posOrigine = this.seance.indexOf(bloquante);
          const classeB = this.classes.find(c => (c.id_classe || c.id) === bloquante.classe);
          const matiereB = this.matieres.find(m => String(m.id_matiere || m.id) === String(bloquante.matiere));
          if (!classeB || !matiereB) continue;

          this.seance.splice(posOrigine, 1);          // 1. on retire la séance bloquante
          this.seance.push(nouvelle);                   // 2. on place la nouvelle
          const avant = this.seance.length;
          if (this.placerSeance(classeB, matiereB, 2)) { // 3. on replace la séance retirée
            return true;
          }
          // échec : on annule tout
          this.seance.splice(this.seance.indexOf(nouvelle), 1);
          this.seance.splice(posOrigine, 0, bloquante);
        }
      }
    }
    return false;
  }

  // ---------- Compacité : moins de trous, pas de journée à un seul cours ----------

  // Rang de chaque créneau dans sa journée (0 = premier cours de la matinée)
  _indexCreneaux() {
    const parJour = {};
    for (const c of this.creneaux) (parJour[c.jour] = parJour[c.jour] || []).push(c);
    const idx = {};
    for (const jour of Object.keys(parJour)) {
      parJour[jour].sort((a, b) => this.convertirHeureEnMinutes(a.h_début) - this.convertirHeureEnMinutes(b.h_début));
      parJour[jour].forEach((c, i) => { idx[`${jour}|${c.h_début}`] = i; });
    }
    return idx;
  }

  // Coût d'une classe : trous entre deux cours, journées à un seul cours, début tardif
  coutClasse(classeId, idx = this._indexCreneaux()) {
    const parJour = {};
    for (const s of this.seance) {
      if (s.classe !== classeId) continue;
      (parJour[s.jour] = parJour[s.jour] || []).push(idx[`${s.jour}|${s.heureDebut}`] ?? 0);
    }
    let cout = 0, trous = 0, isoles = 0;
    for (const rangs of Object.values(parJour)) {
      const n = rangs.length;
      const min = Math.min(...rangs), max = Math.max(...rangs);
      const t = (max - min + 1) - n;
      trous += t;
      cout += t * 10;
      if (n === 1) { isoles++; cout += 25; }
      cout += min * 2; // on préfère commencer par le premier cours
    }
    return { cout, trous, isoles };
  }

  // Résumé de qualité sur toutes les classes (pour l'affichage / le rapport)
  qualiteCompacite() {
    const idx = this._indexCreneaux();
    let trous = 0, joursIsoles = 0;
    for (const classe of this.classes) {
      const r = this.coutClasse(classe.id_classe || classe.id, idx);
      trous += r.trous;
      joursIsoles += r.isoles;
    }
    return { trous, joursIsoles };
  }

  // Recuit simulé : déplace des séances une à une vers un autre créneau libre pour compacter
  // les journées, sans jamais créer de conflit (professeur, salle, classe) ni mettre deux fois
  // la même matière le même jour pour une classe.
  optimiserCompacite(iterations = 60000) {
    if (!this.seance.length || !this.creneaux.length) return this.qualiteCompacite();
    const idx = this._indexCreneaux();
    const couts = {};
    let total = 0;
    for (const classe of this.classes) {
      const id = classe.id_classe || classe.id;
      couts[id] = this.coutClasse(id, idx).cout;
      total += couts[id];
    }
    let meilleurTotal = total;
    let meilleurEtat = this.seance.map(s => ({ ...s }));

    for (let it = 0; it < iterations; it++) {
      const T = 6 * (1 - it / iterations) + 0.05; // température décroissante
      const i = Math.floor(Math.random() * this.seance.length);
      const s = this.seance[i];
      const c = this.creneaux[Math.floor(Math.random() * this.creneaux.length)];
      if (!c.h_début || !c.h_fin) continue;
      if (c.jour === s.jour && c.h_début === s.heureDebut) continue;
      if (this.seance.some(o => o !== s && o.classe === s.classe && o.matiere === s.matiere && o.jour === c.jour)) continue;

      const matiere = this.matieres.find(m => String(m.id_matiere || m.id) === String(s.matiere));
      this.seance.splice(i, 1); // retrait temporaire

      const candidat = {
        ...s, jour: c.jour, heureDebut: c.h_début, heureFin: c.h_fin,
        id_creneau: c.id_créneau || c.id_creneau || null
      };
      const salles = [s.salle, ...(matiere ? this.sallesPossibles(matiere).map(x => x.id_salle || x.id) : [])]
        .filter((x, k, a) => a.indexOf(x) === k);
      let place = false;
      for (const salle of salles) {
        candidat.salle = salle;
        if (!this.verifierConflits(candidat)) { place = true; break; }
      }

      if (place) {
        this.seance.splice(i, 0, candidat);
        const nouveau = this.coutClasse(s.classe, idx).cout;
        const delta = nouveau - couts[s.classe];
        if (delta <= 0 || Math.random() < Math.exp(-delta / T)) {
          couts[s.classe] = nouveau;
          total += delta;
          if (total < meilleurTotal) {
            meilleurTotal = total;
            meilleurEtat = this.seance.map(x => ({ ...x }));
          }
          continue;
        }
        this.seance.splice(i, 1);
      }
      this.seance.splice(i, 0, s); // annulation
    }

    this.seance = meilleurEtat; // on garde le meilleur état rencontré
    return this.qualiteCompacite();
  }

  // ---------- Répartition équitable des séances entre professeurs d'une même matière ----------

  // Identifiants (texte) des professeurs pouvant enseigner une matière : titulaire + suppléants
  idsProfsMatiere(matiere) {
    return [matiere.professeur, ...(matiere.suppleants || [])].map(String).filter((v, i, a) => a.indexOf(v) === i);
  }

  chargeProfMatiere(profId, matiereId) {
    return this.seance.filter(x => String(x.matiere) === String(matiereId) && String(x.professeur) === String(profId)).length;
  }

  // Trie (en place) les professeurs du moins chargé au plus chargé pour cette matière (égalité : au hasard)
  trierProfsParCharge(profs, matiere) {
    const matiereId = matiere.id_matiere || matiere.id;
    const charge = new Map(profs.map(p => [p, this.chargeProfMatiere(p.id_prof || p.id, matiereId) + Math.random() * 0.5]));
    profs.sort((a, b) => charge.get(a) - charge.get(b));
    return profs;
  }

  // Équilibre la charge entre les professeurs d'une même matière en transférant des CLASSES entières
  // (toutes les séances de la matière pour cette classe) du professeur le plus chargé vers le moins
  // chargé. Ainsi une classe garde toujours un seul professeur par matière.
  // Un transfert n'a lieu que si le remplaçant est libre à tous ces moments (aucun conflit possible).
  equilibrerProfs() {
    let deplacements = 0;
    for (const matiere of this.matieres) {
      const matiereId = String(matiere.id_matiere || matiere.id);
      const ids = this.idsProfsMatiere(matiere);
      if (ids.length < 2) continue;

      let garde = 0, progres = true;
      while (progres && garde++ < 1000) {
        progres = false;
        const charges = ids
          .map(id => ({ id, n: this.chargeProfMatiere(id, matiereId) }))
          .sort((a, b) => a.n - b.n);
        const haut = charges[charges.length - 1];
        if (haut.n - charges[0].n <= 1) break;

        // classes actuellement enseignées par le professeur le plus chargé, avec leur nombre de séances
        const groupes = {};
        for (const x of this.seance) {
          if (String(x.matiere) === matiereId && String(x.professeur) === haut.id) {
            groupes[x.classe] = (groupes[x.classe] || 0) + 1;
          }
        }
        const candidats = Object.entries(groupes).sort(() => Math.random() - 0.5);

        trouve: for (const [classeId, g] of candidats) {
          for (const cible of charges) {
            // le transfert doit réduire l'écart (sinon on risque de boucler)
            if (cible.id === haut.id || g >= haut.n - cible.n) continue;
            const profCible = this.professeurs.find(p => String(p.id_prof || p.id) === cible.id);
            if (!profCible) continue;
            if (this.reaffecterGroupe(classeId, matiereId, profCible)) {
              deplacements++;
              progres = true;
              break trouve;
            }
          }
        }
      }
    }
    return deplacements;
  }

  // Rapport : pour chaque matière à plusieurs professeurs, nombre de séances par professeur
  repartitionProfs() {
    const rapport = [];
    for (const matiere of this.matieres) {
      const matiereId = matiere.id_matiere || matiere.id;
      const ids = this.idsProfsMatiere(matiere);
      if (ids.length < 2) continue;
      rapport.push({
        matiere: matiere.nom,
        professeurs: ids.map(id => {
          const p = this.professeurs.find(pp => String(pp.id_prof || pp.id) === id);
          return { nom: p ? `${p.nom} ${p.prénom || p.prenom || ''}`.trim() : id, seances: this.chargeProfMatiere(id, matiereId) };
        })
      });
    }
    return rapport;
  }

  filtrerCreneauxPourMatierePrioritaire(classe, matiere, creneaux) {
    const seancesExistantes = this.seance.filter(s => 
      s.classe === (classe.id_classe || classe.id) && 
      s.matiere === (matiere.id_matiere || matiere.id)
    );

    if (seancesExistantes.length === 0) {
      return creneaux; // Première séance, pas de restriction
    }

    // Récupérer les jours où cette matière a déjà des séances pour cette classe
    const joursOccupes = seancesExistantes.map(s => s.jour);
    
    // Filtrer pour éviter les jours déjà occupés
    const creneauxLibres = creneaux.filter(c => !joursOccupes.includes(c.jour));
    
    // Si aucun créneau libre dans d'autres jours, utiliser tous les créneaux
    return creneauxLibres.length > 0 ? creneauxLibres : creneaux;
  }

  choisirSalle(matiere) {
    const nomMatiere = (matiere.nom || '').toLowerCase();
    
    if (nomMatiere.includes('informatique')) {
      return this.salles.find(s => (s.nom || '').toLowerCase().includes('informatique'));
    } else if (nomMatiere.includes('sport')) {
      return this.salles.find(s => (s.nom || '').toLowerCase().includes('sport'));
    } else {
      // Exclure la bibliothèque et les salles spécialisées
      const sallesDisponibles = this.salles.filter(s => {
        const nomSalle = (s.nom || '').toLowerCase();
        return !nomSalle.includes('bibliothèque') && 
               !nomSalle.includes('informatique') && 
               !nomSalle.includes('sport');
      });
      
      if (sallesDisponibles.length === 0) {
        // Si aucune salle généraliste, utiliser n'importe quelle salle sauf bibliothèque
        const autresSalles = this.salles.filter(s => 
          !(s.nom || '').toLowerCase().includes('bibliothèque')
        );
        return autresSalles[Math.floor(Math.random() * autresSalles.length)];
      }
      
      return sallesDisponibles[Math.floor(Math.random() * sallesDisponibles.length)];
    }
  }

  // Ancienne version : supprimait une séance d'une AUTRE classe (toujours la plus ancienne, donc
  // celle de la première classe) pour "faire de la place", ce qui vidait la première classe.
  // Elle ne supprime plus rien : une séance impossible à placer reste simplement non placée.
  resoudreConflit(classe, matiere, prof, salle) {
    return false;
  }

  // Toutes les salles adaptées à une matière (informatique, sport, ou salle de classe ordinaire)
  sallesPossibles(matiere) {
    const nomMatiere = (matiere.nom || '').toLowerCase();
    const nom = (s) => (s.nom || '').toLowerCase();

    if (nomMatiere.includes('informatique')) {
      return this.salles.filter(s => nom(s).includes('informatique'));
    }
    if (nomMatiere.includes('sport')) {
      return this.salles.filter(s => nom(s).includes('sport'));
    }
    const ordinaires = this.salles.filter(s =>
      !nom(s).includes('bibliothèque') && !nom(s).includes('informatique') && !nom(s).includes('sport')
    );
    return ordinaires.length ? ordinaires : this.salles.filter(s => !nom(s).includes('bibliothèque'));
  }

  formaterPourAffichage() {
    const planning = {};
    const jours = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];

    jours.forEach(jour => {
      planning[jour] = {};
    });

    this.seance.forEach(seance => {
      const heure = seance.heureDebut.toString().substring(0, 5);
      if (!planning[seance.jour]) {
        planning[seance.jour] = {};
      }
      if (!planning[seance.jour][heure]) {
        planning[seance.jour][heure] = [];
      }

      planning[seance.jour][heure].push({
        id: seance.id,
        matiere: seance.matiere,
        professeur: seance.professeur,
        salle: seance.salle,
        classe: seance.classe
      });
    });

    return planning;
  }

  // Méthode pour vérifier la complétude de l'emploi du temps avec nouvelles règles
  verifierCompletude() {
    const statistiques = {
      seancesParClasse: {},
      matieresManquantes: [],
      totalSeancesAttendues: 0,
      totalSeancesCreees: this.seance.length,
      detailsMatieresParClasse: {}
    };

    // Calculer le nombre total de séances attendues
    statistiques.totalSeancesAttendues = this.classes.length * this.matieres.reduce((total, matiere) => {
      return total + this.getNombreSeancesNecessaires(matiere);
    }, 0);

    // Analyser chaque classe
    for (const classe of this.classes) {
      const classeId = classe.id_classe || classe.id;
      const seancesClasse = this.seance.filter(s => s.classe === classeId);
      
      statistiques.seancesParClasse[classe.nom] = {
        total: seancesClasse.length,
        attendu: this.matieres.reduce((total, matiere) => total + this.getNombreSeancesNecessaires(matiere), 0),
        matieres: {},
        manquantes: []
      };

      statistiques.detailsMatieresParClasse[classe.nom] = {};

      // Analyser chaque matière pour cette classe
      for (const matiere of this.matieres) {
        const matiereId = matiere.id_matiere || matiere.id;
        const seancesMatiere = seancesClasse.filter(s => s.matiere === matiereId);
        const nombreAttendu = this.getNombreSeancesNecessaires(matiere);
        const nombreActuel = seancesMatiere.length;

        statistiques.detailsMatieresParClasse[classe.nom][matiere.nom] = {
          actuel: nombreActuel,
          attendu: nombreAttendu,
          complet: nombreActuel >= nombreAttendu
        };

        statistiques.seancesParClasse[classe.nom].matieres[matiere.nom] = nombreActuel;

        // Vérifier les matières manquantes ou incomplètes
        if (nombreActuel < nombreAttendu) {
          const manquant = nombreAttendu - nombreActuel;
          statistiques.seancesParClasse[classe.nom].manquantes.push(
            `${matiere.nom} (${manquant}/${nombreAttendu})`
          );
          statistiques.matieresManquantes.push(
            `${classe.nom} - ${matiere.nom} (${manquant} séances manquantes)`
          );
        }
      }
    }

    return statistiques;
  }

  // Afficher un résumé des séances par matière prioritaire
  afficherResumeMatieresPrioritaires() {
    console.log('\n=== Résumé des matières prioritaires (2 séances/semaine) ===');
    
    for (const classe of this.classes) {
      console.log(`\nClasse ${classe.nom}:`);
      
      for (const matiere of this.matieres) {
        if (this.estMatierePrioritaire(matiere.nom)) {
          const nombreSeances = this.compterSeancesMatiere(
            classe.id_classe || classe.id,
            matiere.id_matiere || matiere.id
          );
          
          const status = nombreSeances >= 2 ? '✓' : '✗';
          console.log(`  ${status} ${matiere.nom}: ${nombreSeances}/2 séances`);
        }
      }
    }
  }
}

module.exports = {
  EmploiDuTemps
};