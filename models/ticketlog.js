"use strict";
const { Model } = require("sequelize");
module.exports = (sequelize, DataTypes) => {
  class TicketLog extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
      TicketLog.belongsTo(models.Ticket, {
        foreignKey: "ticket_id",
        as: "ticket",
      });

      TicketLog.belongsTo(models.User, {
        foreignKey: "created_by",
        as: "actor",
      });
    }
  }
  TicketLog.init(
    {
      ticket_id: DataTypes.UUID,
      action: DataTypes.STRING,
      old_value: DataTypes.TEXT,
      new_value: DataTypes.TEXT,
      created_by: DataTypes.UUID,
    },
    {
      sequelize,
      modelName: "TicketLog",
      tableName: "ticket_logs",
      underscored: true,
      timestamps: true,
    },
  );
  return TicketLog;
};
