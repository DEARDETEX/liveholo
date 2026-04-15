import axios from 'axios';
import { API_ENDPOINTS, BACKEND_URL } from '../config/api';

/**
 * Upload a 3D model file to the backend.
 * Preserves the existing API contract used by the current App.js.
 */
export async function uploadModel(file) {
  const formData = new FormData();
  formData.append('file', file);

  const response = await axios.post(API_ENDPOINTS.uploadModel, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

  const fileUrl = `${BACKEND_URL}/api/${response.data.file_path}`;
  return { ...response.data, fileUrl };
}

/**
 * Upload a recorded WebM blob to the backend.
 * Falls back to local download if backend upload fails (handled by caller).
 */
export async function uploadRecordedVideo(blob) {
  const formData = new FormData();
  formData.append('video', blob);

  const res = await axios.post(API_ENDPOINTS.uploadVideo, formData);

  const videoUrl = `${BACKEND_URL}${res.data.video_url}`;
  return { ...res.data, videoUrl };
}

