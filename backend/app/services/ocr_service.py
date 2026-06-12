import os
import asyncio
from io import BytesIO
from typing import Optional
from app.core.config import settings
from app.core.logging import logger

try:
    import pytesseract
    from PIL import Image
    HAS_TESSERACT = True
    if settings.TESSERACT_CMD:
        pytesseract.pytesseract.tesseract_cmd = settings.TESSERACT_CMD
except ImportError:
    HAS_TESSERACT = False
    Image = None


class OCRService:
    SUPPORTED_LANGUAGES = {
        "eng": "English", "ara": "Arabic", "ben": "Bengali",
        "chi_sim": "Chinese (Simplified)", "deu": "German",
        "fra": "French", "hin": "Hindi", "ind": "Indonesian",
        "ita": "Italian", "jpn": "Japanese", "kor": "Korean",
        "msa": "Malay", "nld": "Dutch", "por": "Portuguese",
        "rus": "Russian", "spa": "Spanish", "tha": "Thai",
        "tur": "Turkish", "vie": "Vietnamese",
    }

    def __init__(self):
        self._available = None

    async def _check_available(self) -> bool:
        if self._available is not None:
            return self._available
        if not HAS_TESSERACT:
            self._available = False
            return False
        try:
            loop = asyncio.get_event_loop()
            version = await loop.run_in_executor(None, pytesseract.get_tesseract_version)
            self._available = True
            return True
        except Exception as e:
            logger.warning(f"Tesseract not available: {e}")
            self._available = False
            return False

    async def extract_text(
        self,
        image_data: bytes,
        languages: str = "eng+ind",
    ) -> dict:
        available = await self._check_available()
        if not available:
            return {"success": False, "text": "", "error": "Tesseract OCR is not installed. Install tesseract-ocr and pytesseract."}

        try:
            loop = asyncio.get_event_loop()
            result = await loop.run_in_executor(
                None, self._run_ocr, image_data, languages
            )
            return result
        except Exception as e:
            logger.error(f"OCR failed: {e}")
            return {"success": False, "text": "", "error": str(e)}

    def _run_ocr(self, image_data: bytes, languages: str) -> dict:
        image = Image.open(BytesIO(image_data))
        lang_list = languages.replace(" ", "").split(",")

        config = "--psm 3 --oem 3"
        data = pytesseract.image_to_data(image, lang="+".join(lang_list), config=config, output_type=pytesseract.Output.DICT)

        text_parts = []
        blocks = []
        current_block = None

        for i in range(len(data["text"])):
            text = data["text"][i].strip()
            if not text:
                continue
            block_num = data["block_num"][i]
            if current_block is None or block_num != current_block:
                if current_block is not None:
                    blocks.append({
                        "block_num": current_block,
                        "text": " ".join(text_parts[-len(blocks) - 1:] if blocks else text_parts),
                        "conf": data.get("conf", [0])[i],
                    })
                current_block = block_num
            text_parts.append(text)

        if text_parts:
            full_text = " ".join(text_parts)
        else:
            full_text = ""

        confidence_vals = [c for c in data.get("conf", []) if c > 0]
        avg_confidence = sum(confidence_vals) / len(confidence_vals) if confidence_vals else 0

        return {
            "success": True,
            "text": full_text,
            "confidence": round(avg_confidence, 2),
            "blocks": len(blocks),
            "words": len(text_parts),
            "languages": lang_list,
        }

    async def extract_text_from_pdf(self, pdf_data: bytes, languages: str = "eng") -> dict:
        available = await self._check_available()
        if not available:
            return {"success": False, "text": "", "error": "Tesseract not available"}

        try:
            import fitz
            loop = asyncio.get_event_loop()

            async def process_pdf():
                doc = fitz.open(stream=pdf_data, filetype="pdf")
                all_text = []
                total_pages = len(doc)

                for page_num in range(total_pages):
                    page = doc[page_num]
                    pix = page.get_pixmap(dpi=300)
                    img_data = pix.tobytes("png")
                    result = await loop.run_in_executor(
                        None, self._run_ocr, img_data, languages
                    )
                    if result["success"]:
                        all_text.append(f"--- Page {page_num + 1} ---\n{result['text']}")
                doc.close()

                return {
                    "success": True,
                    "text": "\n\n".join(all_text),
                    "pages": total_pages,
                }

            return await process_pdf()
        except ImportError:
            logger.warning("PyMuPDF not installed. PDF OCR requires: pip install pymupdf")
            return await self.extract_text(pdf_data, languages)
        except Exception as e:
            logger.error(f"PDF OCR failed: {e}")
            return {"success": False, "text": "", "error": str(e)}


ocr_service = OCRService()