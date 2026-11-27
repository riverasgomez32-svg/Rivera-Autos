const express = require("express");
const router = express.Router();
const { login, registrar } = require("../controllers/auth.controller");

router.post("/login", login);
router.post("/registro", registrar);

module.exports = router;