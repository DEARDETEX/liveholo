import { registerPlugin } from './pluginRegistry';
import { getBuiltInExporterPlugins } from './registerBuiltInPlugins';
import { validateExporterPlugin } from './pluginTypes';

let initialized = false;

export function loadBuiltInPlugins() {
  const exporters = getBuiltInExporterPlugins();
  exporters.forEach((p) => {
    validateExporterPlugin(p);
    registerPlugin('exporter', p);
  });
}

export async function loadExternalPlugins() {
  // Stub for future:
  // - file-based plugins (e.g., dynamic import from /plugins)
  // - remote plugins (download + sandbox)
  return [];
}

export async function initializePlugins() {
  if (initialized) return;
  initialized = true;

  loadBuiltInPlugins();
  await loadExternalPlugins();
}

