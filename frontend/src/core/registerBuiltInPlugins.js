/**
 * Built-in plugin definitions (no side effects).
 *
 * IMPORTANT: This module must NOT auto-register plugins.
 * Registration happens via `core/pluginLoader.initializePlugins()`.
 */

export function getBuiltInExporterPlugins() {
  // MP4 Exporter v1.0.0 (initial release)
  const mp4ExporterV1 = {
    id: 'mp4-exporter',
    format: 'mp4',
    label: 'MP4 (H.264)',
    version: '1.0.0',
    apiVersion: '1.0',
    status: 'active',
    permissions: {
      network: true,
      fileSystem: false,
    },
    capabilities: {
      maxResolution: [1920, 1080],
      supportsAlpha: false,
      supportedQualities: ['low', 'medium', 'high', 'ultra'],
    },
    execute: async (context) => {
      const { sourceUrl, options, services } = context;
      return services.exportServiceImpl.startExport({
        ...options,
        sourceUrl,
        format: 'mp4',
      });
    },
  };

  // MP4 Exporter v1.1.0 (improved quality options)
  const mp4ExporterV11 = {
    id: 'mp4-exporter',
    format: 'mp4',
    label: 'MP4 (H.264) Enhanced',
    version: '1.1.0',
    apiVersion: '1.0',
    status: 'active',
    permissions: {
      network: true,
      fileSystem: false,
    },
    capabilities: {
      maxResolution: [3840, 2160], // 4K support
      supportsAlpha: false,
      supportedQualities: ['low', 'medium', 'high', 'ultra', '4k'],
    },
    execute: async (context) => {
      const { sourceUrl, options, services } = context;
      return services.exportServiceImpl.startExport({
        ...options,
        sourceUrl,
        format: 'mp4',
        quality: options.quality || 'high',
      });
    },
  };

  // GIF Exporter v1.0.0
  const gifExporter = {
    id: 'gif-exporter',
    format: 'gif',
    label: 'Animated GIF',
    description: 'Optimized animated GIF (social media, Discord, Slack)',
    version: '1.0.0',
    apiVersion: '1.0',
    status: 'active',
    permissions: {
      network: true,
      fileSystem: false,
    },
    capabilities: {
      maxResolution: [640, 640],   // GIF hard limit — enforced by backend
      supportsAlpha: false,
      supportedQualities: ['low', 'medium', 'high'],
      note: 'Max 640px. Higher = large file sizes.',
    },
    execute: async (context) => {
      const { sourceUrl, options, services } = context;
      return services.exportServiceImpl.startExport({
        ...options,
        sourceUrl,
        format: 'gif',
        quality: options?.quality || 'medium',
      });
    },
  };

  // GIF Exporter v0.9.0 (deprecated legacy version)
  const gifExporterLegacy = {
    id: 'gif-exporter',
    format: 'gif',
    label: 'Animated GIF (Legacy)',
    version: '0.9.0',
    apiVersion: '1.0',
    status: 'deprecated',
    permissions: {
      network: true,
      fileSystem: false,
    },
    capabilities: {
      maxResolution: [640, 480],
      supportsAlpha: false,
      supportedQualities: ['low', 'medium'],
    },
    execute: async (context) => {
      const { sourceUrl, options, services } = context;
      return services.exportServiceImpl.startExport({
        ...options,
        sourceUrl,
        format: 'gif',
        legacyMode: true,
      });
    },
  };

  // WebM Alpha Exporter v1.0.0
  const webmAlphaExporter = {
    id: 'webm-alpha-exporter',
    format: 'webm_alpha',
    label: 'WebM with Alpha',
    description: 'Transparent video for compositing (Figma, AR, VR)',
    version: '1.0.0',
    apiVersion: '1.0',
    status: 'active',
    permissions: {
      network: true,
      fileSystem: false,
    },
    capabilities: {
      maxResolution: [1920, 1080],
      supportsAlpha: true,        // ← key differentiator
      supportedQualities: ['low', 'medium', 'high'],
      note: 'Requires alpha channel in source recording.',
    },
    execute: async (context) => {
      const { sourceUrl, options, services } = context;
      return services.exportServiceImpl.startExport({
        ...options,
        sourceUrl,
        format: 'webm_alpha',
        quality: options?.quality || 'medium',
        alphaChannel: true,
      });
    },
  };

  // ProRes 4444 Exporter v1.0.0
  const proResExporter = {
    id: 'prores-exporter',
    format: 'prores',
    label: 'ProRes 4444',
    description: 'Professional format for Premiere Pro, Final Cut Pro, After Effects. Real alpha channel, visually lossless.',
    version: '1.0.0',
    apiVersion: '1.0',
    status: 'active',
    permissions: {
      network: true,
      fileSystem: false,
    },
    capabilities: {
      maxResolution: [3840, 2160],
      supportsAlpha: true,
      supportedQualities: ['medium', 'high'],
      note: 'Requires macOS to play natively. VLC plays on Windows/Linux.',
    },
    execute: async (context) => {
      const { sourceUrl, options, services } = context;
      return services.exportServiceImpl.startExport({
        ...options,
        sourceUrl,
        format: 'prores',
        quality: options?.quality || 'medium',
        alphaChannel: true,
      });
    },
  };

  // Return all plugin versions
  return [
    mp4ExporterV1,
    mp4ExporterV11,
    gifExporter,
    gifExporterLegacy,
    webmAlphaExporter,
    proResExporter,
  ];
}
