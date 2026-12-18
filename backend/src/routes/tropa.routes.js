// routes/tropa.routes.js
const express = require('express');
const router = express.Router();
const tropaController = require('../controllers/tropa.controller');
const { verificarToken } = require('../middleware/auth');

/*
  Este router se monta en App.js en '/api/tropas'.
  Por eso las rutas aquí son relativas al punto de montaje,
  por ejemplo: GET /api/tropas/plantas -> router.get('/plantas', ...)
*/

/* Recursos auxiliares (consultas relacionadas a tropas) */
router.get('/departamentos', verificarToken, tropaController.getDepartamentos);
router.get('/plantas', verificarToken, tropaController.getPlantas);
router.get('/productores', verificarToken, tropaController.getProductores);
router.get('/titulares', verificarToken, tropaController.getTitulares);

/* Detalles de tropa (deben ir antes de la ruta con :tropaId para evitar colisiones) */
router.get('/detalle-todas', verificarToken, tropaController.getTodosLosDetalles);
router.get('/:tropaId/detalle-agrupado', verificarToken, tropaController.getDetalleAgrupado);
router.get('/:tropaId/detalle', verificarToken, tropaController.getDetalle);
router.post('/:tropaId/detalle', verificarToken, tropaController.saveDetalle);

/* Tropas de la planta del usuario (protegida) */
router.get('/por-planta', verificarToken, tropaController.getByUsuarioPlanta);

/* Tropas con animales pendientes de faena, en una sola consulta (vista Tropas a Faenar) */
router.get('/a-faenar', verificarToken, tropaController.getAFaenar);

/* Operaciones sobre tropas (todas requieren sesión iniciada).
   GET / devuelve todas las plantas para admin/superadmin y solo la propia para el resto. */
router.get('/', verificarToken, tropaController.getAll);
router.post('/', verificarToken, tropaController.createTropa);
router.get('/:tropaId', verificarToken, tropaController.getById);
router.put('/:tropaId', verificarToken, tropaController.updateTropa);

module.exports = router;
