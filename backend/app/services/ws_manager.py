import json
import time
from typing import Optional
from fastapi import WebSocket, WebSocketDisconnect
from collections import defaultdict
from app.core.logging import logger


class ConnectionManager:
    def __init__(self):
        self._user_connections: dict[int, list[WebSocket]] = defaultdict(list)
        self._conversation_rooms: dict[int, set[int]] = defaultdict(set)
        self._user_presence: dict[int, dict] = {}
        self._user_heartbeats: dict[int, float] = {}
        self._connection_user_map: dict[int, int] = {}

    async def connect(self, ws: WebSocket, user_id: int):
        await ws.accept()
        self._user_connections[user_id].append(ws)
        self._connection_user_map[id(ws)] = user_id
        was_offline = user_id not in self._user_presence
        self._user_presence[user_id] = {
            "user_id": user_id,
            "status": "online",
            "last_seen": time.time(),
            "connected_at": time.time(),
        }
        self._user_heartbeats[user_id] = time.time()
        logger.info(f"WS connect: user={user_id}, total={self._count_connections()}")

        if was_offline:
            await self.broadcast_presence(user_id, "online")

    async def disconnect(self, ws: WebSocket):
        user_id = self._connection_user_map.pop(id(ws), None)
        if user_id is None:
            return
        conns = self._user_connections.get(user_id, [])
        if ws in conns:
            conns.remove(ws)
        if not conns:
            self._user_presence[user_id]["status"] = "offline"
            self._user_presence[user_id]["last_seen"] = time.time()
            if user_id in self._user_heartbeats:
                del self._user_heartbeats[user_id]
            await self.broadcast_presence(user_id, "offline")
        logger.info(f"WS disconnect: user={user_id}, remaining={len(conns)}")

    async def send_personal(self, user_id: int, event: dict):
        dead = []
        for ws in self._user_connections.get(user_id, []):
            try:
                await ws.send_json(event)
            except Exception:
                dead.append(ws)
        for ws in dead:
            await self.disconnect(ws)

    async def broadcast(self, event: dict):
        dead = []
        for user_id, conns in list(self._user_connections.items()):
            for ws in conns:
                try:
                    await ws.send_json(event)
                except Exception:
                    dead.append(ws)
        for ws in dead:
            await self.disconnect(ws)

    async def broadcast_to_conversation(self, conversation_id: int, event: dict, exclude_user: int = None):
        user_ids = self._conversation_rooms.get(conversation_id, set())
        for uid in user_ids:
            if uid == exclude_user:
                continue
            await self.send_personal(uid, event)

    async def join_conversation(self, user_id: int, conversation_id: int):
        self._conversation_rooms[conversation_id].add(user_id)

    async def leave_conversation(self, user_id: int, conversation_id: int):
        self._conversation_rooms[conversation_id].discard(user_id)
        if not self._conversation_rooms[conversation_id]:
            del self._conversation_rooms[conversation_id]

    async def broadcast_presence(self, user_id: int, status: str):
        payload = {
            "type": "presence",
            "user_id": user_id,
            "status": status,
            "last_seen": self._user_presence.get(user_id, {}).get("last_seen", time.time()),
        }
        dead = []
        for uid, conns in list(self._user_connections.items()):
            if uid == user_id:
                continue
            for ws in conns:
                try:
                    await ws.send_json(payload)
                except Exception:
                    dead.append(ws)
        for ws in dead:
            await self.disconnect(ws)

    def get_online_users(self) -> list[dict]:
        return [
            {"user_id": uid, "status": info["status"], "last_seen": info["last_seen"]}
            for uid, info in self._user_presence.items()
            if info["status"] == "online"
        ]

    def is_online(self, user_id: int) -> bool:
        info = self._user_presence.get(user_id)
        if not info:
            return False
        if info["status"] == "online":
            return True
        if time.time() - info.get("last_seen", 0) < 30:
            return True
        return False

    def update_heartbeat(self, user_id: int):
        self._user_heartbeats[user_id] = time.time()
        if user_id in self._user_presence:
            self._user_presence[user_id]["last_seen"] = time.time()

    def check_stale_connections(self):
        now = time.time()
        stale = []
        for uid, last_hb in list(self._user_heartbeats.items()):
            if now - last_hb > 60:
                stale.append(uid)
        for uid in stale:
            if uid in self._user_heartbeats:
                del self._user_heartbeats[uid]
            if uid in self._user_presence:
                self._user_presence[uid]["status"] = "offline"
        return stale

    def _count_connections(self) -> int:
        return sum(len(conns) for conns in self._user_connections.values())


manager = ConnectionManager()


class EventTypes:
    NEW_MESSAGE = "new_message"
    MESSAGE_READ = "message_read"
    TYPING = "typing"
    TYPING_STOP = "typing_stop"
    NOTIFICATION = "notification"
    NOTIFICATION_READ = "notification_read"
    PRESENCE = "presence"
    WHATSAPP_STATUS = "whatsapp_status"
    CONVERSATION_UPDATE = "conversation_update"
    DASHBOARD_UPDATE = "dashboard_update"
    ERROR = "error"
    PONG = "pong"


async def send_ws_event(user_id: int, event_type: str, data: dict):
    await manager.send_personal(user_id, {"type": event_type, **data})


async def broadcast_event(event_type: str, data: dict):
    await manager.broadcast({"type": event_type, **data})