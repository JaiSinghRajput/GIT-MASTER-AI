import { useState } from "react";
import type { FormEvent } from "react";

interface UrlInputFormProps {
	onSubmit: (url: string) => void;
	isLoading: boolean;
}

export function UrlInputForm({ onSubmit, isLoading }: UrlInputFormProps) {
	const [url, setUrl] = useState("");
	const [error, setError] = useState("");

	const validateUrl = (input: string): boolean => {
		const githubPattern = /^https?:\/\/(www\.)?github\.com\/[^\/]+\/[^\/]+\/?$/;
		return githubPattern.test(input.trim());
	};

	const handleSubmit = (e: FormEvent) => {
		e.preventDefault();
		setError("");

		if (!url.trim()) {
			setError("Please enter a GitHub repository URL");
			return;
		}

		if (!validateUrl(url)) {
			setError("Please enter a valid GitHub repository URL (e.g., https://github.com/owner/repo)");
			return;
		}

		onSubmit(url.trim());
	};

	return (
		<article className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]" aria-live="polite">
			<section className="space-y-5 lg:space-y-6">
				<span className="inline-flex rounded-full border border-orange-200/50 bg-orange-400/20 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-orange-100">
					Codebase Signal Engine
				</span>
				<h1 className="max-w-[18ch] text-4xl font-bold leading-[0.98] tracking-tight text-cyan-50 sm:text-5xl lg:text-6xl">
					Rebuild any GitHub project story in one scan.
				</h1>
				<p className="max-w-2xl text-sm leading-relaxed text-cyan-100/80 sm:text-base">
					Drop a repository URL to generate architecture hints, domain prediction, and a
					production-grade README draft. Designed for fast decisions on mobile and desktop.
				</p>
				<div className="grid gap-3 sm:grid-cols-3">
					<FeaturePill label="Architecture" value="Stack + entry points" />
					<FeaturePill label="Prediction" value="Domain + confidence" />
					<FeaturePill label="Output" value="README export" />
				</div>
			</section>

			<section className="rounded-2xl border border-cyan-100/20 bg-slate-950/55 p-4 shadow-[0_20px_60px_-35px_rgba(8,145,178,0.7)] backdrop-blur-xl sm:p-5">
				<form onSubmit={handleSubmit} noValidate>
					<label htmlFor="repo-url" className="font-mono text-xs uppercase tracking-[0.12em] text-cyan-100/70">
						Repository URL
					</label>
					<input
						id="repo-url"
						type="url"
						value={url}
						onChange={(e) => setUrl(e.target.value)}
						placeholder="https://github.com/owner/repository"
						disabled={isLoading}
						className="mt-2 w-full rounded-xl border border-cyan-100/25 bg-slate-900/85 px-4 py-3 text-sm text-cyan-50 outline-none transition focus:-translate-y-0.5 focus:border-orange-200/70 focus:ring-4 focus:ring-orange-300/20 disabled:cursor-not-allowed disabled:opacity-60"
						autoComplete="off"
					/>

					{error && (
						<p role="alert" className="mt-3 rounded-xl border border-red-300/35 bg-red-500/10 px-3 py-2 text-sm text-red-100">
							{error}
						</p>
					)}

					<button
						type="submit"
						disabled={isLoading}
						className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-orange-300 via-amber-200 to-teal-200 px-4 py-3 text-sm font-semibold text-slate-950 shadow-[0_16px_28px_-14px_rgba(251,146,60,0.65)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_32px_-14px_rgba(20,184,166,0.7)] disabled:cursor-not-allowed disabled:opacity-70"
					>
						{isLoading ? (
							<>
								<span
									aria-hidden="true"
									className="h-4 w-4 animate-spin rounded-full border-2 border-slate-700/30 border-t-slate-900"
								/>
								Analyzing Repository
							</>
						) : (
							"Start Analysis"
						)}
					</button>
				</form>

				<p className="mt-4 font-mono text-xs leading-relaxed text-cyan-100/65">
					Tip: public repos work best. For large repositories, configure your backend with
					a GitHub token to improve retrieval reliability.
				</p>
			</section>
		</article>
	);
}

interface FeaturePillProps {
	label: string;
	value: string;
}

function FeaturePill({ label, value }: FeaturePillProps) {
	return (
		<div className="rounded-xl border border-cyan-100/20 bg-slate-900/60 p-3 transition duration-300 hover:-translate-y-0.5 hover:border-teal-200/35">
			<p className="font-mono text-[11px] uppercase tracking-[0.12em] text-cyan-100/65">{label}</p>
			<p className="mt-1 text-sm font-semibold leading-tight text-cyan-50">{value}</p>
		</div>
	);
}
