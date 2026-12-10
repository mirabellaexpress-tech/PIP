
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from database import engine
from auth import router as auth_router
from search import router as search_router
from evidence import router as evidence_router
from investigations import router as investigations_router
from reports import router as reports_router
from ai_research import router as ai_research_router



app = FastAPI(
    title="Public Intelligence Platform",
    description="Public Data Intelligence API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(search_router)
app.include_router(evidence_router)
app.include_router(investigations_router)
app.include_router(reports_router)
app.include_router(ai_research_router)

@app.get("/")
def home():
    return {
        "message": "Public Intelligence Platform API is running!",
        "status": "success"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }


@app.get("/db-health")
def database_health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "status": "connected",
            "database": "pip_database"
        }

    except SQLAlchemyError:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed"
        )
