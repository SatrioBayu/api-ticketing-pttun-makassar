const express = require("express");
const router = express.Router();
const ticketRouter = require("./ticket.routes");
const authRouter = require("./auth.route");
const userRouter = require("./user.route");
const masterDataRouter = require("./master-data.route");
const dashboardRouter = require("./dashboard.route");

router.use("/tickets", ticketRouter);
router.use("/auth", authRouter);
router.use("/user", userRouter);
router.use("/master-data", masterDataRouter);
router.use("/dashboard", dashboardRouter);

module.exports = router;
