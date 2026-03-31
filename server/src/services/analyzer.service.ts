import type { FileNode, CodebaseAnalysis } from "../types";
import { logger } from "../utils/logger";

class AnalyzerService {
	private languageExtensions: { [key: string]: string } = {
		".js": "JavaScript",
		".jsx": "JavaScript",
		".ts": "TypeScript",
		".tsx": "TypeScript",
		".py": "Python",
		".java": "Java",
		".go": "Go",
		".rs": "Rust",
		".c": "C",
		".cpp": "C++",
		".cs": "C#",
		".rb": "Ruby",
		".php": "PHP",
		".swift": "Swift",
		".kt": "Kotlin",
		".scala": "Scala",
		".html": "HTML",
		".css": "CSS",
		".scss": "SCSS",
		".sass": "SASS",
		".json": "JSON",
		".yaml": "YAML",
		".yml": "YAML",
		".md": "Markdown",
		".sh": "Shell",
	};

	private importantFiles = [
		"README.md",
		"package.json",
		"requirements.txt",
		"Cargo.toml",
		"go.mod",
		"pom.xml",
		"build.gradle",
		"Dockerfile",
		".env.example",
		"docker-compose.yml",
		"tsconfig.json",
	];

	analyzeCodebase(tree: FileNode[]): CodebaseAnalysis {
		const allPaths = this.getAllPaths(tree);

		const analysis: CodebaseAnalysis = {
			totalFiles: 0,
			totalDirectories: 0,
			totalSize: 0,
			languages: {},
			fileTree: tree,
			importantFiles: [],
			signals: {
				inferredStack: this.inferTechStack(allPaths),
				entryPoints: this.detectEntryPoints(allPaths),
				architectureHints: this.detectArchitectureHints(allPaths),
				domainKeywords: this.extractDomainKeywords(allPaths),
			},
			structure: {
				hasTests: false,
				hasDocs: false,
				hasCI: false,
				packageManager: null,
			},
		};

		this.traverseTree(tree, analysis);
		this.detectStructure(tree, analysis);

		logger.info("Codebase analysis completed", {
			files: analysis.totalFiles,
			languages: Object.keys(analysis.languages).length,
		});

		return analysis;
	}

	private traverseTree(nodes: FileNode[], analysis: CodebaseAnalysis) {
		for (const node of nodes) {
			if (node.type === "dir") {
				analysis.totalDirectories++;
				if (node.children) {
					this.traverseTree(node.children, analysis);
				}
			} else {
				analysis.totalFiles++;
				if (node.size) {
					analysis.totalSize += node.size;
				}

				const ext = this.getFileExtension(node.path);
				if (ext && this.languageExtensions[ext]) {
					const lang = this.languageExtensions[ext];
					analysis.languages[lang] = (analysis.languages[lang] || 0) + 1;
				}

				const fileName = node.path.split("/").pop() || "";
				if (this.importantFiles.includes(fileName)) {
					analysis.importantFiles.push(node.path);
				}
			}
		}
	}

	private detectStructure(tree: FileNode[], analysis: CodebaseAnalysis) {
		const allPaths = this.getAllPaths(tree);

		analysis.structure.hasTests = allPaths.some(
			(path) =>
				path.includes("test") ||
				path.includes("spec") ||
				path.includes("__tests__"),
		);

		analysis.structure.hasDocs = allPaths.some(
			(path) => path.includes("docs") || path.includes("documentation"),
		);

		analysis.structure.hasCI = allPaths.some(
			(path) =>
				path.includes(".github/workflows") ||
				path.includes(".gitlab-ci") ||
				path.includes(".circleci"),
		);

		if (allPaths.includes("package.json")) {
			analysis.structure.packageManager = "npm";
		} else if (allPaths.includes("requirements.txt")) {
			analysis.structure.packageManager = "pip";
		} else if (allPaths.includes("Cargo.toml")) {
			analysis.structure.packageManager = "cargo";
		} else if (allPaths.includes("go.mod")) {
			analysis.structure.packageManager = "go modules";
		}
	}

	private getAllPaths(nodes: FileNode[]): string[] {
		const paths: string[] = [];
		for (const node of nodes) {
			paths.push(node.path);
			if (node.children) {
				paths.push(...this.getAllPaths(node.children));
			}
		}
		return paths;
	}

	private getFileExtension(filename: string): string | null {
		const match = filename.match(/\.[^.]+$/);
		return match ? match[0].toLowerCase() : null;
	}

	selectImportantFiles(tree: FileNode[], maxFiles: number = 20): string[] {
		const selected: string[] = [];
		const allFiles = this.getAllFiles(tree);

		allFiles
			.filter((path) => {
				const fileName = path.split("/").pop() || "";
				return this.importantFiles.includes(fileName);
			})
			.forEach((path) => {
				if (selected.length < maxFiles) {
					selected.push(path);
				}
			});

		const remaining = maxFiles - selected.length;
		if (remaining > 0) {
			allFiles
				.filter((path) => !selected.includes(path))
				.filter((path) => !this.shouldSkipFile(path))
				.slice(0, remaining)
				.forEach((path) => selected.push(path));
		}

		return selected;
	}

	private getAllFiles(nodes: FileNode[]): string[] {
		const files: string[] = [];
		for (const node of nodes) {
			if (node.type === "file") {
				files.push(node.path);
			}
			if (node.children) {
				files.push(...this.getAllFiles(node.children));
			}
		}
		return files;
	}

	private shouldSkipFile(path: string): boolean {
		const skipPatterns = [
			"node_modules",
			"dist",
			"build",
			".git",
			"coverage",
			"vendor",
			"target",
			".min.js",
			".map",
			"package-lock.json",
			"yarn.lock",
			"pnpm-lock.yaml",
		];

		return skipPatterns.some((pattern) => path.includes(pattern));
	}

	private inferTechStack(paths: string[]): string[] {
		const stackChecks: Array<{ label: string; match: (p: string) => boolean }> = [
			{ label: "React", match: (p) => /(^|\/)src\/(App\.tsx|main\.tsx)$/i.test(p) },
			{ label: "Next.js", match: (p) => /next\.config|(^|\/)app\/.*page\.tsx$/i.test(p) },
			{ label: "Vite", match: (p) => /vite\.config\.(ts|js)/i.test(p) },
			{ label: "Express", match: (p) => /server\/src\/(index|routes)\//i.test(p) },
			{ label: "Prisma", match: (p) => /prisma\/schema\.prisma$/i.test(p) },
			{ label: "Docker", match: (p) => /dockerfile|docker-compose/i.test(p) },
			{ label: "Tailwind CSS", match: (p) => /tailwind|index\.css$/i.test(p) },
			{ label: "TypeScript", match: (p) => /\.tsx?$|tsconfig\.json$/i.test(p) },
		];

		return stackChecks
			.filter((check) => paths.some((path) => check.match(path)))
			.map((check) => check.label)
			.slice(0, 8);
	}

	private detectEntryPoints(paths: string[]): string[] {
		const patterns = [
			"src/main.tsx",
			"src/index.tsx",
			"src/App.tsx",
			"server/src/index.ts",
			"server/src/workers/index.ts",
			"app/page.tsx",
			"main.py",
		];

		return paths
			.filter((path) => patterns.some((entry) => path.toLowerCase().endsWith(entry.toLowerCase())))
			.slice(0, 8);
	}

	private detectArchitectureHints(paths: string[]): string[] {
		const hints: string[] = [];
		const add = (condition: boolean, label: string) => {
			if (condition) hints.push(label);
		};

		add(paths.some((p) => p.includes("/components/")), "Component-based UI architecture");
		add(paths.some((p) => p.includes("/pages/")), "Route/page-oriented frontend");
		add(paths.some((p) => p.includes("/services/")), "Service layer separation");
		add(paths.some((p) => p.includes("/routes/")), "REST-style backend routing");
		add(paths.some((p) => p.includes("/workers/")), "Background job processing");
		add(paths.some((p) => p.includes("prisma/schema.prisma")), "Database-backed persistence");

		return hints;
	}

	private extractDomainKeywords(paths: string[]): string[] {
		const stopWords = new Set([
			"src",
			"server",
			"frontend",
			"index",
			"main",
			"app",
			"pages",
			"components",
			"services",
			"routes",
			"types",
			"utils",
			"config",
			"dist",
			"node",
			"modules",
			"test",
			"spec",
			"json",
			"ts",
			"tsx",
			"js",
			"md",
		]);

		const freq = new Map<string, number>();
		for (const path of paths) {
			const parts = path
				.toLowerCase()
				.split(/[^a-z0-9]+/)
				.filter((token) => token.length >= 4 && !stopWords.has(token));

			for (const token of parts) {
				freq.set(token, (freq.get(token) || 0) + 1);
			}
		}

		return Array.from(freq.entries())
			.sort((a, b) => b[1] - a[1])
			.slice(0, 10)
			.map(([token]) => token);
	}
}

export const analyzerService = new AnalyzerService();
