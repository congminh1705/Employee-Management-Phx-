import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import * as path from 'path';
import ExcelJS from 'exceljs';
import { ImportHistory } from './import-history.model';
import { ImportRaw } from '../import-raw/import-raw.model';
import { IMPORT_HISTORY_STATUS } from './import-history-status';
import { IMPORT_RAW_STATUS } from '../import-raw/import-raw-status';
import type { ImportJobMessage } from './import-producer.service';
import {
  EMPLOYEE_COLUMNS,
  IMPORT_TEMPLATE_SHEET_NAME,
} from './import-template.service';
import { getImportUploadDir } from './import-upload.constants';
import { RabbitMQService } from '../rabbitmq/rabbitmq.service';

interface ParsedRowValues {
  employee_code: string | null;
  last_name: string | null;
  first_name: string | null;
  gender: string | null;
  date_of_birth: string | null;
  start_date: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  department: string | null;
}

interface ImportRawRecord extends Partial<ParsedRowValues> {
  status: number;
  error_message: string | null;
}

@Injectable()
export class ImportConsumerService implements OnModuleInit {
  private readonly logger = new Logger(ImportConsumerService.name);

  constructor(
    @InjectModel(ImportHistory)
    private readonly importHistoryModel: typeof ImportHistory,
    @InjectModel(ImportRaw)
    private readonly importRawModel: typeof ImportRaw,
    private readonly rabbitMQService: RabbitMQService,
  ) {}

  onModuleInit(): void {

    this.rabbitMQService
      .getConnection()
      .createSubscriber(
        async (message?: ImportJobMessage) => {
          if (!message) return;

          await this.handleImportJob(message);
        },
        {
          exchange: this.rabbitMQService.getExchange(),
          routingKey: this.rabbitMQService.getImportRoutingKey(),
          queue: this.rabbitMQService.getImportQueue(),
        },
        'ImportConsumerService.handleImportJob',
      )
      .catch((error) => {
        this.logger.error(
          'Failed to register RabbitMQ import consumer',
          error instanceof Error ? error.stack : String(error),
        );
      });
  }

  async handleImportJob(message: ImportJobMessage): Promise<void> {
    const { importId, storedFileName } = message;

    this.logger.log(`Import processing started (importId=${importId})`);

    await this.importHistoryModel.update(
      { status: IMPORT_HISTORY_STATUS.PROCESSING },
      { where: { id: importId } },
    );

    try {
      const filePath = path.join(getImportUploadDir(), storedFileName);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(filePath);

      const worksheet = workbook.getWorksheet(IMPORT_TEMPLATE_SHEET_NAME);
      if (!worksheet) {
        await this.markFailed(importId, 'Worksheet "Employees" not found');
        return;
      }

      this.logger.log(`Worksheet loaded (importId=${importId})`);

      if (!this.isHeaderValid(worksheet)) {
        await this.markFailed(importId, 'Invalid header row');
        return;
      }

      this.logger.log(`Template validated (importId=${importId})`);

      const rows = this.parseRows(worksheet);
      this.logger.log(`Rows parsed: ${rows.length} (importId=${importId})`);

      await this.importRawModel.bulkCreate(
        rows.map((row) => ({ ...row, import_history_id: importId } as any)),
      );
      this.logger.log(
        `ImportRaw inserted: ${rows.length} (importId=${importId})`,
      );

      const successCount = rows.filter(
        (row) => row.status === IMPORT_RAW_STATUS.READY,
      ).length;
      const failedCount = rows.filter(
        (row) => row.status === IMPORT_RAW_STATUS.PARSE_ERROR,
      ).length;

      await this.importHistoryModel.update(
        {
          total_records: rows.length,
          success_records: successCount,
          failed_records: failedCount,
        },
        { where: { id: importId } },
      );

      this.logger.log(`Import processing completed (importId=${importId})`);
    } catch (error) {
      await this.markFailed(
        importId,
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private async markFailed(importId: string, reason: string): Promise<void> {
    await this.importHistoryModel.update(
      { status: IMPORT_HISTORY_STATUS.FAILED },
      { where: { id: importId } },
    );

    this.logger.error(
      `Import processing failed (importId=${importId}): ${reason}`,
    );
  }

  private isHeaderValid(worksheet: ExcelJS.Worksheet): boolean {
    const headerRow = worksheet.getRow(1);

    if (headerRow.actualCellCount !== EMPLOYEE_COLUMNS.length) {
      return false;
    }

    for (let column = 1; column <= EMPLOYEE_COLUMNS.length; column += 1) {
      const value = this.cellToString(headerRow.getCell(column));
      if (value !== EMPLOYEE_COLUMNS[column - 1]) {
        return false;
      }
    }

    return true;
  }

  private parseRows(worksheet: ExcelJS.Worksheet): ImportRawRecord[] {
    const rows: ImportRawRecord[] = [];

    for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
      const row = worksheet.getRow(rowNumber);

      if (row.actualCellCount === 0) {
        continue;
      }

      try {
        const values = EMPLOYEE_COLUMNS.map((_, index) =>
          this.cellToString(row.getCell(index + 1)) || null,
        );

        if (values.every((value) => value === null)) {
          continue;
        }

        const [
          employee_code,
          last_name,
          first_name,
          gender,
          date_of_birth,
          start_date,
          phone,
          email,
          address,
          department,
        ] = values;

        rows.push({
          employee_code,
          last_name,
          first_name,
          gender,
          date_of_birth,
          start_date,
          phone,
          email,
          address,
          department,
          status: IMPORT_RAW_STATUS.READY,
          error_message: null,
        });
      } catch (error) {
        rows.push({
          status: IMPORT_RAW_STATUS.PARSE_ERROR,
          error_message: `Row ${rowNumber}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        });
      }
    }

    return rows;
  }

  private cellToString(cell: ExcelJS.Cell): string {
    return this.valueToString(cell.value);
  }

  private valueToString(value: ExcelJS.CellValue): string {
    if (value === null || value === undefined) {
      return '';
    }

    if (value instanceof Date) {
      return value.toISOString().slice(0, 10);
    }

    if (typeof value === 'string') {
      return value;
    }

    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }


    if (typeof value === 'object' && 'result' in value) {
      return this.valueToString(
        (value as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue,
      );
    }


    if (typeof value === 'object' && 'richText' in value) {
      return (value as ExcelJS.CellRichTextValue).richText
        .map((run) => run.text)
        .join('');
    }

 
    if (typeof value === 'object' && 'text' in value) {
      return this.valueToString(
        (value as ExcelJS.CellHyperlinkValue).text as ExcelJS.CellValue,
      );
    }

    return String(value);
  }
}
