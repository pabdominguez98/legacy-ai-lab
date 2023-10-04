import mongoose, { type ConnectOptions } from 'mongoose';
import { getServiceEnvironment } from '../../common/utils/environment.resolver';

// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class MongoConfiguration {
  public static async connectDB(): Promise<boolean> {
    const DB_URI: string | undefined = process.env.MONGO_URI;
    mongoose.set('strictQuery', true);

    if (!DB_URI) {
      throw new Error('Mongo db uri missing');
    }

    const options: ConnectOptions = {
      serverSelectionTimeoutMS: 10000,
    };

    return await new Promise((resolve) => {
      mongoose
        .connect(DB_URI, options)
        .then(() => {
          console.info(`${getServiceEnvironment()} | Mongodb Connected`);
          resolve(true);
        })
        .catch((_err) => {
          resolve(false);
        });
    });
  }
}
