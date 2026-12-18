// src/routes/auth.routes.js
const express = require('express');
const router = express.Router();
const { login } = require('../controllers/auth.controller');
const { verificarToken } = require('../middleware/auth');

router.post('/login', login);

// Mantener viva la sesión: el navegador lo llama cada pocos minutos mientras el
// usuario está trabajando en pantalla (aunque no guarde ni consulte nada).
// verificarToken ya actualiza el último acceso; acá solo se responde.
router.get('/keepalive', verificarToken, (req, res) => {
  res.json({ ok: true });
});

module.exports = router;