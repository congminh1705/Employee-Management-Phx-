import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/sequelize';
import { isEmail } from 'class-validator';
import { Op } from 'sequelize';
import { ImportRaw } from '../import-raw/import-raw.model';
import { IMPORT_RAW_STATUS } from '../import-raw/import-raw-status';
import { IMPORT_RAW_VALIDATION_STATUS } from '../import-raw/import-raw-validation-status';
import { ImportHistory } from './import-history.model';
import { IMPORT_HISTORY_STATUS } from './import-history-status';
import { Employee } from '../employee/employee.model';
import { Department } from '../department/department.model';
import { IMPORT_VALIDATION_MESSAGES } from './import-validation-messages';

const BATCH_SIZE = 50;
const HISTORY_UPDATE_INTERVAL = 10;
const GENDER_MALE_LABEL = 'Nam';
const GENDER_FEMALE_LABEL = 'Nữ';

const PHONE_REGEX = /^\+?[0-9]{8,15}$/;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

interface ValidatedEmployeeRow {
  employee_code: string;
  last_name: string;
  first_name: string;
  gender: number | null;
  date_of_birth: string | null;
  start_date: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  department_id: string | null;
}

@Injectable()
export class ImportCronService {
  private readonly logger = new Logger(ImportCronService.name);
  private isRunning = false;

  constructor(
    @InjectModel(ImportRaw)
    private readonly importRawModel: typeof ImportRaw,
    @InjectModel(ImportHistory)
    private readonly importHistoryModel: typeof ImportHistory,
    @InjectModel(Employee)
    private readonly employeeModel: typeof Employee,
    @InjectModel(Department)
    private readonly departmentModel: typeof Department,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleCron(): Promise<void> {
    if (this.isRunning) {
      this.logger.log('Cron validation already running, skipping this tick');
      return;
    }

    this.isRunning = true;
    this.logger.log('Cron validation started');

    try {
      
      const batch = await this.importRawModel.findAll({
        where: {
          validation_status: IMPORT_RAW_VALIDATION_STATUS.PENDING,
        },
        order: [['id', 'ASC']],
        limit: BATCH_SIZE,
      });

      this.logger.log(`Batch size: ${batch.length}`);

      if (batch.length === 0) {
        this.logger.log('Cron validation completed: nothing to process');
        return;
      }

      await this.processBatch(batch);

      this.logger.log('Cron validation completed');
    } finally {
      this.isRunning = false;
    }
  }

  
  private async processBatch(batch: ImportRaw[]): Promise<void> {
    const departments = await this.departmentModel.findAll({
      attributes: ['id', 'name'],
    });
    const departmentByName = new Map(
      departments.map((department) => [
        department.name.trim().toLowerCase(),
        department.id,
      ]),
    );

    const codes = this.collectNonEmpty(batch, (row) => row.employee_code);
    const emails = this.collectNonEmpty(batch, (row) =>
      row.email?.toLowerCase(),
    );
    const phones = this.collectNonEmpty(batch, (row) => row.phone);

    const orConditions: Record<string, unknown>[] = [];
    if (codes.length) orConditions.push({ employee_code: { [Op.in]: codes } });
    if (emails.length) orConditions.push({ email: { [Op.in]: emails } });
    if (phones.length) orConditions.push({ phone: { [Op.in]: phones } });

    const existingEmployees = orConditions.length
      ? await this.employeeModel.findAll({
          where: { [Op.or]: orConditions } as any,
          attributes: ['employee_code', 'email', 'phone'],
        })
      : [];

    const existingCodes = new Set(
      existingEmployees.map((employee) => employee.employee_code),
    );
    const existingEmails = new Set(
      existingEmployees
        .filter((employee) => employee.email)
        .map((employee) => (employee.email as string).toLowerCase()),
    );
    const existingPhones = new Set(
      existingEmployees
        .filter((employee) => employee.phone)
        .map((employee) => employee.phone as string),
    );

    const seenCodes = new Set<string>();
    const seenEmails = new Set<string>();
    const seenPhones = new Set<string>();

    const sequelize = this.importRawModel.sequelize;
    if (!sequelize) {
      throw new Error('Sequelize connection is not available');
    }

    const touchedImportHistoryIds = new Set<string>();
    let processedCount = 0;
    let validCount = 0;
    let invalidCount = 0;

    for (const row of batch) {
      if (row.import_history_id) {
        touchedImportHistoryIds.add(row.import_history_id);
      }

      
      if (row.status === IMPORT_RAW_STATUS.PARSE_ERROR) {
        await this.importRawModel.update(
          { validation_status: IMPORT_RAW_VALIDATION_STATUS.INVALID },
          { where: { id: row.id } },
        );
        invalidCount++;
        processedCount++;
        await this.maybeUpdateImportHistoryStats(
          processedCount,
          touchedImportHistoryIds,
        );
        continue;
      }

      const errors: string[] = [];

      const employeeCode = row.employee_code?.trim() ?? '';
      const lastName = row.last_name?.trim() ?? '';
      const firstName = row.first_name?.trim() ?? '';
      const genderRaw = row.gender?.trim() ?? '';
      const phone = row.phone?.trim() ?? '';
      const email = row.email?.trim() ?? '';
      const departmentName = row.department?.trim() ?? '';
      const dateOfBirthRaw = row.date_of_birth?.trim() ?? '';
      const startDateRaw = row.start_date?.trim() ?? '';

      if (!employeeCode)
        errors.push(IMPORT_VALIDATION_MESSAGES.EMPLOYEE_CODE_REQUIRED);
      if (!lastName) errors.push(IMPORT_VALIDATION_MESSAGES.LAST_NAME_REQUIRED);
      if (!firstName)
        errors.push(IMPORT_VALIDATION_MESSAGES.FIRST_NAME_REQUIRED);

      let gender: number | null = null;
      if (genderRaw) {
        if (genderRaw === GENDER_MALE_LABEL) {
          gender = 1;
        } else if (genderRaw === GENDER_FEMALE_LABEL) {
          gender = 0;
        } else {
          errors.push(IMPORT_VALIDATION_MESSAGES.INVALID_GENDER);
        }
      }

      if (phone && !PHONE_REGEX.test(phone)) {
        errors.push(IMPORT_VALIDATION_MESSAGES.INVALID_PHONE);
      }

      if (email && !isEmail(email)) {
        errors.push(IMPORT_VALIDATION_MESSAGES.INVALID_EMAIL);
      }

      let departmentId: string | null = null;
      if (departmentName) {
        const found = departmentByName.get(departmentName.toLowerCase());
        if (!found) {
          errors.push(IMPORT_VALIDATION_MESSAGES.DEPARTMENT_NOT_FOUND);
        } else {
          departmentId = found;
        }
      }

      const dateOfBirth = this.validateDateOnly(
        dateOfBirthRaw,
        IMPORT_VALIDATION_MESSAGES.INVALID_DATE_OF_BIRTH,
        errors,
      );
      const startDate = this.validateDateOnly(
        startDateRaw,
        IMPORT_VALIDATION_MESSAGES.INVALID_START_DATE,
        errors,
      );

      if (dateOfBirth && dateOfBirth > this.today()) {
        errors.push(IMPORT_VALIDATION_MESSAGES.DATE_OF_BIRTH_IN_FUTURE);
      }
      if (dateOfBirth && startDate && startDate < dateOfBirth) {
        errors.push(IMPORT_VALIDATION_MESSAGES.START_DATE_BEFORE_BIRTH);
      }

      if (employeeCode) {
        if (existingCodes.has(employeeCode) || seenCodes.has(employeeCode)) {
          errors.push(IMPORT_VALIDATION_MESSAGES.DUPLICATE_EMPLOYEE_CODE);
        }
      }
      if (email) {
        const key = email.toLowerCase();
        if (existingEmails.has(key) || seenEmails.has(key)) {
          errors.push(IMPORT_VALIDATION_MESSAGES.DUPLICATE_EMAIL);
        }
      }
      if (phone) {
        if (existingPhones.has(phone) || seenPhones.has(phone)) {
          errors.push(IMPORT_VALIDATION_MESSAGES.DUPLICATE_PHONE);
        }
      }

      if (errors.length > 0) {
        await this.importRawModel.update(
          {
            validation_status: IMPORT_RAW_VALIDATION_STATUS.INVALID,
            error_message: errors.join('; '),
          },
          { where: { id: row.id } },
        );
        invalidCount++;
        processedCount++;
        await this.maybeUpdateImportHistoryStats(
          processedCount,
          touchedImportHistoryIds,
        );
        continue;
      }

      if (employeeCode) seenCodes.add(employeeCode);
      if (email) seenEmails.add(email.toLowerCase());
      if (phone) seenPhones.add(phone);

      const employeeToInsert: ValidatedEmployeeRow = {
        employee_code: employeeCode,
        last_name: lastName,
        first_name: firstName,
        gender,
        date_of_birth: dateOfBirthRaw || null,
        start_date: startDateRaw || null,
        phone: phone || null,
        email: email || null,
        address: row.address?.trim() || null,
        department_id: departmentId,
      };

      await sequelize.transaction(async (transaction) => {
        await this.employeeModel.create(employeeToInsert as any, {
          transaction,
        });
        await this.importRawModel.update(
          {
            validation_status: IMPORT_RAW_VALIDATION_STATUS.VALID,
            error_message: null,
          },
          { where: { id: row.id }, transaction },
        );
      });

      validCount++;
      processedCount++;
      await this.maybeUpdateImportHistoryStats(
        processedCount,
        touchedImportHistoryIds,
      );
    }

    
    for (const importHistoryId of touchedImportHistoryIds) {
      await this.updateImportHistoryStats(importHistoryId);
    }

    this.logger.log(
      `Validated: ${batch.length}, Inserted: ${validCount}, ` +
        `Invalid: ${invalidCount}`,
    );
  }

  private async maybeUpdateImportHistoryStats(
    processedCount: number,
    touchedImportHistoryIds: Set<string>,
  ): Promise<void> {
    if (processedCount % HISTORY_UPDATE_INTERVAL !== 0) {
      return;
    }
    for (const importHistoryId of touchedImportHistoryIds) {
      await this.updateImportHistoryStats(importHistoryId);
    }
  }

  
  private async updateImportHistoryStats(
    importHistoryId: string,
  ): Promise<void> {
    const history = await this.importHistoryModel.findByPk(importHistoryId);
    if (!history) {
      return;
    }

    const isTerminal =
      history.status === IMPORT_HISTORY_STATUS.SUCCESS ||
      history.status === IMPORT_HISTORY_STATUS.FAILED;
    if (isTerminal) {
      return;
    }

    const [total, success, failed, pending] = await Promise.all([
      this.importRawModel.count({
        where: { import_history_id: importHistoryId },
      }),
      this.importRawModel.count({
        where: {
          import_history_id: importHistoryId,
          validation_status: IMPORT_RAW_VALIDATION_STATUS.VALID,
        },
      }),
      this.importRawModel.count({
        where: {
          import_history_id: importHistoryId,
          validation_status: IMPORT_RAW_VALIDATION_STATUS.INVALID,
        },
      }),
      this.importRawModel.count({
        where: {
          import_history_id: importHistoryId,
          validation_status: IMPORT_RAW_VALIDATION_STATUS.PENDING,
        },
      }),
    ]);

    const progress =
      total > 0 ? Math.round(((success + failed) / total) * 100) : 0;

    await this.importHistoryModel.update(
      {
        total_records: total,
        success_records: success,
        failed_records: failed,
        progress,
        status:
          pending === 0
            ? IMPORT_HISTORY_STATUS.SUCCESS
            : IMPORT_HISTORY_STATUS.VALIDATING,
      },
      { where: { id: importHistoryId } },
    );
  }

  private collectNonEmpty(
    batch: ImportRaw[],
    accessor: (row: ImportRaw) => string | null | undefined,
  ): string[] {
    const values = new Set<string>();
    for (const row of batch) {
      const value = accessor(row)?.trim();
      if (value) {
        values.add(value);
      }
    }
    return Array.from(values);
  }

  private validateDateOnly(
    value: string,
    invalidMessage: string,
    errors: string[],
  ): Date | null {
    if (!value) {
      return null;
    }

    if (!DATE_ONLY_REGEX.test(value)) {
      errors.push(invalidMessage);
      return null;
    }

    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) {
      errors.push(invalidMessage);
      return null;
    }

    return date;
  }

  private today(): Date {
    const now = new Date();
    return new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
  }
}
