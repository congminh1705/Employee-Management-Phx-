import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';

@Injectable()
export class RabbitMQService {
  constructor(
    private readonly amqpConnection: AmqpConnection,
    private readonly configService: ConfigService,
  ) {}

  isConnected(): boolean {
    return this.amqpConnection.connected;
  }

  getExchange(): string {
    return this.configService.getOrThrow<string>('RABBITMQ_EXCHANGE');
  }

  getImportQueue(): string {
    return this.configService.getOrThrow<string>('RABBITMQ_IMPORT_QUEUE');
  }

  getImportRoutingKey(): string {
    return this.configService.getOrThrow<string>('RABBITMQ_IMPORT_ROUTING_KEY');
  }

  getConnection(): AmqpConnection {
    return this.amqpConnection;
  }

  async publish(routingKey: string, payload: unknown): Promise<void> {
    await this.amqpConnection.publish(this.getExchange(), routingKey, payload);
  }
}
