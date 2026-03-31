import { Router, Request, Response } from "express";
import { z } from "zod";
import { PrismaClient } from "@prisma/client";
import { githubService } from "../services/github.service";
import { queueService } from "../services/queue.service";
import { logger } from "../utils/logger";

const router = Router();
const prisma = new PrismaClient();

const analyzeSchema = z.object({
	repoUrl: z.string().url(),
});

router.post("/analyze", async (req: Request, res: Response) => {
	try {
		const { repoUrl } = analyzeSchema.parse(req.body);

		const parsed = githubService.parseRepoUrl(repoUrl);
		if (!parsed) {
			return res.status(400).json({
				error: "Invalid GitHub repository URL",
			});
		}

		const { owner, repo } = parsed;

		const job = await prisma.analysisJob.create({
			data: {
				repoUrl,
				repoOwner: owner,
				repoName: repo,
				status: "PENDING",
				progress: 0,
			},
		});

		await queueService.addAnalysisJob(job.id, repoUrl, owner, repo);

		logger.info(`Created analysis job for ${owner}/${repo}`, { jobId: job.id });

		res.status(202).json({
			jobId: job.id,
			status: job.status,
			message: "Analysis started",
		});
	} catch (error) {
		if (error instanceof z.ZodError) {
			return res.status(400).json({
				error: "Invalid request",
				details: error.issues,
			});
		}

		logger.error("Failed to create analysis job", { error });
		res.status(500).json({
			error: "Failed to start analysis",
		});
	}
});

router.get("/jobs/:id", async (req: Request, res: Response) => {
	try {
		const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

		const job = await prisma.analysisJob.findUnique({
			where: { id },
			select: {
				id: true,
				repoUrl: true,
				repoOwner: true,
				repoName: true,
				status: true,
				progress: true,
				currentStep: true,
				error: true,
				createdAt: true,
				completedAt: true,
			},
		});

		if (!job) {
			return res.status(404).json({
				error: "Job not found",
			});
		}

		res.json(job);
	} catch (error) {
		logger.error("Failed to fetch job status", { error });
		res.status(500).json({
			error: "Failed to fetch job status",
		});
	}
});

router.get("/jobs/:id/result", async (req: Request, res: Response) => {
	try {
		const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

		const job = await prisma.analysisJob.findUnique({
			where: { id },
		});

		if (!job) {
			return res.status(404).json({
				error: "Job not found",
			});
		}

		if (job.status !== "COMPLETED") {
			return res.status(400).json({
				error: "Job not completed yet",
				status: job.status,
			});
		}

		res.json({
			jobId: job.id,
			result: job.result,
		});
	} catch (error) {
		logger.error("Failed to fetch job result", { error });
		res.status(500).json({
			error: "Failed to fetch job result",
		});
	}
});

router.get("/jobs/:id/download", async (req: Request, res: Response) => {
	try {
		const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

		const job = await prisma.analysisJob.findUnique({
			where: { id },
		});

		if (!job) {
			return res.status(404).json({
				error: "Job not found",
			});
		}

		if (job.status !== "COMPLETED" || !job.result) {
			return res.status(400).json({
				error: "Job not completed or no result available",
			});
		}

		const result = job.result as any;
		const readme = result.generated?.readme || "# README\n\nNo content generated";

		res.setHeader("Content-Type", "text/markdown");
		res.setHeader(
			"Content-Disposition",
			`attachment; filename="${job.repoName || "repository"}-README.md"`,
		);
		res.send(readme);
	} catch (error) {
		logger.error("Failed to download README", { error });
		res.status(500).json({
			error: "Failed to download README",
		});
	}
});

router.get("/jobs", async (req: Request, res: Response) => {
	try {
		const limit = Math.min(parseInt(req.query.limit as string, 10) || 10, 50);

		const jobs = await prisma.analysisJob.findMany({
			take: limit,
			orderBy: { createdAt: "desc" },
			select: {
				id: true,
				repoUrl: true,
				repoOwner: true,
				repoName: true,
				status: true,
				progress: true,
				createdAt: true,
				completedAt: true,
			},
		});

		res.json({ jobs });
	} catch (error) {
		logger.error("Failed to fetch jobs", { error });
		res.status(500).json({
			error: "Failed to fetch jobs",
		});
	}
});

export default router;
