import * as fs from 'fs';
import {
  ArgumentsHost,
  Catch,
  Controller,
  ExceptionFilter,
  Get,
  HttpException,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  PayloadTooLargeException,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseFilters,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomUUID } from 'crypto';
import type { Request, Response } from 'express';
import {
  ImportTemplateService,
  IMPORT_TEMPLATE_FILENAME,
} from './import-template.service';
import { ImportUploadService } from './import-upload.service';
import { ImportHistoryQueryService } from './import-history-query.service';
import { ImportRawQueryDto } from './dto/import-raw-query.dto';
import { IMPORT_HISTORY_STATUS_LABELS } from './import-history-status';
import {
  getImportMaxFileSizeBytes,
  getImportMaxFileSizeMb,
  getImportUploadDir,
} from './import-upload.constants';

const idParamPipe = new ParseUUIDPipe({
  exceptionFactory: () =>
    new HttpException(
      {
        success: false,
        message: 'Validation failed',
        errors: [{ field: 'id', message: 'id must be a UUID' }],
      },
      HttpStatus.BAD_REQUEST,
    ),
});

type UploadRequest = Request & { importInvalidExtension?: boolean };

const fileValidationException = (message: string) =>
  new HttpException(
    {
      success: false,
      message: 'Validation failed',
      errors: [{ field: 'file', message }],
    },
    HttpStatus.BAD_REQUEST,
  );

@Catch(PayloadTooLargeException)
class ImportUploadSizeExceptionFilter implements ExceptionFilter {
  catch(_exception: PayloadTooLargeException, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    res.status(HttpStatus.BAD_REQUEST).json({
      success: false,
      message: 'Validation failed',
      errors: [
        {
          field: 'file',
          message: `File exceeds the maximum allowed size of ${getImportMaxFileSizeMb()} MB`,
        },
      ],
    });
  }
}

const uploadInterceptor = FileInterceptor('file', {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      const dir = getImportUploadDir();
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, _file, cb) => {
      cb(null, `${randomUUID()}.xlsx`);
    },
  }),
  fileFilter: (req: UploadRequest, file, cb) => {
    if (!/\.xlsx$/i.test(file.originalname)) {
      req.importInvalidExtension = true;
      return cb(null, false);
    }
    cb(null, true);
  },
  limits: {
    fileSize: getImportMaxFileSizeBytes(),
  },
});

@Controller('imports')
export class ImportController {
  constructor(
    private readonly importTemplateService: ImportTemplateService,
    private readonly importUploadService: ImportUploadService,
    private readonly importHistoryQueryService: ImportHistoryQueryService,
  ) {}

  @Get('template')
  async downloadTemplate(@Res() res: Response) {
    const buffer = await this.importTemplateService.generateTemplateBuffer();

    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${IMPORT_TEMPLATE_FILENAME}"`,
      'Content-Length': buffer.length,
      'Cache-Control': 'no-store',
    });

    res.send(buffer);
  }

  @Post('upload')
  @UseInterceptors(uploadInterceptor)
  @UseFilters(new ImportUploadSizeExceptionFilter())
  async upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() req: UploadRequest,
  ) {
    if (!file) {
      throw fileValidationException(
        req.importInvalidExtension
          ? 'Only .xlsx files are accepted'
          : 'File is required',
      );
    }

    const history = await this.importUploadService.processUpload(file);

    return {
      success: true,
      data: {
        importId: history.id,
        status: IMPORT_HISTORY_STATUS_LABELS[history.status] ?? history.status,
      },
      message: '',
    };
  }

  @Get('history/latest')
  async getLatestHistory() {
    const summary = await this.importHistoryQueryService.getLatestSummary();

    return {
      success: true,
      data: summary,
      message: '',
    };
  }

  @Get('history/records')
  async getAllHistoryRecords(
    @Query(new ValidationPipe({ transform: true, whitelist: true }))
    query: ImportRawQueryDto,
  ) {
    const result = await this.importHistoryQueryService.getAllRecords(query);

    return {
      success: true,
      data: result.data,
      pagination: result.pagination,
    };
  }

  @Get('history/:id/records')
  async getHistoryRecords(
    @Param('id', idParamPipe) id: string,
    @Query(new ValidationPipe({ transform: true, whitelist: true }))
    query: ImportRawQueryDto,
  ) {
    const result = await this.importHistoryQueryService.getRecords(id, query);

    return {
      success: true,
      data: result.data,
      pagination: result.pagination,
    };
  }
}
