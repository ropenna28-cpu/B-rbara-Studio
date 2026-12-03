"""
Configurações globais da aplicação.
Lê o arquivo .env da pasta raiz do back-end (onde ficam o requirements.txt e o iniciar.bat).
"""

import os
from pathlib import Path


# Raiz do back-end (pasta que contém este pacote)
RAIZ = Path(__file__).resolve().parents[2]


def _carregar_env() -> None:
    """Carrega o .env sem depender de python-dotenv."""
    arq = RAIZ / ".env"
    if not arq.exists():
        return
    for linha in arq.read_text(encoding="utf-8").splitlines():
        linha = linha.strip()
        if linha and not linha.startswith("#") and "=" in linha:
            k, v = linha.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())


_carregar_env()


def cfg(chave: str, padrao: str = "") -> str:
    return os.environ.get(chave, padrao)


# ── Banco de dados ────────────────────────────────────────────────────────────
# Com DATABASE_URL (Render) usa PostgreSQL; sem ela, usa o SQLite abaixo.
DATABASE_URL: str = cfg("DATABASE_URL").strip()
DB_PATH: str = cfg("DB_PATH", str(RAIZ / "dados.sqlite3"))

# ── Admin ─────────────────────────────────────────────────────────────────────
ADMIN_EMAIL: str = cfg("ADMIN_EMAIL", "barbara@studio.com")
ADMIN_SENHA: str = cfg("ADMIN_SENHA", "studio123")

# ── Token ─────────────────────────────────────────────────────────────────────
TOKEN_HORAS: int = int(cfg("TOKEN_HORAS", "12"))

# ── CORS ─────────────────────────────────────────────────────────────────────
CORS_ORIGEM: str = cfg("CORS_ORIGEM", "*")
# Aceita vários endereços separados por vírgula; ignora barra no final.
CORS_ORIGENS: list[str] = [o.strip().rstrip("/") for o in CORS_ORIGEM.split(",") if o.strip()] or ["*"]

# ── E-mail (Resend) ──────────────────────────────────────────────────────────
# RESEND_API_KEY e EMAIL_REMETENTE são lidos em app/core/email.py.

# ── Lembretes ─────────────────────────────────────────────────────────────────
HORA_LEMBRETE: int = int(cfg("HORA_LEMBRETE", "9"))
# Chave para o cron externo disparar os lembretes (POST /api/lembretes/disparar)
LEMBRETE_CHAVE: str = cfg("LEMBRETE_CHAVE")
