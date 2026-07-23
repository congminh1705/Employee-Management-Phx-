import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ImportHistory } from './import-history.model';
import { IMPORT_HISTORY_STATUS } from './import-history-status';
import { RabbitMQService } from '../rabbitmq/rabbitmq.service';

export const IMPORT_JOB_MESSAGE_VERSION = 1;

export interface ImportJobMessage {
  version: number;
  importId: string;
  storedFileName: string;
  originalFileName: string;
  uploadedAt: string;
}

@Injectable()
export class ImportProducerService {
  private readonly logger = new Logger(ImportProducerService.name);

  constructor(
    @InjectModel(ImportHistory)
    private readonly importHistoryModel: typeof ImportHistory,
    private readonly rabbitMQService: RabbitMQService,
  ) {}

  async publishImportJob(history: ImportHistory): Promise<void> {
    const message: ImportJobMessage = {
      version: IMPORT_JOB_MESSAGE_VERSION,
      importId: history.id,
      storedFileName: history.stored_file_name ?? '',
      originalFileName: history.file_name ?? '',
      uploadedAt: history.created_at.toISOString(),
    };

    try {
      await this.rabbitMQService.publish(
        this.rabbitMQService.getImportRoutingKey(),
        message,
      );

      await this.importHistoryModel.update(
        { status: IMPORT_HISTORY_STATUS.QUEUED },
        { where: { id: history.id } },
      );

      this.logger.log(`Import published (importId=${history.id})`);
    } catch (error) {
      await this.importHistoryModel.update(
        { status: IMPORT_HISTORY_STATUS.FAILED },
        { where: { id: history.id } },
      );

      this.logger.error(
        `RabbitMQ publish failed (importId=${history.id})`,
        error instanceof Error ? error.stack : String(error),
      );

      throw new InternalServerErrorException({
        success: false,
        message: 'Failed to queue import for processing',
        errors: [],
      });
    }
  }
}
