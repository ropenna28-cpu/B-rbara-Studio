"""
Conexão com SQLite e criação das tabelas.
"""

import secrets
import sqlite3
from typing import Generator

from app.core.config import DB_PATH


def get_conn() -> sqlite3.Connection:
    """Abre (e retorna) uma conexão com row_factory configurada."""
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def get_db() -> Generator[sqlite3.Connection, None, None]:
    """Dependência FastAPI: abre, entrega e fecha a conexão."""
    conn = get_conn()
    try:
        yield conn
    finally:
        conn.close()


def criar_tabelas() -> None:
    """Cria as tabelas se ainda não existirem. Chamado na inicialização."""
    with get_conn() as conn:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS kv ("
            "  nome  TEXT PRIMARY KEY,"
            "  valor TEXT NOT NULL"
            ")"
        )
        conn.execute(
            "CREATE TABLE IF NOT EXISTS agendamentos ("
            "  id               INTEGER PRIMARY KEY AUTOINCREMENT,"
            "  nome             TEXT    NOT NULL,"
            "  telefone         TEXT    NOT NULL,"
            "  email            TEXT    NOT NULL,"
            "  servico          TEXT    NOT NULL,"
            "  data             TEXT    NOT NULL,"
            "  horario          TEXT    NOT NULL DEFAULT '',"
            "  status           TEXT    NOT NULL DEFAULT 'pendente',"
            "  lembrete_enviado INTEGER NOT NULL DEFAULT 0,"
            "  criado_em        TEXT    NOT NULL"
            ")"
        )


def salvar_segredo() -> bytes:
    """
    Lê o segredo HMAC do banco; se não existir, gera e persiste um novo.
    """
    with get_conn() as conn:
        row = conn.execute(
            "SELECT valor FROM kv WHERE nome = '_segredo'"
        ).fetchone()
        if row:
            return row["valor"].encode()
        novo = secrets.token_hex(32)
        conn.execute("INSERT INTO kv VALUES ('_segredo', ?)", (novo,))
        return novo.encode()
