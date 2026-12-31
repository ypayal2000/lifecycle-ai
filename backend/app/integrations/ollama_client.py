
import httpx

from app.core.config import settings


async def check_ollama():

    url = f"{settings.OLLAMA_BASE_URL}/api/tags"

    async with httpx.AsyncClient(timeout=15.0) as client:

        response = await client.get(url)
        response.raise_for_status()

        data = response.json()

    models = [
        model["name"]
        for model in data.get("models", [])
    ]

    model_available = (
        settings.OLLAMA_MODEL in models
    )

    return {
        "status": "connected",
        "models": models,
        "configured_model": settings.OLLAMA_MODEL,
        "model_available": model_available,
    }


async def generate_response(prompt: str):

    url = f"{settings.OLLAMA_BASE_URL}/api/generate"

    payload = {
        "model": settings.OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
    }

    async with httpx.AsyncClient(timeout=120.0) as client:

        response = await client.post(
            url,
            json=payload,
        )

        response.raise_for_status()

        data = response.json()

    return data.get("response", "")


async def generate_json_response(
    prompt: str,
    response_schema: dict | None = None,
) -> str:
    url = f"{settings.OLLAMA_BASE_URL}/api/generate"

    payload = {
        "model": settings.OLLAMA_MODEL,
        "prompt": prompt,
        "format": response_schema or "json",
        "stream": False,
        "options": {"temperature": 0},
    }

    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(url, json=payload)
        response.raise_for_status()
        data = response.json()

    return data.get("response", "")
