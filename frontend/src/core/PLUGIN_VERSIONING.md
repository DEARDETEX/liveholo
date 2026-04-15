# Plugin Versioning & Lifecycle System

## Overview

The plugin system has been upgraded to support multi-version plugins with semantic versioning, backward compatibility, and lifecycle management. This enables:

- Multiple versions of the same plugin format to coexist
- Automatic selection of latest compatible version
- Explicit version pinning for stability
- Deprecation handling with warnings
- API compatibility enforcement

## Key Changes

### 1. Plugin Contract Extension

All plugins now require:
- `version` (string, semver): e.g., "1.2.0"
- `apiVersion` (string): Platform API compatibility version
- `status` ("active" | "deprecated"): Lifecycle state

### 2. Registry Structure

**OLD:**
```js
Map(format → plugin)
```

**NEW:**
```js
Map(format → {
  versions: Map(version → plugin),
  latest: version,
})
```

### 3. New Functions

#### `resolvePlugin(type, format, options)`
- `options.version`: Request specific version (optional)
- `options.allowDeprecated`: Include deprecated plugins (default: false)
- Returns: Best matching plugin based on version resolution rules

#### `getPlugin(type, format, version?)`
- Backward compatible: returns plugin for format
- With version: returns exact version or null
- Without version: returns latest version

#### `executePlugin(type, format, context, options)`
- `options.version`: Execute specific plugin version
- Performs API compatibility check
- Logs deprecation warnings

### 4. Version Resolution Logic

1. **Explicit version requested**: Return exact match
2. **No version specified**: Return latest active version
3. **Version not found**: Fallback to latest with warning
4. **Deprecated plugins**: Filtered out unless explicitly allowed
5. **Semantic version sorting**: Higher versions preferred

### 5. API Compatibility

System defines `SYSTEM_API_VERSION` (currently "1.0").
Plugins with mismatched `apiVersion` trigger warnings but still execute.

## Usage Examples

### Registering Multiple Versions
```js
registerPlugin('exporter', {
  id: 'mp4-exporter',
  format: 'mp4',
  version: '1.0.0',
  apiVersion: '1.0',
  status: 'active',
  // ... other fields
});

registerPlugin('exporter', {
  id: 'mp4-exporter',
  format: 'mp4', 
  version: '1.1.0',
  apiVersion: '1.0',
  status: 'active',
  // ... enhanced capabilities
});

registerPlugin('exporter', {
  id: 'mp4-exporter',
  format: 'mp4',
  version: '0.9.0',
  apiVersion: '1.0',
  status: 'deprecated',
  // ... legacy implementation
});
```

### Resolving Plugins
```js
// Get latest active version
const plugin = getPlugin('exporter', 'mp4');

// Get specific version
const v1 = getPlugin('exporter', 'mp4', '1.0.0');

// Smart resolution with fallback
const resolved = resolvePlugin('exporter', 'mp4', {
  version: '1.5.0', // optional
  allowDeprecated: false // default
});

// Execute with version
await executePlugin('exporter', 'mp4', context, {
  version: '1.0.0'
});
```

### Listing All Versions
```js
const { exporters, loaders } = listPlugins();
// Returns array of: { format, version, id, label, status, apiVersion }
```

## Migration Guide

### For Plugin Consumers
No changes required! Existing code continues to work:
- `getPlugin('exporter', 'mp4')` returns latest version
- `executePlugin('exporter', 'mp4', context)` uses latest version
- Backward compatibility maintained

### For Plugin Developers
Add required fields to plugin definitions:
```js
{
  // ... existing fields
  version: "1.0.0",        // REQUIRED: semantic version
  apiVersion: "1.0",       // REQUIRED: platform API version  
  status: "active",        // OPTIONAL: defaults to "active"
}
```

### For System Integrators
Use new `resolvePlugin()` for fine-grained control:
```js
// Get specific version for testing
const testVersion = resolvePlugin('exporter', 'mp4', { 
  version: '1.0.0',
  allowDeprecated: true 
});

// Check available versions
const allVersions = listPlugins().exporters
  .filter(p => p.format === 'mp4')
  .map(p => `${p.version} (${p.status})`);
```

## Lifecycle Management

### Active Plugins
- Default selection for all operations
- No warnings logged
- Considered production-ready

### Deprecated Plugins
- Filtered out by default from resolution
- Warning logged when used
- Still executable for backward compatibility
- Use `allowDeprecated: true` to include

## Error Handling

### Version Not Found
- Logs warning: `"[PluginRegistry] Version X not found for Y, falling back to latest"`
- Returns latest version as fallback

### API Version Mismatch  
- Logs warning: `"[PluginRegistry] Plugin X uses API A, system expects B"`
- Execution continues (backward compatibility)

### Deprecated Usage
- Logs warning: `"[PluginRegistry] Using deprecated plugin X vY"`
- Execution proceeds normally

## Testing

Run the test suite:
```bash
node pluginVersioning.test.js
```

Or import in your tests:
```js
import runTests from './pluginVersioning.test.js';
await runTests();
```

## Future Extensions

1. **Version Constraints**: Support semver ranges like "^1.0.0"
2. **Migration Scripts**: Automatic upgrades between versions
3. **A/B Testing**: Route percentage of traffic to new versions
4. **Marketplace Integration**: Remote plugin version discovery
5. **Version Pinning**: User preferences for specific versions