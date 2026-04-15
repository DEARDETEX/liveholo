/**
 * API Configuration
 * Centralized backend URL configuration
 * Prevents undefined environment variable errors
 */

const DEFAULT_BACKEND_URL = "http://localhost:8000";

/**
 * Resolve backend URL safely
 */
export const BACKEND_URL =
    process.env.REACT_APP_BACKEND_URL &&
    process.env.REACT_APP_BACKEND_URL.trim() !== ""
    ? process.env.REACT_APP_BACKEND_URL
    : DEFAULT_BACKEND_URL;

/**
 * Base API endpoint
 */
export const API_BASE = `${BACKEND_URL}/api`;

/**
 * API routes
 */
export const API_ENDPOINTS = {
    uploadModel: `${API_BASE}/upload-model`,
    uploadVideo: `${API_BASE}/upload-video`,

    models: `${API_BASE}/models`,
    modelById: (id) => `${API_BASE}/model/${id}`,

    generateVideo: `${API_BASE}/generate-video`,
    videoJob: (jobId) => `${API_BASE}/video-job/${jobId}`,
    downloadVideo: (jobId) => `${API_BASE}/download-video/${jobId}`,

    health: `${API_BASE}/health`,
};

/**
 * Helper function to build URLs safely
 */
export const buildApiUrl = (path) => `${API_BASE}${path}`;