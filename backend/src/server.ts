import { createApp } from "./app";
import { connectToDatabase, mongoClient } from "./config/database";
import { env } from "./config/env";
import { initializeUsers } from "./data/users";

async function startServer(): Promise<void> {
  try {
    await connectToDatabase();
    await initializeUsers();
    console.log("MongoDB connected successfully.");

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`OmegaField backend listening on port ${env.port}`);
    });
  } catch (error) {
    try {
      await mongoClient.close();
    } catch (closeError) {
      const closeMessage =
        closeError instanceof Error ? closeError.message : String(closeError);
      console.error(
        "Failed to close MongoDB client after backend startup failure:",
        closeMessage.split(env.mongoUri).join("[redacted MongoDB URI]"),
      );
    }

    const message = error instanceof Error ? error.message : String(error);
    const safeMessage = message.split(env.mongoUri).join("[redacted MongoDB URI]");
    console.error(`Backend startup failed: ${safeMessage}`);
    process.exitCode = 1;
  }
}

void startServer();