const connection = require('../../connection');

// Requête SQL sous forme de promesse
const q = (sql, params = []) => new Promise((resolve, reject) =>
  connection.query(sql, params, (err, r) => (err ? reject(err) : resolve(r))));

// Exécute `fn` dans une transaction : COMMIT si tout réussit, ROLLBACK sinon
async function transaction(fn) {
  await q('START TRANSACTION');
  try {
    const result = await fn(q);
    await q('COMMIT');
    return result;
  } catch (e) {
    await q('ROLLBACK').catch(() => {});
    throw e;
  }
}

// Erreur "métier" renvoyée telle quelle au frontend (404, 409...)
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// Transforme une erreur en réponse JSON lisible (le frontend peut afficher `message`)
function repondreErreur(res, err, action) {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
  console.error(`Erreur lors de ${action} :`, err);
  // 1451 = contrainte de clé étrangère : un autre enregistrement dépend encore de celui-ci
  if (err.errno === 1451) {
    return res.status(409).json({
      message: `Suppression impossible : cet élément est encore utilisé ailleurs dans la base (${err.sqlMessage || 'clé étrangère'}).`
    });
  }
  return res.status(500).json({ message: `Erreur serveur lors de ${action}.`, error: err.sqlMessage || err.message });
}

module.exports = { q, transaction, HttpError, repondreErreur };
