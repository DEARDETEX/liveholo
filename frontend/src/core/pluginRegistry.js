/**
 * Plugin Engine (frontend).
 *
 * This registry is a typed plugin engine for PRD-driven extensibility.
 * It does NOT replace the existing 3D loader registry in `src/core/plugins/PluginRegistry.js`
 * used by `UniversalModelLoader` (class-based, multi-plugin-per-format).
 */
import { executePluginSafely } from './pluginRuntime';
import { validateExporterPlugin, SYSTEM_API_VERSION } from './pluginTypes';

// Helper for semantic version comparison (simplified)
function compareSemver(a, b) {
  const aParts = a.split('.').map(Number);
  const bParts = b.split('.').map(Number);
  
  for (let i = 0; i < 3; i++) {
    if (aParts[i] !== bParts[i]) {
      return aParts[i] - bParts[i];
    }
  }
  return 0;
}

/**
 * Format registry entry structure:
 * {
 *   versions: Map(versionString -> plugin),
 *   latest: string, // highest semver version
 * }
 */
const registry = {
  exporter: new Map(), // format -> { versions: Map(), latest: string }
  loader: new Map(),   // format -> { versions: Map(), latest: string }
};

function normalizeType(type) {
  const t = String(type || '').toLowerCase();
  if (t !== 'exporter' && t !== 'loader') {
    throw new Error(`Unknown plugin type: ${type}`);
  }
  return t;
}

function normalizeFormat(format) {
  return String(format || '').toLowerCase();
}

function ensureFormatEntry(type, format) {
  const t = normalizeType(type);
  const f = normalizeFormat(format);
  
  if (!registry[t].has(f)) {
    registry[t].set(f, {
      versions: new Map(),
      latest: null,
    });
  }
  return registry[t].get(f);
}

export function registerPlugin(type, plugin) {
  const t = normalizeType(type);
  if (!plugin || typeof plugin !== 'object') {
    throw new Error('registerPlugin(type, plugin): plugin is required');
  }

  // Validate plugin structure (for exporters)
  if (t === 'exporter') {
    validateExporterPlugin(plugin);
  }

  const format = normalizeFormat(plugin.format);
  if (!format) {
    throw new Error(`registerPlugin(${t}): plugin.format is required`);
  }
  if (!plugin.id) {
    throw new Error(`registerPlugin(${t}:${format}): plugin.id is required`);
  }

  const entry = ensureFormatEntry(t, format);
  const version = plugin.version;
  
  // Check if this version already exists
  if (entry.versions.has(version)) {
    console.warn(`[PluginRegistry] Overwriting existing plugin ${plugin.id}@${version} for format ${format}`);
  }
  
  // Store plugin by version
  entry.versions.set(version, plugin);
  
  // Update latest version (highest semver)
  if (!entry.latest || compareSemver(version, entry.latest) > 0) {
    entry.latest = version;
    console.log(`[PluginRegistry] Updated latest version for ${format}: ${version}`);
  }
  
  console.log(`[PluginRegistry] Registered ${plugin.id} v${version} for ${t}:${format}`);
}

export function getPlugin(type, format, version = null) {
  const t = normalizeType(type);
  const f = normalizeFormat(format);
  if (!f) return null;
  
  const entry = registry[t].get(f);
  if (!entry) return null;
  
  // If version is specified, return exact version
  if (version) {
    return entry.versions.get(version) || null;
  }
  
  // Otherwise return latest version
  if (entry.latest) {
    return entry.versions.get(entry.latest) || null;
  }
  
  return null;
}

// New helper for version resolution with fallback logic
export function resolvePlugin(type, format, options = {}) {
  const { version = null, allowDeprecated = false } = options;
  const t = normalizeType(type);
  const f = normalizeFormat(format);
  if (!f) return null;
  
  const entry = registry[t].get(f);
  if (!entry) return null;
  
  // 1. Exact version requested
  if (version) {
    const exactPlugin = entry.versions.get(version);
    if (exactPlugin) {
      // Check deprecation status
      if (exactPlugin.status === 'deprecated' && !allowDeprecated) {
        console.warn(`[PluginRegistry] Requested version ${version} of ${f} is deprecated but returning anyway due to explicit request`);
      }
      return exactPlugin;
    }
    // Exact version not found - fallback to latest
    console.warn(`[PluginRegistry] Version ${version} not found for ${f}, falling back to latest`);
  }
  
  // 2. Find appropriate version (latest active by default)
  let candidates = Array.from(entry.versions.values());
  
  // Filter out deprecated unless allowed
  if (!allowDeprecated) {
    candidates = candidates.filter(p => p.status !== 'deprecated');
  }
  
  if (candidates.length === 0) {
    // No active versions, maybe return deprecated if exists
    const deprecated = Array.from(entry.versions.values()).find(p => p.status === 'deprecated');
    if (deprecated) {
      console.warn(`[PluginRegistry] No active versions for ${f}, using deprecated version ${deprecated.version}`);
      return deprecated;
    }
    return null;
  }
  
  // Sort by version (highest first)
  candidates.sort((a, b) => compareSemver(b.version, a.version));
  
  const selected = candidates[0];
  console.log(`[PluginRegistry] Resolved ${f} -> v${selected.version} (${selected.status})`);
  return selected;
}

export async function executePlugin(type, format, context, options = {}) {
  const { version = null } = options;
  
  // Use resolvePlugin to get the appropriate version
  const plugin = resolvePlugin(type, format, { version });
  
  if (!plugin) {
    throw new Error(`Plugin not found: ${type}:${format}${version ? `@${version}` : ''}`);
  }
  
  // API compatibility check
  if (plugin.apiVersion !== SYSTEM_API_VERSION) {
    console.warn(`[PluginRegistry] Plugin ${plugin.id} v${plugin.version} uses API ${plugin.apiVersion}, system expects ${SYSTEM_API_VERSION}`);
    // Continue execution but log warning
  }
  
  // Deprecation warning
  if (plugin.status === 'deprecated') {
    console.warn(`[PluginRegistry] Using deprecated plugin ${plugin.id} v${plugin.version}`);
  }
  
  const result = await executePluginSafely(plugin, context, { timeoutMs: 30000 });
  if (!result.ok) {
    const err = new Error(result.error.message);
    err.name = 'PluginRuntimeError';
    err.details = result.error;
    throw err;
  }
  return result.data;
}

export function listPlugins() {
  const exporters = [];
  const loaders = [];
  
  // Build detailed plugin list
  for (const [format, entry] of registry.exporter.entries()) {
    for (const [version, plugin] of entry.versions.entries()) {
      exporters.push({
        format,
        version,
        id: plugin.id,
        label: plugin.label,
        status: plugin.status,
        apiVersion: plugin.apiVersion,
      });
    }
  }
  
  for (const [format, entry] of registry.loader.entries()) {
    for (const [version, plugin] of entry.versions.entries()) {
      loaders.push({
        format,
        version,
        id: plugin.id,
        label: plugin.label,
        status: plugin.status || 'active',
      });
    }
  }
  
  return {
    loaders: loaders.sort((a, b) => a.format.localeCompare(b.format)),
    exporters: exporters.sort((a, b) => a.format.localeCompare(b.format)),
  };
}

// Backwards-compatible helpers (keep existing imports working during migration)
export function registerLoader(_format, plugin) {
  registerPlugin('loader', { ...plugin, format: _format ?? plugin?.format });
}

export function getLoader(format) {
  return getPlugin('loader', format);
}

export function registerExporter(_format, plugin) {
  registerPlugin('exporter', { ...plugin, format: _format ?? plugin?.format });
}

export function getExporter(format) {
  return getPlugin('exporter', format);
}
