"use strict";
const { v4: uuidv4 } = require("uuid");
const bcrypt = require("bcrypt");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    /**
     * Add seed commands here.
     *
     * Example:
     * await queryInterface.bulkInsert('People', [{
     *   name: 'John Doe',
     *   isBetaMember: false
     * }], {});
     */
    const hashedPassword = await bcrypt.hash("pttunmks123", 10);
    await queryInterface.bulkInsert("users", [
      {
        id: uuidv4(),
        role_id: "4a3d3fd6-6741-4d5a-883f-9e0ba9951d16",
        name: "Satrio Bayu",
        email: "harrybk350@gmail.com",
        password: hashedPassword,
        is_active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: uuidv4(),
        role_id: "d7dbddbe-dcf5-45cb-b740-3c6974a11b4e",
        name: "Miranda Nur Qolbi",
        email: "miranda@gmail.com",
        password: hashedPassword,
        is_active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: uuidv4(),
        role_id: "e6518317-2ba6-493b-ac60-f674572871e9",
        name: "Nurul Hidayati",
        email: "nurulhidayati@gmail.com",
        password: hashedPassword,
        is_active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
  },

  async down(queryInterface, Sequelize) {
    /**
     * Add commands to revert seed here.
     *
     * Example:
     * await queryInterface.bulkDelete('People', null, {});
     */
    await queryInterface.bulkDelete("users", null, {});
  },
};
