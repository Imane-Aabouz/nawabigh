# Nawabigh : gestion d'emplois du temps d'une école

Application web de gestion des emplois du temps d'une école , avec génération automatique par algorithme génétique. Projet de fin d'études (Licence en Sciences Mathématiques et Informatique, Faculté des Sciences d'Agadir, Université Ibn Zohr, 2024-2025), réalisé en binôme avec Samir Ouhmmou, encadré par Mme Fadwa Lachhab. Soutenu le 04/06/2025.

> **Sécurité :** audit après soutenance, faille IDOR corrigée et testée (401/403/404/429).
> Voir la section [Sécurité](#sécurité) et le [rapport de tests](docs/rapport-tests-securite.md).

## Fonctionnalités

| Espace | Fonctionnalités |
|---|---|
| **Administrateur** | Gestion des professeurs, classes, niveaux et salles ; génération automatique des emplois du temps ; tableau de bord (statistiques, tâches) ; traitement des demandes d'absence et de réservation |
| **Professeur** | Consultation de son profil et de son emploi du temps ; cours du jour sur le tableau de bord ; déclaration d'absences ; réservation de salles ; changement de mot de passe |
| **Public** | Consultation des emplois du temps par niveau et classe, export PDF |

### Génération automatique

Algorithme génétique (population initiale, sélection, croisement, mutation, fonction de fitness) qui construit des emplois du temps sans conflit de professeur, de salle ni de classe.

- Les matières planifiées sont celles de la table `matiere`. Les matières prioritaires (arabe, mathématiques, français, sciences, anglais) ont 2 séances par semaine, les autres 1.
- **Un seul professeur par matière et par classe** : une classe ne change jamais de professeur pour une même matière.
- **Suppléants** : les professeurs dont la spécialité correspond au nom d'une matière partagent ses classes avec le titulaire (`matiere.id_prof`). Les classes sont réparties équitablement entre eux.
- Après la génération, un diagnostic signale les séances non placées et leurs causes probables : professeurs ou salles en nombre insuffisant pour la matière, spécialité de professeur sans matière correspondante.
- L'emploi du temps compacte les journées (peu de trous, pas de journée à un seul cours).

### Authentification

Connexion par JWT, mots de passe hachés avec bcrypt, réinitialisation du mot de passe par email.

## Stack

Node.js, Express 5, MySQL (mysql2), JWT, bcrypt, Nodemailer · React 19, Vite, Tailwind CSS, Axios, React Router, jsPDF

## Structure

```
backend/     API Express (rootes/, algorithme dans rootes/admin/GAlgo/)
frontend/    Application React (Vite)
database/    Schéma SQL
```

## Lancer le projet

Prérequis : Node.js 18+, MySQL.

```bash
# 1. Base de données : créer la base et importer le schéma
mysql -u root -p -e "CREATE DATABASE nawabigh"
mysql -u root -p nawabigh < database/schema.sql

# 2. Backend (http://localhost:8888)
cd backend
cp .env.example .env        # puis remplir les valeurs (voir ci-dessous)
npm install
npm start                   # lance le serveur avec nodemon

# 3. Frontend (http://localhost:5173)
cd frontend
npm install
npm run dev
```

Variables d'environnement (`backend/.env`) : accès à la base (`DB_*`), `ACCES_TOKEN` (secret JWT, 32 caractères minimum, le serveur refuse de démarrer sinon), `EMAIL` et `PASSWORD` (compte d'envoi des emails, mot de passe d'application). Le frontend appelle l'API sur le port `8888` : gardez `PORT=8888`.

### Avant la première génération

- La table `matiere` doit contenir chaque matière enseignée, avec un professeur titulaire (`id_prof`). Un professeur dont la spécialité n'a pas de ligne dans `matiere` n'apparaît dans aucun emploi du temps.
- Pour que plusieurs professeurs se partagent une matière, leur spécialité doit être écrite comme le nom de la matière (la casse et les accents sont ignorés).
- Il faut assez de professeurs et de salles : un professeur n'a qu'un cours à la fois (20 créneaux par semaine) et une salle non plus. Pour 37 classes, une matière à 1 séance demande au moins 2 professeurs.

## Sécurité

Le projet a été relu d'un œil de sécurité après sa soutenance, puis testé. Corrections apportées :

| Problème initial | Correction |
|---|---|
| Le middleware JWT existait mais n'était appliqué à aucune route : toute l'API était publique | JWT exigé sur toutes les routes sauf connexion et réinitialisation du mot de passe |
| Aucun contrôle de rôle | Routes d'administration réservées au rôle `administrateur`, routes professeur au rôle `professeur` |
| Un professeur pouvait lire ou modifier le profil d'un autre | Contrôle que l'email de la requête correspond à celui du token |
| Les routes d'absence et de réservation faisaient confiance à l'`id_prof` envoyé par le client : un professeur pouvait lire, créer ou supprimer les données d'un autre (IDOR) | Le professeur est déterminé par l'email du token (`profFromToken.js`), et les suppressions ne touchent que ses propres lignes |
| `bcrypt.compare` sans `await` : l'ancien mot de passe n'était jamais vérifié | `await` ajouté |
| Réinitialisation de mot de passe : lien email incohérent avec la route React, appel vers une mauvaise API, caractère parasite dans le code | Flux corrigé de bout en bout |
| La réponse de « mot de passe oublié » révélait quels emails existent | Réponse identique que le compte existe ou non |
| Pas de limitation des tentatives | `express-rate-limit` sur connexion et réinitialisation (10 tentatives par 15 min) |
| En-têtes HTTP non durcis, corps de requête non borné | `helmet`, limite de 100 ko |
| Fichier `.env` dans l'archive du projet | `.env` exclu par `.gitignore`, modèle `.env.example` fourni, secret JWT obligatoire |

Les requêtes SQL utilisent des paramètres (`?`), ce qui protège contre l'injection SQL.

### Tests réalisés

| Test | Résultat attendu | Résultat |
|---|---|---|
| Un professeur supprime l'absence d'un autre professeur | 404 | Conforme |
| Requête sans token | 401 | Conforme |
| Token professeur sur une route d'administration | 403 | Conforme |
| Connexions répétées avec un mauvais mot de passe | 429 après la limite | Conforme |

### Limites connues

- Le JWT est stocké dans `localStorage` (exposé en cas de XSS) ; un cookie `HttpOnly` serait préférable.
- Le jeton de réinitialisation est stocké en clair en base ; il devrait être haché.
- L'application doit se connecter à MySQL avec un utilisateur limité à sa base (pas `root`) en production.
- Les réservations de salle ne vérifient pas les conflits avec une autre réservation.
- Le schéma de base de données est géré à la main (`database/schema.sql`), sans outil de migration.
