// Middleware : identifie le professeur CONNECTÉ à partir de l'email de son token JWT.
// Les routes ne doivent jamais faire confiance à un id_prof envoyé par le client (sinon un professeur
// pourrait lire, créer ou supprimer les absences/réservations d'un autre).
const connection = require('../../connection');

module.exports = (req, res, next) => {
  const email = req.user && req.user.email;
  if (!email) return res.status(403).json({ message: 'Accès refusé' });

  connection.query('SELECT id_prof FROM professeur WHERE email = ?', [email], (err, rows) => {
    if (err) {
      console.error('Erreur recherche professeur :', err);
      return res.status(500).json({ message: 'Erreur serveur' });
    }
    if (rows.length === 0) return res.status(404).json({ message: 'Professeur non trouvé' });
    req.idProf = rows[0].id_prof;
    next();
  });
};
