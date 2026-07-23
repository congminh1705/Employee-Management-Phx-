'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('import_histories', 'stored_file_name', {
      type: Sequelize.STRING,
    });

    await queryInterface.addColumn('import_histories', 'file_size', {
      type: Sequelize.INTEGER,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('import_histories', 'stored_file_name');
    await queryInterface.removeColumn('import_histories', 'file_size');
  },
};
