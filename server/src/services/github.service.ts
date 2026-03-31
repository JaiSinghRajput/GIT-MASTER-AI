import { Octokit } from "@octokit/rest";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import type { RepoInfo, FileNode } from "../types";

export class GitHubRateLimitError extends Error {
	readonly resetAt?: string;

	constructor(message: string, resetAt?: string) {
		super(message);
		this.name = "GitHubRateLimitError";
		this.resetAt = resetAt;
	}
}

class GitHubService {
	private octokit: Octokit;

	constructor() {
		const token = env.github.token?.trim();

		this.octokit = new Octokit({
			auth: token || undefined,
		});

		if (!token) {
			logger.warn(
				"GITHUB_TOKEN is not configured; unauthenticated requests are rate-limited aggressively",
			);
		}
	}

	private parseGitHubError(error: unknown, fallbackMessage: string): Error {
		const err = error as any;
		const status = err?.status as number | undefined;
		const responseMessage = err?.response?.data?.message as string | undefined;
		const rawMessage = err?.message as string | undefined;
		const resetAt = err?.response?.headers?.["x-ratelimit-reset"] as
			| string
			| undefined;
		const mergedMessage = `${responseMessage || ""} ${rawMessage || ""}`;

		if (/rate limit|secondary rate|abuse detection/i.test(mergedMessage)) {
			let resetHint = "";
			if (resetAt) {
				const resetTime = new Date(Number(resetAt) * 1000);
				if (!Number.isNaN(resetTime.getTime())) {
					resetHint = ` Try again after ${resetTime.toISOString()}.`;
				}
			}

			return new GitHubRateLimitError(
				`GitHub API rate limit exceeded. Set GITHUB_TOKEN in server/.env for higher limits.${resetHint}`,
				resetAt,
			);
		}

		return new Error(fallbackMessage);
	}

	parseRepoUrl(url: string): { owner: string; repo: string } | null {
		const patterns = [
			/github\.com\/([^\/]+)\/([^\/]+?)(?:\.git)?$/,
			/github\.com\/([^\/]+)\/([^\/]+)/,
		];

		for (const pattern of patterns) {
			const match = url.match(pattern);
			if (match) {
				return { owner: match[1], repo: match[2] };
			}
		}

		return null;
	}

	async getRepoInfo(owner: string, repo: string): Promise<RepoInfo> {
		try {
			const { data } = await this.octokit.repos.get({ owner, repo });

			return {
				owner: data.owner.login,
				name: data.name,
				description: data.description,
				stars: data.stargazers_count,
				forks: data.forks_count,
				language: data.language,
				size: data.size,
				defaultBranch: data.default_branch,
				createdAt: data.created_at,
				updatedAt: data.updated_at,
			};
		} catch (error) {
			logger.error("Failed to fetch repo info", { error, owner, repo });
			throw this.parseGitHubError(error, "Failed to fetch repository information");
		}
	}

	async getRepoTree(
		owner: string,
		repo: string,
		branch: string = "main",
	): Promise<FileNode[]> {
		try {
			const { data } = await this.octokit.git.getTree({
				owner,
				repo,
				tree_sha: branch,
				recursive: "1",
			});

			const tree: FileNode[] = [];
			const pathMap = new Map<string, FileNode>();

			data.tree
				.filter((item) => item.path && item.type)
				.sort((a, b) => (a.path! < b.path! ? -1 : 1))
				.forEach((item) => {
					const node: FileNode = {
						path: item.path!,
						type: item.type === "tree" ? "dir" : "file",
						size: item.size,
					};

					pathMap.set(item.path!, node);

					const parts = item.path!.split("/");
					if (parts.length === 1) {
						tree.push(node);
					} else {
						const parentPath = parts.slice(0, -1).join("/");
						const parent = pathMap.get(parentPath);
						if (parent) {
							if (!parent.children) parent.children = [];
							parent.children.push(node);
						}
					}
				});

			return tree;
		} catch (error) {
			logger.error("Failed to fetch repo tree", { error, owner, repo });
			throw this.parseGitHubError(error, "Failed to fetch repository file tree");
		}
	}

	async getFileContent(
		owner: string,
		repo: string,
		path: string,
	): Promise<string> {
		try {
			const { data } = await this.octokit.repos.getContent({
				owner,
				repo,
				path,
			});

			if ("content" in data && data.content) {
				return Buffer.from(data.content, "base64").toString("utf-8");
			}

			throw new Error("File content not available");
		} catch (error) {
			logger.error("Failed to fetch file content", { error, owner, repo, path });
			throw this.parseGitHubError(error, `Failed to fetch file: ${path}`);
		}
	}

	async getRateLimitStatus() {
		const { data } = await this.octokit.rateLimit.get();
		return data.rate;
	}
}

export const githubService = new GitHubService();
