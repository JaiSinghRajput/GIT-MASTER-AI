import cors from "cors";
import express from "express";
import { env } from "./config/env";
import { logger } from "./utils/logger";
import { rateLimitMiddleware } from "./middleware/rateLimit";
import analysisRoutes from "./routes/analysis.routes";

const app = express();

app.use(
	cors({
		origin: env.clientOrigin,
		credentials: false,
	}),
);
app.use(express.json({ limit: "1mb" }));
app.use(rateLimitMiddleware);

app.get("/health", (_req, res) => {
	res.status(200).json({ status: "ok" });
});

app.use("/api", analysisRoutes);

app.listen(env.port, () => {
	logger.info(`API server listening on http://localhost:${env.port}`);
	logger.info(`Environment: ${env.nodeEnv}`);
});
