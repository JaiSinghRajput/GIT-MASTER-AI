import { Link, Route, Routes } from "react-router-dom";
import { HomePage } from "./pages/HomePage";
import { AnalyzePage } from "./pages/AnalyzePage";

function App() {
	return (
		<div className="relative min-h-screen overflow-x-clip">
			<div className="pointer-events-none absolute -left-24 top-16 h-56 w-56 rounded-full bg-orange-300/20 blur-3xl" />
			<div className="pointer-events-none absolute -right-24 top-0 h-72 w-72 rounded-full bg-teal-300/20 blur-3xl" />
			<div className="pointer-events-none absolute bottom-0 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-sky-400/10 blur-3xl" />

			<div className="relative mx-auto w-full max-w-7xl px-4 pb-10 pt-6 sm:px-6 lg:px-8">
				<header className="mb-6 flex flex-col gap-2 border-b border-cyan-100/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
					<Link
						to="/"
						aria-label="Git Master AI home"
						className="group inline-flex items-center gap-3"
					>
						<span className="inline-flex h-3 w-3 rounded-full bg-linear-to-br from-orange-300 to-teal-300 shadow-[0_0_0_6px_rgba(15,23,42,0.6)] transition-transform duration-300 group-hover:scale-110" />
						<span className="text-sm font-bold uppercase tracking-[0.22em] text-cyan-50">
							Git Master AI
						</span>
					</Link>
					<p className="font-mono text-[11px] uppercase tracking-[0.18em] text-cyan-100/65">
						Repository Intelligence Studio
					</p>
				</header>

				<Routes>
					<Route path="/" element={<HomePage />} />
					<Route path="/analyze/:jobId" element={<AnalyzePage />} />
				</Routes>
			</div>
		</div>
	);
}

export default App;
