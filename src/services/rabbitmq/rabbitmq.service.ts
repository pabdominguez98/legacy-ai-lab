// Ubicación del archivo: ./services/rabbitmq.ts

import amqp from 'amqplib';

export class RabbitMQService {
  public channel!: amqp.Channel;
  private connection!: amqp.Connection;
  private queue: string = process.env.RABBITMQ_QUEUE || 'default';
  private url: string = this.generateRabbitMQUrl();
  private reconnectInterval: number =
    Number(process.env.RABBITMQ_RECONNECT_INTERVAL) || 5000;

  constructor() {}

  private generateRabbitMQUrl(): string {
    const host = process.env.RABBITMQ_HOST || 'localhost';
    const port = process.env.RABBITMQ_PORT || '5672';
    const username = process.env.RABBITMQ_USERNAME || 'guest';
    const password = process.env.RABBITMQ_PASSWORD || 'guest';

    return `amqp://${username}:${password}@${host}:${port}`;
  }

  public async init() {
    try {
      this.connection = await amqp.connect(this.url);
      this.channel = await this.connection.createChannel();
      await this.channel.assertQueue(this.queue);
      this.consumeMessages((msg) => {
        if (msg !== null) {
          console.log(msg.content.toString());
          this.channel.ack(msg);
        }
      });
    } catch (error) {
      console.error(
        'Failed to connect to RabbitMQ. Retrying in 5 seconds. Error: ',
        error
      );
      setTimeout(() => this.init(), this.reconnectInterval);
    }
  }

  public async sendMessage(message: string) {
    return this.channel.sendToQueue(this.queue, Buffer.from(message));
  }

  public async consumeMessages(
    consumeCallback: (msg: amqp.ConsumeMessage | null) => void
  ) {
    return this.channel.consume(this.queue, consumeCallback);
  }
}
