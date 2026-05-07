const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/auth.middleware");
const ticketController = require("../controllers/ticket.controller");

router.get("/overview", authMiddleware, ticketController.getStats);

module.exports = router;
