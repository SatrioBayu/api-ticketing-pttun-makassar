const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/auth.middleware");
const masterDataController = require("../controllers/master-data.controller");

router.get("/", authMiddleware, masterDataController.getMasterData);

module.exports = router;
