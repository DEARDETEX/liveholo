/**
 * ═══════════════════════════════════════════════════════
 * useExport - Production-Grade Export Hook
 * ═══════════════════════════════════════════════════════
 * 
 * Design Pattern: Custom Hook (React Best Practice)
 * Purpose: Encapsulate all export state and logic
 * 
 * Why Hooks?
 * ✅ Reusable across components
 * ✅ Testable in isolation
 * ✅ Handles lifecycle automatically
 * ✅ Prevents memory leaks
 * ✅ Clean component code
 * 
 * Usage Example:
 *   const { startExport, status, progress, download } = useExport();
 *   
 *   <button onClick={() => startExport(options)}>
 *     Export
 *   </button>
 * 
 * Future Extensions:
 * 📅 2025: Add batch export (multiple sources)
 * 📅 2026: Add export queue (background processing)
 * 📅 2027: Add export templates (save settings)
 * 
 * @author Senior Dev Team + CTO Review
 * @version 1.0.0 - Production Ready
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import * as exportService from '../services/exportService';
import { listPlugins, getPlugin } from '../core/pluginRegistry';

function useExport() {
    // DEBUG
    console.log('🎣 useExport function called');
    
    // ═══════════════════════════════════════════════════════
    // STATE MANAGEMENT
    // ═══════════════════════════════════════════════════════
    
    // Export state
    const [isExporting, setIsExporting] = useState(false);
    const [currentJobId, setCurrentJobId] = useState(null);
    const [status, setStatus] = useState('idle'); // idle, exporting, complete, failed
    const [progress, setProgress] = useState(0);
    const [estimatedTime, setEstimatedTime] = useState(null);
    const [downloadUrl, setDownloadUrl] = useState(null);
    const [error, setError] = useState(null);
    const [result, setResult] = useState(null);
    
    // Capabilities (what formats are available)
    const [capabilities, setCapabilities] = useState(null);
    const [capabilitiesLoading, setCapabilitiesLoading] = useState(false);
    const [capabilitiesError, setCapabilitiesError] = useState(null);
    
    // Lifecycle management (prevent memory leaks)
    const isMounted = useRef(true);
    const abortController = useRef(null);
    
    // ═══════════════════════════════════════════════════════
    // LIFECYCLE HOOKS
    // ═══════════════════════════════════════════════════════
    
    /**
     * Component mount: Load capabilities
     * Component unmount: Cleanup polling
     */
    useEffect(() => {
        console.log('🎣 useExport hook mounted');
        
        // Capabilities are now sourced from the plugin engine (NOT backend).
        const initCapabilities = () => {
            setCapabilitiesLoading(true);
            setCapabilitiesError(null);
            try {
                const pluginInfos = listPlugins().exporters || [];
                const caps = {};

                pluginInfos.forEach((pluginInfo) => {
                    const format = pluginInfo.format;
                    const plugin = getPlugin('exporter', format);
                    if (!plugin) return;
                    const pCaps = plugin.capabilities || {};
                    caps[format] = {
                        name: plugin.label || `${format.toUpperCase()} Export`,
                        supported_qualities: pCaps.supportedQualities || ["low", "medium", "high"],
                        max_resolution: pCaps.maxResolution || [1920, 1080],
                        supports_alpha: !!pCaps.supportsAlpha,
                    };
                });

                if (isMounted.current) {
                    setCapabilities(caps);
                }
            } catch (error) {
                if (isMounted.current) {
                    setCapabilitiesError(error.message);
                    setCapabilities(null);
                }
            } finally {
                if (isMounted.current) setCapabilitiesLoading(false);
            }
        };

        initCapabilities();
        
        // Cleanup on unmount (CRITICAL for production!)
        return () => {
            console.log('🎣 useExport hook unmounting - cleanup');
            isMounted.current = false;
            
            // Stop all polling
            exportService.stopAllPolling();
            
            // Cancel any ongoing requests
            if (abortController.current) {
                abortController.current.abort();
            }
        };
    }, []); // Empty deps = run once on mount
    
    // ═══════════════════════════════════════════════════════
    // CAPABILITIES LOADING
    // ═══════════════════════════════════════════════════════
    
    /**
     * Load available export formats
     * 
     * This discovers what backend supports dynamically
     * Future: Could be personalized per user tier
     */
    const loadCapabilities = useCallback(async () => {
        if (capabilitiesLoading) return;

        setCapabilitiesLoading(true);
        setCapabilitiesError(null);

        try {
            const pluginInfos = listPlugins().exporters || [];
            const caps = {};

            pluginInfos.forEach((pluginInfo) => {
                const format = pluginInfo.format;
                const plugin = getPlugin('exporter', format);
                if (!plugin) return;
                const pCaps = plugin.capabilities || {};
                caps[format] = {
                    name: plugin.label || `${format.toUpperCase()} Export`,
                    supported_qualities: pCaps.supportedQualities || ["low", "medium", "high"],
                    max_resolution: pCaps.maxResolution || [1920, 1080],
                    supports_alpha: !!pCaps.supportsAlpha,
                };
            });

            if (isMounted.current) setCapabilities(caps);
        } catch (error) {
            if (isMounted.current) setCapabilitiesError(error.message);
        } finally {
            if (isMounted.current) setCapabilitiesLoading(false);
        }
    }, [capabilitiesLoading]);
    
    /**
     * Reload capabilities (call after backend update)
     */
    const reloadCapabilities = useCallback(() => {
        console.log('🔄 Reloading capabilities...');
        setCapabilities(null);
        loadCapabilities();
    }, [loadCapabilities]);
    
    // ═══════════════════════════════════════════════════════
    // EXPORT OPERATIONS
    // ═══════════════════════════════════════════════════════
    
    /**
     * Start export job
     * 
     * This is the main user action!
     * 
     * @param {Object} options - Export configuration
     * @returns {Promise<Object>} Final status when complete
     */
    const startExport = useCallback(async (options) => {
        console.log('%c═══════════════════════════════════════', 'color: cyan; font-weight: bold');
        console.log('%c🎬 useExport: Starting export', 'color: cyan; font-weight: bold');
        console.log('%c═══════════════════════════════════════', 'color: cyan; font-weight: bold');
        console.log('   Options:', JSON.stringify(options));
        console.log('   isMounted:', isMounted.current);
        
        // Reset state for new export
        setIsExporting(true);
        setStatus('pending');  // Changed from 'exporting' to 'pending' for dialog compatibility
        setProgress(0);
        setError(null);
        setDownloadUrl(null);
        setResult(null);
        setEstimatedTime(null);
        
        console.log('   State reset complete');
        
        // Create abort controller for cancellation
        abortController.current = new AbortController();
        
        try {
            console.log('   Calling exportService.startExport...');
            
            // Step 1: Start export job on backend
            const { jobId, estimatedTime: estTime } = await exportService.startExport(options);
            
            console.log(`   ✅ Backend returned jobId: ${jobId}`);
            
            if (!isMounted.current) {
                console.log('⚠️  Component unmounted, aborting');
                return;
            }
            
            setCurrentJobId(jobId);
            setEstimatedTime(estTime);
            
            console.log(`✅ Export job started: ${jobId}`);
            console.log(`   Estimated time: ${estTime}s`);
            console.log('   Starting polling...');
            
            // Step 2: Poll for completion with progress updates
            // Quality-aware timeout (production standard)
            const qualityTimeouts = { low: 120000, medium: 300000, high: 900000 };
            const timeout = qualityTimeouts[options?.quality] || 900000;
            
            const finalStatus = await exportService.pollUntilComplete(
                jobId,
                (statusUpdate) => {
                    // Progress callback (called every 2 seconds)
                    console.log(`%c📊 Poll callback: ${statusUpdate.status} ${statusUpdate.progress}%`, 'color: yellow');
                    
                    if (!isMounted.current) {
                        console.log('   ⚠️ Component unmounted in callback');
                        return;
                    }
                    
                    // Update state with latest status
                    setProgress(statusUpdate.progress);
                    setStatus(statusUpdate.status);
                    
                    // Store result if available
                    if (statusUpdate.result) {
                        setResult(statusUpdate.result);
                    }
                    
                    // Check for download URL
                    if (statusUpdate.downloadUrl) {
                        console.log(`   Download URL: ${statusUpdate.downloadUrl}`);
                        setDownloadUrl(statusUpdate.downloadUrl);
                    }
                },
                options?.format || 'mp4', // format
                undefined, // pollInterval default
                timeout
            );
            
            console.log('%c✅ pollUntilComplete resolved!', 'color: green; font-weight: bold');
            console.log('   Final status:', finalStatus);
            
            if (!isMounted.current) {
                console.log('⚠️  Component unmounted during polling');
                return;
            }
            
            // Step 3: Export complete!
            console.log('✅ Export complete!');
            console.log('   Result:', finalStatus.result);
            
            setStatus('complete');
            setProgress(100);
            setDownloadUrl(finalStatus.downloadUrl);
            setResult(finalStatus.result);
            setIsExporting(false);
            
            console.log('═══════════════════════════════════════\n');
            
            return finalStatus;
            
        } catch (error) {
            console.error('❌ Export failed:', error);
            
            if (!isMounted.current) return;
            
            // Handle cancellation vs actual errors
            if (error.message === 'Polling cancelled') {
                setStatus('cancelled');
                setError('Export cancelled by user');
            } else {
                setStatus('failed');
                setError(error.message);
            }
            
            setIsExporting(false);
            
            throw error;
        }
    }, []);
    
    /**
     * Cancel ongoing export
     * 
     * Stops polling and cleans up
     */
    const cancel = useCallback(() => {
        console.log('❌ Cancelling export...');
        
        if (currentJobId) {
            exportService.stopPolling(currentJobId);
        }
        
        if (abortController.current) {
            abortController.current.abort();
        }
        
        setIsExporting(false);
        setStatus('cancelled');
        setError('Export cancelled by user');
        
        console.log('✅ Export cancelled');
    }, [currentJobId]);
    
    /**
     * Download completed export
     * 
     * @param {string} customFilename - Optional custom filename
     */
    const download = useCallback(async (customFilename) => {
        if (!currentJobId) {
            const errorMsg = 'No export job to download';
            console.error('❌', errorMsg);
            throw new Error(errorMsg);
        }
        
        if (status !== 'complete') {
            const errorMsg = 'Export not complete yet';
            console.error('❌', errorMsg);
            throw new Error(errorMsg);
        }
        
        try {
            console.log(`📥 Downloading export: ${currentJobId}`);
            
            await exportService.downloadFile(currentJobId, customFilename);
            
            console.log('✅ Download started');
            
        } catch (error) {
            console.error('❌ Download failed:', error);
            setError(error.message);
            throw error;
        }
    }, [currentJobId, status]);
    
    /**
     * Reset export state
     * 
     * Call this to start a new export
     */
    const reset = useCallback(() => {
        console.log('🔄 Resetting export state');
        
        // Stop any ongoing polling
        if (currentJobId) {
            exportService.stopPolling(currentJobId);
        }
        
        // Reset all state
        setIsExporting(false);
        setCurrentJobId(null);
        setStatus('idle');
        setProgress(0);
        setEstimatedTime(null);
        setDownloadUrl(null);
        setError(null);
        setResult(null);
        
        console.log('✅ State reset');
    }, [currentJobId]);
    
    // ═══════════════════════════════════════════════════════
    // RETURN API
    // ═══════════════════════════════════════════════════════
    
    /**
     * Hook returns everything components need
     * 
     * Clean API - components don't need to know implementation
     */
    return {
        // Export state
        isExporting,
        status,
        progress,
        estimatedTime,
        downloadUrl,
        error,
        result,
        jobId: currentJobId,
        
        // Capabilities state
        capabilities,
        capabilitiesLoading,
        capabilitiesError,
        
        // Actions
        startExport,
        cancel,
        download,
        reset,
        reloadCapabilities,
        
        // Service access (for advanced usage)
        service: exportService
    };
}

export default useExport;
