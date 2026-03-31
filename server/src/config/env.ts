import { config } from "dotenv";
import { z } from "zod";

config();

const envSchema = z.object({
	NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
	PORT: z.string().default("3001"),
	CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
	REDIS_URL: z.string().default("redis://127.0.0.1:6379"),
	DATABASE_URL: z.string(),
	OPENAI_API_KEY: z.string().optional(),
	OPENAI_BASE_URL: z.string().default("http://localhost:12434/engines/v1"),
	OPENAI_MODEL: z.string().default("ai/smollm2:latest"),
	GITHUB_TOKEN: z.string(),
	MAX_UPLOAD_MB: z.string().default("6"),
	RATE_LIMIT_POINTS: z.string().default("30"),
	RATE_LIMIT_DURATION_SEC: z.string().default("60"),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
	console.error("Invalid environment variables:", parsedEnv.error.format());
	process.exit(1);
}

export const env = {
	nodeEnv: parsedEnv.data.NODE_ENV,
	port: parseInt(parsedEnv.data.PORT, 10),
	clientOrigin: parsedEnv.data.CLIENT_ORIGIN,
	redisUrl: parsedEnv.data.REDIS_URL,
	databaseUrl: parsedEnv.data.DATABASE_URL,
	openai: {
		apiKey: parsedEnv.data.OPENAI_API_KEY || "docker-model-runner",
		baseUrl: parsedEnv.data.OPENAI_BASE_URL,
		model: parsedEnv.data.OPENAI_MODEL,
	},
	github: {
		token: parsedEnv.data.GITHUB_TOKEN,
	},
	maxUploadMb: parseInt(parsedEnv.data.MAX_UPLOAD_MB, 10),
	rateLimit: {
		points: parseInt(parsedEnv.data.RATE_LIMIT_POINTS, 10),
		duration: parseInt(parsedEnv.data.RATE_LIMIT_DURATION_SEC, 10),
	},
};
