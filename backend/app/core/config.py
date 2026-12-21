from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Enterprise Multi-Agent Platform"
    api_version: str = "v1"
    cors_origin_regex: str = r"^https?://(localhost|127\.0\.0\.1|[a-z0-9-]+\.vercel\.app)(:\d+)?$"
    database_url: str | None = Field(default=None, description="Neon Serverless Postgres connection string")

    pinecone_api_key: str | None = None
    pinecone_index_name: str = "enterprise-policy-index"
    pinecone_namespace_prefix: str = "company"
    pinecone_cloud: str = "aws"
    pinecone_region: str = "us-east-1"
    pinecone_index_dimension: int = 384
    pinecone_metric: str = "cosine"
    pinecone_auto_create: bool = True

    groq_api_key: str | None = None
    langsmith_api_key: str | None = None
    langsmith_tracing: bool = True
    orchestrator_model: str = "llama-3.3-70b-versatile"
    expert_model: str = "llama-3.3-70b-versatile"
    auditor_model: str = "llama-3.3-70b-versatile"
    groq_temperature: float = 0.0
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"

    external_customer_department: str = "Customer_Support"
    max_revisions: int = 3
    policy_chunk_size: int = 1000
    policy_chunk_overlap: int = 150

    admin_dashboard_status_table: str = "audit_logs"


@lru_cache
def get_settings() -> Settings:
    return Settings()
