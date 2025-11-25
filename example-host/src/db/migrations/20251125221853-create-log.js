'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
 async up(queryInterface, Sequelize) {
  /**
   * Add altering commands here.
   *
   * Example:
   * await queryInterface.createTable('users', { id: Sequelize.INTEGER });
   */
  await queryInterface.createTable('logs', {
   id: {
    type: Sequelize.UUID,
    defaultValue: Sequelize.UUIDV4,
    allowNull: false,
    primaryKey: true,
   },
   appName: {
    type: Sequelize.STRING,
    allowNull: false,
   },
   type: {
    allowNull: true,
   },
   method: {
    type: Sequelize.STRING,
    allowNull: true,
   },
   url: {
    type: Sequelize.STRING,
    allowNull: true,
   },
   statusCode: {
    type: Sequelize.INTEGER,
    allowNull: true,
   },
   duration: {
    type: Sequelize.FLOAT,
    allowNull: true,
   },
   timestamp: {
    type: Sequelize.DATE,
    allowNull: false,
    defaultValue: Sequelize.NOW,
   },
   request: {
    type: Sequelize.JSON,
    allowNull: true,
   },
   response: {
    type: Sequelize.JSON,
    allowNull: true,
   },
   message: {
    type: Sequelize.TEXT,
    allowNull: true,
   },
   stack: {
    type: Sequelize.TEXT,
    allowNull: true,
   },
  });
 },

 async down(queryInterface, Sequelize) {
  /**
   * Add reverting commands here.
   *
   * Example:
   * await queryInterface.dropTable('users');
   */
  await queryInterface.dropTable('logs');
 },
};
