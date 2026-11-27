const express = require("express");
const {
  listarAutos,
  obtenerAutoPorId,
  actualizarAutoGestion,
  eliminarAutoDefinitivamente,
} = require("../controllers/autos.controller");

const router = express.Router();

router.get("/", listarAutos);
router.get("/:id", obtenerAutoPorId);
router.patch("/:id", actualizarAutoGestion);
router.delete("/:id", eliminarAutoDefinitivamente);

module.exports = router;
