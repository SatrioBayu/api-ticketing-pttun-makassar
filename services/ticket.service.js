const {
  Ticket,
  TicketPriority,
  TicketStatus,
  User,
  Role,
  TicketLog,
  sequelize,
} = require("../models");

const { v4: uuidv4 } = require("uuid");
const AppError = require("../errors/AppError");
const generateTicketCode = require("../utils/ticketCode.util");
const { Op, fn, col } = require("sequelize");

const parseDashboardRange = (range = "7d") => {
  const match = String(range).match(/^(\d+)d$/i);
  const days = match ? parseInt(match[1], 10) : 7;
  const safeDays = Number.isInteger(days) && days > 0 ? days : 7;

  const endDate = new Date();
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - (safeDays - 1));
  startDate.setHours(0, 0, 0, 0);

  return { days: safeDays, startDate, endDate };
};

const normalizeKey = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const toTitleCase = (value) =>
  String(value || "")
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const formatDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getRangeDates = ({ days, startDate }) =>
  Array.from({ length: days }, (_, index) => {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + index);
    return formatDateKey(date);
  });

exports.createByUser = async ({ title, description, user }) => {
  const transaction = await sequelize.transaction();

  try {
    // 1. Ambil Status OPEN
    const statusOpen = await TicketStatus.findOne({
      where: { sequence: 1 },
      transaction,
    });
    if (!statusOpen) {
      throw new AppError("Default OPEN Status not found", 500);
    }

    // 2. Ambil Priority NON CRITICAL
    const priority = await TicketPriority.findOne({
      where: { name: "NON CRITICAL" },
      transaction,
    });

    // 3. Generate Ticket code
    const ticketCode = generateTicketCode();

    // 4. Create ticket
    const ticket = await Ticket.create(
      {
        id: uuidv4(),
        ticket_code: ticketCode,
        title,
        description,
        status_id: statusOpen.id,
        priority_id: priority.id,
        created_by: user.id,
        assigned_to: null,
        solution: null,
      },
      { transaction },
    );

    await TicketLog.create(
      {
        id: uuidv4(),
        ticket_id: ticket.id,
        action: "CREATED",
        old_value: null,
        new_value: `Ticket created by ${user.name}`,
        created_by: user.id,
      },
      { transaction },
    );

    await transaction.commit();

    return ticket;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

exports.createByAdmin = async ({
  title,
  description,
  statusId,
  priorityId,
  createdBy,
  assignedTo,
  actor,
}) => {
  const transaction = await sequelize.transaction();
  try {
    // Validasi ticket creator harus User
    const creator = await User.findByPk(createdBy, {
      include: [{ model: Role, as: "role" }],
      transaction,
    });

    if (!creator) {
      throw new AppError("User not found", 404);
    }

    if (creator.role.name !== "USER") {
      throw new AppError("Ticket must be created by User role", 400);
    }

    // Validasi assigned_to (Opsional)
    let assignee = null;
    if (assignedTo) {
      assignee = await User.findByPk(assignedTo, {
        include: [{ model: Role, as: "role" }],
        transaction,
      });

      if (!assignee) {
        throw new AppError("Assigned user not found", 404);
      }

      if (!["SUPPORT", "ADMIN"].includes(assignee.role.name)) {
        throw new AppError("Invalid assignee role", 400);
      }
    }

    // Ambil status & priority
    const status = statusId
      ? await TicketStatus.findByPk(statusId, { transaction })
      : await TicketStatus.findOne({ where: { name: "OPEN" }, transaction });
    if (!status) {
      throw new AppError("Invalid status", 400);
    }

    const priority = priorityId
      ? await TicketPriority.findByPk(priorityId, { transaction })
      : await TicketPriority.findOne({
          where: { name: "NON CRITICAL" },
          transaction,
        });
    if (!priority) {
      throw new AppError("Invalid priority", 400);
    }

    const ticketCode = generateTicketCode();

    // Create ticket
    const ticket = await Ticket.create(
      {
        id: uuidv4(),
        ticket_code: ticketCode,
        title,
        description,
        status_id: status.id,
        priority_id: priority.id,
        created_by: creator.id,
        assigned_to: assignee ? assignee.id : null,
      },
      { transaction },
    );

    // Log: Ticket created
    await TicketLog.create(
      {
        id: uuidv4(),
        ticket_id: ticket.id,
        action: "CREATED",
        old_value: null,
        new_value: `Ticket created by ${actor.name}`,
        created_by: actor.id,
      },
      { transaction },
    );

    // Log: Assigned (jika ada)
    if (assignee) {
      await TicketLog.create(
        {
          id: uuidv4(),
          ticket_id: ticket.id,
          action: "ASSIGNED",
          old_value: null,
          new_value: assignee.name,
          created_by: actor.id,
        },
        { transaction },
      );
    }

    await transaction.commit();

    return ticket;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

exports.assignTicket = async ({ assigned_to, ticketId, actor }) => {
  const transaction = await sequelize.transaction();
  try {
    // Ambil ticket
    const ticket = await Ticket.findByPk(ticketId, { transaction });
    if (!ticket) {
      throw new AppError("Ticket not found", 404);
    }

    // Ambil user yang akan di-assign
    const user = await User.findByPk(assigned_to, {
      include: [{ model: Role, as: "role" }],
      transaction,
    });

    if (!user) {
      throw new AppError("Admin/Support not found", 404);
    }

    // Validate Role
    if (!["SUPPORT", "ADMIN"].includes(user.role.name)) {
      throw new AppError("User cannot be assigned to ticket", 400);
    }

    const statusInProgress = await TicketStatus.findOne({
      where: { name: "IN_PROGRESS" },
      transaction,
    });

    if (!statusInProgress) {
      throw new AppError("IN_PROGRESS status not found", 404);
    }

    // Reassigned to the same person
    if (ticket.assigned_to === assigned_to) {
      throw new AppError("Ticket already assigned to this user", 400);
    }

    // Assign closed ticket
    if (ticket.status === "CLOSED") {
      throw new AppError("Cannot assign closed ticket", 400);
    }

    // Get old assigned to
    const oldAssigned = ticket.assigned_to;

    // ambil old user (jika ada)
    let oldUser = null;
    if (oldAssigned) {
      oldUser = await User.findByPk(oldAssigned, { transaction });
    }

    // ambil new user
    const assignedUser = await User.findByPk(assigned_to, { transaction });

    // Update ticket
    ticket.assigned_to = user.id;
    ticket.status_id = statusInProgress.id;

    await ticket.save({ transaction });

    // Create log
    await TicketLog.create(
      {
        id: uuidv4(),
        ticket_id: ticket.id,
        action: "ASSIGNED",
        old_value: oldUser ? oldUser.name : null,
        new_value: assignedUser.name,
        created_by: actor.id,
      },
      { transaction },
    );

    await transaction.commit();

    return ticket;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

exports.updateStatus = async ({ ticketId, statusId, user, solution }) => {
  const transaction = await sequelize.transaction();
  try {
    // Ambil tiket
    const ticket = await Ticket.findByPk(ticketId, { transaction });
    if (!ticket) {
      throw new AppError("Ticket not found", 404);
    }

    // Validasi ticket harus sudah di assign
    if (!ticket.assigned_to) {
      throw new AppError("Ticket is not yet assigned", 400);
    }

    // Validasi ticket hanya bisa di update oleh yang berhak
    if (
      ticket.assigned_to !== user.id &&
      !["ADMIN", "SUPPORT"].includes(user.role)
    ) {
      throw new AppError("Not authorized to update this ticket", 403);
    }

    // Ambil status tiket saat ini
    const currentStatus = await TicketStatus.findByPk(ticket.status_id, {
      transaction,
    });
    if (!currentStatus) {
      throw new AppError("Current status not found", 404);
    }

    // Ambil target status
    const targetStatus = await TicketStatus.findByPk(statusId, { transaction });
    if (!targetStatus) {
      throw new AppError("Target status not found", 404);
    }

    // Cegah update status kalau sudah CLOSED
    if (currentStatus.name === "CLOSED") {
      throw new AppError("Ticket already closed", 500);
    }

    // Cegah update status yang sama
    if (ticket.status_id === statusId) {
      throw new AppError("Ticket already in this status", 500);
    }

    // Update status hanya bisa dari IN_PROGRESS ke CLOSED
    if (
      currentStatus.name === "IN_PROGRESS" &&
      targetStatus.name !== "CLOSED"
    ) {
      throw new AppError("Ticket in progress can only be closed", 400);
    }

    if (targetStatus.name === "CLOSED" && !solution) {
      throw new AppError("Solution is required when closing ticket", 400);
    }

    ticket.status_id = targetStatus.id;
    if (solution) {
      ticket.solution = solution;
      await TicketLog.create(
        {
          id: uuidv4(),
          ticket_id: ticket.id,
          action: "SOLUTION_UPDATED",
          old_value: null,
          new_value: solution,
          created_by: user.id,
        },
        { transaction },
      );
    }

    await ticket.save({ transaction });

    await TicketLog.create(
      {
        id: uuidv4(),
        ticket_id: ticket.id,
        action: "STATUS_CHANGED",
        old_value: currentStatus.name,
        new_value: targetStatus.name,
        created_by: user.id,
      },
      { transaction },
    );

    await ticket.commit();

    return ticket;
  } catch (error) {
    transaction.rollback();
    throw error;
  }
};

exports.updateTicket = async ({
  ticketId,
  status_id,
  priority_id,
  assigned_to,
  solution,
  actor,
}) => {
  const transaction = await sequelize.transaction();

  try {
    const updater = actor;
    const ticket = await Ticket.findByPk(ticketId, { transaction });
    if (!ticket) {
      throw new AppError("Ticket not found", 404);
    }

    const hasStatus = status_id !== undefined;
    const hasPriority = priority_id !== undefined;
    const hasAssignee = assigned_to !== undefined;
    const hasSolution =
      solution !== undefined && solution !== null && solution.trim() !== "";

    if (!hasStatus && !hasPriority && !hasAssignee && !hasSolution) {
      throw new AppError("No ticket field provided to update", 400);
    }

    const logs = [];

    if (hasStatus && ticket.status_id !== status_id) {
      const oldStatus = await TicketStatus.findByPk(ticket.status_id, {
        transaction,
      });
      const newStatus = await TicketStatus.findByPk(status_id, { transaction });

      if (!newStatus) {
        throw new AppError("Invalid status", 400);
      }

      const finalSolution = hasSolution ? solution : ticket.solution;
      if (newStatus.name === "CLOSED" && !finalSolution) {
        throw new AppError("Solution is required when closing ticket", 400);
      }

      ticket.status_id = newStatus.id;
      logs.push({
        action: "STATUS_CHANGED",
        old_value: oldStatus ? oldStatus.name : null,
        new_value: newStatus.name,
      });
    }

    if (hasPriority && ticket.priority_id !== priority_id) {
      const oldPriority = await TicketPriority.findByPk(ticket.priority_id, {
        transaction,
      });
      const newPriority = await TicketPriority.findByPk(priority_id, {
        transaction,
      });

      if (!newPriority) {
        throw new AppError("Invalid priority", 400);
      }

      ticket.priority_id = newPriority.id;
      logs.push({
        action: "PRIORITY_CHANGED",
        old_value: oldPriority ? oldPriority.name : null,
        new_value: newPriority.name,
      });
    }

    if (hasAssignee && ticket.assigned_to !== assigned_to) {
      const oldAssignee = ticket.assigned_to
        ? await User.findByPk(ticket.assigned_to, { transaction })
        : null;
      let newAssignee = null;

      if (assigned_to) {
        newAssignee = await User.findByPk(assigned_to, {
          include: [{ model: Role, as: "role" }],
          transaction,
        });

        if (!newAssignee) {
          throw new AppError("Assigned user not found", 404);
        }

        if (!["SUPPORT", "ADMIN"].includes(newAssignee.role.name)) {
          throw new AppError("Invalid assignee role", 400);
        }
      }

      ticket.assigned_to = newAssignee ? newAssignee.id : null;
      logs.push({
        action: assigned_to ? "ASSIGNED" : "UNASSIGNED",
        old_value: oldAssignee ? oldAssignee.name : null,
        new_value: newAssignee ? newAssignee.name : null,
      });
    }

    if (hasSolution && ticket.solution !== solution) {
      logs.push({
        action: "SOLUTION_UPDATED",
        old_value: ticket.solution,
        new_value: solution,
      });
      ticket.solution = solution;
    }

    await ticket.save({ transaction });

    if (logs.length && updater) {
      await TicketLog.bulkCreate(
        logs.map((log) => ({
          id: uuidv4(),
          ticket_id: ticket.id,
          action: log.action,
          old_value: log.old_value,
          new_value: log.new_value,
          created_by: updater.id,
        })),
        { transaction },
      );
    }

    await transaction.commit();

    return ticket;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

exports.getTickets = async ({ user, page, limit, query }) => {
  const offset = (page - 1) * limit;

  // Filter by role
  let whereCondition = {};

  if (user.role === "USER") {
    whereCondition.created_by = user.id;
  }

  if (user.role === "SUPPORT") {
    whereCondition.assigned_to = user.id;
  }

  // 🔍 FILTER TAMBAHAN

  // 1. Search (title)
  if (query.search) {
    whereCondition[Op.or] = [
      {
        title: {
          [Op.like]: `%${query.search}%`,
        },
      },
      {
        ticket_code: {
          [Op.like]: `%${query.search}%`,
        },
      },
    ];
  }

  // 2. Status filter (via include)
  let statusFilter = {};
  if (query.status) {
    statusFilter.name = query.status;
  }

  // 3. Priority filter
  let priorityFilter = {};
  if (query.priority) {
    priorityFilter.name = query.priority;
  }

  // Query
  const { count, rows } = await Ticket.findAndCountAll({
    attributes: ["id", "ticket_code", "title", "description", "createdAt"],
    where: whereCondition,
    include: [
      {
        model: TicketStatus,
        as: "status",
        attributes: ["id", "name"],
        where: Object.keys(statusFilter).length ? statusFilter : undefined,
      },
      {
        model: TicketPriority,
        as: "priority",
        attributes: ["id", "name"],
        where: Object.keys(priorityFilter).length ? priorityFilter : undefined,
      },
      {
        model: User,
        as: "creator",
        attributes: ["id", "name", "email"],
      },
      {
        model: User,
        as: "assignee",
        attributes: ["id", "name", "email"],
      },
    ],
    limit,
    offset,
    order: [["createdAt", "DESC"]],
  });

  return {
    total: count,
    page,
    totalPages: Math.ceil(count / limit),
    data: rows,
  };
};

exports.getTicketById = async ({ ticketId, user }) => {
  const ticket = await Ticket.findOne({
    where: { id: ticketId },
    attributes: [
      "id",
      "ticket_code",
      "title",
      "description",
      "solution",
      "createdAt",
      "updatedAt",
    ],
    include: [
      {
        model: TicketStatus,
        as: "status",
        attributes: ["id", "name"],
      },
      {
        model: TicketPriority,
        as: "priority",
        attributes: ["id", "name"],
      },
      {
        model: User,
        as: "creator",
        attributes: ["id", "name", "email"],
      },
      {
        model: User,
        as: "assignee",
        attributes: ["id", "name", "email"],
      },
      {
        model: TicketLog,
        as: "logs",
        attributes: ["id", "action", "old_value", "new_value", "created_at"],
        include: [
          {
            model: User,
            as: "actor",
            attributes: ["id", "name"],
          },
        ],
        separate: true,
        order: [["created_at", "ASC"]],
      },
    ],
  });

  if (!ticket) {
    throw new AppError("Ticket not found", 404);
  }

  if (user.role === "USER" && ticket.creator.id !== user.id) {
    throw new AppError("Not authorized to access this ticket", 403);
  }

  if (
    user.role === "SUPPORT" &&
    (!ticket.assignee || ticket.assignee.id !== user.id)
  ) {
    throw new AppError("Not authorized to access this ticket", 403);
  }

  return ticket;
};

const getLegacyStats = async ({ user }) => {
  let whereCondition = {};

  if (user.role === "USER") {
    whereCondition.created_by = user.id;
  }

  if (user.role === "SUPPORT") {
    whereCondition.assigned_to = user.id;
  }

  // 🔥 Ambil semua status (biar bisa mapping id → name)
  const statuses = await TicketStatus.findAll();

  const statusMap = {};
  statuses.forEach((s) => {
    statusMap[s.id] = s.name;
  });

  // 🔥 Aggregation (single query)
  const statsRaw = await Ticket.findAll({
    attributes: ["status_id", [fn("COUNT", col("id")), "total"]],
    where: whereCondition,
    group: ["status_id"],
    raw: true,
  });

  // 🔄 Mapping hasil ke object
  const result = {
    total: 0,
  };

  // init semua status = 0
  statuses.forEach((s) => {
    result[s.name.toLowerCase()] = 0;
  });

  // isi dari hasil query
  statsRaw.forEach((item) => {
    const statusName = statusMap[item.status_id];
    const key = statusName.toLowerCase();

    const count = parseInt(item.total);

    result[key] = count;
    result.total += count;
  });

  return result;
};

exports.getStats = async ({ user, range = "7d" }) => {
  const { days, startDate, endDate } = parseDashboardRange(range);
  const dateRange = { [Op.between]: [startDate, endDate] };

  const baseWhereCondition = {};
  if (user.role === "USER") {
    baseWhereCondition.created_by = user.id;
  }
  if (user.role === "SUPPORT") {
    baseWhereCondition.assigned_to = user.id;
  }

  const rangeWhereCondition = {
    ...baseWhereCondition,
    createdAt: dateRange,
  };

  const [statuses, priorities, statusRaw, priorityRaw, trendCreatedRaw] =
    await Promise.all([
      TicketStatus.findAll({ order: [["sequence", "ASC"]] }),
      TicketPriority.findAll({ order: [["name", "ASC"]] }),
      Ticket.findAll({
        attributes: ["status_id", [fn("COUNT", col("id")), "total"]],
        where: rangeWhereCondition,
        group: ["status_id"],
        raw: true,
      }),
      Ticket.findAll({
        attributes: ["priority_id", [fn("COUNT", col("id")), "total"]],
        where: rangeWhereCondition,
        group: ["priority_id"],
        raw: true,
      }),
      Ticket.findAll({
        attributes: [
          [fn("DATE", col("createdAt")), "date"],
          [fn("COUNT", col("id")), "created"],
        ],
        where: rangeWhereCondition,
        group: [fn("DATE", col("createdAt"))],
        raw: true,
      }),
    ]);

  const statusMap = {};
  statuses.forEach((status) => {
    statusMap[status.id] = status.name;
  });

  const priorityMap = {};
  priorities.forEach((priority) => {
    priorityMap[priority.id] = priority.name;
  });

  const stats = {
    total: 0,
    open: 0,
    in_progress: 0,
    resolved: 0,
    closed: 0,
    high_priority: 0,
  };

  const statusDistribution = statuses.map((status) => ({
    status: toTitleCase(status.name),
    total: 0,
  }));

  const statusIndexMap = {};
  statuses.forEach((status, index) => {
    statusIndexMap[status.id] = index;
  });

  statusRaw.forEach((item) => {
    const total = parseInt(item.total, 10);
    const statusName = statusMap[item.status_id];
    const statusKey = normalizeKey(statusName);
    const statusIndex = statusIndexMap[item.status_id];

    stats.total += total;
    stats[statusKey] = total;

    if (statusIndex !== undefined) {
      statusDistribution[statusIndex].total = total;
    }
  });

  const priorityDistribution = priorities.map((priority) => ({
    priority: toTitleCase(priority.name),
    total: 0,
  }));

  const priorityIndexMap = {};
  priorities.forEach((priority, index) => {
    priorityIndexMap[priority.id] = index;
  });

  priorityRaw.forEach((item) => {
    const total = parseInt(item.total, 10);
    const priorityName = priorityMap[item.priority_id];
    const priorityKey = normalizeKey(priorityName);
    const priorityIndex = priorityIndexMap[item.priority_id];

    if (["high", "critical", "high_priority"].includes(priorityKey)) {
      stats.high_priority += total;
    }

    if (priorityIndex !== undefined) {
      priorityDistribution[priorityIndex].total = total;
    }
  });

  const resolvedStatusIds = statuses
    .filter((status) =>
      ["RESOLVED", "CLOSED"].includes(String(status.name).toUpperCase()),
    )
    .map((status) => status.id);

  const trendResolvedRaw = resolvedStatusIds.length
    ? await Ticket.findAll({
        attributes: [
          [fn("DATE", col("updatedAt")), "date"],
          [fn("COUNT", col("id")), "resolved"],
        ],
        where: {
          ...baseWhereCondition,
          status_id: { [Op.in]: resolvedStatusIds },
          updatedAt: dateRange,
        },
        group: [fn("DATE", col("updatedAt"))],
        raw: true,
      })
    : [];

  const trendMap = {};
  getRangeDates({ days, startDate }).forEach((date) => {
    trendMap[date] = { date, created: 0, resolved: 0 };
  });

  trendCreatedRaw.forEach((item) => {
    const date = item.date;
    if (trendMap[date]) {
      trendMap[date].created = parseInt(item.created, 10);
    }
  });

  trendResolvedRaw.forEach((item) => {
    const date = item.date;
    if (trendMap[date]) {
      trendMap[date].resolved = parseInt(item.resolved, 10);
    }
  });

  const workloadRaw = await Ticket.findAll({
    attributes: [
      "assigned_to",
      "status_id",
      [fn("COUNT", col("Ticket.id")), "total"],
    ],
    where: {
      ...rangeWhereCondition,
      assigned_to: { [Op.ne]: null },
    },
    include: [
      {
        model: User,
        as: "assignee",
        attributes: ["id", "name"],
        required: true,
      },
    ],
    group: ["assigned_to", "status_id", "assignee.id", "assignee.name"],
    raw: true,
  });

  const workloadMap = {};
  workloadRaw.forEach((item) => {
    const supportId = item.assigned_to;
    const statusKey = normalizeKey(statusMap[item.status_id]);
    const total = parseInt(item.total, 10);

    if (!workloadMap[supportId]) {
      workloadMap[supportId] = {
        support_id: supportId,
        support_name: item["assignee.name"],
        open: 0,
        in_progress: 0,
        resolved: 0,
        total: 0,
      };
    }

    workloadMap[supportId][statusKey] = total;
    workloadMap[supportId].total += total;
  });

  const needsAttentionStatusIds = statuses
    .filter((status) =>
      ["OPEN", "IN_PROGRESS"].includes(String(status.name).toUpperCase()),
    )
    .map((status) => status.id);
  const needsAttentionPriorityIds = priorities
    .filter((priority) =>
      ["HIGH", "CRITICAL", "HIGH PRIORITY"].includes(
        String(priority.name).toUpperCase(),
      ),
    )
    .map((priority) => priority.id);

  const needsAttention = await Ticket.findAll({
    attributes: ["id", "ticket_code", "title", ["createdAt", "created_at"]],
    where: {
      ...rangeWhereCondition,
      ...(needsAttentionStatusIds.length
        ? { status_id: { [Op.in]: needsAttentionStatusIds } }
        : {}),
      ...(needsAttentionPriorityIds.length
        ? { priority_id: { [Op.in]: needsAttentionPriorityIds } }
        : {}),
    },
    include: [
      {
        model: TicketPriority,
        as: "priority",
        attributes: ["id", "name"],
      },
      {
        model: TicketStatus,
        as: "status",
        attributes: ["id", "name"],
      },
      {
        model: User,
        as: "creator",
        attributes: ["id", "name"],
      },
      {
        model: User,
        as: "assignee",
        attributes: ["id", "name"],
      },
    ],
    order: [
      [{ model: TicketPriority, as: "priority" }, "sla_hours", "ASC"],
      ["createdAt", "ASC"],
    ],
    limit: 10,
  });

  return {
    stats,
    statusDistribution: statusDistribution.filter((item) => item.total > 0),
    priorityDistribution: priorityDistribution.filter((item) => item.total > 0),
    trend: Object.values(trendMap),
    workload: Object.values(workloadMap),
    needsAttention,
  };
};
