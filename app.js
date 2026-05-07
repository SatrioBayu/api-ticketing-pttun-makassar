const express = require("express");
const app = express();
const router = require("./routes/index");
const cors = require("cors");

app.use(cors());

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

app.use(require("./middlewares/error.middleware"));

module.exports = app;
