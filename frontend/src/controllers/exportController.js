import { uploadRecordedVideo } from '../services/uploadService';

export function createExportController({
  setIsRecording,
  setRecordingProgress,
  setCapturedVideoUrl,
  setShowExportPanel,
  mediaRecorderRef,
  progressIntervalRef,
}) {
  const stopProgressTimer = () => {
    if (progressIntervalRef?.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  };

  const finalizeRecordingState = () => {
    setIsRecording(false);
    setRecordingProgress(0);
  };

  const fallbackDownloadWebm = (blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hologram.webm';
    a.click();
  };

  return {
    startRecording(rendererCanvas, renderer, {
        quality = 'standard',   // 'preview' | 'standard' | 'hd' | '4k'
        greenScreen = false,
    } = {}) {
      // Use explicit canvas if provided, otherwise fallback to querySelector (backward compatibility)
      const canvas = rendererCanvas || document.querySelector('canvas');
      if (!canvas) {
        alert('No canvas found');
        return;
      }

      // Verify this is actually a canvas with content
      if (canvas.width === 0 || canvas.height === 0) {
        alert('Canvas has no dimensions. Is the 3D scene loaded?');
        return;
      }

      // RESOLUTION CONTROL FOR 4K READINESS
      const resolutions = {
          preview:  { width: 854,  height: 480  },   // fast preview
          standard: { width: 1280, height: 720  },   // web standard
          hd:       { width: 1920, height: 1080 },   // 1080p
          '4k':     { width: 3840, height: 2160 },   // future — GPU intensive
      };
      
      const { width, height } = resolutions[quality] || resolutions.standard;
      
      // Store original size
      const originalWidth  = canvas.width;
      const originalHeight = canvas.height;
      
      // Resize renderer for recording (if renderer provided)
      if (renderer && typeof renderer.setSize === 'function') {
          renderer.setSize(width, height);
          console.log(`[Recording] Renderer resized to ${width}x${height} for ${quality} recording`);
      } else {
          console.log(`[Recording] Recording at target resolution ${width}x${height} (renderer not provided, using canvas size)`);
      }
      
      console.log('[Recording] Canvas size:', canvas.width, 'x', canvas.height);
      console.log('[Recording] Target resolution:', width, 'x', height);

      // ✅ Green screen mode: set CSS background to chroma key green
      // This makes the canvas background green so chroma key works in Premiere/AE
      // Standard chroma key green: #00B140 (slightly darker = cleaner key in editors)
      if (greenScreen) {
        canvas.style.backgroundColor = '#00B140';
        canvas.style.background = '#00B140';
        console.log('[Recording] GREEN SCREEN mode enabled — background set to #00B140');
        console.log('[Recording] In Premiere Pro: use Ultra Key effect to remove green');
        console.log('[Recording] In After Effects: use Keylight 1.2 to remove green');
      } else {
        canvas.style.backgroundColor = 'transparent';
      }

      // ============================================================
      // PRODUCTION-GRADE MEDIARECORDER — BUG-002 FIX
      // ============================================================

      // Step 1: Detect best codec BEFORE creating MediaRecorder
      const detectBestCodec = () => {
        const codecs = [
          'video/webm;codecs=vp9',
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm',
        ];
        const supported = codecs.find(c => MediaRecorder.isTypeSupported(c));
        console.log('[Recording] Selected codec:', supported || 'video/webm (fallback)');
        return supported || 'video/webm';
      };

      const stream = canvas.captureStream(30);
      const selectedMimeType = detectBestCodec();
      const chunks = [];
      let recorder;

      try {
        recorder = new MediaRecorder(stream, {
          mimeType: selectedMimeType,
          videoBitsPerSecond: 8_000_000,  // 8 Mbps — high quality source for export
        });
      } catch (err) {
        console.warn('[Recording] Codec rejected, using fallback:', err.message);
        recorder = new MediaRecorder(stream);
      }

      const actualMimeType = recorder.mimeType;
      console.log('[Recording] Actual codec in use:', actualMimeType);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      // ✅ CRITICAL: Download ONLY here — NEVER in stopRecording()
      // onstop fires AFTER all data is flushed (EBML footer complete)
      recorder.onstop = async () => {
        console.log('[Recording] Stopped. Chunks:', chunks.length);

        if (chunks.length === 0) {
          console.error('[Recording] No data recorded!');
          finalizeRecordingState();
          stopProgressTimer();
          return;
        }

        const blob = new Blob(chunks, { type: actualMimeType });
        console.log('[Recording] Blob size:', blob.size, 'bytes, type:', blob.type);

        try {
          const { videoUrl } = await uploadRecordedVideo(blob);
          setCapturedVideoUrl(videoUrl);
          setShowExportPanel(true);
        } catch {
          fallbackDownloadWebm(blob);
        } finally {
          // Restore original renderer size after recording
          if (renderer && typeof renderer.setSize === 'function') {
              renderer.setSize(originalWidth, originalHeight);
              renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
              console.log(`[Recording] Renderer restored to ${originalWidth}x${originalHeight}`);
          }
          finalizeRecordingState();
          stopProgressTimer();
        }
      };

      recorder.onerror = (e) => {
        console.error('[Recording] Error:', e.error);
      };

      // timeslice=1000ms: emit a chunk every second.
      // Each chunk starts with a keyframe (I-frame).
      // FFmpeg can decode every chunk independently.
      // This is mandatory for any VP9/VP8 recording that will be transcoded.
      recorder.start(1000);
      console.log('[Recording] Started with timeslice=1000ms (keyframe every 1s)');

      mediaRecorderRef.current = recorder;
      setIsRecording(true);

      const start = Date.now();
      progressIntervalRef.current = setInterval(() => {
        const p = ((Date.now() - start) / 15000) * 100;
        setRecordingProgress(Math.min(p, 100));
        if (p >= 100) recorder.stop();
      }, 100);
    },

    stopRecording() {
      mediaRecorderRef.current?.stop();
      stopProgressTimer();
    },
  };
}

