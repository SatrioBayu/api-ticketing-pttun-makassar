const userService = require("../services/user.service");

exports.createUser = async (req, res, next) => {
  try {
    const { name, email, password, role_id } = req.body;
    if (!name || !email || !password || !role_id) {
      return res.status(400).send({
        message: "name, email, password, and role are required",
      });
    }

    const user = await userService.createUser({
      name,
      email,
      password,
      roleId: role_id,
    });

    res.status(201).send({
      message: "User created successfully",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};
