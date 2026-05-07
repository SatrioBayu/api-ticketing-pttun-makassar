const {
  Ticket,
  TicketPriority,
  TicketStatus,
  User,
  Role,
  TicketLog,
  sequelize,
} = require("../models");

exports.getMasterData = async () => {
  const [priorities, statuses, users] = await Promise.all([
    TicketPriority.findAll({
      attributes: ["id", "name"],
    }),
    TicketStatus.findAll({
      attributes: ["id", "name"],
    }),
    User.findAll({
      attributes: ["id", "name"],
      include: {
        model: Role,
        as: "role",
        attributes: ["name"],
      },
    }),
  ]);

  return {
    priorities,
    statuses,
    users,
    assignees: users.filter((u) => ["ADMIN", "SUPPORT"].includes(u.role.name)),
    creators: users.filter((u) => u.role.name === "USER"),
  };
};
