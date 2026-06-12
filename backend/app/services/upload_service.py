import os
import uuid
import hashlib
import struct
import asyncio
from io import BytesIO
from typing import Optional
from fastapi import UploadFile, HTTPException, status
from app.core.config import settings
from app.core.logging import logger

try:
    from PIL import Image
    HAS_PIL = True
except ImportError:
    HAS_PIL = False
    Image = None

try:
    from pydub import AudioSegment
    HAS_PYDUB = True
except ImportError:
    HAS_PYDUB = False
    AudioSegment = None


FILE_SIGNATURES = {
    b'\xff\xd8\xff': 'image/jpeg',
    b'\x89PNG\r\n\x1a\n': 'image/png',
    b'GIF87a': 'image/gif',
    b'GIF89a': 'image/gif',
    b'RIFF': 'image/webp',
    b'%PDF': 'application/pdf',
    b'PK\x03\x04': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    b'{\rtf': 'text/rtf',
    b'\x1a\x45\xdf\xa3': 'video/webm',
    b'\x00\x00\x00 ftyp': 'video/mp4',
    b'ID3': 'audio/mpeg',
    b'\xff\xfb': 'audio/mpeg',
    b'OggS': 'audio/ogg',
}

EXTENSION_MAP = {
    "image/jpeg": ".jpg", "image/png": ".png", "image/gif": ".gif",
    "image/webp": ".webp", "application/pdf": ".pdf",
    "text/plain": ".txt", "text/csv": ".csv",
    "audio/mpeg": ".mp3", "audio/ogg": ".ogg", "audio/wav": ".wav",
    "audio/mp4": ".m4a", "audio/aac": ".aac",
    "video/mp4": ".mp4", "video/webm": ".webm",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/vnd.ms-excel": ".xls",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
}


class UploadService:
    ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
    ALLOWED_DOCUMENT_TYPES = {
        "application/pdf", "text/plain", "text/csv",
        "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }
    ALLOWED_AUDIO_TYPES = {"audio/mpeg", "audio/ogg", "audio/wav", "audio/mp4", "audio/aac", "audio/x-m4a"}
    ALLOWED_VIDEO_TYPES = {"video/mp4", "video/webm"}

    def __init__(self):
        self.upload_dir = settings.UPLOAD_DIR
        os.makedirs(self.upload_dir, exist_ok=True)

    async def upload_file(self, file: UploadFile, subfolder: str = "general") -> dict:
        content = await file.read()
        actual_mime = self._verify_signature(content)

        declared_mime = file.content_type
        if actual_mime and not self._is_mime_compatible(declared_mime, actual_mime):
            logger.warning(f"MIME mismatch: declared={declared_mime}, actual={actual_mime}")

        mime = actual_mime or declared_mime or "application/octet-stream"
        file_type = self._classify_file(mime)
        if file_type == "unknown":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"File type {mime} is not allowed",
            )

        max_sizes = {
            "image": settings.MAX_IMAGE_SIZE,
            "audio": settings.MAX_AUDIO_SIZE,
            "document": settings.MAX_DOCUMENT_SIZE,
            "video": settings.MAX_UPLOAD_SIZE,
        }
        size_limit = max_sizes.get(file_type, settings.MAX_UPLOAD_SIZE)
        if len(content) > size_limit:
            limit_mb = size_limit / 1024 / 1024
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File too large. Max size for {file_type}: {limit_mb:.1f}MB",
            )

        safe_result = await self._check_safety(content, file.filename or "unknown")
        if not safe_result["safe"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=safe_result.get("reason", "File rejected by security check"),
            )

        ext = self._get_extension(file.filename, mime)
        unique_name = f"{uuid.uuid4().hex}{ext}"
        subfolder_path = os.path.join(self.upload_dir, subfolder)
        os.makedirs(subfolder_path, exist_ok=True)
        file_path = os.path.join(subfolder_path, unique_name)

        content_sha256 = hashlib.sha256(content).hexdigest()

        processed_content, thumb_path, meta = await self._process_media(
            content, mime, file_type, subfolder, unique_name
        )

        final_path = file_path
        if processed_content is not None:
            final_content = processed_content
        else:
            final_content = content

        await _write_file(final_path, final_content)

        result = {
            "file_name": unique_name,
            "original_name": file.filename,
            "file_path": f"/uploads/{subfolder}/{unique_name}",
            "file_url": f"/uploads/{subfolder}/{unique_name}",
            "file_type": file_type,
            "mime_type": mime,
            "file_size": len(final_content),
            "sha256_hash": content_sha256,
        }
        if thumb_path:
            result["thumbnail_url"] = thumb_path
        result.update(meta)
        return result

    def _verify_signature(self, content: bytes) -> Optional[str]:
        for sig, mime in FILE_SIGNATURES.items():
            if content[:len(sig)] == sig:
                return mime
        if len(content) >= 4:
            header = struct.unpack('>I', content[:4])[0]
            if 0x00010000 <= header <= 0x0001FFFF and content[4:8] == b'ftyp':
                return 'video/mp4'
        return None

    def _is_mime_compatible(self, declared: Optional[str], actual: str) -> bool:
        if not declared:
            return True
        declared_base = declared.split('/')[0]
        actual_base = actual.split('/')[0]
        if declared_base == actual_base:
            return True
        return False

    async def _check_safety(self, content: bytes, filename: str) -> dict:
        dangerous_extensions = {'.exe', '.bat', '.cmd', '.com', '.msi', '.scr', '.pif', '.ps1', '.vbs', '.js', '.jar', '.dll', '.so', '.dylib'}
        ext = os.path.splitext(filename)[1].lower()
        if ext in dangerous_extensions:
            return {"safe": False, "reason": f"Extension .{ext} is not allowed"}
        suspicious_patterns = [b'<?php', b'<script', b'#!/bin', b'#!/usr/bin']
        for pattern in suspicious_patterns:
            if pattern in content[:1024]:
                return {"safe": False, "reason": "File contains potentially malicious content"}
        max_allowed = 100 * 1024 * 1024
        if len(content) > max_allowed:
            return {"safe": False, "reason": f"File exceeds maximum allowed size of {max_allowed / 1024 / 1024:.0f}MB"}
        return {"safe": True}

    async def _process_media(self, content: bytes, mime: str, file_type: str, subfolder: str, filename: str) -> tuple:
        processed = None
        thumb_path = None
        meta = {}

        if file_type == "image" and mime in self.ALLOWED_IMAGE_TYPES:
            processed, meta = await self._compress_image(content)
            thumb_path = await self._create_thumbnail(content, subfolder, filename)

        elif file_type == "audio" and HAS_PYDUB:
            processed, meta = await self._compress_audio(content, mime)
            if meta and "duration" in meta:
                meta["duration"] = int(meta["duration"])

        return processed, thumb_path, meta

    async def _compress_image(self, content: bytes) -> tuple:
        if not HAS_PIL:
            return None, {}
        try:
            loop = asyncio.get_event_loop()
            def process():
                img = Image.open(BytesIO(content))
                orig_w, orig_h = img.size
                meta = {"width": orig_w, "height": orig_h}

                img_format = img.format or "JPEG"
                if img_format == "PNG":
                    if img.mode in ('RGBA', 'LA', 'P'):
                        img = img.convert('RGBA')
                    else:
                        img = img.convert('RGB')
                max_dim = 1920
                if orig_w > max_dim or orig_h > max_dim:
                    ratio = min(max_dim / orig_w, max_dim / orig_h)
                    new_w = int(orig_w * ratio)
                    new_h = int(orig_h * ratio)
                    img = img.resize((new_w, new_h), Image.LANCZOS)
                    meta.update({"compressed_width": new_w, "compressed_height": new_h})

                buf = BytesIO()
                save_format = "JPEG" if img_format in ("JPEG", "WEBP") else "PNG"
                if save_format == "JPEG":
                    img.save(buf, format="JPEG", quality=85, optimize=True)
                else:
                    img.save(buf, format="PNG", optimize=True)
                result = buf.getvalue()
                if len(result) < len(content):
                    return result, meta
                return content, meta

            return await loop.run_in_executor(None, process)
        except Exception as e:
            logger.warning(f"Image compression failed: {e}")
            return None, {}

    async def _create_thumbnail(self, content: bytes, subfolder: str, filename: str) -> Optional[str]:
        if not HAS_PIL:
            return None
        try:
            loop = asyncio.get_event_loop()
            def create():
                img = Image.open(BytesIO(content))
                img.thumbnail((200, 200), Image.LANCZOS)
                thumb_dir = os.path.join(self.upload_dir, subfolder, "thumbs")
                os.makedirs(thumb_dir, exist_ok=True)
                thumb_name = f"thumb_{filename}"
                thumb_path = os.path.join(thumb_dir, thumb_name)
                save_format = "JPEG" if img.mode == "RGB" else "PNG"
                ext = ".jpg" if save_format == "JPEG" else ".png"
                thumb_path = thumb_path.rsplit('.', 1)[0] + ext
                img.save(thumb_path, format=save_format, quality=70)
                return f"/uploads/{subfolder}/thumbs/{os.path.basename(thumb_path)}"
            return await loop.run_in_executor(None, create)
        except Exception as e:
            logger.warning(f"Thumbnail creation failed: {e}")
            return None

    async def _compress_audio(self, content: bytes, mime: str) -> tuple:
        if not HAS_PYDUB:
            return None, {}
        try:
            loop = asyncio.get_event_loop()
            def process():
                buf = BytesIO(content)
                seg = AudioSegment.from_file(buf, format=self._audio_format(mime))
                duration_ms = len(seg)
                meta = {"duration": duration_ms / 1000.0}

                if seg.frame_rate > 44100:
                    seg = seg.set_frame_rate(44100)
                    meta["compressed"] = True
                if seg.channels > 2:
                    seg = seg.set_channels(2)
                    meta["channels_reduced"] = True

                if seg.frame_rate <= 44100:
                    return content, meta

                out_buf = BytesIO()
                seg.export(out_buf, format="mp3", bitrate="128k")
                result = out_buf.getvalue()
                if len(result) < len(content):
                    return result, meta
                return content, meta
            return await loop.run_in_executor(None, process)
        except Exception as e:
            logger.warning(f"Audio compression failed: {e}")
            return None, {}

    def _audio_format(self, mime: str) -> str:
        return {
            "audio/mpeg": "mp3", "audio/ogg": "ogg", "audio/wav": "wav",
            "audio/mp4": "mp4", "audio/aac": "aac", "audio/x-m4a": "mp4",
        }.get(mime, "mp3")

    def _classify_file(self, mime_type: Optional[str]) -> str:
        if mime_type in self.ALLOWED_IMAGE_TYPES:
            return "image"
        elif mime_type in self.ALLOWED_DOCUMENT_TYPES:
            return "document"
        elif mime_type in self.ALLOWED_AUDIO_TYPES:
            return "audio"
        elif mime_type in self.ALLOWED_VIDEO_TYPES:
            return "video"
        return "unknown"

    def _get_extension(self, filename: Optional[str], mime_type: str) -> str:
        if filename and "." in filename:
            return os.path.splitext(filename)[1].lower()
        return EXTENSION_MAP.get(mime_type, ".bin")

    async def delete_file(self, file_path: str) -> bool:
        full_path = os.path.join(self.upload_dir, file_path.lstrip("/"))
        if os.path.exists(full_path):
            os.remove(full_path)
            thumb = full_path.replace("/uploads/", "/uploads/thumbs/thumb_")
            if os.path.exists(thumb):
                os.remove(thumb)
            return True
        return False


try:
    import aiofiles
    async def _write_file(path: str, content: bytes):
        async with aiofiles.open(path, "wb") as f:
            await f.write(content)
except ImportError:
    aiofiles = None
    async def _write_file(path: str, content: bytes):
        import asyncio
        loop = asyncio.get_event_loop()
        def sync_write():
            with open(path, "wb") as f:
                f.write(content)
        await loop.run_in_executor(None, sync_write)