import { logger } from "../utils/logger";
import { analysisWorker } from "../services/queue.service";

logger.info("Starting BullMQ workers...");

process.on("SIGTERM", async () => {
	logger.info("SIGTERM received, closing worker...");
	await analysisWorker.close();
	process.exit(0);
});

process.on("SIGINT", async () => {
	logger.info("SIGINT received, closing worker...");
	await analysisWorker.close();
	process.exit(0);
});

logger.info("Workers started successfully");
