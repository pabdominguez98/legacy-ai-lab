import amqp from 'amqplib';
import { MessagesService } from '../messages/messages.service';
import { IMessage } from '@dupin/mongoose';

export class RabbitMQService {
  public channel!: amqp.Channel;
  private connection!: amqp.Connection;
  private queueOut: string = process.env.RABBITMQ_QUEUE_OUT || 'default';
  private queueIn: string = process.env.RABBITMQ_QUEUE_IN || 'default';
  private url: string = this.generateRabbitMQUrl();
  private reconnectInterval: number =
    Number(process.env.RABBITMQ_RECONNECT_INTERVAL) || 5000;
  private _messageService: MessagesService = new MessagesService();

  constructor() {
    this.init().catch((error) => {
      console.error('Failed to initialize RabbitMQ service: ', error);
    });
  }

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
      await this.channel.assertQueue(this.queueIn);
      this.consumeMessages((msg) => {
        if (msg !== null) {
          this._messageService.processIncomingMessage(
            JSON.parse(msg.content.toString()),
            this.sendMessage.bind(this)
          );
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

  public async sendMessage(message: IMessage) {
    console.log("HOLA")
    return this.channel.sendToQueue(this.queueOut, Buffer.from(JSON.stringify(message)));
  }

  public async consumeMessages(
    consumeCallback: (msg: amqp.ConsumeMessage | null) => void
  ) {
    return this.channel.consume(this.queueIn, consumeCallback);
  }
}
