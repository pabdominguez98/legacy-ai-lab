import amqp from 'amqplib';
import { MessagesService } from '../messages/messages.service';
import { IMessage } from '@dupin/mongoose';
import { AI_MESSAGE_ACTION_TYPE } from '../openai/ai.interfaces';

export class RabbitMQService {
  public channel!: amqp.Channel;
  private connection!: amqp.Connection;
  private queueOut: string = process.env.RABBITMQ_QUEUE_OUT || 'default';
  private queueIn: string = process.env.RABBITMQ_QUEUE_IN || 'default';
  private url: string = this.generateRabbitMQUrl();
  private reconnectInterval: number =
    Number(process.env.RABBITMQ_RECONNECT_INTERVAL) || 5000;
  private _messageService: MessagesService = new MessagesService();
  private static instance: RabbitMQService | null = null;
  private _initPromise: Promise<void> | null = null;

  constructor() {
    this.init().catch((error) => {
      console.error('Failed to initialize RabbitMQ service: ', error);
    });
  }

  public static getInstance() {
    if (!this.instance) {
      this.instance = new RabbitMQService();
    }
    return this.instance;
  }

  private generateRabbitMQUrl(): string {
    const host = process.env.RABBITMQ_HOST || 'localhost';
    const port = process.env.RABBITMQ_PORT || '5672';
    const username = process.env.RABBITMQ_USERNAME || 'guest';
    const password = process.env.RABBITMQ_PASSWORD || 'guest';
    return `amqp://${username}:${password}@${host}:${port}`;
  }

  private async _initAsync() {
    try {
      this.connection = await amqp.connect(this.url);
      this.channel = await this.connection.createChannel();
      await this.channel.assertQueue(this.queueIn);
      this.consumeMessages((msg) => {
        if (msg !== null) {
          try {
            this._messageService.processIncomingMessage(
              JSON.parse(msg.content.toString()),
              this.sendMessage.bind(this)
            );
          } catch (err: any) {
            const sendError: any = {
              success: false,
              data: null,
              score: 0,
              conversationUuid: JSON.parse(msg.content.toString())
                .conversationUuid,
            };
            this.sendMessage(sendError);
          }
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

  public init() {
    if (!this._initPromise) {
      this._initPromise = this._initAsync();
    }
    return this._initPromise;
  }

  public async sendMessage(message: IMessage, type?: AI_MESSAGE_ACTION_TYPE) {
    return this.channel.sendToQueue(
      this.queueOut,
      Buffer.from(JSON.stringify(message)),
      {
        type: type || AI_MESSAGE_ACTION_TYPE.CONTINUE_CONVERSATION
      }
    );
  }

  public async consumeMessages(
    consumeCallback: (msg: amqp.ConsumeMessage | null) => void
  ) {
    return this.channel.consume(this.queueIn, consumeCallback);
  }
}
