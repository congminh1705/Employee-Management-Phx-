import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Order, WhereOptions } from 'sequelize';
import { ImportHistory } from './import-history.model';
import { IMPORT_HISTORY_STATUS_LABELS } from './import-history-status';
import { ImportRaw } from '../import-raw/import-raw.model';
import { IMPORT_RAW_VALIDATION_STATUS } from '../import-raw/import-raw-validation-status';
import { ImportRawQueryDto } from './dto/import-raw-query.dto';

type RowStatusLabel = 'valid' | 'invalid' | 'pending';

const VALIDATION_STATUS_TO_LABEL: Record<number, RowStatusLabel> = {
  [IMPORT_RAW_VALIDATION_STATUS.VALID]: 'valid',
  [IMPORT_RAW_VALIDATION_STATUS.INVALID]: 'invalid',
  [IMPORT_RAW_VALIDATION_STATUS.PENDING]: 'pending',
};

const LABEL_TO_VALIDATION_STATUS: Record<RowStatusLabel, number> = {
  valid: IMPORT_RAW_VALIDATION_STATUS.VALID,
  invalid: IMPORT_RAW_VALIDATION_STATUS.INVALID,
  pending: IMPORT_RAW_VALIDATION_STATUS.PENDING,
};

@Injectable()
export class ImportHistoryQueryService {
  constructor(
    @InjectModel(ImportHistory)
    private readonly importHistoryModel: typeof ImportHistory,
    @InjectModel(ImportRaw)
    private readonly importRawModel: typeof ImportRaw,
  ) {}

  async getLatestSummary(): Promise<Record<string, any> | null> {
    const history = await this.importHistoryModel.findOne({
      order: [['created_at', 'DESC']],
    });

    if (!history) {
      return null;
    }

    return this.toSummary(history);
  }

  async getRecords(
    importHistoryId: string,
    query: ImportRawQueryDto,
  ): Promise<{
    data: Array<Record<string, any>>;
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  }> {
    return this.queryRecords(query, { import_history_id: importHistoryId });
  }

  
  async getAllRecords(query: ImportRawQueryDto): Promise<{
    data: Array<Record<string, any>>;
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  }> {
    return this.queryRecords(query, {}, [
      ['created_at', 'DESC'],
      ['id', 'DESC'],
    ]);
  }

  private async queryRecords(
    query: ImportRawQueryDto,
    baseWhere: WhereOptions,
    defaultOrder: Order = [['id', 'ASC']],
  ): Promise<{
    data: Array<Record<string, any>>;
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  }> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;

    const where: WhereOptions = { ...baseWhere };

    if (query.keyword) {
      where[Op.or as any] = [
        { employee_code: { [Op.iLike]: `%${query.keyword}%` } },
        { last_name: { [Op.iLike]: `%${query.keyword}%` } },
        { first_name: { [Op.iLike]: `%${query.keyword}%` } },
        { email: { [Op.iLike]: `%${query.keyword}%` } },
        { phone: { [Op.iLike]: `%${query.keyword}%` } },
      ];
    }

    if (query.status) {
      where['validation_status'] = LABEL_TO_VALIDATION_STATUS[query.status];
    }

    const direction = query.sortDirection === 'DESC' ? 'DESC' : 'ASC';
    const order: Order = query.sortBy
      ? [[query.sortBy, direction]]
      : defaultOrder;

    const { rows, count } = await this.importRawModel.findAndCountAll({
      where,
      order,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });

    return {
      data: rows.map((row) => this.toRecord(row)),
      pagination: {
        page,
        pageSize,
        total: count,
        totalPages: Math.ceil(count / pageSize),
      },
    };
  }

  private toSummary(history: ImportHistory): Record<string, any> {
    return {
      importId: history.id,
      fileName: history.file_name,
      status: IMPORT_HISTORY_STATUS_LABELS[history.status] ?? history.status,
      progress: history.progress,
      totalRecords: history.total_records ?? 0,
      successRecords: history.success_records ?? 0,
      failedRecords: history.failed_records ?? 0,
      createdAt: history.created_at,
      updatedAt: history.updated_at,
    };
  }

  private toRecord(row: ImportRaw): Record<string, any> {
    const status = VALIDATION_STATUS_TO_LABEL[row.validation_status] ?? 'pending';

    return {
      id: row.id,
      employeeCode: row.employee_code,
      lastName: row.last_name,
      firstName: row.first_name,
      department: row.department,
      email: row.email,
      phone: row.phone,
      address: row.address,
      status,
      note: status === 'invalid' ? row.error_message : null,
    };
  }
}
