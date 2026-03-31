import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getJobStatus, getJobResult } from "../lib/api";
import type { Job, AnalysisResult } from "../types";
import { ProgressView } from "../components/ProgressView";
import { ResultsView } from "../components/ResultsView";

export function AnalyzePage() {
	const { jobId } = useParams<{ jobId: string }>();
	const navigate = useNavigate();
	const [job, setJob] = useState<Job | null>(null);
	const [result, setResult] = useState<AnalysisResult | null>(null);
	const [error, setError] = useState("");

	useEffect(() => {
		if (!jobId) return;

		let intervalId: ReturnType<typeof setInterval>;

		const fetchJobStatus = async () => {
			try {
				const jobData = await getJobStatus(jobId);
				setJob(jobData);

				if (jobData.status === "COMPLETED") {
					clearInterval(intervalId);
					const resultData = await getJobResult(jobId);
					setResult(resultData);
				} else if (jobData.status === "FAILED") {
					clearInterval(intervalId);
				}
			} catch (err: any) {
				setError(err.response?.data?.error || "Failed to fetch job status");
				clearInterval(intervalId);
			}
		};

		void fetchJobStatus();
		intervalId = setInterval(() => {
			void fetchJobStatus();
		}, 2000);

		return () => clearInterval(intervalId);
	}, [jobId]);

	const handleNewAnalysis = () => {
		navigate("/");
	};

	if (error) {
		return (
			<div className="mx-auto w-full max-w-xl py-10">
				<div className="rounded-3xl border border-red-300/35 bg-red-500/10 p-6 backdrop-blur-xl sm:p-8">
					<h2 className="mb-4 text-2xl font-bold text-red-100">Error</h2>
					<p className="mb-6 text-red-50/85">{error}</p>
					<button
						onClick={handleNewAnalysis}
						className="inline-flex w-full items-center justify-center rounded-xl bg-red-200 px-4 py-3 text-sm font-semibold text-red-950 transition hover:bg-red-100"
					>
						Start New Analysis
					</button>
				</div>
			</div>
		);
	}

	if (!job) {
		return (
			<div className="mx-auto flex w-full max-w-xl justify-center py-10">
				<div className="inline-flex items-center gap-3 rounded-xl border border-cyan-100/20 bg-slate-900/65 px-4 py-3 text-cyan-100/85 backdrop-blur">
					<span className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-100/30 border-t-cyan-100" />
					Loading analysis...
				</div>
			</div>
		);
	}

	return (
		<div className="mx-auto w-full max-w-6xl py-2 sm:py-5 lg:py-8">
			<div className="rounded-3xl border border-cyan-100/15 bg-slate-900/55 p-3 shadow-[0_24px_80px_-28px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:p-6 lg:p-8">
				{result ? (
					<ResultsView result={result} onNewAnalysis={handleNewAnalysis} />
				) : (
					<ProgressView job={job} onComplete={() => {}} />
				)}
			</div>
		</div>
	);
}
