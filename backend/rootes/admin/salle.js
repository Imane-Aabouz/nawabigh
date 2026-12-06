const express = require('express');
const connection = require('../../../backend/connection');
const router = express.Router();
require('dotenv').config();
const { transaction, HttpError, repondreErreur } = require('./dbHelpers');

//api pour ajouter une salle a la base de donnée 
router.post('/add', (req,res) => {
    let salle = req.body;
    var query = "insert into salle(capacité,nom) values(?,?)";
    connection.query(query,[salle.capacité,salle.nom],(err,results) => {
        if(!err){
            return res.status(200).json({ message : "salle added succesfuly !!"});
        }
        else{
            return res.status(500).json(err);
        }
    });

});

//api pour récupérer tous les salles que jai dans ma base de donnée 
router.get('/get', (req, res) => {
    var query = "select * from salle";
    connection.query(query, (err, results) => {
        if (!err) {
            return res.json(results);
        } else {
            return res.status(500).json({ error: err.message });
        }
    });
});

//api pour supprimer une salle
router.delete('/delete', async (req, res) => {
    const id_salle = req.query.id;
    if (!id_salle) return res.status(400).json({ message: "ID de la salle requis" });
    try {
        await transaction(async (q) => {
            // Une salle encore affectée à une classe ne peut pas disparaître sans choix de l'admin
            const classes = await q("SELECT nom FROM classe WHERE id_salle = ?", [id_salle]);
            if (classes.length > 0) {
                throw new HttpError(409,
                    `Cette salle est affectée à la classe : ${classes.map(c => c.nom).join(', ')}. Changez d'abord la salle de cette classe.`);
            }
            await q("DELETE FROM seance WHERE id_salle = ?", [id_salle]);
            await q("DELETE FROM absence_reserve WHERE id_salle = ?", [id_salle]);
            const r = await q("DELETE FROM salle WHERE id_salle = ?", [id_salle]);
            if (r.affectedRows === 0) throw new HttpError(404, "Aucune salle trouvée avec cet id");
        });
        return res.status(200).json({ message: "supprime avec succes !!" });
    } catch (err) {
        return repondreErreur(res, err, "la suppression de la salle");
    }
});

//api pour modifier un classe dans une base de donnée 
router.put('/update', (req, res) => {
    const id_salle = req.query.id;
    const {capacité, nom }= req.body;
    var query = "UPDATE salle SET capacité = ? ,nom = ? WHERE id_salle = ?";
    connection.query(query, [ capacité, nom, id_salle], (err, results) => {
        if (!err) {
            if (results.affectedRows === 0) {
                return res.status(404).json({ message: "Aucun salle  trouvé avec cet id" });
            }
            return res.status(200).json({ message: "Mise à jour effectuée avec succès !!" });
        } else {
            return res.status(500).json(err);
        }
    });
});



module.exports = router;