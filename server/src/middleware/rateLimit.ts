import { Request, Response, NextFunction } from "express";
import { RateLimiterMemory } from "rate-limiter-flexible";
import { env } from "../config/env";

const rateLimiter = new RateLimiterMemory({
	points: env.rateLimit.points,
	duration: env.rateLimit.duration,
});

export const rateLimitMiddleware = async (
	req: Request,
	res: Response,
	next: NextFunction,
) => {
	try {
		const ip = req.ip || req.socket.remoteAddress || "unknown";
		await rateLimiter.consume(ip);
		next();
	} catch (_error) {
		res.status(429).json({
			error: "Too many requests",
			message: "Please try again later",
		});
	}
};
