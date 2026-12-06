const express = require('express');
const connection = require('../../../backend/connection');
const router = express.Router();
require('dotenv').config();
const { transaction, HttpError, repondreErreur } = require('./dbHelpers');

//endpoint pour ajouter un classe a la base de donnée 
router.post('/add', (req,res) => {
    let classes = req.body;
    var query = "insert into classe(nom,niveau,id_salle) values(?,?,?)";
    connection.query(query,[classes.nom,classes.niveau,classes.id_salle],(err,results) => {
        if(!err){
            return res.status(200).json({ message : "classe added succesfuly !!"});
        }
        else{
            return res.status(500).json(err);
        }
    });

});


//api pour récupérer tous les classes que jai dans ma base de donnée 
router.get('/get', (req, res) => {
    var query = "select * from classe";
    connection.query(query, (err, results) => {
        if (!err) {
            return res.json(results);
        } else {
            return res.status(500).json({ error: err.message });
        }
    });
});

//api pour supprimer une classe : on supprime d'abord ses séances (emploi du temps), puis la classe
router.delete('/delete', async (req, res) => {
    const id_classe = req.query.id;
    if (!id_classe) return res.status(400).json({ message: "ID de la classe requis" });
    try {
        await transaction(async (q) => {
            await q("DELETE FROM seance WHERE id_classe = ?", [id_classe]);
            const r = await q("DELETE FROM classe WHERE id_classe = ?", [id_classe]);
            if (r.affectedRows === 0) throw new HttpError(404, "Aucune classe trouvée avec cet id");
        });
        return res.status(200).json({ message: "supprime avec succes !!" });
    } catch (err) {
        return repondreErreur(res, err, "la suppression de la classe");
    }
});

//api pour modifier un classe dans une base de donnée 
router.put('/update', (req, res) => {
    const id_classe= req.query.id;
    const { nom,niveau,id_salle } = req.body; 
    
    var query = "UPDATE classe SET nom = ?, niveau = ?, id_salle = ? WHERE id_classe = ?";
    connection.query(query, [nom, niveau,id_salle, id_classe], (err, results) => {
        if (!err) {
            if (results.affectedRows === 0) {
                return res.status(404).json({ message: "Aucun classe  trouvé avec cet id" });
            }
            return res.status(200).json({ message: "Mise à jour effectuée avec succès !!" });
        } else {
            return res.status(500).json(err);
        }
    });
});


module.exports = router;