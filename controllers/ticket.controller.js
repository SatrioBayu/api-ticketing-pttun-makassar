const ticketServices = require("../services/ticket.service");

exports.createTicket = async (req, res, next) => {
  try {
    // V1
    // const { title, description } = req.body;
    // if (!title || !description) {
    //   return res.status(400).send({
    //     message: "Title and description are required",
    //   });
    // }

    // const ticket = await ticketServices.createByUser({
    //   title,
    //   description,
    //   user: req.user.id,
    // });
    // return res.status(201).send({
    //   message: "Ticket successfully created",
    //   data: ticket,
    // });

    // V2
    const user = req.user;

    let result;

    if (user.role === "USER") {
      result = await ticketServices.createByUser({
        ...req.body,
        user,
      });
    } else {
      result = await ticketServices.createByAdmin({
        ...req.body,
        actor: user,
      });
    }

    return res.status(201).send({
      message: "Ticket successfully created",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

exports.assignTicket = async (req, res, next) => {
  try {
    const { assigned_to } = req.body;
    const ticketId = req.params.id;

    if (!assigned_to) {
      return res.status(400).send({
        message: "Assigned to is required",
      });
    }

    const ticket = await ticketServices.assignTicket({
      assigned_to,
      ticketId,
      actor: req.user,
    });

    res.status(200).send({
      message: "Ticket assigned successfully",
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const { statusId, solution } = req.body;
    const ticketId = req.params.id;
    if (!statusId) {
      return res.status(400).send({
        message: "Status_id is required",
      });
    }

    const ticket = await ticketServices.updateStatus({
      ticketId,
      statusId,
      user: req.user,
      solution,
    });

    return res.status(200).send({
      message: "Ticket updated successfully",
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateTicket = async (req, res, next) => {
  try {
    const ticketId = req.params.id;

    const ticket = await ticketServices.updateTicket({
      ticketId,
      status_id: req.body.status_id,
      priority_id: req.body.priority_id,
      assigned_to: req.body.assigned_to,
      solution: req.body.solution,
      actor: req.user,
    });

    return res.status(200).send({
      message: "Ticket updated successfully",
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

exports.getTickets = async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;

    const result = await ticketServices.getTickets({
      user: req.user,
      page: parseInt(page),
      limit: parseInt(limit),
      query: req.query,
    });

    return res.status(200).send({
      message: "Ticket fetched successfully",
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

exports.getTicketById = async (req, res, next) => {
  try {
    const ticketId = req.params.id;

    const ticket = await ticketServices.getTicketById({
      ticketId,
      user: req.user,
    });

    return res.status(200).send({
      message: "Ticket fetched successfully",
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};

exports.getStats = async (req, res, next) => {
  try {
    const stats = await ticketServices.getStats({
      user: req.user,
      range: req.query.range,
    });

    res.status(200).send(stats);
  } catch (error) {
    next(error);
  }
};
