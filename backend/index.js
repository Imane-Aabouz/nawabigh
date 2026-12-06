require('dotenv').config(); // 🔐 pour charger JWT_SECRET
const express = require('express');
var cors = require('cors');
const connection = require('./connection');
const userRoute = require('./rootes/utilisateur');
const adminRoute = require('./rootes/admin/administrateur');
const profRoute = require('./rootes/prof/professeur');
const classeRoute = require('./rootes/admin/classe');
const salleRoute = require('./rootes/admin/salle');
const profsRoute = require('./rootes/admin/profs');
const niveauRoute = require('./rootes/admin/Niveau');
const absenceRoute = require('./rootes/prof/absenceRoutes');
const reservationRoute = require('./rootes/prof/reservationRoutes');
const tasksRoutes = require('./rootes/admin/tasksRoutes');
const statistics = require('./rootes/admin/statistics');
const emploiRoute = require('./rootes/admin/GAlgo/emploiRoutes');
const publicRoute = require('./rootes/publicRoutes');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

// Le secret JWT doit exister et être assez long : sinon on refuse de démarrer
if (!process.env.ACCES_TOKEN || process.env.ACCES_TOKEN.length < 32) {
  console.error("ACCES_TOKEN manquant ou trop court (32 caractères minimum). Voir .env.example");
  process.exit(1);
}

const app = express();
const jwt = require('jsonwebtoken');

app.use(helmet());

// CORS : origine du frontend configurable
const corsOptions = {
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(express.json({ limit: '100kb' }));

// --- Authentification : vérifie le JWT (en-tête Authorization: Bearer <token>) ---
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: "Token non fourni" });
  }

  jwt.verify(token, process.env.ACCES_TOKEN, { algorithms: ['HS256'] }, (err, user) => {
    if (err) {
      return res.status(403).json({ message: "Token invalide ou expiré" });
    }
    req.user = user;
    next();
  });
};

// --- Autorisation : vérifie le rôle contenu dans le token ---
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: "Accès refusé" });
  }
  next();
};

const admin = [authenticateToken, requireRole('administrateur')];
const prof = [authenticateToken, requireRole('professeur')];

// --- Limitation des tentatives (anti brute-force) sur les routes sensibles ---
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Trop de tentatives, réessayez dans quelques minutes." }
});
app.use('/api/utilisateur/login', authLimiter);
app.use('/api/utilisateur/forgotpassword', authLimiter);
app.use('/api/utilisateur/resetpassword', authLimiter);

// --- Routes ---
app.get('/', (req, res) => {
  res.send('Nawabigh API');
});
// Publiques : consultation des emplois du temps des classes (120 requêtes/minute/IP)
const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Trop de requêtes, réessayez dans une minute." }
});
app.use('/api/public', publicLimiter, publicRoute);
// Publiques : connexion, mot de passe oublié, réinitialisation
app.use('/api/utilisateur', userRoute);

// Réservées aux administrateurs
app.use('/api/administrateur', ...admin, adminRoute);
app.use('/api/classes', ...admin, classeRoute);
app.use('/api/salles', ...admin, salleRoute);
app.use('/api/profs', ...admin, profsRoute);
app.use('/api/niveau', ...admin, niveauRoute);
app.use('/api/admin', ...admin, tasksRoutes);
app.use('/api/statistics', ...admin, statistics);
app.use('/api/emploi', ...admin, emploiRoute);

// Réservées aux professeurs
app.use('/api/professeur', ...prof, profRoute);
app.use('/api/absence', ...prof, absenceRoute);
app.use('/api/reservation', ...prof, reservationRoute);

const PORT = process.env.PORT || 8888;

module.exports = app;