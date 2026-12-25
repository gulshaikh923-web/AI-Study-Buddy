from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Application configuration loaded from environment variables."""

    app_name: str = "AI Study Buddy API"
    openrouter_api_key: str = ""
    openrouter_model: str = "openai/gpt-4o-mini"
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    database_url: str = ""
    cors_origins: str = (
        "http://localhost:5173,http://localhost:5174,https://ai-study-buddy-beryl-nu.vercel.app"
    )
    app_url: str = "https://ai-study-buddy-beryl-nu.vercel.app"

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def sqlalchemy_database_url(self) -> str:
        """Normalize PostgreSQL URLs to use the psycopg3 driver."""
        url = self.database_url.strip().strip('"').strip("'")
        if not url:
            return ""
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+psycopg://", 1)
        if url.startswith("postgresql://") and "+psycopg" not in url:
            return url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [
            origin.strip().rstrip("/")
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]
        # Always allow the deployed production frontend
        prod_origin = "https://ai-study-buddy-beryl-nu.vercel.app"
        if prod_origin not in origins:
            origins.append(prod_origin)
        return origins


@lru_cache
def get_settings() -> Settings:
    return Settings()
