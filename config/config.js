require("dotenv").config();

module.exports = {
  development: {
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    host: process.env.DB_HOST,
    dialect: "mysql",
  },

  test: {
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    host: process.env.DB_HOST,
    dialect: "mysql",
  },

  production: {
    username: process.env.AIVEN_DB_USER,
    password: process.env.AIVEN_DB_PASSWORD,
    database: process.env.AIVEN_DB_NAME,
    host: process.env.AIVEN_DB_HOST,
    port: process.env.AIVEN_PORT,
    dialect: "mysql",
    dialectOptions: {
      ssl: {
        ca: process.env.AIVEN_CA_CERT,
        rejectUnauthorized: true,
      },
    },
  },
};
