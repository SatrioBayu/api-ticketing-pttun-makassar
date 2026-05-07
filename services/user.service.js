const { Role, User, sequelize } = require("../models/index");
const { hashPasswords } = require("../utils/password.util");
const AppError = require("../errors/AppError");
const { v4: uuidv4 } = require("uuid");

exports.createUser = async ({ name, email, password, roleId }) => {
  const transaction = await sequelize.transaction();
  try {
    const existingUser = await User.findOne({ where: { email }, transaction });
    if (existingUser) throw new AppError("Email already registered", 400);

    const role = await Role.findByPk(roleId, { transaction });
    if (!role) throw new AppError("Invalid role", 400);

    const hashedPassword = await hashPasswords(password);
    const user = await User.create(
      {
        id: uuidv4(),
        name,
        email,
        password: hashedPassword,
        role_id: role.id,
        is_active: true,
      },
      { transaction },
    );

    await transaction.commit();

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: role.name,
    };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};
