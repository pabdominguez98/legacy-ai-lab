import cors from 'cors';
import dotenv from 'dotenv';
import express, { Application } from 'express';
import cookieParser from 'cookie-parser';
dotenv.config();

import { MongoConfiguration } from './services/mongoose/connect';
import { errorMiddleware } from './middlewares/error.middleware';

import logger from 'morgan';
import { IndexRouter } from './routes';

MongoConfiguration.connectDB();

const app: Application = express();

app.use(cors());

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(logger('tiny'));

app.use('/api', new IndexRouter().router);

app.use(errorMiddleware);

export default app;
