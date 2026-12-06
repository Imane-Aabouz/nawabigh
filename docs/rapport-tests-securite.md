# Rapport de tests de sécurité : Nawabigh

Date des tests : 4 décembre 2026 · Auteure : Imane Aabouz

## Résumé

Les quatre tests de sécurité réalisés sur l'API de Nawabigh donnent tous le résultat attendu, après la correction d'une faille de contrôle d'accès (IDOR) sur les absences et les réservations des professeurs.

- **Faille trouvée et corrigée :** un professeur connecté pouvait lire, créer ou supprimer les absences et réservations d'un autre professeur.
- **Contrôles vérifiés :** refus sans token (401), refus d'un professeur sur une route d'administration (403), blocage des tentatives de connexion répétées (429).
- **Reste à traiter :** voir [Autres constats](#autres-constats-et-recommandations).

## Périmètre et méthode

Les tests visent l'API backend (Node.js, Express, MySQL) lancée en local sur le port 8888. Ils sont réalisés en boîte grise : le code source est connu.

- **Environnement :** machine locale Windows, base MySQL, API sur `http://localhost:8888`.
- **Outils :** PowerShell (`Invoke-RestMethod`, `Invoke-WebRequest`) et MySQL Workbench pour vérifier les données.
- **Comptes de test :** deux comptes professeur (A et B) et une requête sans authentification.
- **Revue de code préalable :** requêtes SQL, authentification JWT, rôles, réinitialisation du mot de passe, gestion des secrets.
- **Hors périmètre :** tests de charge, attaques XSS côté navigateur, sécurité de l'hébergement.

## Résultats

| # | Test | Attendu | Obtenu | Verdict |
|---|---|---|---|---|
| 1 | Le professeur A supprime l'absence n°39 du professeur B | 404 | 404 « Absence non trouvée ou non supprimable » | Conforme |
| 1b | Le professeur B liste ses absences après la tentative de A | L'absence 39 est toujours là | Absence 39 présente | Conforme |
| 1c | Le professeur B supprime sa propre absence 39 (contrôle) | 200 | 200 « Absence supprimée avec succès » | Conforme |
| 2 | Requête sur `/api/absence/1` sans token | 401 | 401 | Conforme |
| 3 | Token professeur sur la route d'administration `/api/profs` | 403 | 403 | Conforme |
| 4 | Connexions répétées avec un mauvais mot de passe | 429 après la limite (10 tentatives par 15 minutes) | 401 aux essais 1 à 6, puis 429 dès le 7e | Conforme |

Pour le test 4, le blocage arrive au 7e essai car les 4 connexions faites plus tôt dans la session comptent aussi dans la limite de 10.

### Captures

**Test 1** : le professeur A tente de supprimer l'absence 39 du professeur B (et l'absence 42, qui n'existe pas) : 404 dans les deux cas.

![A supprime l'absence de B : 404](img/test1-a-supprime-absence-de-b-404.png)

**Test 1b** : l'absence 39 est toujours présente chez B.

![L'absence de B est toujours présente](img/test1b-absence-de-b-toujours-presente.png)

**Test 1c** : B supprime sa propre absence (contrôle).

![B supprime sa propre absence : 200](img/test1c-b-supprime-sa-absence-200.png)

**Test 2** : requête sans token, 401.

![Sans token : 401](img/test2-sans-token-401.png)

**Test 3** : token professeur sur la route d'administration, 403.

![Route admin avec un token professeur : 403](img/test3-route-admin-403.png)

**Test 4** : limitation des tentatives de connexion, 429 dès le 7e essai.

![Limite de connexion : 429](img/test4-limite-connexion-429.png)

## Faille corrigée : accès aux données d'un autre professeur (IDOR)

Un professeur connecté pouvait lire, créer ou supprimer les absences et réservations de n'importe quel autre professeur. Gravité estimée : moyenne à élevée. Elle touche l'intégrité et la confidentialité des données, mais exige un compte professeur valide.

**Cause.** Les routes `/api/absence` et `/api/reservation` faisaient confiance à l'identifiant `id_prof` envoyé par le client (corps de la requête ou URL). La suppression se faisait par `id` seul, sans vérifier le propriétaire de la ligne.

**Correction.**

1. Un middleware `profFromToken.js` retrouve le professeur à partir de l'email contenu dans le token JWT, jamais à partir d'un paramètre client.
2. Les créations et les lectures utilisent uniquement cet identifiant.
3. Les suppressions ajoutent la condition `id_prof = ?` : un professeur ne supprime que ses propres lignes en attente.

**Preuve après correction.** Le professeur A reçoit 404 en essayant de supprimer l'absence 39 de B ; l'absence reste visible chez B ; B peut la supprimer lui-même (tests 1, 1b et 1c).

**Avant correction.** D'après la lecture de l'ancien code, la même suppression par A aurait réussi, car la requête SQL filtrait seulement sur l'identifiant de la ligne et son statut. Ce test n'a pas été refait avec l'ancien code.

## Autres constats et recommandations

Ces points viennent de la revue de code. Aucun n'a été testé par une attaque réelle.

| Priorité | Constat | Recommandation |
|---|---|---|
| Haute | Un fichier `.env` réel (mot de passe de la base, mot de passe d'application Gmail, secret JWT) a été partagé en dehors du dépôt. | Changer ces trois secrets. Ne jamais partager le `.env` ; fournir seulement `.env.example`. |
| Moyenne | L'utilisateur MySQL de l'application semble être `root`. | Créer un utilisateur limité à la base de l'application (SELECT, INSERT, UPDATE, DELETE). |
| Moyenne | Le jeton de réinitialisation de mot de passe est stocké en clair dans la base. | Stocker son hachage SHA-256 et comparer le hachage à la réception. |
| Moyenne | Le token JWT est conservé dans `localStorage` : une faille XSS permettrait de le voler. | À terme, cookie `httpOnly`. |
| Basse | Aucune vérification de conflit ni d'existence de la salle lors d'une réservation. | Vérifier que la salle existe et n'est pas déjà réservée sur le même créneau. |
| Basse | Le temps de réponse du login diffère légèrement si l'email n'existe pas. | Comparer le mot de passe avec un hachage factice quand l'email est inconnu. |

## Conclusion

Après correction de la faille IDOR, l'authentification, le contrôle des rôles, l'isolation des données entre professeurs et la limitation des tentatives de connexion se comportent comme prévu. Le risque le plus urgent concernait la gestion des secrets. Les autres points peuvent être traités ensuite, par ordre de priorité.
