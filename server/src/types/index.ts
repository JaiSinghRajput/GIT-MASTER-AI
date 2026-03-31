export interface RepoInfo {
	owner: string;
	name: string;
	description: string | null;
	stars: number;
	forks: number;
	language: string | null;
	size: number;
	defaultBranch: string;
	createdAt: string;
	updatedAt: string;
}

export interface FileNode {
	path: string;
	type: "file" | "dir";
	size?: number;
	children?: FileNode[];
}

export interface LanguageStats {
	[language: string]: number;
}

export interface CodebaseAnalysis {
	totalFiles: number;
	totalDirectories: number;
	totalSize: number;
	languages: LanguageStats;
	fileTree: FileNode[];
	importantFiles: string[];
	signals: {
		inferredStack: string[];
		entryPoints: string[];
		architectureHints: string[];
		domainKeywords: string[];
	};
	structure: {
		hasTests: boolean;
		hasDocs: boolean;
		hasCI: boolean;
		packageManager: string | null;
	};
}

export interface ApplicationPrediction {
	domain: string;
	summary: string;
	likelyUsers: string[];
	coreCapabilities: string[];
	reasoning: string[];
	confidence: number;
}

export interface GeneratedContent {
	readme: string;
	description: string;
	techStack: string[];
	features: string[];
	setupInstructions: string[];
	applicationPrediction: ApplicationPrediction;
}

export interface AnalysisResult {
	repoInfo: RepoInfo;
	analysis: CodebaseAnalysis;
	generated: GeneratedContent;
}
