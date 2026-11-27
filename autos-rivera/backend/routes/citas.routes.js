const express = require("express");
const router = express.Router();
const {
  obtenerAgendaPermitida,
  listarCitas,
  crearCita,
  cancelarCita
} = require("../controllers/citas.controller");

router.get("/agenda", obtenerAgendaPermitida);
router.get("/", listarCitas);
router.post("/", crearCita);
router.patch("/:folio/cancelar", cancelarCita);
router.get("/:folio/cancelar", cancelarCita);

module.exports = router;