import cors from 'cors';
import dotenv from 'dotenv';
import express, { Application } from 'express';
import cookieParser from 'cookie-parser';
dotenv.config();

import { MongoConfiguration } from './services/mongoose/connect';
import { errorMiddleware } from './middlewares/error.middleware';

import logger from 'morgan';
import { IndexRouter } from './routes';
import { RabbitMQService } from './services/rabbitmq/rabbitmq.service';
const rabbitMQService = new RabbitMQService();

MongoConfiguration.connectDB().then(() => {});

const app: Application = express();

app.use(cors());

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(logger('tiny'));

app.use('/api', new IndexRouter().router);

app.use(errorMiddleware);

rabbitMQService
  .init()
  .then(() => console.info('RabbitMq Connected'))
  .catch((error) => {
    console.error('An error occurred initializing RabbitMQ: ', error);
  });

export default app;
