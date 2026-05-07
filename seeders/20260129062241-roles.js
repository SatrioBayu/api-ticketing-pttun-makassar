"use strict";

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
    await queryInterface.bulkInsert("roles", [
      {
        id: "4a3d3fd6-6741-4d5a-883f-9e0ba9951d16",
        name: "ADMIN",
        description: "Administrator role",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "d7dbddbe-dcf5-45cb-b740-3c6974a11b4e",
        name: "SUPPORT",
        description: "Support role",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "e6518317-2ba6-493b-ac60-f674572871e9",
        name: "USER",
        description: "Regular user role",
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
    await queryInterface.bulkDelete("roles", null, {});
  },
};
