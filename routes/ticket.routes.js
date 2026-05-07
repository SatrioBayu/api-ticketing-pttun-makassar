const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/auth.middleware");
const authorizeMiddleware = require("../middlewares/authorize.middleware");
const ticketController = require("../controllers/ticket.controller");

// Get Tickets
router.get("/", authMiddleware, ticketController.getTickets);

// Get Ticket Stats
router.get("/stats", authMiddleware, ticketController.getStats);
// router.get("/stats", ticketController.getStats);

router.get("/my-tickets", (req, res) => {
  res.status(200).send({
    message: "Successfully fetched my tickets",
    data: [],
  });
});

// Get Ticket Detail by Id
router.get("/:id", authMiddleware, ticketController.getTicketById);

// Create ticket
router.post(
  "/",
  authMiddleware,
  authorizeMiddleware(["USER", "ADMIN", "SUPPORT"]),
  ticketController.createTicket,
);

// Assign Ticket
router.patch(
  "/:id/assign",
  authMiddleware,
  authorizeMiddleware(["ADMIN"]),
  ticketController.assignTicket,
);

router.put(
  "/:id",
  authMiddleware,
  authorizeMiddleware(["ADMIN", "SUPPORT"]),
  ticketController.updateTicket,
);

// Update Status Ticket
router.patch(
  "/:id/status",
  authMiddleware,
  authorizeMiddleware(["SUPPORT", "ADMIN"]),
  ticketController.updateStatus,
);

module.exports = router;
