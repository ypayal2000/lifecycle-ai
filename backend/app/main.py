
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.core.config import settings
from app.core.database import engine
from app.integrations.ollama_client import check_ollama, generate_response

from app.api.v1.departments import router as departments_router
from app.api.v1.employees import router as employees_router
from app.api.v1.onboarding import router as onboarding_router
from app.api.v1.internal import router as internal_router

from app.api.v1.auth import router as auth_router
from app.api.v1.approvals import router as approvals_router
from app.api.v1.it_access import router as it_access_router
from app.api.v1.dashboard import router as dashboard_router
from app.api.v1.workflows import router as workflows_router


app = FastAPI(
    title=settings.APP_NAME,
    description="Employee Lifecycle and IT Access Automation Platform",
    version="0.1.0",
    debug=settings.DEBUG,
)

app.include_router(
    departments_router,
    prefix="/api/v1",
)

app.include_router(
    employees_router,
    prefix="/api/v1",
)

app.include_router(
    onboarding_router,
    prefix="/api/v1",
)

app.include_router(
    internal_router,
    prefix="/api/v1",
)

app.include_router(
    auth_router,
    prefix="/api/v1",
)

app.include_router(
    approvals_router,
    prefix="/api/v1",
)

app.include_router(
    it_access_router,
    prefix="/api/v1",
)

app.include_router(
    dashboard_router,
    prefix="/api/v1",
)

app.include_router(
    workflows_router,
    prefix="/api/v1",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/")
def root():

    return {
        "application": settings.APP_NAME,
        "status": "running",
        "version": "0.1.0",
    }


@app.get("/api/v1/health")
def health():

    return {
        "status": "healthy",
        "application": settings.APP_NAME,
    }


@app.get("/api/v1/health/database")
def database_health():

    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "status": "connected",
            "database": "PostgreSQL",
        }

    except Exception as exc:

        raise HTTPException(
            status_code=503,
            detail="Database connection failed",
        ) from exc


@app.get("/api/v1/health/ai")
async def ai_health():

    try:
        result = await check_ollama()

        if not result["model_available"]:
            raise HTTPException(
                status_code=503,
                detail="Configured AI model is unavailable",
            )

        return result

    except HTTPException:
        raise

    except Exception as exc:

        raise HTTPException(
            status_code=503,
            detail="AI service unavailable",
        ) from exc


@app.post("/api/v1/ai/test")
async def test_ai():

    try:
        response = await generate_response(
            "Explain employee onboarding in three simple steps."
        )

        return {
            "status": "success",
            "model": settings.OLLAMA_MODEL,
            "response": response,
        }

    except Exception as exc:

        raise HTTPException(
            status_code=503,
            detail="AI generation failed",
        ) from exc
