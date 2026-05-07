const authService = require("../services/auth.service");

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).send({
        message: "Email and password are required",
      });

    const result = await authService.login(email, password);

    res.status(200).send({
      message: "Login success",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
