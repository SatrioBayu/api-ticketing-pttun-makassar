const express = require("express");
const router = express.Router();
const userController = require("../controllers/user.controller");
const authMiddleware = require("../middlewares/auth.middleware");
const authorizeMiddleware = require("../middlewares/authorize.middleware");

router.post(
  "/register",
  authMiddleware,
  authorizeMiddleware(["ADMIN"]),
  userController.createUser,
);

module.exports = router;
