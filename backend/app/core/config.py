
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):

    APP_NAME: str = "LifeCycle AI"
    APP_ENV: str = "development"
    DEBUG: bool = True

    DATABASE_URL: str

    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "qwen2.5:3b"

    FRONTEND_URL: str = "http://localhost:3000"
    INTERNAL_API_KEY: str = "oRwobm1Hj6qoLVrgzNFEmFgkSRb_clNRkYHmPzavR3ToSbzlnTB-SjDDKZViFA0g"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
