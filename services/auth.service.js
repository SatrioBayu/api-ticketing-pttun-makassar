const { Role, User } = require("../models/index");
const { comparePasswords } = require("../utils/password.util");
const { signToken } = require("../utils/jwt.util");
const AuthError = require("../errors/AuthError");

exports.login = async (email, password) => {
  const user = await User.findOne({
    where: { email },
    include: [{ model: Role, as: "role" }],
  });

  if (!user) throw new AuthError("Invalid email or password", 401);

  if (!user.is_active)
    throw new AuthError(
      "User is inactive. Please contact your administrators",
      403,
    );

  const isMatchPassword = await comparePasswords(password, user.password);
  if (!isMatchPassword) throw new AuthError("Invalid email or password", 401);

  const payload = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.name,
  };

  const accessToken = signToken(payload);

  return { accessToken, user: payload };
};
