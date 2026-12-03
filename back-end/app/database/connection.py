"""
Conexão com o banco e criação das tabelas.

- Com DATABASE_URL no ambiente (Render): usa PostgreSQL.
- Sem DATABASE_URL (no seu PC): usa SQLite (arquivo dados.sqlite3).

O resto do código escreve SQL com "?" e lê as linhas como dicionário
(row["coluna"]); esta camada adapta para o banco certo.
"""

from __future__ import annotations

import secrets
import sqlite3

from app.core.config import DATABASE_URL, DB_PATH

USANDO_POSTGRES = bool(DATABASE_URL)


def _url_postgres() -> str:
    # Aceita também o formato do SQLAlchemy (postgresql+psycopg://)
    url = DATABASE_URL.replace("postgresql+psycopg://", "postgresql://", 1)
    return url.replace("postgres://", "postgresql://", 1)


class Conexao:
    """Envolve a conexão: `with get_conn() as conn` grava (commit) e fecha no fim."""

    def __init__(self) -> None:
        if USANDO_POSTGRES:
            import psycopg
            from psycopg.rows import dict_row

            self._conn = psycopg.connect(_url_postgres(), row_factory=dict_row, connect_timeout=15)
        else:
            self._conn = sqlite3.connect(DB_PATH, timeout=10)
            self._conn.row_factory = sqlite3.Row

    def execute(self, sql: str, params: tuple | list = ()):
        if USANDO_POSTGRES:
            sql = sql.replace("?", "%s")
        return self._conn.execute(sql, params)

    def __enter__(self) -> "Conexao":
        return self

    def __exit__(self, tipo, *_):
        try:
            if tipo is None:
                self._conn.commit()
            else:
                self._conn.rollback()
        finally:
            self._conn.close()
        return False


def get_conn() -> Conexao:
    return Conexao()


def criar_tabelas() -> None:
    """Cria as tabelas se ainda não existirem. Chamado na inicialização."""
    id_auto = "SERIAL PRIMARY KEY" if USANDO_POSTGRES else "INTEGER PRIMARY KEY AUTOINCREMENT"
    with get_conn() as conn:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS kv ("
            "  nome  TEXT PRIMARY KEY,"
            "  valor TEXT NOT NULL"
            ")"
        )
        conn.execute(
            "CREATE TABLE IF NOT EXISTS agendamentos ("
            f"  id               {id_auto},"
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
    print(f"[banco] usando {'PostgreSQL' if USANDO_POSTGRES else 'SQLite'}.", flush=True)


def salvar_segredo() -> bytes:
    """Lê o segredo do token no banco; se não existir, gera e guarda um novo."""
    with get_conn() as conn:
        row = conn.execute("SELECT valor FROM kv WHERE nome = '_segredo'").fetchone()
        if row:
            return row["valor"].encode()
        novo = secrets.token_hex(32)
        conn.execute(
            "INSERT INTO kv (nome, valor) VALUES ('_segredo', ?) ON CONFLICT (nome) DO NOTHING",
            (novo,),
        )
    # Relê, caso outro processo tenha gravado primeiro
    with get_conn() as conn:
        return conn.execute("SELECT valor FROM kv WHERE nome = '_segredo'").fetchone()["valor"].encode()
