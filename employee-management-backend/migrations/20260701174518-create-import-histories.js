'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('import_histories', {

      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('gen_random_uuid()'),
      },

      file_name: {
        type: Sequelize.STRING,
      },

      total_records: {
        type: Sequelize.INTEGER,
      },

      success_records: {
        type: Sequelize.INTEGER,
      },

      failed_records: {
        type: Sequelize.INTEGER,
      },

      status: {
        type: Sequelize.SMALLINT,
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
    await queryInterface.dropTable('import_histories');
  },
};