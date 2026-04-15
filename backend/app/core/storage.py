"""
Centralized storage configuration for Holoforge.

SINGLE SOURCE OF TRUTH for all file paths.
All files MUST be stored under /app/storage/ with subdirectories:
- videos/ for generated videos
- exports/ for exported files (GIF, MP4, WebM)
- uploads/ for uploaded 3D models

NEVER create duplicate folders outside this hierarchy.
All path references must import from this module, never hardcode.
"""
from pathlib import Path
import logging

logger = logging.getLogger(__name__)

# SINGLE SOURCE OF TRUTH - Docker volume mount point
STORAGE_ROOT = Path("/app/storage")
VIDEO_DIR = STORAGE_ROOT / "videos"
EXPORT_DIR = STORAGE_ROOT / "exports"
UPLOAD_DIR = STORAGE_ROOT / "uploads"

def ensure_storage():
    """
    Create storage directories if they don't exist.
    Must be called on application startup.
    """
    VIDEO_DIR.mkdir(parents=True, exist_ok=True)
    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    logger.info(f"[STORAGE] Storage root: {STORAGE_ROOT}")
    logger.info(f"[STORAGE] Video directory: {VIDEO_DIR}")
    logger.info(f"[STORAGE] Export directory: {EXPORT_DIR}")
    logger.info(f"[STORAGE] Upload directory: {UPLOAD_DIR}")
    logger.info(f"[STORAGE] Video directory exists: {VIDEO_DIR.exists()}")
    logger.info(f"[STORAGE] Export directory exists: {EXPORT_DIR.exists()}")
    logger.info(f"[STORAGE] Upload directory exists: {UPLOAD_DIR.exists()}")

def get_video_path(filename: str) -> Path:
    """
    Get absolute path for a video file.
    
    Args:
        filename: Name of the video file
        
    Returns:
        Path object pointing to /app/storage/videos/filename
    """
    path = VIDEO_DIR / filename
    logger.debug(f"[STORAGE] Resolved video path: {path}")
    return path

def get_export_path(filename: str) -> Path:
    """
    Get absolute path for an export file.
    
    Args:
        filename: Name of the export file
        
    Returns:
        Path object pointing to /app/storage/exports/filename
    """
    path = EXPORT_DIR / filename
    logger.debug(f"[STORAGE] Resolved export path: {path}")
    return path

def get_upload_path(filename: str) -> Path:
    """
    Get absolute path for an uploaded file.
    
    Args:
        filename: Name of the uploaded file
        
    Returns:
        Path object pointing to /app/storage/uploads/filename
    """
    path = UPLOAD_DIR / filename
    logger.debug(f"[STORAGE] Resolved upload path: {path}")
    return path

def list_videos() -> list[str]:
    """
    List all video files in the video directory.
    
    Returns:
        List of filenames
    """
    try:
        files = [f.name for f in VIDEO_DIR.iterdir() if f.is_file()]
        logger.debug(f"[STORAGE] Found {len(files)} video files")
        return files
    except Exception as e:
        logger.error(f"[STORAGE] Failed to list videos: {e}")
        return []

def validate_video_path(path: Path) -> bool:
    """
    Validate that a video path exists and is not empty.
    
    Args:
        path: Path to validate
        
    Returns:
        True if valid, False otherwise
    """
    if not path.exists():
        logger.error(f"[STORAGE] Validation failed: path does not exist: {path}")
        return False
    if path.stat().st_size == 0:
        logger.error(f"[STORAGE] Validation failed: file is empty: {path}")
        return False
    return True

def validate_path_exists(path: Path) -> bool:
    """
    Generic validation that a path exists (file or directory).
    Logs error if missing.
    """
    if not path.exists():
        logger.error(f"[STORAGE] Path does not exist: {path}")
        return False
    return True

# Runtime verification - ensure we're using the correct path
def verify_storage_config():
    """
    Verify storage configuration at runtime.
    Raises AssertionError if configuration is invalid.
    """
    # Ensure we're using the correct Docker volume path
    assert str(STORAGE_ROOT).startswith("/app"), f"Invalid storage path: {STORAGE_ROOT}. Must be under /app"
    assert STORAGE_ROOT != Path("/app/backend"), "Legacy path detected. Must use /app/storage"
    
    # Log verification
    logger.info(f"[STORAGE] Verified storage configuration:")
    logger.info(f"[STORAGE]   STORAGE_ROOT = {STORAGE_ROOT}")
    logger.info(f"[STORAGE]   VIDEO_DIR = {VIDEO_DIR}")
    logger.info(f"[STORAGE]   EXPORT_DIR = {EXPORT_DIR}")
    logger.info(f"[STORAGE]   UPLOAD_DIR = {UPLOAD_DIR}")
    
    return True