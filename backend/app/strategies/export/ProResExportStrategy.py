"""
ProResExportStrategy - Apple ProRes 4444 with alpha channel

Professional format for NLE editing (Premiere Pro, Final Cut Pro, After Effects).
Real alpha channel, visually lossless, large file size.

Characteristics:
- ProRes 4444 profile (with alpha)
- 10-bit YUV with Alpha (yuva444p10le)
- QuickTime .mov container
- High quality, large file size (approx 300-800 MB for 15s 1080p)
- Requires source with alpha (green screen recording)
"""

import subprocess
import os
import time
import sys
from pathlib import Path

# Add parent directories to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '../../..'))

from app.core.export.ExportStrategy import (
    ExportStrategy,
    ExportFormat,
    ExportQuality,
    ExportOptions,
    ExportResult
)


class ProResExportStrategy(ExportStrategy):
    """
    Apple ProRes 4444 export strategy
    
    Why ProRes 4444?
    - Industry standard for professional video editing
    - Real alpha channel (unlike H.264)
    - Visually lossless quality
    - Supported by all major NLEs
    
    Compatibility:
    - macOS: ✅ Native QuickTime playback
    - Windows: ✅ VLC, QuickTime Player 7
    - Linux: ✅ VLC, FFmpeg-based players
    - Premiere Pro: ✅ Perfect
    - Final Cut Pro: ✅ Perfect
    - After Effects: ✅ Perfect
    - DaVinci Resolve: ✅ Perfect
    """
    
    def __init__(self, ffmpeg_path: str = "ffmpeg"):
        super().__init__()
        
        self.name = "ProRes 4444 Exporter"
        self.format = ExportFormat.MOV_PRORES
        self.supported_qualities = [
            ExportQuality.MEDIUM,
            ExportQuality.HIGH,
        ]
        self.max_resolution = (3840, 2160)  # 4K with alpha
        self.supports_alpha = True  # 🎯 Real alpha channel
        
        self.ffmpeg_path = ffmpeg_path
        self.verify_ffmpeg()
    
    def verify_ffmpeg(self):
        """Verify FFmpeg is installed and has ProRes codec"""
        try:
            result = subprocess.run(
                [self.ffmpeg_path, "-version"],
                capture_output=True,
                text=True,
                timeout=5
            )
            
            if result.returncode != 0:
                raise RuntimeError("FFmpeg not found or not working")
            
            # Check for ProRes codec
            codecs_result = subprocess.run(
                [self.ffmpeg_path, "-codecs"],
                capture_output=True,
                text=True,
                timeout=5
            )
            
            if "prores" not in codecs_result.stdout.lower():
                print("⚠️  Warning: ProRes codec may not be available")
            
            print(f"✅ FFmpeg verified for ProRes export")
            
        except FileNotFoundError:
            raise RuntimeError(
                f"FFmpeg not found at '{self.ffmpeg_path}'. "
                "Install FFmpeg or provide correct path."
            )
    
    def _build_prores_command(self, source_path, output_path, settings):
        """
        Build FFmpeg command for ProRes 4444 encoding
        
        Quality presets:
        - MEDIUM: bits_per_mb = 4000 (standard ProRes 4444)
        - HIGH: bits_per_mb = 8000 (ProRes 4444 XQ)
        """
        source_path = str(source_path)
        output_path = str(output_path)
        
        return [
            str(self.ffmpeg_path),
            "-y",
            
            # Input
            "-i", source_path,
            
            # ProRes 4444 encoding
            "-c:v", "prores_ks",
            "-profile:v", "4444",        # string "4444" not integer 4
            
            # ✅ DAVINCI FIX: correct pixel format + colorspace metadata
            "-pix_fmt", "yuva444p10le", # 10-bit YUV + Alpha
            "-alpha_bits", "16",         # declares alpha in the QuickTime header
            
            "-color_primaries", "bt709",
            "-color_trc", "bt709",
            "-colorspace", "bt709",
            
            # ✅ DAVINCI FIX: Apple vendor tag (required for DaVinci on Windows)
            "-vendor", "apl0",
            
            # Quality (bits per macroblock)
            "-bits_per_mb", str(settings.get("bits_per_mb", 8000)),
            
            # ✅ Force even dimensions (prevents corrupt output from odd height 705)
            "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",
            
            # ✅ DAVINCI FIX: correct QuickTime atom ordering
            "-movflags", "+faststart",
            
            # No audio
            "-an",
            
            # Strip metadata
            "-map_metadata", "-1",
            
            str(output_path)
        ]
    
    async def export(
        self,
        source_path: str,
        output_path: str,
        options: ExportOptions
    ) -> ExportResult:
        """
        Export to ProRes 4444 using FFmpeg
        
        Quality settings:
        - MEDIUM: Standard ProRes 4444 (bits_per_mb = 4000)
        - HIGH: ProRes 4444 XQ (bits_per_mb = 8000)
        """
        start_time = time.time()
        
        # ✅ BUG-003 GUARD — ensure paths are str, not PosixPath
        source_path = str(source_path)
        output_path = str(output_path)
        
        print(f"🎬 Starting ProRes 4444 export")
        print(f"   Source: {source_path}")
        print(f"   Output: {output_path}")
        print(f"   Quality: {options.quality.value}")
        print(f"   Resolution: {options.resolution}")
        print(f"   FPS: {options.fps}")
        print(f"   Duration: {options.duration}s")
        
        # Quality presets
        quality_settings = {
            ExportQuality.MEDIUM: {"bits_per_mb": 4000, "label": "ProRes 4444"},
            ExportQuality.HIGH:   {"bits_per_mb": 8000, "label": "ProRes 4444 XQ"},
        }
        
        if options.quality not in quality_settings:
            raise ValueError(
                f"Unsupported quality '{options.quality.value}' for ProRes. "
                f"Supported: {[q.value for q in quality_settings.keys()]}"
            )
        
        settings = quality_settings[options.quality]
        
        # Build FFmpeg command
        cmd = self._build_prores_command(source_path, output_path, settings)
        
        print(f"   FFmpeg command: {' '.join(cmd)}")
        
        try:
            # Run FFmpeg
            process = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                bufsize=1,
                universal_newlines=True
            )
            
            # Capture output for debugging
            stdout_lines = []
            stderr_lines = []
            
            # Read output in real-time (non-blocking)
            while True:
                stdout_line = process.stdout.readline()
                stderr_line = process.stderr.readline()
                
                if stdout_line:
                    stdout_lines.append(stdout_line)
                    # Print progress (optional)
                    if "frame=" in stdout_line:
                        print(f"   {stdout_line.strip()}")
                
                if stderr_line:
                    stderr_lines.append(stderr_line)
                    # Print warnings/errors
                    if "error" in stderr_line.lower():
                        print(f"   ⚠️ {stderr_line.strip()}")
                
                # Check if process has finished
                if process.poll() is not None:
                    # Read any remaining output
                    remaining_stdout, remaining_stderr = process.communicate()
                    if remaining_stdout:
                        stdout_lines.append(remaining_stdout)
                    if remaining_stderr:
                        stderr_lines.append(remaining_stderr)
                    break
            
            # Check result
            if process.returncode != 0:
                error_msg = f"FFmpeg failed with return code {process.returncode}"
                if stderr_lines:
                    error_msg += f"\nLast error: {stderr_lines[-1]}"
                
                print(f"❌ {error_msg}")
                return ExportResult(
                    success=False,
                    output_path=output_path,
                    file_size_mb=0.0,
                    export_time_seconds=time.time() - start_time,
                    format=self.format,
                    resolution=options.resolution,
                    metadata={
                        "quality": options.quality.value,
                        "bits_per_mb": settings["bits_per_mb"],
                        "ffmpeg_return_code": process.returncode,
                        "error": error_msg
                    },
                    error=error_msg
                )
            
            # Success
            export_time = time.time() - start_time
            
            # Calculate file size
            file_size_mb = 0.0
            if os.path.exists(output_path):
                file_size_mb = os.path.getsize(output_path) / (1024 * 1024)
            
            print(f"✅ ProRes export successful!")
            print(f"   File size: {file_size_mb:.2f} MB")
            print(f"   Export time: {export_time:.2f}s")
            
            return ExportResult(
                success=True,
                output_path=output_path,
                file_size_mb=file_size_mb,
                export_time_seconds=export_time,
                format=self.format,
                resolution=options.resolution,
                metadata={
                    "quality": options.quality.value,
                    "bits_per_mb": settings["bits_per_mb"],
                    "label": settings["label"],
                    "codec": "prores_ks",
                    "profile": "4444",
                    "pixel_format": "yuva444p10le",
                    "vendor": "apl0"
                }
            )
            
        except Exception as e:
            error_msg = f"ProRes export failed: {str(e)}"
            print(f"❌ {error_msg}")
            
            return ExportResult(
                success=False,
                output_path=output_path,
                file_size_mb=0.0,
                export_time_seconds=time.time() - start_time,
                format=self.format,
                resolution=options.resolution,
                metadata={
                    "quality": options.quality.value,
                    "error": str(e)
                },
                error=error_msg
            )