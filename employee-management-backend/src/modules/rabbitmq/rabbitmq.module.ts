import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RabbitMQModule as GoLevelUpRabbitMQModule } from '@golevelup/nestjs-rabbitmq';
import { RabbitMQService } from './rabbitmq.service';

@Module({
  imports: [
    GoLevelUpRabbitMQModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.getOrThrow<string>('RABBITMQ_URI'),
        exchanges: [
          {
            name: configService.getOrThrow<string>('RABBITMQ_EXCHANGE'),
            type: 'direct',
          },
        ],
        queues: [
          {
            name: configService.getOrThrow<string>('RABBITMQ_IMPORT_QUEUE'),
            exchange: configService.getOrThrow<string>('RABBITMQ_EXCHANGE'),
            routingKey: configService.getOrThrow<string>('RABBITMQ_IMPORT_ROUTING_KEY'),
            createQueueIfNotExists: true,
          },
        ],
        connectionInitOptions: { wait: false },
      }),
    }),
  ],
  providers: [RabbitMQService],
  exports: [RabbitMQService, GoLevelUpRabbitMQModule],
})
export class RabbitMQModule {}
