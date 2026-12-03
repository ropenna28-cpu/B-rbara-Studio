"""
Ponto de entrada da aplicação FastAPI.

Como rodar (após ativar o .venv):
    uvicorn app.main:app --reload --port 8000

Documentação interativa disponível em:
    http://localhost:8000/docs
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import ADMIN_SENHA, CORS_ORIGENS
from app.database.connection import criar_tabelas
from app.routers import agendamentos, auth, kv, lembretes
from app.services import lembrete


# ── Lifespan (startup / shutdown) ─────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    # ── Startup ──────────────────────────────────────────────────────────────
    criar_tabelas()

    if ADMIN_SENHA == "studio123":
        print(
            "\n⚠️  AVISO: você está usando a senha padrão.\n"
            "   Crie o arquivo .env e defina ADMIN_SENHA.\n",
            flush=True,
        )

    lembrete.iniciar()

    yield
    # ── Shutdown (nada a liberar por enquanto) ────────────────────────────────


# ── Aplicação ─────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Bárbara Studio Beauty API",
    description="Back-end do painel administrativo do studio de cílios.",
    version="2.0.0",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────────────────────

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGENS,
    allow_credentials="*" not in CORS_ORIGENS,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Erros em português, no formato que o site lê ({"erro": "..."}) ───────────

@app.exception_handler(HTTPException)
async def _erro_http(_: Request, exc: HTTPException) -> JSONResponse:
    msg = exc.detail if isinstance(exc.detail, str) else "Não foi possível concluir."
    return JSONResponse(status_code=exc.status_code, content={"erro": msg, "detail": msg}, headers=exc.headers)


@app.exception_handler(RequestValidationError)
async def _erro_validacao(_: Request, exc: RequestValidationError) -> JSONResponse:
    primeiro = (exc.errors() or [{}])[0]
    msg = str(primeiro.get("msg", "Dados inválidos.")).removeprefix("Value error, ")
    return JSONResponse(status_code=422, content={"erro": msg, "detail": msg})


# ── Routers ───────────────────────────────────────────────────────────────────

@app.get("/", include_in_schema=False)
def raiz() -> dict:
    """Usado pelo Render para saber se o servidor está no ar."""
    return {"ok": True, "servico": "Bárbara Studio Beauty API"}


app.include_router(auth.router)
app.include_router(agendamentos.router)
app.include_router(lembretes.router)
app.include_router(kv.router)   # deve ser o último (captura /{nome})


# ── Health check ──────────────────────────────────────────────────────────────

@app.get("/api/saude", tags=["Health"])
def saude() -> dict:
    """Verifica se o servidor está no ar."""
    return {"ok": True}
