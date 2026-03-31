import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { UrlInputForm } from "../components/UrlInputForm";
import { analyzeRepo } from "../lib/api";

export function HomePage() {
	const [isLoading, setIsLoading] = useState(false);
	const [error, setError] = useState("");
	const navigate = useNavigate();

	const handleSubmit = async (url: string) => {
		setIsLoading(true);
		setError("");

		try {
			const response = await analyzeRepo(url);
			navigate(`/analyze/${response.jobId}`);
		} catch (err: any) {
			setError(err.response?.data?.error || "Failed to start analysis. Please try again.");
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<div className="mx-auto w-full max-w-6xl py-2 sm:py-5 lg:py-8">
			<div className="rounded-3xl border border-cyan-100/15 bg-slate-900/55 p-3 shadow-[0_24px_80px_-28px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:p-6 lg:p-8">
				<UrlInputForm onSubmit={handleSubmit} isLoading={isLoading} />
				{error && (
					<div className="mt-5 rounded-2xl border border-red-300/35 bg-red-500/10 p-4">
						<p className="text-sm text-red-100">{error}</p>
						</div>
				)}
			</div>
		</div>
	);
}
