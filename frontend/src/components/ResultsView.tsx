import { useState } from "react";
import type { AnalysisResult } from "../types";
import { downloadReadme } from "../lib/api";

interface ResultsViewProps {
	result: AnalysisResult;
	onNewAnalysis: () => void;
}

export function ResultsView({ result, onNewAnalysis }: ResultsViewProps) {
	const [copyStatus, setCopyStatus] = useState<"idle" | "ok" | "error">("idle");
	const { repoInfo, analysis, generated } = result.result;
	const prediction = generated.applicationPrediction;
	const signals = analysis.signals || {
		inferredStack: [],
		entryPoints: [],
		architectureHints: [],
		domainKeywords: [],
	};

	const copyToClipboard = async (text: string) => {
		try {
			await navigator.clipboard.writeText(text);
			setCopyStatus("ok");
		} catch {
			setCopyStatus("error");
		}

		setTimeout(() => {
			setCopyStatus("idle");
		}, 1400);
	};

	const formatBytes = (bytes: number) => {
		if (bytes === 0) return "0 Bytes";
		const k = 1024;
		const sizes = ["Bytes", "KB", "MB", "GB"];
		const i = Math.floor(Math.log(bytes) / Math.log(k));
		return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
	};

	const topLanguages = Object.entries(analysis.languages)
		.sort(([, a], [, b]) => b - a)
		.slice(0, 5);
	const confidencePercent = Math.round((prediction?.confidence || 0) * 100);
	const safeReadme = generated.readme?.trim()
		? generated.readme
		: "README generation returned empty content. Try running analysis again with a configured GITHUB_TOKEN for better context retrieval.";

	return (
		<div className="space-y-4 sm:space-y-6">
			<div className="rounded-2xl border border-cyan-100/20 bg-slate-950/45 p-4 backdrop-blur sm:p-6 lg:p-8">
				<div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
					<div>
						<h1 className="mb-2 break-all text-3xl font-bold tracking-tight text-cyan-50 sm:text-4xl">
							{repoInfo.owner}/{repoInfo.name}
						</h1>
						{repoInfo.description && (
							<p className="max-w-3xl text-sm text-cyan-100/75 sm:text-base">{repoInfo.description}</p>
						)}
						<div className="flex flex-wrap gap-2 mt-4 text-xs sm:text-sm text-cyan-100/80">
							<StatTag label="Stars" value={repoInfo.stars.toLocaleString()} />
							<StatTag label="Forks" value={repoInfo.forks.toLocaleString()} />
							{repoInfo.language && <StatTag label="Primary" value={repoInfo.language} />}
						</div>
					</div>
					<button
						onClick={onNewAnalysis}
						className="w-full rounded-xl border border-cyan-100/30 bg-slate-900/75 px-4 py-3 text-sm font-medium text-cyan-50 transition hover:-translate-y-0.5 hover:border-teal-200/45 md:w-auto"
					>
						New Analysis
					</button>
				</div>
			</div>

			<div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
				<MetricCard label="Total Files" value={analysis.totalFiles.toLocaleString()} />
				<MetricCard label="Directories" value={analysis.totalDirectories.toLocaleString()} />
				<MetricCard label="Total Size" value={formatBytes(analysis.totalSize)} />
			</div>

			<div className="rounded-2xl border border-cyan-100/20 bg-slate-950/45 p-4 backdrop-blur sm:p-6 lg:p-8">
				<p className="font-mono text-xs uppercase tracking-[0.22em] text-cyan-100/65">
					Application Prediction
				</p>
				<div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
					<div className="lg:col-span-2">
						<h2 className="text-xl font-semibold text-cyan-50 sm:text-2xl">
							{prediction?.domain || "General Software Project"}
						</h2>
						<p className="mt-3 text-cyan-100/80 leading-relaxed text-sm sm:text-base">
							{prediction?.summary || generated.description || "No prediction generated yet."}
						</p>
					</div>
					<div className="rounded-xl border border-cyan-100/20 bg-slate-900/70 p-3 sm:p-4">
						<p className="text-xs text-cyan-100/70 uppercase tracking-widest">Confidence</p>
						<p className="mt-2 text-3xl font-bold text-cyan-50">{confidencePercent}%</p>
						<div className="mt-3 h-2 rounded-full bg-cyan-100/15 overflow-hidden">
							<div
								className="h-full rounded-full bg-linear-to-r from-orange-300 via-amber-200 to-teal-200"
								style={{ width: `${confidencePercent}%` }}
							/>
						</div>
					</div>
				</div>
			</div>

			<div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
				<div className="rounded-2xl border border-cyan-100/20 bg-slate-950/45 p-4 backdrop-blur sm:p-6">
					<h2 className="mb-4 text-lg font-semibold text-cyan-50">Top Languages</h2>
					<div className="space-y-3">
						{topLanguages.map(([lang, count]) => (
							<div key={lang}>
								<div className="flex justify-between text-sm mb-1">
									<span className="font-medium text-cyan-50">{lang}</span>
									<span className="text-cyan-100/70">{count} files</span>
								</div>
								<div className="w-full bg-cyan-100/15 rounded-full h-2">
									<div
										className="bg-linear-to-r from-cyan-300 to-amber-300 h-2 rounded-full"
										style={{
											width: `${(count / analysis.totalFiles) * 100}%`,
										}}
									/>
								</div>
							</div>
						))}
					</div>
				</div>

				<div className="rounded-2xl border border-cyan-100/20 bg-slate-950/45 p-4 backdrop-blur sm:p-6">
					<h2 className="mb-4 text-lg font-semibold text-cyan-50">Tech Stack</h2>
					<div className="flex flex-wrap gap-2">
						{(generated.techStack.length ? generated.techStack : signals.inferredStack).map((tech) => (
							<span
								key={tech}
								className="rounded-full border border-cyan-100/20 bg-cyan-300/15 px-3 py-1 text-sm font-medium text-cyan-100"
							>
								{tech}
							</span>
						))}
					</div>
					<div className="mt-4 space-y-2 border-t border-cyan-100/20 pt-4">
						<div className="flex items-center gap-2 text-sm">
							<span className={analysis.structure.hasTests ? "text-emerald-200" : "text-cyan-100/35"}>
								{analysis.structure.hasTests ? "ON" : "OFF"}
							</span>
							<span className="text-cyan-100/80">Has Tests</span>
						</div>
						<div className="flex items-center gap-2 text-sm">
							<span className={analysis.structure.hasDocs ? "text-emerald-200" : "text-cyan-100/35"}>
								{analysis.structure.hasDocs ? "ON" : "OFF"}
							</span>
							<span className="text-cyan-100/80">Has Documentation</span>
						</div>
						<div className="flex items-center gap-2 text-sm">
							<span className={analysis.structure.hasCI ? "text-emerald-200" : "text-cyan-100/35"}>
								{analysis.structure.hasCI ? "ON" : "OFF"}
							</span>
							<span className="text-cyan-100/80">Has CI/CD</span>
						</div>
					</div>
				</div>
			</div>

			<div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
				<InsightCard
					title="Likely Users"
					items={prediction?.likelyUsers || []}
					emptyText="No user profile inferred."
				/>
				<InsightCard
					title="Core Capabilities"
					items={prediction?.coreCapabilities || generated.features || []}
					emptyText="No capabilities inferred."
				/>
				<InsightCard
					title="Why This Prediction"
					items={prediction?.reasoning || []}
					emptyText="No evidence generated."
				/>
			</div>

			<div className="rounded-2xl border border-cyan-100/20 bg-slate-950/45 p-4 backdrop-blur sm:p-6 lg:p-8">
				<h2 className="text-lg font-semibold text-cyan-50">Codebase Signals</h2>
				<div className="mt-5 grid gap-4 md:grid-cols-2">
					<SignalBlock title="Entry Points" items={signals.entryPoints} />
					<SignalBlock title="Architecture Hints" items={signals.architectureHints} />
				</div>
				<div className="mt-4">
					<SignalBlock title="Domain Keywords" items={signals.domainKeywords} />
				</div>
			</div>

			<div className="rounded-2xl border border-cyan-100/20 bg-slate-950/45 p-4 backdrop-blur sm:p-6 lg:p-8">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-5">
					<h2 className="text-lg font-semibold text-cyan-50">Generated README</h2>
					<div className="flex gap-2 w-full sm:w-auto">
						<button
							onClick={() => void copyToClipboard(generated.readme)}
							className="w-full rounded-xl border border-cyan-100/30 bg-slate-900/75 px-4 py-2.5 text-sm font-medium text-cyan-50 transition hover:border-teal-200/45 sm:w-auto"
						>
							Copy
						</button>
						<a
							href={downloadReadme(result.jobId)}
							download
							className="w-full rounded-xl bg-linear-to-r from-orange-300 via-amber-200 to-teal-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 sm:w-auto"
						>
							Download
						</a>
					</div>
				</div>
				{copyStatus !== "idle" && (
					<p className={`mb-3 text-sm ${copyStatus === "ok" ? "text-emerald-200" : "text-red-200"}`}>
						{copyStatus === "ok" ? "README copied to clipboard." : "Copy failed in this browser."}
					</p>
				)}
				<div>
					<pre className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-cyan-100/20 bg-black/25 p-4 text-xs text-cyan-50/95 sm:p-6 sm:text-sm">
						{safeReadme}
					</pre>
				</div>
			</div>
		</div>
	);
}

interface MetricCardProps {
	label: string;
	value: string;
}

function MetricCard({ label, value }: MetricCardProps) {
	return (
		<div className="rounded-2xl border border-cyan-100/20 bg-slate-950/45 p-4 backdrop-blur sm:p-5">
			<p className="font-mono text-xs uppercase tracking-[0.12em] text-cyan-100/65">{label}</p>
			<p className="mt-2 break-all text-2xl font-bold text-cyan-50 sm:text-3xl">{value}</p>
		</div>
	);
}

interface StatTagProps {
	label: string;
	value: string;
}

function StatTag({ label, value }: StatTagProps) {
	return (
		<span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-100/25 bg-cyan-100/10 px-3 py-1">
			<span className="text-cyan-100/65">{label}</span>
			<strong className="text-cyan-50">{value}</strong>
		</span>
	);
}

interface InsightCardProps {
	title: string;
	items: string[];
	emptyText: string;
}

function InsightCard({ title, items, emptyText }: InsightCardProps) {
	return (
		<div className="rounded-2xl border border-cyan-100/20 bg-slate-950/45 p-4 backdrop-blur sm:p-5">
			<h3 className="font-mono text-sm uppercase tracking-[0.12em] text-cyan-100/70">{title}</h3>
			<div className="mt-3 space-y-2">
				{items.length > 0 ? (
					items.slice(0, 6).map((item, idx) => (
						<p key={`${title}-${idx}`} className="rounded-md border border-cyan-100/15 bg-cyan-100/6 px-3 py-2 text-xs text-cyan-50/90 sm:text-sm">
							{item}
						</p>
					))
				) : (
					<p className="text-sm text-cyan-100/60">{emptyText}</p>
				)}
			</div>
		</div>
	);
}

interface SignalBlockProps {
	title: string;
	items: string[];
}

function SignalBlock({ title, items }: SignalBlockProps) {
	return (
		<div className="rounded-xl border border-cyan-100/20 bg-slate-900/70 p-4">
			<p className="text-sm font-semibold text-cyan-50">{title}</p>
			<div className="mt-2 flex flex-wrap gap-2">
				{items.length > 0 ? (
					items.slice(0, 10).map((item, idx) => (
						<span
							key={`${title}-${idx}`}
							className="rounded-full border border-cyan-100/20 bg-black/20 px-3 py-1 text-xs text-cyan-100/85"
						>
							{item}
						</span>
					))
				) : (
					<span className="text-sm text-cyan-100/60">No signals detected.</span>
				)}
			</div>
		</div>
	);
}
