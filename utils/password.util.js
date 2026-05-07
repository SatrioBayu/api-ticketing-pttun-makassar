const bcrypt = require("bcrypt");
const SALT_ROUNDS = 10;

exports.hashPasswords = async (plainPassword) => {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
};

exports.comparePasswords = async (plainPassword, hashedPassword) => {
  return bcrypt.compare(plainPassword, hashedPassword);
};
