/**
 * Lightweight "type contracts" for the plugin system (JS-friendly).
 *
 * This file intentionally contains no runtime logic. It exists to keep
 * contracts stable and discoverable without converting the codebase to TS.
 */

/**
 * @typedef {Object} LoaderPlugin
 * @property {string} id
 * @property {string} label
 * @property {string[]} formats
 * @property {(input: any) => Promise<any>} load
 */

/**
 * @typedef {Object} ExporterPlugin
 * @property {string} id
 * @property {string} label
 * @property {string} format
 * @property {string} version - Semantic version (e.g., "1.2.0")
 * @property {string} apiVersion - Platform API compatibility version (e.g., "1.0")
 * @property {"active" | "deprecated"} status - Plugin lifecycle status
 * @property {Object} capabilities
 * @property {Array<number>} [capabilities.maxResolution]
 * @property {boolean} [capabilities.supportsAlpha]
 * @property {Array<string>} [capabilities.supportedQualities]
 * @property {{network: boolean, fileSystem: boolean}} permissions
 * @property {(context: {
 *   sourceUrl: string,
 *   format: string,
 *   options: any,
 *   services: Record<string, any>
 * }) => Promise<any>} execute
 */

// System API version constant - defines the current platform API compatibility
export const SYSTEM_API_VERSION = '1.0';

// Semver regex pattern (simplified but sufficient for basic validation)
const SEMVER_PATTERN = /^\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?(\+[a-zA-Z0-9.-]+)?$/;

function isValidSemver(version) {
  return typeof version === 'string' && SEMVER_PATTERN.test(version);
}

export function validateExporterPlugin(plugin) {
  if (!plugin || typeof plugin !== 'object') {
    throw new Error('Exporter plugin must be an object');
  }
  if (!plugin.id || typeof plugin.id !== 'string') {
    throw new Error('Exporter plugin missing required field: id');
  }
  if (!plugin.format || typeof plugin.format !== 'string') {
    throw new Error(`Exporter plugin "${plugin.id}" missing required field: format`);
  }
  if (!plugin.label || typeof plugin.label !== 'string') {
    throw new Error(`Exporter plugin "${plugin.id}" missing required field: label`);
  }
  
  // Version validation
  if (!plugin.version || typeof plugin.version !== 'string') {
    throw new Error(`Exporter plugin "${plugin.id}" missing required field: version`);
  }
  if (!isValidSemver(plugin.version)) {
    throw new Error(`Exporter plugin "${plugin.id}" version "${plugin.version}" must be valid semver (e.g., "1.0.0")`);
  }
  
  // API version validation
  if (!plugin.apiVersion || typeof plugin.apiVersion !== 'string') {
    throw new Error(`Exporter plugin "${plugin.id}" missing required field: apiVersion`);
  }
  
  // Status validation with default
  if (!plugin.status) {
    plugin.status = 'active'; // Default value
  }
  if (plugin.status !== 'active' && plugin.status !== 'deprecated') {
    throw new Error(`Exporter plugin "${plugin.id}" status must be "active" or "deprecated", got "${plugin.status}"`);
  }
  
  if (!plugin.capabilities || typeof plugin.capabilities !== 'object') {
    throw new Error(`Exporter plugin "${plugin.id}" missing required field: capabilities`);
  }
  if (!plugin.permissions || typeof plugin.permissions !== 'object') {
    throw new Error(`Exporter plugin "${plugin.id}" missing required field: permissions`);
  }
  if (typeof plugin.permissions.network !== 'boolean') {
    throw new Error(`Exporter plugin "${plugin.id}" permissions.network must be boolean`);
  }
  if (typeof plugin.permissions.fileSystem !== 'boolean') {
    throw new Error(`Exporter plugin "${plugin.id}" permissions.fileSystem must be boolean`);
  }
  if (typeof plugin.execute !== 'function') {
    throw new Error(`Exporter plugin "${plugin.id}" missing required function: execute(context)`);
  }
  return true;
}

export {};
