'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('employees', {

      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.literal('gen_random_uuid()'),
      },

      employee_code: {
        type: Sequelize.STRING(30),
        unique: true,
        allowNull: false,
      },

      first_name: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },

      last_name: {
        type: Sequelize.STRING(50),
        allowNull: false,
      },

      gender: {
        type: Sequelize.SMALLINT,
      },

      date_of_birth: {
        type: Sequelize.DATEONLY,
      },

      start_date: {
        type: Sequelize.DATEONLY,
      },

      phone: {
        type: Sequelize.STRING(20),
      },

      email: {
        type: Sequelize.STRING(100),
      },

      address: {
        type: Sequelize.STRING,
      },

      status: {
        type: Sequelize.SMALLINT,
        defaultValue: 1,
      },

      department_id: {
        type: Sequelize.UUID,

        references: {
          model: 'departments',
          key: 'id',
        },

        onUpdate: 'CASCADE',

        onDelete: 'RESTRICT',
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
    await queryInterface.dropTable('employees');
  },
};