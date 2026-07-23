import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ImportController } from './import.controller';
import { ImportTemplateService } from './import-template.service';
import { ImportUploadService } from './import-upload.service';
import { ImportProducerService } from './import-producer.service';
import { ImportConsumerService } from './import-consumer.service';
import { ImportCronService } from './import-cron.service';
import { ImportHistoryQueryService } from './import-history-query.service';
import { ImportHistory } from './import-history.model';
import { ImportRaw } from '../import-raw/import-raw.model';
import { Employee } from '../employee/employee.model';
import { Department } from '../department/department.model';
import { RabbitMQModule } from '../rabbitmq/rabbitmq.module';

@Module({
  imports: [
    SequelizeModule.forFeature([ImportHistory, ImportRaw, Employee, Department]),
    RabbitMQModule,
  ],
  controllers: [ImportController],
  providers: [
    ImportTemplateService,
    ImportUploadService,
    ImportProducerService,
    ImportConsumerService,
    ImportCronService,
    ImportHistoryQueryService,
  ],
})
export class ImportModule {}
