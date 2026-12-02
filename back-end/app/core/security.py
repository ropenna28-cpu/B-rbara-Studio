"""
Segurança: token HMAC assinado + rate-limit por IP (em memória).
Sem dependências externas — só biblioteca padrão do Python.
"""

import base64
import hashlib
import hmac
import json
import time
from typing import Optional

from fastapi import HTTPException, Request

from app.core.config import ADMIN_EMAIL, ADMIN_SENHA, TOKEN_HORAS
from app.database.connection import get_conn, salvar_segredo


# ── Segredo persistido no SQLite ──────────────────────────────────────────────

_segredo_cache: Optional[bytes] = None


def get_segredo() -> bytes:
    global _segredo_cache
    if _segredo_cache:
        return _segredo_cache
    _segredo_cache = salvar_segredo()
    return _segredo_cache


# ── Token ─────────────────────────────────────────────────────────────────────

def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def criar_token(horas: int = TOKEN_HORAS) -> str:
    segredo = get_segredo()
    payload = json.dumps({"adm": True, "exp": int(time.time()) + horas * 3600})
    corpo = _b64(payload.encode())
    assinatura = _b64(hmac.new(segredo, corpo.encode(), hashlib.sha256).digest())
    return f"{corpo}.{assinatura}"


def verificar_token(token: str) -> bool:
    try:
        segredo = get_segredo()
        corpo, assin = token.split(".")
        esperado = _b64(hmac.new(segredo, corpo.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(assin, esperado):
            return False
        padding = "=" * (-len(corpo) % 4)
        dados = json.loads(base64.urlsafe_b64decode(corpo + padding))
        return bool(dados.get("adm")) and dados["exp"] > time.time()
    except Exception:
        return False


def verificar_credenciais(email: str, senha: str) -> bool:
    ok_email = hmac.compare_digest(
        email.strip().lower().encode(),
        ADMIN_EMAIL.strip().lower().encode(),
    )
    ok_senha = hmac.compare_digest(
        senha.encode(),
        ADMIN_SENHA.encode(),
    )
    return ok_email and ok_senha


# ── Dependência FastAPI ───────────────────────────────────────────────────────

def autenticar(request: Request) -> None:
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer ") and verificar_token(auth[7:]):
        return
    raise HTTPException(status_code=401, detail="Faça login novamente.")


def ip_de(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "desconhecido"


# ── Rate limit (em memória, por chave) ───────────────────────────────────────

_tentativas: dict[str, list[float]] = {}


def checar_limite(chave: str, maximo: int, janela_segundos: float) -> bool:
    """Retorna True se dentro do limite, False se excedeu."""
    agora = time.time()
    registros = [t for t in _tentativas.get(chave, []) if agora - t < janela_segundos]
    if len(registros) >= maximo:
        _tentativas[chave] = registros
        return False
    registros.append(agora)
    _tentativas[chave] = registros
    return True
