import { Queue, Worker, Job, UnrecoverableError } from "bullmq";
import IORedis from "ioredis";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { PrismaClient } from "@prisma/client";
import { githubService, GitHubRateLimitError } from "./github.service";
import { analyzerService } from "./analyzer.service";
import { openaiService } from "./openai.service";
import type { AnalysisResult } from "../types";

const prisma = new PrismaClient();

const connection = new IORedis(env.redisUrl, {
	maxRetriesPerRequest: null,
});

interface AnalysisJobData {
	jobId: string;
	repoUrl: string;
	owner: string;
	repo: string;
}

export const analysisQueue = new Queue<AnalysisJobData>("repo-analysis", {
	connection,
	defaultJobOptions: {
		attempts: 3,
		backoff: {
			type: "exponential",
			delay: 5000,
		},
		removeOnComplete: 100,
		removeOnFail: 50,
	},
});

export const analysisWorker = new Worker<AnalysisJobData>(
	"repo-analysis",
	async (job: Job<AnalysisJobData>) => {
		const { jobId, owner, repo } = job.data;

		try {
			await prisma.analysisJob.update({
				where: { id: jobId },
				data: {
					status: "FETCHING",
					currentStep: "Fetching repository information",
					progress: 10,
				},
			});

			const repoInfo = await githubService.getRepoInfo(owner, repo);
			await job.updateProgress(20);

			await prisma.analysisJob.update({
				where: { id: jobId },
				data: {
					repoOwner: repoInfo.owner,
					repoName: repoInfo.name,
					currentStep: "Fetching file tree",
					progress: 30,
				},
			});

			const tree = await githubService.getRepoTree(
				owner,
				repo,
				repoInfo.defaultBranch,
			);
			await job.updateProgress(40);

			await prisma.analysisJob.update({
				where: { id: jobId },
				data: {
					status: "ANALYZING",
					currentStep: "Analyzing codebase",
					progress: 50,
				},
			});

			const analysis = analyzerService.analyzeCodebase(tree);
			await job.updateProgress(60);

			await prisma.analysisJob.update({
				where: { id: jobId },
				data: {
					currentStep: "Selecting important files",
					progress: 65,
				},
			});

			const importantFilePaths = analyzerService.selectImportantFiles(tree, 15);
			const fileContents = new Map<string, string>();

			for (const filePath of importantFilePaths) {
				try {
					const content = await githubService.getFileContent(
						owner,
						repo,
						filePath,
					);
					fileContents.set(filePath, content);
				} catch (error) {
					logger.warn(`Failed to fetch file: ${filePath}`, { error });
				}
			}

			await job.updateProgress(75);

			await prisma.analysisJob.update({
				where: { id: jobId },
				data: {
					status: "GENERATING",
					currentStep: "Generating README with AI",
					progress: 80,
				},
			});

			const generated = await openaiService.generateReadme(
				repoInfo,
				analysis,
				fileContents,
			);
			await job.updateProgress(90);

			const result: AnalysisResult = {
				repoInfo,
				analysis,
				generated,
			};

			await prisma.analysisJob.update({
				where: { id: jobId },
				data: {
					status: "COMPLETED",
					currentStep: "Completed",
					progress: 100,
					result: result as unknown as object,
					completedAt: new Date(),
				},
			});

			logger.info(`Analysis completed for ${owner}/${repo}`, { jobId });

			return result;
		} catch (error) {
			logger.error("Analysis job failed", { error, jobId });

			const message =
				error instanceof Error ? error.message : "Unknown error";
			const isRateLimitFailure = error instanceof GitHubRateLimitError;

			await prisma.analysisJob.update({
				where: { id: jobId },
				data: {
					status: "FAILED",
					error: message,
					completedAt: new Date(),
				},
			});

			if (isRateLimitFailure) {
				throw new UnrecoverableError(message);
			}

			throw error;
		}
	},
	{
		connection,
		concurrency: 2,
	},
);

analysisWorker.on("completed", (job) => {
	logger.info(`Job ${job.id} completed successfully`);
});

analysisWorker.on("failed", (job, error) => {
	logger.error(`Job ${job?.id} failed`, { error });
});

export const queueService = {
	async addAnalysisJob(
		jobId: string,
		repoUrl: string,
		owner: string,
		repo: string,
	) {
		await analysisQueue.add(
			"analyze",
			{ jobId, repoUrl, owner, repo },
			{
				jobId,
			},
		);
	},

	async getJobStatus(jobId: string) {
		const job = await analysisQueue.getJob(jobId);
		return job;
	},
};
