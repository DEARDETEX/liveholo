/**
 * Test file to verify plugin versioning system.
 * Run with: node pluginVersioning.test.js
 */

import { registerPlugin, getPlugin, resolvePlugin, executePlugin, listPlugins } from './pluginRegistry.js';
import { SYSTEM_API_VERSION } from './pluginTypes.js';

// Mock console.log to capture output
const originalLog = console.log;
const originalWarn = console.warn;
const logs = [];
const warnings = [];

console.log = (...args) => {
  logs.push(args.join(' '));
  originalLog(...args);
};

console.warn = (...args) => {
  warnings.push(args.join(' '));
  originalWarn(...args);
};

function resetLogs() {
  logs.length = 0;
  warnings.length = 0;
}

async function runTests() {
  console.log('=== Plugin Versioning System Tests ===\n');
  
  // Test 1: Register multiple versions of same plugin
  console.log('Test 1: Registering multiple versions...');
  registerPlugin('exporter', {
    id: 'test-exporter',
    format: 'test',
    label: 'Test Exporter v1',
    version: '1.0.0',
    apiVersion: SYSTEM_API_VERSION,
    status: 'active',
    capabilities: { maxResolution: [1920, 1080] },
    permissions: { network: true, fileSystem: false },
    execute: async () => 'v1 result',
  });
  
  registerPlugin('exporter', {
    id: 'test-exporter',
    format: 'test',
    label: 'Test Exporter v2',
    version: '2.0.0',
    apiVersion: SYSTEM_API_VERSION,
    status: 'active',
    capabilities: { maxResolution: [3840, 2160] },
    permissions: { network: true, fileSystem: false },
    execute: async () => 'v2 result',
  });
  
  registerPlugin('exporter', {
    id: 'test-exporter',
    format: 'test',
    label: 'Test Exporter v1.5 (deprecated)',
    version: '1.5.0',
    apiVersion: SYSTEM_API_VERSION,
    status: 'deprecated',
    capabilities: { maxResolution: [2560, 1440] },
    permissions: { network: true, fileSystem: false },
    execute: async () => 'v1.5 deprecated result',
  });
  
  console.log('✓ Registered 3 versions of test-exporter\n');
  
  // Test 2: Verify getPlugin returns latest version by default
  console.log('Test 2: Default resolution (latest version)...');
  const defaultPlugin = getPlugin('exporter', 'test');
  if (defaultPlugin && defaultPlugin.version === '2.0.0') {
    console.log('✓ getPlugin returns latest version (2.0.0)');
  } else {
    console.log(`✗ Expected version 2.0.0, got ${defaultPlugin?.version}`);
  }
  
  // Test 3: Verify exact version retrieval
  console.log('\nTest 3: Exact version retrieval...');
  const exactPlugin = getPlugin('exporter', 'test', '1.0.0');
  if (exactPlugin && exactPlugin.version === '1.0.0') {
    console.log('✓ getPlugin with version returns exact version (1.0.0)');
  } else {
    console.log(`✗ Expected version 1.0.0, got ${exactPlugin?.version}`);
  }
  
  // Test 4: Test resolvePlugin with deprecation filtering
  console.log('\nTest 4: resolvePlugin filters deprecated by default...');
  resetLogs();
  const resolvedActive = resolvePlugin('exporter', 'test');
  if (resolvedActive.version === '2.0.0') {
    console.log('✓ resolvePlugin returns latest active (2.0.0) not deprecated (1.5.0)');
  } else {
    console.log(`✗ Expected version 2.0.0, got ${resolvedActive?.version}`);
  }
  
  // Check that deprecated warning wasn't logged
  const deprecationWarning = warnings.find(w => w.includes('deprecated'));
  if (!deprecationWarning) {
    console.log('✓ No deprecation warning for active plugin');
  }
  
  // Test 5: Test resolvePlugin with allowDeprecated
  console.log('\nTest 5: resolvePlugin with allowDeprecated...');
  resetLogs();
  const resolvedWithDeprecated = resolvePlugin('exporter', 'test', { allowDeprecated: true });
  // Should still return 2.0.0 because it's higher than 1.5.0
  if (resolvedWithDeprecated.version === '2.0.0') {
    console.log('✓ Still returns 2.0.0 (higher version) even with allowDeprecated');
  }
  
  // Test 6: Test fallback when exact version not found
  console.log('\nTest 6: Fallback when version not found...');
  resetLogs();
  const resolvedMissing = resolvePlugin('exporter', 'test', { version: '3.0.0' });
  const fallbackWarning = warnings.find(w => w.includes('falling back'));
  if (resolvedMissing && resolvedMissing.version === '2.0.0' && fallbackWarning) {
    console.log('✓ Falls back to latest version with warning');
  } else {
    console.log('✗ Fallback not working as expected');
  }
  
  // Test 7: Test listPlugins shows all versions
  console.log('\nTest 7: listPlugins shows all versions...');
  const pluginList = listPlugins();
  const testPlugins = pluginList.exporters.filter(p => p.format === 'test');
  if (testPlugins.length === 3) {
    console.log(`✓ listPlugins shows all 3 versions`);
    testPlugins.forEach(p => {
      console.log(`  - ${p.format} v${p.version} (${p.status})`);
    });
  } else {
    console.log(`✗ Expected 3 versions, got ${testPlugins.length}`);
  }
  
  // Test 8: Test executePlugin with version parameter
  console.log('\nTest 8: executePlugin with version parameter...');
  resetLogs();
  
  // Mock context
  const mockContext = {
    sourceUrl: 'test://url',
    format: 'test',
    options: {},
    services: {}
  };
  
  try {
    // This will fail because execute requires real services, but we can test the resolution
    await executePlugin('exporter', 'test', mockContext, { version: '1.0.0' });
  } catch (err) {
    if (err.message.includes('PluginRuntimeError') || err.message.includes('services')) {
      // Expected - plugin tries to execute but fails due to missing services
      const versionLog = logs.find(l => l.includes('v1.0.0'));
      if (versionLog) {
        console.log('✓ executePlugin resolves correct version (v1.0.0)');
      }
    }
  }
  
  // Test 9: API compatibility check
  console.log('\nTest 9: API compatibility warning...');
  resetLogs();
  
  // Register plugin with different API version
  registerPlugin('exporter', {
    id: 'api-test',
    format: 'api-test',
    label: 'API Test',
    version: '1.0.0',
    apiVersion: '0.9', // Different from SYSTEM_API_VERSION
    status: 'active',
    capabilities: {},
    permissions: { network: true, fileSystem: false },
    execute: async () => 'api test',
  });
  
  const apiWarning = warnings.find(w => w.includes('API'));
  if (apiWarning && apiWarning.includes('0.9') && apiWarning.includes(SYSTEM_API_VERSION)) {
    console.log('✓ API version mismatch warning logged');
  } else {
    console.log('✗ API version warning not found');
  }
  
  // Restore console
  console.log = originalLog;
  console.warn = originalWarn;
  
  console.log('\n=== Test Summary ===');
  console.log(`Total logs captured: ${logs.length}`);
  console.log(`Total warnings: ${warnings.length}`);
  console.log('All tests completed!\n');
  
  // Show sample usage
  console.log('=== Sample Usage ===');
  console.log(`
// Register plugin with version
registerPlugin('exporter', {
  id: 'my-plugin',
  format: 'mp4',
  version: '1.2.0',
  apiVersion: '${SYSTEM_API_VERSION}',
  status: 'active',
  // ... other fields
});

// Get latest version
const plugin = getPlugin('exporter', 'mp4');

// Get specific version  
const specific = getPlugin('exporter', 'mp4', '1.0.0');

// Execute with version option
executePlugin('exporter', 'mp4', context, { version: '1.1.0' });

// List all versions
const allPlugins = listPlugins();
  `);
}

// Run tests if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runTests().catch(console.error);
}

export default runTests;