import { useEffect, useState } from "react";
import type { Job } from "../types";

interface ProgressViewProps {
	job: Job;
	onComplete: () => void;
}

export function ProgressView({ job, onComplete }: ProgressViewProps) {
	const [dots, setDots] = useState("");

	useEffect(() => {
		if (job.status === "COMPLETED" || job.status === "FAILED") {
			onComplete();
			return;
		}

		const interval = setInterval(() => {
			setDots((prev) => (prev.length >= 3 ? "" : prev + "."));
		}, 500);

		return () => clearInterval(interval);
	}, [job.status, onComplete]);

	const getStatusColor = () => {
		switch (job.status) {
			case "COMPLETED":
				return "text-emerald-200";
			case "FAILED":
				return "text-red-200";
			default:
				return "text-amber-100";
		}
	};

	const getStatusIcon = () => {
		if (job.status === "COMPLETED") {
			return "[DONE]";
		}
		if (job.status === "FAILED") {
			return "[ERR]";
		}
		return "[RUN]";
	};

	return (
		<div className="space-y-6">
			<div className="rounded-2xl border border-cyan-100/20 bg-slate-950/45 p-4 backdrop-blur sm:p-6">
				<div className="mb-5 sm:mb-6">
					<p className="font-mono text-xs uppercase tracking-[0.14em] text-cyan-100/65">Analysis Run</p>
					<h2 className="mt-2 text-2xl font-bold text-cyan-50 sm:text-3xl">Analyzing Repository</h2>
					{job.repoOwner && job.repoName && (
						<p className="mt-2 break-all text-sm text-cyan-100/75 sm:text-base">
							{job.repoOwner}/{job.repoName}
						</p>
					)}
				</div>

				<div className="space-y-5">
					<div>
						<div className="mb-2 flex items-center justify-between">
							<span className="text-sm font-medium text-cyan-100/75">
								Progress
							</span>
							<span className="font-mono text-sm font-semibold text-cyan-50">
								{job.progress}%
							</span>
						</div>
						<div className="h-3 w-full overflow-hidden rounded-full bg-cyan-100/15">
							<div
								className="h-3 rounded-full bg-linear-to-r from-orange-300 via-amber-200 to-teal-200 transition-all duration-500 ease-out"
								style={{ width: `${job.progress}%` }}
							/>
						</div>
					</div>

					<div className="rounded-xl border border-cyan-100/20 bg-slate-900/60 p-3 sm:p-4">
						<div className="flex items-center gap-3">
							{job.status !== "COMPLETED" && job.status !== "FAILED" && (
								<svg className="h-5 w-5 animate-spin text-amber-100" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
									<circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
									<path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
								</svg>
							)}
							<div className="flex-1">
								<p className={`font-medium ${getStatusColor()}`}>
									{getStatusIcon()} {job.status}
								</p>
								{job.currentStep && (
									<p className="mt-1 text-sm text-cyan-100/75">
										{job.currentStep}{dots}
									</p>
								)}
							</div>
						</div>
					</div>

					<div className="grid gap-2 pt-1 sm:gap-3">
						<StatusStep
							label="Fetching Repository"
							completed={["ANALYZING", "GENERATING", "COMPLETED"].includes(job.status)}
							current={job.status === "FETCHING"}
							failed={job.status === "FAILED"}
						/>
						<StatusStep
							label="Analyzing Codebase"
							completed={["GENERATING", "COMPLETED"].includes(job.status)}
							current={job.status === "ANALYZING"}
							failed={job.status === "FAILED"}
						/>
						<StatusStep
							label="Generating README"
							completed={job.status === "COMPLETED"}
							current={job.status === "GENERATING"}
							failed={job.status === "FAILED"}
						/>
					</div>

					{job.error && (
						<div className="rounded-xl border border-red-300/35 bg-red-500/10 p-3 sm:p-4">
							<p className="mb-1 text-sm font-medium text-red-200">
								Analysis Failed
							</p>
							<p className="text-sm text-red-100/90">
								{job.error}
							</p>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}

interface StatusStepProps {
	label: string;
	completed: boolean;
	current: boolean;
	failed: boolean;
}

function StatusStep({ label, completed, current, failed }: StatusStepProps) {
	return (
		<div className="flex items-center gap-3 rounded-xl border border-cyan-100/15 bg-slate-900/45 px-3 py-2">
			<div
				className={`w-6 h-6 rounded-full flex items-center justify-center ${
					failed
						? "bg-red-400/25 text-red-100"
						: completed
						? "bg-emerald-300/25 text-emerald-100"
						: current
						? "bg-amber-200/30 text-amber-50"
						: "bg-cyan-100/10 text-cyan-200/40"
				}`}
			>
				{completed && !failed ? (
					<span className="text-sm">OK</span>
				) : current ? (
					<span className="text-sm">..</span>
				) : (
					<span className="text-sm">--</span>
				)}
			</div>
			<span
				className={`text-sm ${
					failed
						? "text-red-200"
						: completed || current
						? "text-cyan-50 font-medium"
						: "text-cyan-100/40"
				}`}
			>
				{label}
			</span>
		</div>
	);
}
