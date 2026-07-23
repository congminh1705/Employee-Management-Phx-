import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { SequelizeModule } from '@nestjs/sequelize';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { EmployeeModule } from './modules/employee/employee.module';
import { DepartmentModule } from './modules/department/department.module';
import { ImportModule } from './modules/import/import.module';
import { RabbitMQModule } from './modules/rabbitmq/rabbitmq.module';
import { Employee } from './modules/employee/employee.model';
import { Department } from './modules/department/department.model';
import { ImportRaw } from './modules/import-raw/import-raw.model';
import { ImportHistory } from './modules/import/import-history.model';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    ScheduleModule.forRoot(),
    SequelizeModule.forRoot({
      dialect: 'postgres',
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT ?? 5432),
      username: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      models: [Employee, Department, ImportRaw, ImportHistory],
      synchronize: false,
    }),
    EmployeeModule,
    DepartmentModule,
    ImportModule,
    RabbitMQModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
