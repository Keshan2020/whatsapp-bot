from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, status, Form
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.upload_service import UploadService
from app.services.ocr_service import ocr_service
from app.services.transcription_service import transcription_service
from app.services.vision_service import vision_service
from app.models.user import User

router = APIRouter(prefix="/uploads", tags=["Uploads"])


@router.post("/")
async def upload_file(
    file: UploadFile = File(...),
    subfolder: str = Form("general"),
    current_user: User = Depends(get_current_user),
):
    service = UploadService()
    result = await service.upload_file(file, subfolder)
    return {"success": True, "data": result}


@router.post("/image")
async def upload_image(
    file: UploadFile = File(...),
    run_ocr: bool = Form(False),
    run_vision: bool = Form(False),
    ocr_language: str = Form("eng+ind"),
    vision_prompt: str = Form("Describe this image in detail."),
    current_user: User = Depends(get_current_user),
):
    service = UploadService()
    if file.content_type not in service.ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only image files are allowed")
    result = await service.upload_file(file, "images")
    enhanced = {"upload": result}

    if run_ocr:
        content = await file.read()
        ocr_result = await ocr_service.extract_text(content, ocr_language)
        enhanced["ocr"] = ocr_result

    if run_vision:
        content = await file.read()
        vision_result = await vision_service.analyze_image(content, vision_prompt)
        enhanced["vision"] = vision_result

    return {"success": True, "data": enhanced}


@router.post("/document")
async def upload_document(
    file: UploadFile = File(...),
    run_ocr: bool = Form(False),
    ocr_language: str = Form("eng+ind"),
    current_user: User = Depends(get_current_user),
):
    service = UploadService()
    if file.content_type not in service.ALLOWED_DOCUMENT_TYPES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only document files are allowed")
    result = await service.upload_file(file, "documents")
    enhanced = {"upload": result}

    if run_ocr and file.content_type == "application/pdf":
        content = await file.read()
        ocr_result = await ocr_service.extract_text_from_pdf(content, ocr_language)
        enhanced["ocr"] = ocr_result

    return {"success": True, "data": enhanced}


@router.post("/audio")
async def upload_audio(
    file: UploadFile = File(...),
    transcribe: bool = Form(False),
    language: Optional[str] = Form(None),
    translate: bool = Form(False),
    current_user: User = Depends(get_current_user),
):
    service = UploadService()
    if file.content_type not in service.ALLOWED_AUDIO_TYPES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only audio files are allowed")
    result = await service.upload_file(file, "audio")
    enhanced = {"upload": result}

    if transcribe or translate:
        content = await file.read()
        if translate:
            transcription = await transcription_service.translate(content, language)
        else:
            transcription = await transcription_service.transcribe(content, language)
        enhanced["transcription"] = transcription

    return {"success": True, "data": enhanced}


@router.post("/ocr")
async def ocr_image(
    file: UploadFile = File(...),
    language: str = Form("eng+ind"),
    current_user: User = Depends(get_current_user),
):
    content = await file.read()
    result = await ocr_service.extract_text(content, language)
    return {"success": result["success"], "data": result}


@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
    language: Optional[str] = Form(None),
    task: str = Form("transcribe"),
    current_user: User = Depends(get_current_user),
):
    content = await file.read()
    if task == "translate":
        result = await transcription_service.translate(content, language)
    else:
        result = await transcription_service.transcribe(content, language)
    return {"success": result["success"], "data": result}


@router.post("/vision")
async def analyze_image(
    file: UploadFile = File(...),
    prompt: str = Form("Describe this image in detail."),
    current_user: User = Depends(get_current_user),
):
    if file.content_type not in UploadService.ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only image files are allowed")
    content = await file.read()
    result = await vision_service.analyze_image(content, prompt)
    return {"success": result["success"], "data": result}


@router.post("/chat-media")
async def upload_chat_media(
    file: UploadFile = File(...),
    conversation_id: int = Form(...),
    run_ocr: bool = Form(False),
    run_transcription: bool = Form(False),
    run_vision: bool = Form(False),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = UploadService()
    result = await service.upload_file(file, "chat-media")
    enhanced = {"upload": result}

    content = await file.read()

    if run_ocr and file.content_type in service.ALLOWED_IMAGE_TYPES:
        ocr_res = await ocr_service.extract_text(content)
        enhanced["ocr"] = ocr_res

    if run_vision and file.content_type in service.ALLOWED_IMAGE_TYPES:
        vision_res = await vision_service.describe_image(content)
        enhanced["vision"] = vision_res

    if run_transcription and file.content_type in service.ALLOWED_AUDIO_TYPES:
        trans_res = await transcription_service.transcribe(content)
        enhanced["transcription"] = trans_res

    from app.models.conversation import Message, MessageDirection, MessageType
    from app.services.ws_manager import manager, EventTypes

    mt_key = result["file_type"].upper()
    msg_type = MessageType[mt_key] if mt_key in MessageType.__members__ else MessageType.DOCUMENT
    msg = Message(
        conversation_id=conversation_id,
        direction=MessageDirection.OUTBOUND,
        message_type=msg_type,
        content=result.get("original_name", ""),
        media_url=result["file_url"],
        media_mime_type=result["mime_type"],
        is_from_bot=True,
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)

    await manager.broadcast({
        "type": EventTypes.NEW_MESSAGE,
        "message": {
            "id": msg.id,
            "conversation_id": msg.conversation_id,
            "direction": msg.direction.value,
            "message_type": msg.message_type.value,
            "content": msg.content,
            "media_url": msg.media_url,
            "is_read": msg.is_read,
            "created_at": msg.created_at.isoformat() if msg.created_at else None,
        },
    })

    return {"success": True, "data": enhanced}


@router.get("/{file_id}")
async def get_upload(file_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    from app.models.file_upload import FileUpload
    from sqlalchemy import select
    result = await db.execute(select(FileUpload).where(FileUpload.id == file_id))
    upload = result.scalar_one_or_none()
    if not upload:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
    return upload


@router.delete("/{file_id}")
async def delete_upload(file_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    from app.models.file_upload import FileUpload
    from sqlalchemy import select
    result = await db.execute(select(FileUpload).where(FileUpload.id == file_id))
    upload = result.scalar_one_or_none()
    if not upload:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")
    service = UploadService()
    await service.delete_file(upload.file_path)
    await db.delete(upload)
    await db.commit()
    return {"message": "File deleted"}