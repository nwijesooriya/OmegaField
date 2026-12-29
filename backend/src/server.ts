import { createApp } from "./app";
import { connectToDatabase } from "./config/database";
import { env } from "./config/env";

async function startServer(): Promise<void> {
  try {
    await connectToDatabase();
    console.log("MongoDB connected successfully.");

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`OmegaField backend listening on port ${env.port}`);
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const safeMessage = message.split(env.mongoUri).join("[redacted MongoDB URI]");
    console.error(`Failed to connect to MongoDB: ${safeMessage}`);
    process.exitCode = 1;
  }
}

void startServer();