const masterDataService = require("../services/master-data.service");

exports.getMasterData = async (req, res, next) => {
  try {
    const data = await masterDataService.getMasterData();

    res.status(200).send({
      message: "Successfully fetched master data",
      data,
    });
  } catch (err) {
    next(err);
  }
};
