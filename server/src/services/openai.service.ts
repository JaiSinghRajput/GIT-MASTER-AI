import OpenAI from "openai";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import type {
	RepoInfo,
	CodebaseAnalysis,
	GeneratedContent,
	ApplicationPrediction,
} from "../types";

const MAX_FILES_IN_PROMPT = 8;
const MAX_FILE_SNIPPET_CHARS = 260;
const MAX_TOTAL_SNIPPET_CHARS = 2400;
const PLACEHOLDER_PATTERN =
	/(short domain label|what this application most likely does|feature\s+(one|two|three|\d+)|capability\s+(one|two|three|\d+)|technology\s*\d+|step\s*\d+|full markdown readme content|install dependencies|configure env|run dev server|evidence point from files|evidence point from architecture)/i;

class OpenAIService {
	private client: OpenAI;

	constructor() {
		this.client = new OpenAI({
			apiKey: env.openai.apiKey,
			baseURL: env.openai.baseUrl,
		});
	}

	async generateReadme(
		repoInfo: RepoInfo,
		analysis: CodebaseAnalysis,
		fileContents: Map<string, string>,
	): Promise<GeneratedContent> {
		const prompt = this.buildPrompt(repoInfo, analysis, fileContents);

		try {
			const completion = await this.client.chat.completions.create({
				model: env.openai.model,
				response_format: { type: "json_object" },
				messages: [
					{
						role: "system",
						content:
							"You are an expert developer who creates comprehensive, well-structured README files for GitHub repositories. Analyze the provided codebase information and generate a professional README with description, tech stack, features, and setup instructions.",
					},
					{
						role: "user",
						content: prompt,
					},
				],
				temperature: 0.3,
				max_tokens: 2000,
			});

			const content = completion.choices[0]?.message?.content;
			if (!content) {
				throw new Error("No content generated");
			}

			return this.parseResponse(content, repoInfo, analysis, fileContents);
		} catch (error) {
			logger.error("Failed to generate README", { error });
			// Fallback to deterministic synthesis so analysis still completes.
			return this.buildDeterministicContent(repoInfo, analysis, fileContents);
		}
	}

	private buildPrompt(
		repoInfo: RepoInfo,
		analysis: CodebaseAnalysis,
		fileContents: Map<string, string>,
	): string {
		const languages = Object.entries(analysis.languages)
			.sort(([, a], [, b]) => b - a)
			.slice(0, 5)
			.map(([lang, count]) => `${lang} (${count} files)`)
			.join(", ");

		let prompt = `Analyze this GitHub repository and generate a comprehensive README:

**Repository:** ${repoInfo.owner}/${repoInfo.name}
**Description:** ${repoInfo.description || "No description provided"}
**Primary Language:** ${repoInfo.language || "Unknown"}
**Stars:** ${repoInfo.stars} | **Forks:** ${repoInfo.forks}

**Codebase Statistics:**
- Total Files: ${analysis.totalFiles}
- Total Size: ${Math.round(analysis.totalSize / 1024)} KB
- Languages: ${languages}
- Package Manager: ${analysis.structure.packageManager || "None detected"}
- Has Tests: ${analysis.structure.hasTests ? "Yes" : "No"}
- Has Documentation: ${analysis.structure.hasDocs ? "Yes" : "No"}
- Has CI/CD: ${analysis.structure.hasCI ? "Yes" : "No"}
- Inferred Stack: ${analysis.signals.inferredStack.join(", ") || "Unknown"}
- Entry Points: ${analysis.signals.entryPoints.join(", ") || "Unknown"}
- Architecture Hints: ${analysis.signals.architectureHints.join(", ") || "Unknown"}
- Domain Keywords: ${analysis.signals.domainKeywords.join(", ") || "Unknown"}

**Important Files Found:**
${analysis.importantFiles.join(", ") || "None"}

**File Contents (Key Files):**
`;

		let totalSnippetChars = 0;
		for (const [path, content] of Array.from(fileContents.entries()).slice(
			0,
			MAX_FILES_IN_PROMPT,
		)) {
			if (totalSnippetChars >= MAX_TOTAL_SNIPPET_CHARS) {
				break;
			}

			const remainingBudget = MAX_TOTAL_SNIPPET_CHARS - totalSnippetChars;
			const chunkSize = Math.min(MAX_FILE_SNIPPET_CHARS, remainingBudget);
			const truncated =
				content.length > chunkSize
					? content.substring(0, chunkSize) + "..."
					: content;

			totalSnippetChars += truncated.length;
			prompt += `\n--- ${path} ---\n${truncated}\n`;
		}

		prompt += `

Generate a JSON response with the following structure:
{
  "readme": "Full markdown README content with proper formatting",
  "description": "Concise one-paragraph description",
	  "techStack": ["TypeScript", "React", "Express"],
	  "features": ["Feature one", "Feature two", "Feature three"],
	  "setupInstructions": ["Install dependencies", "Configure env", "Run dev server"],
	  "applicationPrediction": {
	    "domain": "Short domain label",
	    "summary": "What this application most likely does",
	    "likelyUsers": ["Recruiters", "Job seekers"],
	    "coreCapabilities": ["Capability one", "Capability two", "Capability three"],
	    "reasoning": ["Evidence point from files", "Evidence point from architecture"],
	    "confidence": 0.0
	  }
}

Make the README professional, informative, and include sections like:
- Project title and description
- Tech stack
- Features
- Installation/Setup
- Usage
- Contributing (if applicable)

For confidence, return a number between 0 and 1.
Respond ONLY with valid JSON, no additional text.`;

		return prompt;
	}

	private defaultPrediction(
		repoInfo: RepoInfo,
		analysis: CodebaseAnalysis,
		fileContents: Map<string, string>,
	): ApplicationPrediction {
		const domain = this.inferDomain(repoInfo, analysis, fileContents);
		const repoDescription = repoInfo.description?.trim();
		const summary =
			repoDescription ||
			`This repository appears to implement ${domain.toLowerCase()} with ${analysis.totalFiles} files across ${analysis.totalDirectories} directories.`;

		const likelyUsers = this.inferLikelyUsers(domain);
		const capabilities = this.inferCapabilities(repoInfo, analysis, fileContents);

		return {
			domain,
			summary,
			likelyUsers,
			coreCapabilities: capabilities,
			reasoning: [
				`Detected stack: ${analysis.signals.inferredStack.join(", ") || "Unknown"}`,
				`Architecture signals: ${analysis.signals.architectureHints.join(", ") || "Unknown"}`,
				`Entry points: ${analysis.signals.entryPoints.join(", ") || "Unknown"}`,
			],
			confidence: 0.7,
		};
	}

	private inferDomain(
		repoInfo: RepoInfo,
		analysis: CodebaseAnalysis,
		fileContents: Map<string, string>,
	): string {
		const combined = [
			repoInfo.name,
			repoInfo.description || "",
			analysis.signals.domainKeywords.join(" "),
			analysis.importantFiles.join(" "),
			Array.from(fileContents.keys()).join(" "),
		]
			.join(" ")
			.toLowerCase();

		if (/resume|career|job|cv|interview/.test(combined)) {
			return "AI Career Assistant Platform";
		}
		if (/dashboard|analytics|metrics|report/.test(combined)) {
			return "Analytics Dashboard Application";
		}
		if (/api|backend|worker|queue/.test(combined)) {
			return "Full-Stack Web Application";
		}

		return "Software Application";
	}

	private inferLikelyUsers(domain: string): string[] {
		if (domain.includes("Career")) {
			return ["Job seekers", "Recruiters", "Career coaches"];
		}
		if (domain.includes("Dashboard")) {
			return ["Product teams", "Business analysts", "Operations teams"];
		}
		return ["Developers", "End users", "Project maintainers"];
	}

	private inferCapabilities(
		repoInfo: RepoInfo,
		analysis: CodebaseAnalysis,
		fileContents: Map<string, string>,
	): string[] {
		const text = [
			repoInfo.name,
			repoInfo.description || "",
			analysis.signals.domainKeywords.join(" "),
			Array.from(fileContents.keys()).join(" "),
		]
			.join(" ")
			.toLowerCase();

		const capabilities: string[] = [];
		const add = (condition: boolean, capability: string) => {
			if (condition && !capabilities.includes(capability)) {
				capabilities.push(capability);
			}
		};

		add(/resume|cv/.test(text), "Generates and improves resumes using AI assistance");
		add(/job/.test(text), "Supports job discovery and matching workflows");
		add(/frontend|react|vite/.test(text), "Provides a responsive web UI for end users");
		add(/server|api|express/.test(text), "Exposes REST APIs for analysis and content generation");
		add(/worker|queue|bullmq/.test(text), "Processes long-running tasks asynchronously via background workers");
		add(/prisma|postgres|database/.test(text), "Persists analysis jobs and results in a relational database");
		add(/docker/.test(text), "Supports containerized local development and deployment");

		if (capabilities.length === 0) {
			capabilities.push(
				"Analyzes repository structure and source files",
				"Generates documentation from detected codebase patterns",
				"Presents insights through a browser-based interface",
			);
		}

		return capabilities.slice(0, 6);
	}

	private extractPackageHints(fileContents: Map<string, string>): {
		dependencies: string[];
		scripts: string[];
	} {
		const dependencies = new Set<string>();
		const scripts = new Set<string>();

		for (const [path, content] of fileContents.entries()) {
			if (!path.endsWith("package.json")) continue;

			try {
				const parsed = JSON.parse(content) as {
					dependencies?: Record<string, string>;
					devDependencies?: Record<string, string>;
					scripts?: Record<string, string>;
				};

				Object.keys(parsed.dependencies || {}).forEach((dep) => dependencies.add(dep));
				Object.keys(parsed.devDependencies || {}).forEach((dep) =>
					dependencies.add(dep),
				);
				Object.keys(parsed.scripts || {}).forEach((script) => scripts.add(script));
			} catch {
				// Ignore invalid package content.
			}
		}

		return {
			dependencies: Array.from(dependencies),
			scripts: Array.from(scripts),
		};
	}

	private inferTechStack(
		analysis: CodebaseAnalysis,
		fileContents: Map<string, string>,
	): string[] {
		const detected = new Set<string>(analysis.signals.inferredStack || []);
		const { dependencies } = this.extractPackageHints(fileContents);

		const addByDep = (dep: string, label: string) => {
			if (dependencies.includes(dep)) {
				detected.add(label);
			}
		};

		addByDep("react", "React");
		addByDep("vite", "Vite");
		addByDep("express", "Express");
		addByDep("bullmq", "BullMQ");
		addByDep("ioredis", "Redis");
		addByDep("@prisma/client", "Prisma");
		addByDep("openai", "OpenAI SDK");

		return Array.from(detected).slice(0, 10);
	}

	private inferSetupInstructions(
		analysis: CodebaseAnalysis,
		fileContents: Map<string, string>,
	): string[] {
		const instructions: string[] = [
			"Install workspace dependencies: pnpm install",
			"Configure server environment in server/.env (GITHUB_TOKEN, DATABASE_URL, REDIS_URL, OPENAI_BASE_URL, OPENAI_MODEL)",
		];

		if (analysis.signals.architectureHints.includes("Database-backed persistence")) {
			instructions.push("Sync database schema: pnpm --dir server prisma db push");
		}

		if (analysis.signals.architectureHints.includes("Background job processing")) {
			instructions.push("Start backend API and workers in separate terminals: pnpm --dir server dev and pnpm --dir server workers");
		} else {
			instructions.push("Start backend API: pnpm --dir server dev");
		}

		if (analysis.signals.architectureHints.includes("Route/page-oriented frontend")) {
			instructions.push("Start frontend UI: pnpm --dir frontend dev");
		}

		instructions.push("Open the app in browser and run repository analysis from the home screen");

		return instructions.slice(0, 7);
	}

	private buildDeterministicContent(
		repoInfo: RepoInfo,
		analysis: CodebaseAnalysis,
		fileContents: Map<string, string>,
	): GeneratedContent {
		const prediction = this.defaultPrediction(repoInfo, analysis, fileContents);
		const techStack = this.inferTechStack(analysis, fileContents);
		const setupInstructions = this.inferSetupInstructions(analysis, fileContents);
		const features = this.inferCapabilities(repoInfo, analysis, fileContents);

		return {
			readme: this.buildFallbackReadme(repoInfo, analysis, prediction, techStack, features, setupInstructions),
			description: prediction.summary,
			techStack,
			features,
			setupInstructions,
			applicationPrediction: prediction,
		};
	}

	private buildFallbackReadme(
		repoInfo: RepoInfo,
		analysis: CodebaseAnalysis,
		prediction: ApplicationPrediction,
		techStack: string[],
		features: string[],
		setupInstructions: string[],
	): string {
		const topLanguages = Object.entries(analysis.languages)
			.sort(([, a], [, b]) => b - a)
			.slice(0, 5)
			.map(([lang, count]) => `- ${lang}: ${count} files`)
			.join("\n");

		const capabilities = features.length ? features : prediction.coreCapabilities;
		const capabilityList = capabilities
			.slice(0, 6)
			.map((item) => `- ${item}`)
			.join("\n");

		const stackList = (techStack.length ? techStack : ["TypeScript"])
			.map((item) => `- ${item}`)
			.join("\n");

		const setupList = setupInstructions.map((step, index) => `${index + 1}. ${step}`).join("\n");

		const architecture = analysis.signals.architectureHints
			.slice(0, 6)
			.map((hint) => `- ${hint}`)
			.join("\n");

		return `# ${repoInfo.name}\n\n${prediction.summary}\n\n## What This Application Does\n${prediction.domain} focused on ${prediction.likelyUsers.join(", ").toLowerCase()}.\n\n## Core Capabilities\n${capabilityList || "- No capabilities inferred"}\n\n## Architecture Overview\n${architecture || "- Architecture hints were not detected from the scanned tree."}\n\n## Technology Stack\n${stackList}\n\n## Repository Stats\n- Total Files: ${analysis.totalFiles}\n- Total Directories: ${analysis.totalDirectories}\n- Package Manager: ${analysis.structure.packageManager || "Unknown"}\n\n## Top Languages\n${topLanguages || "- Unknown"}\n\n## Getting Started\n${setupList}\n\n## Analysis Confidence\n- Confidence Score: ${Math.round(prediction.confidence * 100)}%\n- Reasoning:\n${prediction.reasoning.map((line) => `  - ${line}`).join("\n")}`;
	}

	private isPlaceholderValue(value: string | undefined): boolean {
		if (!value) return true;
		return PLACEHOLDER_PATTERN.test(value.trim());
	}

	private sanitizeArray(values: unknown, fallback: string[]): string[] {
		if (!Array.isArray(values)) {
			return fallback;
		}

		const cleaned = values
			.map((value) => String(value || "").trim())
			.filter((value) => value.length > 0)
			.filter((value) => !this.isPlaceholderValue(value));

		return cleaned.length > 0 ? cleaned : fallback;
	}

	private hasTemplateStub(parsed: any): boolean {
		const sampleText = [
			parsed?.readme,
			parsed?.description,
			parsed?.applicationPrediction?.domain,
			parsed?.applicationPrediction?.summary,
			...(Array.isArray(parsed?.features) ? parsed.features : []),
			...(Array.isArray(parsed?.setupInstructions) ? parsed.setupInstructions : []),
			...(Array.isArray(parsed?.applicationPrediction?.coreCapabilities)
				? parsed.applicationPrediction.coreCapabilities
				: []),
			...(Array.isArray(parsed?.applicationPrediction?.reasoning)
				? parsed.applicationPrediction.reasoning
				: []),
		]
			.filter((value) => typeof value === "string")
			.join(" ");

		if (PLACEHOLDER_PATTERN.test(sampleText)) {
			return true;
		}

		const confidence = Number(parsed?.applicationPrediction?.confidence);
		if (Number.isFinite(confidence) && confidence <= 0.05) {
			return true;
		}

		return false;
	}

	private parseResponse(
		content: string,
		repoInfo: RepoInfo,
		analysis: CodebaseAnalysis,
		fileContents: Map<string, string>,
	): GeneratedContent {
		try {
			const deterministic = this.buildDeterministicContent(
				repoInfo,
				analysis,
				fileContents,
			);
			const fallbackPrediction = deterministic.applicationPrediction;
			const fallbackReadme = deterministic.readme;
			const jsonMatch = content.match(/\{[\s\S]*\}/);
			if (jsonMatch) {
				const parsed = JSON.parse(jsonMatch[0]);
				if (this.hasTemplateStub(parsed)) {
					return deterministic;
				}

				const rawPrediction = parsed.applicationPrediction || {};
				const confidenceNumber = Number(rawPrediction.confidence);
				const confidence = Number.isFinite(confidenceNumber)
					? Math.min(1, Math.max(0.55, confidenceNumber))
					: fallbackPrediction.confidence;

				const predictedDomain = rawPrediction.domain || fallbackPrediction.domain;
				const predictedSummary = rawPrediction.summary || fallbackPrediction.summary;
				const parsedReadme = parsed.readme || "";

				const sanitizedPrediction: ApplicationPrediction = {
					domain: this.isPlaceholderValue(predictedDomain)
						? fallbackPrediction.domain
						: predictedDomain,
					summary: this.isPlaceholderValue(predictedSummary)
						? fallbackPrediction.summary
						: predictedSummary,
					likelyUsers: this.sanitizeArray(
						rawPrediction.likelyUsers,
						fallbackPrediction.likelyUsers,
					),
					coreCapabilities: this.sanitizeArray(
						rawPrediction.coreCapabilities,
						fallbackPrediction.coreCapabilities,
					),
					reasoning: this.sanitizeArray(
						rawPrediction.reasoning,
						fallbackPrediction.reasoning,
					),
					confidence,
				};

				const sanitizedTechStack = this.sanitizeArray(
					parsed.techStack,
					deterministic.techStack,
				);
				const sanitizedFeatures = this.sanitizeArray(
					parsed.features,
					deterministic.features,
				);
				const sanitizedSetup = this.sanitizeArray(
					parsed.setupInstructions,
					deterministic.setupInstructions,
				);

				return {
					readme: this.buildFallbackReadme(
						repoInfo,
						analysis,
						sanitizedPrediction,
						sanitizedTechStack,
						sanitizedFeatures,
						sanitizedSetup,
					),
					description: this.isPlaceholderValue(parsed.description)
						? deterministic.description
						: parsed.description || deterministic.description,
					techStack: sanitizedTechStack,
					features: sanitizedFeatures,
					setupInstructions: sanitizedSetup,
					applicationPrediction: sanitizedPrediction,
				};
			}

			return {
				readme: this.isPlaceholderValue(content)
					? fallbackReadme
					: content,
				description: deterministic.description,
				techStack: deterministic.techStack,
				features: deterministic.features,
				setupInstructions: deterministic.setupInstructions,
				applicationPrediction: fallbackPrediction,
			};
		} catch (error) {
			logger.error("Failed to parse OpenAI response", { error });
			return this.buildDeterministicContent(repoInfo, analysis, fileContents);
		}
	}
}

export const openaiService = new OpenAIService();
