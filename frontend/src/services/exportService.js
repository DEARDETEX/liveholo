import exportServiceImpl from './exportServiceImpl';
import { executePlugin, listPlugins, getPlugin } from '../core/pluginRegistry';

/**
 * Export service façade (PRD Service Layer).
 *
 * - Delegates backend communication to `exportServiceImpl`.
 * - Routes `startExport()` through the plugin registry so formats are extensible.
 * - Exposes the surface area expected by existing hooks/components.
 */

export async function getCapabilities() {
  // Capabilities are sourced from plugin definitions (NOT backend).
  const { exporters } = listPlugins();
  const caps = {};

  (exporters || []).forEach((pluginInfo) => {
    const format = pluginInfo.format;
    const plugin = getPlugin('exporter', format);
    if (!plugin) return;
    const pCaps = plugin.capabilities || {};

    // Shape intentionally matches what ExportPanel already expects.
    caps[format] = {
      name: plugin.label || `${format.toUpperCase()} Export`,
      supported_qualities: pCaps.supportedQualities || ['low', 'medium', 'high'],
      max_resolution: pCaps.maxResolution || [1920, 1080],
      supports_alpha: !!pCaps.supportsAlpha,
    };
  });

  return caps;
}

export async function startExport(options) {
  const format = options?.format;
  return executePlugin('exporter', format, {
    sourceUrl: options?.sourceUrl,
    format,
    options,
    services: {
      exportServiceImpl,
    },
  });
}

// Delegate the rest (no behavior changes).
export function clearCapabilitiesCache() {
  return exportServiceImpl.clearCapabilitiesCache();
}

export function stopPolling(jobId) {
  return exportServiceImpl.stopPolling(jobId);
}

export function stopAllPolling() {
  return exportServiceImpl.stopAllPolling();
}

export function pollUntilComplete(jobId, onProgress, format = 'mp4', pollInterval, maxDuration) {
  return exportServiceImpl.pollUntilComplete(jobId, onProgress, format, pollInterval, maxDuration);
}

export function checkStatus(jobId) {
  return exportServiceImpl.checkStatus(jobId);
}

export function downloadFile(jobId, filename) {
  return exportServiceImpl.downloadFile(jobId, filename);
}

export function getMetrics() {
  return exportServiceImpl.getMetrics();
}
