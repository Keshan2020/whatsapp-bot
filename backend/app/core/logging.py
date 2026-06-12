import logging
import sys
import os
from datetime import datetime, timezone


class CustomFormatter(logging.Formatter):
    def format(self, record):
        record.asctime = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        return super().format(record)


def setup_logging() -> None:
    logger = logging.getLogger("whatsapp_bot")
    logger.setLevel(logging.DEBUG)

    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(logging.DEBUG)
    console_format = CustomFormatter("%(asctime)s - %(name)s - %(levelname)s - %(message)s")
    console_handler.setFormatter(console_format)
    logger.addHandler(console_handler)

    try:
        os.makedirs("logs", exist_ok=True)
        file_handler = logging.FileHandler("logs/app.log")
        file_handler.setLevel(logging.INFO)
        file_format = CustomFormatter("%(asctime)s - %(name)s - %(levelname)s - %(message)s")
        file_handler.setFormatter(file_format)
        logger.addHandler(file_handler)
    except Exception:
        pass

    logger.info("Logging system initialized")


logger = logging.getLogger("whatsapp_bot")
