/**
 * ExportServiceImpl - API client for `/api/export/*`.
 *
 * This file is the concrete backend-communication layer.
 * The PRD-facing service is `services/exportService.js`, which routes through plugins.
 */

class ExportServiceImpl {
  constructor() {
    const envBase = process.env.REACT_APP_BACKEND_URL
      ? `${process.env.REACT_APP_BACKEND_URL}/api/export`
      : null;

    this.config = {
      baseURL: envBase || '/api/export',
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 1000,
      pollInterval: 2000,
      cacheDuration: 300000,
    };

    this.authToken = null;
    this.capabilitiesCache = { data: null, timestamp: null };
    this.activePolls = new Map(); // jobId -> { timeoutId, abortController }

    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
    };
  }

  setAuthToken(token) {
    this.authToken = token;
  }

  clearAuth() {
    this.authToken = null;
  }

  _getAuthHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    if (this.authToken) headers.Authorization = `Bearer ${this.authToken}`;
    return headers;
  }

  _isCacheValid() {
    if (!this.capabilitiesCache.data || !this.capabilitiesCache.timestamp) return false;
    return Date.now() - this.capabilitiesCache.timestamp < this.config.cacheDuration;
  }

  _getFallbackCapabilities() {
    return {
      mp4: {
        name: 'MP4 Export',
        supported_qualities: ['medium', 'high'],
        max_resolution: [1920, 1080],
        supports_alpha: false,
      },
      gif: {
        name: 'GIF Export',
        supported_qualities: ['low', 'medium'],
        max_resolution: [640, 640],
        supports_alpha: false,
      },
      webm_alpha: {
        name: 'WebM + Alpha',
        supported_qualities: ['medium', 'high'],
        max_resolution: [1920, 1080],
        supports_alpha: true,
      },
      prores: {
        name: 'ProRes 4444',
        supported_qualities: ['medium', 'high'],
        max_resolution: [3840, 2160],
        supports_alpha: true,
        note: 'Professional format for Premiere Pro, Final Cut Pro, After Effects. Real alpha channel, visually lossless.',
      },
    };
  }

  async _fetchWithRetry(url, options = {}) {
    let lastError;

    for (let attempt = 1; attempt <= this.config.retryAttempts; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

        const response = await fetch(url, { ...options, signal: controller.signal });
        clearTimeout(timeoutId);
        return response;
      } catch (err) {
        lastError = err;
        if (attempt < this.config.retryAttempts) {
          const delay = this.config.retryDelay * attempt;
          // eslint-disable-next-line no-await-in-loop
          await new Promise((r) => setTimeout(r, delay));
        }
      }
    }

    throw lastError;
  }

  _updateAverageResponseTime(responseTimeMs) {
    const total = this.metrics.successfulRequests;
    const currentAvg = this.metrics.averageResponseTime;
    this.metrics.averageResponseTime = ((currentAvg * (total - 1)) + responseTimeMs) / total;
  }

  async getCapabilities() {
    if (this._isCacheValid()) return this.capabilitiesCache.data;

    try {
      const start = Date.now();
      const res = await this._fetchWithRetry(`${this.config.baseURL}/capabilities`, {
        method: 'GET',
        headers: this._getAuthHeaders(),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);

      const data = await res.json();
      const formats = data.formats || {};

      this.capabilitiesCache = { data: formats, timestamp: Date.now() };
      this.metrics.successfulRequests++;
      this._updateAverageResponseTime(Date.now() - start);

      return formats;
    } catch (err) {
      this.metrics.failedRequests++;
      const fallback = this._getFallbackCapabilities();
      this.capabilitiesCache = { data: fallback, timestamp: Date.now() };
      return fallback;
    }
  }

  clearCapabilitiesCache() {
    this.capabilitiesCache = { data: null, timestamp: null };
  }

  _validateExportOptions(options) {
    const { sourceUrl, format, resolution, fps, duration } = options || {};

    if (!sourceUrl || String(sourceUrl).trim() === '') {
      return { valid: false, error: 'Source URL is required' };
    }

    const validFormats = ['mp4', 'gif', 'webm_alpha', 'prores'];
    if (!validFormats.includes(format)) {
      return { valid: false, error: `Invalid format '${format}'. Must be: ${validFormats.join(', ')}` };
    }

    if (!Array.isArray(resolution) || resolution.length !== 2) {
      return { valid: false, error: 'Resolution must be [width, height]' };
    }

    const [w, h] = resolution;
    if (w < 320 || h < 240) return { valid: false, error: 'Resolution too small (minimum 320x240)' };
    if (w > 7680 || h > 4320) return { valid: false, error: 'Resolution too large (maximum 8K)' };

    if (fps < 10 || fps > 120) return { valid: false, error: 'FPS must be between 10 and 120' };
    if (duration < 0.5 || duration > 300) return { valid: false, error: 'Duration must be between 0.5 and 300 seconds' };

    return { valid: true };
  }

  async startExport(options) {
    this.metrics.totalRequests++;

    const validation = this._validateExportOptions(options);
    if (!validation.valid) throw new Error(validation.error);

    const {
      sourceUrl,
      format,
      quality = 'medium',
      resolution = [1920, 1080],
      fps = 30,
      duration = 15.0,
      alphaChannel = false,
    } = options;

    const start = Date.now();
    const res = await this._fetchWithRetry(`${this.config.baseURL}/convert`, {
      method: 'POST',
      headers: this._getAuthHeaders(),
      body: JSON.stringify({
        source_url: sourceUrl,
        format,
        quality,
        resolution,
        fps,
        duration,
        alpha_channel: alphaChannel,
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      this.metrics.failedRequests++;
      throw new Error(errData.detail || `HTTP ${res.status}`);
    }

    const data = await res.json();
    this.metrics.successfulRequests++;
    this._updateAverageResponseTime(Date.now() - start);

    return {
      jobId: data.job_id,
      estimatedTime: data.estimated_time_seconds,
      message: data.message,
    };
  }

  async checkStatus(jobId) {
    // ✅ Status checks use their own short timeout, NOT the job's abort signal.
    // The job's abortController is only for cancelling the polling LOOP,
    // not individual HTTP requests (which would cause "aborted without reason").
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), 10000); // 10s per request

    try {
      const response = await fetch(`${this.config.baseURL}/status/${jobId}`, {
        method: 'GET',
        headers: this._getAuthHeaders(),
        signal: timeoutController.signal
      });
      clearTimeout(timeoutId);

      if (response.status === 404) {
        throw new Error('Export job not found');
      }
      if (!response.ok) {
        throw new Error(`Status check failed: HTTP ${response.status}`);
      }
      const data = await response.json();
      return {
        jobId: data.job_id,
        status: data.status,
        progress: data.progress,
        createdAt: new Date(data.created_at),
        completedAt: data.completed_at ? new Date(data.completed_at) : null,
        downloadUrl: data.download_url,
        error: data.error,
        result: data.result,
      };
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }
  }

  pollUntilComplete(jobId, onProgress, format = 'mp4', pollInterval = 3000, maxDuration = 900000) {
    // ProRes takes much longer than other formats
    const isSlowFormat = ['prores', 'mov_prores'].includes(format);
    const maxAttempts = isSlowFormat ? 300 : 60;  // 15 min vs 3 min
    const pollIntervalMs = pollInterval;
    
    console.log(`[Polling] Starting poll for job ${jobId}`);
    console.log(`[Polling] Format: ${format} | Max attempts: ${maxAttempts} | Interval: ${pollIntervalMs}ms`);
    
    const abortController = new AbortController();
    const startTime = Date.now();
    
    return new Promise((resolve, reject) => {
      let attempts = 0;
      
      const poll = async () => {
        if (abortController.signal.aborted) {
          reject(new Error('Polling cancelled'));
          return;
        }
        
        // Check timeout based on maxDuration (safety net)
        const elapsed = Date.now() - startTime;
        if (elapsed > maxDuration) {
          this.stopPolling(jobId);
          reject(new Error(`Export timeout after ${maxDuration / 1000}s`));
          return;
        }
        
        attempts++;
        if (attempts > maxAttempts) {
          this.stopPolling(jobId);
          reject(new Error(
            `Export timeout: ProRes exports can take 10-15 minutes. ` +
            `The export is still running on the server. ` +
            `Check the status at: /api/export/status/${jobId}`
          ));
          return;
        }
        
        try {
          const status = await this.checkStatus(jobId);
          
          if (onProgress) {
            try {
              onProgress(status);
            } catch {
              // ignore callback errors
            }
          }
          
          if (status.status === 'complete') {
            console.log(`[Polling] ✅ Complete on attempt ${attempts}`);
            this.stopPolling(jobId);
            resolve(status);
            return;
          }
          
          if (status.status === 'failed') {
            this.stopPolling(jobId);
            reject(new Error(status.error || 'Export failed on backend'));
            return;
          }
          
          // Still processing — log progress and wait
          const pct = status.progress || 0;
          console.log(`[Polling] Attempt ${attempts}/${maxAttempts}: ${status.status} (${pct}%)`);
          
        } catch (err) {
          // Network error (backend down) — not a "failed" export
          console.warn(`[Polling] Network error on attempt ${attempts}: ${err.message}`);
          // Allow up to 3 network errors before giving up
          if (attempts > 3 && err.message.includes('fetch')) {
            this.stopPolling(jobId);
            reject(new Error(`Backend unreachable after ${attempts} attempts: ${err.message}`));
            return;
          }
        }
        
        // Wait before next poll
        const timeoutId = setTimeout(poll, pollIntervalMs);
        this.activePolls.set(jobId, { timeoutId, abortController });
      };
      
      poll();
    });
  }

  stopPolling(jobId) {
    if (this.activePolls.has(jobId)) {
      const { timeoutId, abortController } = this.activePolls.get(jobId);
      clearTimeout(timeoutId);
      abortController.abort();
      this.activePolls.delete(jobId);
    }
  }

  stopAllPolling() {
    this.activePolls.forEach(({ timeoutId, abortController }) => {
      clearTimeout(timeoutId);
      abortController.abort();
    });
    this.activePolls.clear();
  }

  async downloadFile(jobId, filename) {
    const res = await fetch(`${this.config.baseURL}/download/${jobId}`, {
      method: 'GET',
      headers: this._getAuthHeaders(),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = filename || `hologram_${jobId}`;
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    }, 100);
  }

  getMetrics() {
    return {
      ...this.metrics,
      successRate: this.metrics.totalRequests > 0
        ? (this.metrics.successfulRequests / this.metrics.totalRequests) * 100
        : 0,
      activePolls: this.activePolls.size,
    };
  }
}

const exportServiceImpl = new ExportServiceImpl();

if (process.env.NODE_ENV === 'development') {
  window.exportServiceImpl = exportServiceImpl;
}

export default exportServiceImpl;

