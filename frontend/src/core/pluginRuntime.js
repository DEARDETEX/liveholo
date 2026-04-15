const DEFAULT_TIMEOUT_MS = 30000;

function createStructuredError(plugin, phase, error, metadata = {}) {
  return {
    ok: false,
    error: {
      pluginId: plugin?.id || 'unknown-plugin',
      pluginFormat: plugin?.format || 'unknown-format',
      pluginVersion: plugin?.version || 'unknown-version',
      phase,
      message: error?.message || 'Plugin execution failed',
      stack: error?.stack || null,
      code: metadata.code || 'PLUGIN_RUNTIME_ERROR',
      timestamp: new Date().toISOString(),
      metadata,
    },
  };
}

function validatePermissions(plugin) {
  const permissions = plugin?.permissions;
  if (!permissions || typeof permissions !== 'object') {
    return createStructuredError(
      plugin,
      'permission-check',
      new Error(`Plugin "${plugin?.id || 'unknown'}" missing permissions object`),
      { code: 'PLUGIN_PERMISSIONS_MISSING' }
    );
  }

  if (typeof permissions.network !== 'boolean') {
    return createStructuredError(
      plugin,
      'permission-check',
      new Error(`Plugin "${plugin.id}" permissions.network must be boolean`),
      { code: 'PLUGIN_PERMISSION_INVALID_NETWORK' }
    );
  }

  if (typeof permissions.fileSystem !== 'boolean') {
    return createStructuredError(
      plugin,
      'permission-check',
      new Error(`Plugin "${plugin.id}" permissions.fileSystem must be boolean`),
      { code: 'PLUGIN_PERMISSION_INVALID_FILESYSTEM' }
    );
  }

  return { ok: true };
}

function buildSafeContext(plugin, context = {}) {
  const inputServices = context.services || {};
  const permissions = plugin.permissions || {};

  const safeServices = {};

  // Service whitelisting + permission gate.
  if (permissions.network && inputServices.exportServiceImpl) {
    safeServices.exportServiceImpl = inputServices.exportServiceImpl;
  }

  return {
    sourceUrl: context.sourceUrl,
    format: context.format,
    options: context.options || {},
    services: safeServices,
  };
}

function withTimeout(promise, timeoutMs, plugin) {
  let timeoutId;
  const timeoutPromise = new Promise((resolve) => {
    timeoutId = setTimeout(() => {
      resolve(
        createStructuredError(
          plugin,
          'execution-timeout',
          new Error(`Plugin execution timed out after ${timeoutMs}ms`),
          { code: 'PLUGIN_TIMEOUT', timeoutMs }
        )
      );
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timeoutId));
}

export async function executePluginSafely(plugin, context, config = {}) {
  const timeoutMs = config.timeoutMs || DEFAULT_TIMEOUT_MS;

  const pluginVersion = plugin?.version || 'unknown-version';
  console.log(`[PluginRuntime] start: ${plugin?.id || 'unknown-plugin'} v${pluginVersion} (${plugin?.format || 'unknown-format'})`);

  if (!plugin || typeof plugin !== 'object') {
    const result = createStructuredError(
      plugin,
      'validation',
      new Error('Invalid plugin object'),
      { code: 'PLUGIN_INVALID' }
    );
    console.error('[PluginRuntime] error:', result.error);
    return result;
  }

  if (typeof plugin.execute !== 'function') {
    const result = createStructuredError(
      plugin,
      'validation',
      new Error(`Plugin missing execute(): ${plugin.id}`),
      { code: 'PLUGIN_EXECUTE_MISSING' }
    );
    console.error('[PluginRuntime] error:', result.error);
    return result;
  }

  const permissionCheck = validatePermissions(plugin);
  if (!permissionCheck.ok) {
    console.error('[PluginRuntime] error:', permissionCheck.error);
    return permissionCheck;
  }

  const safeContext = buildSafeContext(plugin, context);

  try {
    const executionPromise = Promise.resolve(plugin.execute(safeContext))
      .then((data) => ({ ok: true, data }))
      .catch((err) => createStructuredError(plugin, 'execution', err));

    const result = await withTimeout(executionPromise, timeoutMs, plugin);

    if (!result.ok) {
      console.error('[PluginRuntime] error:', result.error);
      return result;
    }

    console.log(`[PluginRuntime] end: ${plugin.id} v${pluginVersion}`);
    return result;
  } catch (error) {
    const result = createStructuredError(plugin, 'runtime', error);
    console.error('[PluginRuntime] error:', result.error);
    return result;
  }
}

