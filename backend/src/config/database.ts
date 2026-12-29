import { MongoClient } from "mongodb";

import { env } from "./env";

export const mongoClient = new MongoClient(env.mongoUri);

export async function connectToDatabase(): Promise<void> {
  try {
    await mongoClient.connect();
    await mongoClient.db().command({ ping: 1 });
  } catch (error) {
    try {
      await mongoClient.close();
    } catch (closeError) {
      console.error("Failed to close MongoDB client after connection failure.", closeError);
    }

    throw error;
  }
}
