import mongoose, { ConnectOptions } from 'mongoose';
import { getServiceEnvironment } from '../../common/utils/environment.resolver';

export class MongoConfiguration {
  public static connectDB() {
    const DB_URI: string | undefined = process.env.MONGO_URI;
    mongoose.set('strictQuery', true);

    if (!DB_URI) {
      throw new Error('Mongo db uri missing');
    }

    const options: ConnectOptions = {
      bufferCommands: false, // Disable buffering
      serverSelectionTimeoutMS: 10000, // Set server selection timeout to 10 seconds,
    };

    mongoose
      .connect(DB_URI, options)
      .then(async () => {
        console.info(
          `Mongodb cluster connected for ${getServiceEnvironment()}`
        );
      })
      .catch((err) => {
        throw new Error(err);
      });
  }
}
