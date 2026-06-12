# WhatsApp AI Chatbot

Enterprise-grade AI-powered WhatsApp chatbot system with smart context memory, multi-agent support, analytics, and an admin dashboard.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend (React + Vite)               │
│            Port 5173 - Material UI + Zustand             │
└─────────────────────┬───────────────────────────────────┘
                      │ HTTP/WebSocket
┌─────────────────────▼───────────────────────────────────┐
│                 Backend (Python FastAPI)                  │
│            Port 8000 - SQLAlchemy + JWT Auth              │
└──────┬──────────────────────┬────────────────┬───────────┘
       │                      │                │
┌──────▼──────┐    ┌──────────▼──────┐  ┌─────▼──────────┐
│  WhatsApp   │    │    Ollama      │  │    ChromaDB    │
│  Bridge     │    │  DeepSeek-R1   │  │  Vector Store  │
│  (Baileys)  │    │  AI Inference  │  │    Memory      │
│  Port 3001  │    │  Port 11434    │  │   Port 8000    │
└─────────────┘    └───────────────┘  └────────────────┘
        │                                      │
┌───────▼──────────────────────────────────────▼───────────┐
│                    PostgreSQL Database                     │
│                        Port 5432                          │
└──────────────────────────────────────────────────────────┘
```

## Tech Stack

| Component    | Technology                               |
|-------------|------------------------------------------|
| Frontend    | React, Vite, Material UI, Zustand, Framer Motion |
| Backend     | Python FastAPI, SQLAlchemy, Alembic      |
| WhatsApp    | Baileys (Node.js)                        |
| AI          | Ollama + DeepSeek-R1                     |
| Database    | PostgreSQL                               |
| Vector DB   | ChromaDB                                 |
| Automation  | n8n                                      |
| Auth        | JWT (access + refresh tokens)            |
| Deployment  | Docker + Docker Compose                  |

## Features

### Core Features
- **WhatsApp QR Login** - Scan QR to connect your WhatsApp
- **AI Chat Replies** - Automatic AI-powered responses using DeepSeek-R1
- **Smart Context Memory** - Vector-based memory using ChromaDB for contextual conversations
- **Multi-language Support** - Configurable language settings

### Management
- **Customer Management** - Full contact list with tags, notes, blocking
- **Ticket Management** - Create, assign, prioritize, and track support tickets
- **Broadcast Messaging** - Send bulk messages with tag-based filtering
- **Media Handling** - Support for images, documents, audio, and video

### Monitoring & Control
- **Admin Dashboard** - Real-time statistics and monitoring
- **Analytics Dashboard** - Charts for messages, contacts, chats over time
- **Real-time Messaging** - WebSocket support for live updates
- **Human Handoff** - Toggle between AI and human agent mode

### Configuration
- **AI Settings** - Configurable model, temperature, system prompt, memory
- **Multi-user Roles** - Admin, Agent, Supervisor roles
- **Notification System** - Real-time in-app notifications
- **Dark/Light Mode** - Theme switching with persistence

## Project Structure

```
whatsapp-bot/
├── backend/                    # Python FastAPI backend
│   ├── app/
│   │   ├── api/v1/endpoints/   # API route handlers
│   │   ├── core/               # Config, database, security, logging
│   │   ├── models/             # SQLAlchemy ORM models
│   │   ├── schemas/            # Pydantic validation schemas
│   │   ├── services/           # Business logic layer
│   │   ├── chroma/             # Vector store integration
│   │   ├── workers/            # Background workers
│   │   └── main.py             # FastAPI application entry
│   ├── alembic/                # Database migrations
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/                   # React + Vite frontend
│   ├── src/
│   │   ├── api/                # API client modules
│   │   ├── components/         # Reusable components
│   │   ├── pages/              # Page components
│   │   ├── store/              # Zustand state stores
│   │   ├── theme/              # MUI theme configuration
│   │   ├── utils/              # Utility functions
│   │   └── App.jsx             # Root component
│   ├── package.json
│   ├── vite.config.js
│   └── Dockerfile
├── whatsapp-bridge/            # Node.js WhatsApp bridge
│   ├── src/
│   │   ├── index.js            # Express server entry
│   │   ├── whatsapp.js         # Baileys WhatsApp client
│   │   └── api.js              # Internal API routes
│   ├── package.json
│   └── Dockerfile
├── n8n/                        # n8n workflow automation
├── docker-compose.yml          # Main Docker Compose
└── README.md
```

## Quick Start

### Prerequisites
- Docker and Docker Compose
- NVIDIA GPU (optional, for GPU-accelerated AI inference)

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/whatsapp-bot.git
cd whatsapp-bot
```

2. Start all services:
```bash
docker-compose up -d
```

3. Pull the AI model (first time):
```bash
docker exec -it whatsapp-ollama ollama pull deepseek-r1:latest
```

4. Access the application:
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:8000/docs
   - n8n Workflows: http://localhost:5678

### Default Credentials
- **Username:** admin
- **Password:** admin123

**Important:** Change the default password immediately after first login.

## API Documentation

Once the backend is running, access the interactive API documentation:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

### API Endpoints

| Category    | Endpoints                    | Description            |
|------------|------------------------------|------------------------|
| Auth       | `/api/v1/auth/*`            | Login, register, refresh tokens |
| Users      | `/api/v1/users/*`           | User management       |
| WhatsApp   | `/api/v1/whatsapp/*`        | Status, QR, send messages |
| Chats      | `/api/v1/chats/*`           | Chat and message management |
| Contacts   | `/api/v1/contacts/*`        | Contact management    |
| Tickets    | `/api/v1/tickets/*`         | Ticket system         |
| Broadcasts | `/api/v1/broadcasts/*`      | Broadcast messaging   |
| AI Settings| `/api/v1/ai-settings/*`     | AI configuration      |
| Analytics  | `/api/v1/analytics/*`       | Statistics and charts |
| Uploads    | `/api/v1/upload/*`          | File upload           |
| Notifications | `/api/v1/notifications/*` | Notifications       |

## Environment Variables

### Backend (.env)
```
POSTGRES_SERVER=postgres
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_DB=whatsapp_bot
SECRET_KEY=change-this-to-a-random-secret-key
CHROMA_HOST=chroma
CHROMA_PORT=8000
OLLAMA_HOST=http://ollama:11434
OLLAMA_MODEL=deepseek-r1:latest
WHATSAPP_BRIDGE_URL=http://whatsapp-bridge:3001
```

## Security

- JWT-based authentication with access and refresh tokens
- Password hashing with bcrypt
- Role-based access control (Admin, Agent, Supervisor)
- CORS protection
- Input validation with Pydantic
- File upload size and type restrictions
- SQL injection protection via SQLAlchemy ORM

## License

MIT License - see LICENSE file for details.
