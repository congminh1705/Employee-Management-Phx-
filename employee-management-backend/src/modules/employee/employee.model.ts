import {
  Table,
  Column,
  Model,
  PrimaryKey,
  DataType,
  CreatedAt,
  UpdatedAt,
  AllowNull,
  Unique,
  Default,
  ForeignKey,
  BelongsTo,
} from 'sequelize-typescript';
import { Sequelize } from 'sequelize';
import { Department } from '../department/department.model';

@Table({
  tableName: 'employees',
  timestamps: true,
  underscored: true,
})
export class Employee extends Model<Employee> {
  @PrimaryKey
  @Default(Sequelize.literal('gen_random_uuid()'))
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare id: string;

  @Unique
  @Column({
    type: DataType.STRING(30),
    allowNull: false,
  })
  declare employee_code: string;

  @Column({
    type: DataType.STRING(50),
    allowNull: false,
  })
  declare first_name: string;

  @Column({
    type: DataType.STRING(50),
    allowNull: false,
  })
  declare last_name: string;

  @Column({
    type: DataType.SMALLINT,
    allowNull: true,
  })
  declare gender: number | null;

  @Column({
    type: DataType.DATEONLY,
    allowNull: true,
  })
  declare date_of_birth: Date | null;

  @Column({
    type: DataType.DATEONLY,
    allowNull: true,
  })
  declare start_date: Date | null;

  @Column({
    type: DataType.STRING(20),
    allowNull: true,
  })
  declare phone: string | null;

  @Column({
    type: DataType.STRING(100),
    allowNull: true,
  })
  declare email: string | null;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare address: string | null;

  @Default(1)
  @Column({
    type: DataType.SMALLINT,
    allowNull: false,
  })
  declare status: number;

  @ForeignKey(() => Department)
  @Column({
    type: DataType.UUID,
    allowNull: true,
  })
  declare department_id: string | null;

  @BelongsTo(() => Department)
  declare department?: Department;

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
