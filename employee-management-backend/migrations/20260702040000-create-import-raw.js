'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('import_raw', {

      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('gen_random_uuid()'),
      },

      employee_code: {
        type: Sequelize.STRING,
      },

      last_name: {
        type: Sequelize.STRING,
      },

      first_name: {
        type: Sequelize.STRING,
      },

      gender: {
        type: Sequelize.STRING,
      },

      date_of_birth: {
        type: Sequelize.STRING,
      },

      start_date: {
        type: Sequelize.STRING,
      },

      phone: {
        type: Sequelize.STRING,
      },

      email: {
        type: Sequelize.STRING,
      },

      address: {
        type: Sequelize.STRING,
      },

      department: {
        type: Sequelize.STRING,
      },

      status: {
        type: Sequelize.SMALLINT,
        defaultValue: 0,
      },

      error_message: {
        type: Sequelize.STRING,
      },

      created_at: {
        type: Sequelize.DATE,
      },

      updated_at: {
        type: Sequelize.DATE,
      },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('import_raw');
  },
};
