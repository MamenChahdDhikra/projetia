from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from pathlib import Path
import sys

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware


BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.agents.graph import get_workflow_graph
from app.api.routes.auth import router as auth_router
from app.api.routes.data import router as data_router
from app.api.routes.enterprise import router as enterprise_router
from app.api.routes.items import router as items_router
from app.core.config import get_settings
from app.db.init_db import init_db


settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    await asyncio.to_thread(init_db)
    get_workflow_graph()
    yield


app = FastAPI(
    title="Multi-Agent Enterprise Orchestration Platform",
    description="Backend for enterprise workflows, policy RAG, Neon data operations, and LangGraph agents.",
    version=settings.api_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(enterprise_router, prefix="/api/v1")
app.include_router(auth_router, prefix="/api/v1")
app.include_router(data_router, prefix="/api/v1")
app.include_router(items_router, prefix="/api/v1")


@app.get("/", tags=["system"])
async def root() -> dict[str, object]:
    return {
        "message": "Welcome to the Multi-Agent Enterprise Orchestration Platform",
        "docs": {
            "swagger_ui": "/docs",
            "redoc": "/redoc",
        },
        "api_prefix": "/api/v1",
    }


@app.get("/health", tags=["system"])
async def health_check() -> dict[str, str]:
    return {"status": "healthy", "api_version": settings.api_version}


print("############")
print(" API documentation: http://127.0.0.1:8000/docs")
print("############")
