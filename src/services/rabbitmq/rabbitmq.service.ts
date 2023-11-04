import { AI_MESSAGE_ACTION_TYPE } from '@dupin/dupin-knex';
import { type IMessage } from '@dupin/mongoose';
import amqp from 'amqplib';
import { AiMarketplacetService } from '../marketplace/marketplace.service';
import { MessagesService } from '../messages/messages.service';
import { IMarketplaceQuestionWithActionResponse } from '../openai/usecases/meli/ai.meli.service';
import eventBus from '../../routes/bus/bus.service';
import { RABBIT_INIT_CONNECTION_EVENT } from '../../common/config/events.constants';

export class RabbitMQService {
  public channel!: amqp.Channel;
  private connection!: amqp.Connection;
  private readonly queueOut: string =
    process.env.RABBITMQ_QUEUE_OUT ?? 'default';

  private readonly queueIn: string = process.env.RABBITMQ_QUEUE_IN ?? 'default';
  private readonly dataportQueueOut: string =
    process.env.RABBITMQ_QUEUE_DATAPORT_OUT ?? 'default';

  private readonly dataportQueueIn: string =
    process.env.RABBITMQ_QUEUE_DATAPORT_IN ?? 'default';
  private readonly heartbeatInterval =
    Number(process.env.RABBITMQ_HEARTBEAT_INTERVAL) ?? 30;

  private readonly url: string = this.generateRabbitMQUrl();
  private readonly reconnectInterval: number =
    Number(process.env.RABBITMQ_RECONNECT_INTERVAL) || 5000;
  private readonly _messageService: MessagesService = new MessagesService();
  private readonly _aiDataportService: AiMarketplacetService =
    new AiMarketplacetService();

  private static instance: RabbitMQService | null = null;
  private _initPromise: Promise<void> | null = null;

  constructor() {
    this.init().catch((error) => {
      console.error('Failed to initialize RabbitMQ service: ', error);
    });
  }

  public static getInstance(): RabbitMQService {
    if (!this.instance) {
      this.instance = new RabbitMQService();
    }
    return this.instance;
  }

  private generateRabbitMQUrl(): string {
    const host = process.env.RABBITMQ_HOST ?? 'localhost';
    const port = process.env.RABBITMQ_PORT ?? '5672';
    const username = process.env.RABBITMQ_USERNAME ?? 'guest';
    const password = process.env.RABBITMQ_PASSWORD ?? 'guest';
    const protocol = process.env.RABBITMQ_PROTOCOL || 'amqp';
    return `${protocol}://${username}:${password}@${host}:${port}?heartbeat=${this.heartbeatInterval}`;
  }

  private async _initAsync(): Promise<void> {
    try {
      this.connection = await amqp.connect(this.url);
      this.channel = await this.connection.createChannel();
      this.connection.on('close', (err) => {
        if (err.code === 320) {
          // Connection closed: 320 (CONNECTION-FORCED) with message "CONNECTION_FORCED - broker forced connection closure with reason 'shutdown'"
          console.error(
            `RabbitMQ shutdown. Retrying connection to the queues...`
          );
          this._initPromise = null;
          eventBus.emit(RABBIT_INIT_CONNECTION_EVENT);
        }
        console.error({ rabbitmqError: err.message });
      });
      await this.channel.assertQueue(this.queueIn);
      await this.channel.assertQueue(this.dataportQueueIn);
      await this.consumeMessages(async (msg) => {
        if (msg !== null) {
          try {
            await this._messageService.processIncomingMessage(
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
            await this.sendMessage(
              sendError,
              AI_MESSAGE_ACTION_TYPE.CLOSE_CONVERSATION
            );
          }
          this.channel.ack(msg);
        }
      });
      void this.consumeAiMarketplace((msg) => {
        try {
          if (msg !== null) {
            void this._aiDataportService.customMarketplace(
              JSON.parse(msg.content.toString())
            );
            this.channel.ack(msg);
          }
        } catch (err: any) {
          if (msg !== null) {
            this.channel.nack(msg);
          }
          throw new Error(
            'Error processing message from RabbitMQ on consumeMessages: ' + err
          );
        }
      });
      console.info('RabbitMQ connection re-established');
    } catch (error: any) {
      console.error(
        'Failed to connect to RabbitMQ. Retrying in 5 seconds. Error: ',
        error.message
      );
      setTimeout(async () => {
        this._initPromise = null;
        await this.init();
      }, this.reconnectInterval);
    }
  }

  public async init(): Promise<void> {
    if (!this._initPromise) {
      this._initPromise = this._initAsync();
    }
    await this._initPromise;
  }

  public async sendMessage(
    message: IMessage,
    type: AI_MESSAGE_ACTION_TYPE
  ): Promise<boolean> {
    return this.channel.sendToQueue(
      this.queueOut,
      Buffer.from(JSON.stringify(message)),
      {
        type,
      }
    );
  }

  public async sendMarketplaceResponse(
    payload: IMarketplaceQuestionWithActionResponse
  ): Promise<boolean> {
    return this.channel.sendToQueue(
      this.dataportQueueOut,
      Buffer.from(JSON.stringify(payload))
    );
  }

  public async consumeMessages(
    consumeCallback: (msg: amqp.ConsumeMessage | null) => void
  ): Promise<amqp.Replies.Consume> {
    return await this.channel.consume(this.queueIn, consumeCallback);
  }

  public async consumeAiMarketplace(
    consumeCallback: (msg: amqp.ConsumeMessage | null) => void
  ): Promise<amqp.Replies.Consume> {
    return await this.channel.consume(this.dataportQueueIn, consumeCallback);
  }
}
