from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed environment settings — fails fast on invalid values, never hardcodes secrets."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "JanMitra AI API"
    app_version: str = "0.1.0"
    schema_version: str = "v1"
    app_env: Literal["development", "test", "staging", "production"] = "development"
    app_profile: Literal["hackfusion_demo", "production"] = "hackfusion_demo"
    app_secret_key: str = Field(default="dev-only-replace-in-env", min_length=8)
    cors_origins: str = "http://localhost:3000"

    # Database (configured in Phase 2 — replaceable adapter)
    database_url: str = ""
    db_schema: str = "public"

    # Auth & Cookie defaults
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    auth_lockout_max_attempts: int = 5
    auth_lockout_seconds: int = 300
    otp_expiry_seconds: int = 600
    otp_resend_cooldown_seconds: int = 60

    # Email / SMTP (real creds supplied strictly via local .env)
    email_provider: Literal["smtp", "mock_outbox"] = "smtp"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_use_tls: bool = True
    email_from_address: str = ""
    email_from_name: str = "JanMitra AI"

    # Replaceable AI adapters
    llm_provider: str = ""
    gemini_api_key: str = ""
    gemini_model: str = ""
    openai_api_key: str = ""
    openai_model: str = ""
    whisper_provider: Literal["local", "api"] = "api"
    embedding_provider: str = ""
    embedding_model: str = ""

    # Observability (Langfuse — graceful fallback when unset)
    langfuse_public_key: str = ""
    langfuse_secret_key: str = ""
    langfuse_host: str = ""

    # Google Sign-In OAuth client ID (verified server-side via Google tokeninfo HTTPS)
    google_client_id: str = ""

    # Storage & malware scan
    storage_backend: str = "local_private"
    storage_bucket: str = ""
    storage_local_root: str = "./private_uploads"
    malware_scan_mode: Literal["fail_closed", "clamav", "mock_dev"] = "fail_closed"

    mock_webhook_base_url: str = "http://localhost:8000/mock-webhooks"

    @property
    def cors_origin_list(self) -> list[str]:
        return [
            origin.strip().rstrip("/") for origin in self.cors_origins.split(",") if origin.strip()
        ]

    @property
    def observability_configured(self) -> bool:
        return bool(self.langfuse_public_key and self.langfuse_secret_key and self.langfuse_host)

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_host and self.email_from_address)


@lru_cache
def get_settings() -> Settings:
    return Settings()
