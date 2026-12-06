// Routes PUBLIQUES (sans connexion) : consultation des emplois du temps des classes.
// Seules des informations non sensibles sont exposées (pas d'email ni de téléphone).
const express = require('express');
const router = express.Router();
const { q } = require('./admin/dbHelpers');

const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

// Liste des classes (id, nom, niveau) pour remplir les listes déroulantes
router.get('/classes', async (req, res) => {
  try {
    const rows = await q('SELECT id_classe, nom, niveau FROM classe ORDER BY niveau, nom');
    res.json(rows.map(c => ({ id: String(c.id_classe), name: c.nom, levelId: c.niveau })));
  } catch (err) {
    console.error('Erreur /public/classes :', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Emploi du temps d'une classe, tel qu'il est stocké en base
router.get('/emploi/:classId', async (req, res) => {
  const classId = parseInt(req.params.classId, 10);
  if (!Number.isInteger(classId)) return res.status(400).json({ message: 'Identifiant de classe invalide' });

  try {
    const rows = await q(
      `SELECT c.jour, c.\`h_début\` AS debut, c.h_fin AS fin,
              m.nom AS matiere, p.nom AS nom_prof, p.\`prénom\` AS prenom_prof, s.nom AS salle
       FROM seance se
       JOIN creneau c ON se.\`id_créneau\` = c.\`id_créneau\`
       JOIN matiere m ON se.id_matiere = m.id_matiere
       JOIN professeur p ON se.id_prof = p.id_prof
       JOIN salle s ON se.id_salle = s.id_salle
       WHERE se.id_classe = ?`,
      [classId]
    );

    const timetable = rows
      .map(r => ({
        day: r.jour,
        startTime: String(r.debut).substring(0, 5),
        endTime: String(r.fin).substring(0, 5),
        subject: r.matiere,
        teacherName: `${r.nom_prof} ${r.prenom_prof || ''}`.trim(),
        roomName: r.salle
      }))
      .sort((a, b) => (JOURS.indexOf(a.day) - JOURS.indexOf(b.day)) || a.startTime.localeCompare(b.startTime));

    res.json(timetable);
  } catch (err) {
    console.error('Erreur /public/emploi :', err);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

module.exports = router;
