'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('import_raw', 'import_history_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'import_histories',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    await queryInterface.addColumn('import_raw', 'validation_status', {
      type: Sequelize.SMALLINT,
      allowNull: false,
      defaultValue: 0,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('import_raw', 'import_history_id');
    await queryInterface.removeColumn('import_raw', 'validation_status');
  },
};
