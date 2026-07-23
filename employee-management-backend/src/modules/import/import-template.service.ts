import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';

export const IMPORT_TEMPLATE_FILENAME = 'employee_import_template_v1.xlsx';
export const IMPORT_TEMPLATE_TITLE = 'Employee Import Template v1';
export const IMPORT_TEMPLATE_SHEET_NAME = 'Employees';

export const EMPLOYEE_COLUMNS = [
  'Employee Code',
  'Last Name',
  'First Name',
  'Gender',
  'Date of Birth',
  'Start Date',
  'Phone',
  'Email',
  'Address',
  'Department',
];

const EXAMPLE_ROW = [
  'EMP0001',
  'Nguyễn Văn',
  'A',
  'Nam',
  '1998-01-01',
  '2026-01-01',
  '0912345678',
  'vana@example.com',
  'Hà Nội',
  'Phòng nghiên cứu',
];

@Injectable()
export class ImportTemplateService {
  async generateTemplateBuffer(): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.title = IMPORT_TEMPLATE_TITLE;

    const sheet = workbook.addWorksheet(IMPORT_TEMPLATE_SHEET_NAME, {
      views: [{ state: 'frozen', ySplit: 1 }],
    });

    const headerRow = sheet.addRow(EMPLOYEE_COLUMNS);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    sheet.addRow(EXAMPLE_ROW);

    sheet.columns.forEach((column, index) => {
      const header = EMPLOYEE_COLUMNS[index];
      const exampleValue = String(EXAMPLE_ROW[index] ?? '');
      column.width = Math.max(header.length, exampleValue.length) + 4;
    });

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }
}
