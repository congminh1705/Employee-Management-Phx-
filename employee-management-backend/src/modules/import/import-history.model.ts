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
  tableName: 'import_histories',
  timestamps: true,
  underscored: true,
})
export class ImportHistory extends Model<ImportHistory> {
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
  declare file_name: string | null;

  @Column({
    type: DataType.STRING,
    allowNull: true,
  })
  declare stored_file_name: string | null;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare file_size: number | null;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare total_records: number | null;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare success_records: number | null;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare failed_records: number | null;

  @Default(0)
  @Column({
    type: DataType.SMALLINT,
    allowNull: false,
  })
  declare status: number;

  @Default(0)
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  declare progress: number;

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
