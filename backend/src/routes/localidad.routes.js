const express = require('express');
const router = express.Router();
const {
  obtenerLocalidades,
  crearLocalidad,
  editarLocalidad,
  eliminarLocalidad,
} = require('../controllers/localidad.controller');

router.get('/', obtenerLocalidades);
router.post('/', crearLocalidad);
router.put('/:id', editarLocalidad);
router.delete('/:id', eliminarLocalidad);

module.exports = router;
