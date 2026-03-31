import axios from "axios";
import type { Job, AnalysisResult } from "../types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3001/api";

export const api = axios.create({
	baseURL: API_BASE_URL,
	headers: {
		"Content-Type": "application/json",
	},
});

export const analyzeRepo = async (repoUrl: string): Promise<{ jobId: string; status: string }> => {
	const { data } = await api.post("/analyze", { repoUrl });
	return data;
};

export const getJobStatus = async (jobId: string): Promise<Job> => {
	const { data } = await api.get(`/jobs/${jobId}`);
	return data;
};

export const getJobResult = async (jobId: string): Promise<AnalysisResult> => {
	const { data } = await api.get(`/jobs/${jobId}/result`);
	return data;
};

export const downloadReadme = (jobId: string): string => {
	return `${API_BASE_URL}/jobs/${jobId}/download`;
};

export const getRecentJobs = async (limit: number = 10): Promise<{ jobs: Job[] }> => {
	const { data } = await api.get(`/jobs?limit=${limit}`);
	return data;
};
