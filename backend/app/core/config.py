from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_env: str = "development"
    log_level: str = "INFO"

    jwt_secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"
    jwt_expires_in: int = 3600
    jwt_issuer: str = "enterprise-knowledge-assistant"
    jwt_audience: str = "enterprise-knowledge-assistant-api"

    admin_email: str = "admin@example.com"
    admin_password: str = "ChangeMeAdmin123!"

    database_url: str = "postgresql+psycopg://pritam:PRITAMsingh%40123@localhost:5433/ragdb"
    qdrant_url: str = "http://localhost:6333"
    qdrant_collection: str = "enterprise_documents"

    cors_origins: str = "http://localhost:3000,http://localhost:8000"
    rate_limit_login: str = "5/minute"
    rate_limit_upload: str = "10/minute"
    rate_limit_query: str = "30/minute"

    upload_dir: str = "data/uploads"
    max_file_size_mb: int = 25
    allowed_extensions: str = "pdf,docx,txt"

    embedding_model: str = "BAAI/bge-base-en-v1.5"
    reranker_model: str = "BAAI/bge-reranker-base"
    embedding_device: str = "cpu"
    chunk_size: int = 800
    chunk_overlap: int = 150
    retrieval_top_k: int = 10
    rerank_top_k: int = 5
    rrf_k: int = 60
    max_retrieval_retries: int = 2
    max_regeneration_retries: int = 2
    web_search_enabled: bool = True
    web_search_max_results: int = 3
    tavily_api_key: str = ""

    llm_provider: str = "ollama"
    llm_api_key: str = ""
    llm_api_base_url: str = ""
    ollama_base_url: str = "http://localhost:11434"
    llm_model: str = "qwen2.5:3b"
    llm_timeout_seconds: int = 60

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
