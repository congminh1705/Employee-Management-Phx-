'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('import_history_details', {

      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('gen_random_uuid()'),
      },

      import_history_id: {
        type: Sequelize.UUID,

        references: {
          model: 'import_histories',
          key: 'id',
        },

        onDelete: 'CASCADE',
      },

      employee_code: {
        type: Sequelize.STRING,
      },

      message: {
        type: Sequelize.STRING,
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
    await queryInterface.dropTable('import_history_details');
  },
};