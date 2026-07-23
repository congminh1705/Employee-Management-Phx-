import {
  Table,
  Column,
  Model,
  PrimaryKey,
  DataType,
  CreatedAt,
  UpdatedAt,
  Default,
} from 'sequelize-typescript';
import { Sequelize } from 'sequelize';

@Table({
  tableName: 'import_raw',
  timestamps: true,
  underscored: true,
})
export class ImportRaw extends Model<ImportRaw> {
  @PrimaryKey
  @Default(Sequelize.literal('gen_random_uuid()'))
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare id: string;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare employee_code: string | null;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare last_name: string | null;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare first_name: string | null;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare gender: string | null;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare date_of_birth: string | null;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare start_date: string | null;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare phone: string | null;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare email: string | null;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare address: string | null;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare department: string | null;

  @Default(0)
  @Column({
    type: DataType.SMALLINT,
    allowNull: false,
  })
  declare status: number;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare error_message: string | null;

  @Column({
    type: DataType.UUID,
    allowNull: true,
  })
  declare import_history_id: string | null;

  @Default(0)
  @Column({
    type: DataType.SMALLINT,
    allowNull: false,
  })
  declare validation_status: number;

  @CreatedAt
  @Column({
    field: 'created_at',
    type: DataType.DATE,
    allowNull: true,
  })
  declare created_at: Date;

  @UpdatedAt
  @Column({
    field: 'updated_at',
    type: DataType.DATE,
    allowNull: true,
  })
  declare updated_at: Date;
}
