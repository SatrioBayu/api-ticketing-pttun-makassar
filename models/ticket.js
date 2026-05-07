"use strict";
const { Model } = require("sequelize");
module.exports = (sequelize, DataTypes) => {
  class Ticket extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
      Ticket.belongsTo(models.TicketStatus, {
        foreignKey: "status_id",
        as: "status",
      });

      Ticket.belongsTo(models.TicketPriority, {
        foreignKey: "priority_id",
        as: "priority",
      });

      Ticket.belongsTo(models.User, {
        foreignKey: "created_by",
        as: "creator",
      });

      Ticket.belongsTo(models.User, {
        foreignKey: "assigned_to",
        as: "assignee",
      });
      Ticket.hasMany(models.TicketLog, {
        foreignKey: "ticket_id",
        as: "logs",
      });
    }
  }
  Ticket.init(
    {
      ticket_code: DataTypes.STRING,
      title: DataTypes.STRING,
      description: DataTypes.TEXT,
      status_id: DataTypes.UUID,
      priority_id: DataTypes.UUID,
      created_by: DataTypes.UUID,
      assigned_to: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      solution: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: "Ticket",
      tableName: "tickets",
    },
  );
  return Ticket;
};
