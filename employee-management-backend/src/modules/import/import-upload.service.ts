import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ImportHistory } from './import-history.model';
import { IMPORT_HISTORY_STATUS } from './import-history-status';
import { ImportProducerService } from './import-producer.service';

@Injectable()
export class ImportUploadService {
  private readonly logger = new Logger(ImportUploadService.name);

  constructor(
    @InjectModel(ImportHistory)
    private readonly importHistoryModel: typeof ImportHistory,
    private readonly importProducerService: ImportProducerService,
  ) {}

  async processUpload(file: Express.Multer.File): Promise<ImportHistory> {
    const history = await this.importHistoryModel.create({
      file_name: file.originalname,
      stored_file_name: file.filename,
      file_size: file.size,
      status: IMPORT_HISTORY_STATUS.UPLOADED,
    } as any);

    this.logger.log(`Import uploaded (importId=${history.id})`);
    this.logger.log(`ImportHistory created (importId=${history.id})`);

    await this.importProducerService.publishImportJob(history);
    history.status = IMPORT_HISTORY_STATUS.QUEUED;

    return history;
  }
}
