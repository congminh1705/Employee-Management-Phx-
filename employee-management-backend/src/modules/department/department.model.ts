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
  HasMany,
} from 'sequelize-typescript';
import { Sequelize } from 'sequelize';
import { Employee } from '../employee/employee.model';

@Table({
  tableName: 'departments',
  timestamps: true,
  underscored: true,
})
export class Department extends Model<Department> {
  @PrimaryKey
  @Default(Sequelize.literal('gen_random_uuid()'))
  @Column({
    type: DataType.UUID,
    allowNull: false,
  })
  declare id: string;

  @Unique
  @Column({
    type: DataType.STRING(100),
    allowNull: false,
  })
  declare name: string;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare description: string | null;

  @HasMany(() => Employee)
  declare employees?: Employee[];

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
