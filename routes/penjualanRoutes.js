const express = require("express");
const router = express.Router();
const penjualanController = require("../controllers/penjualanController");
const checkRole = require("../middleware/checkRole");
const checkSession = require("../middleware/checkSession");

router.use(checkSession);

router.get("/daftar", checkRole("owner", "admin"), penjualanController.getDaftarPenjualan);

module.exports = router;