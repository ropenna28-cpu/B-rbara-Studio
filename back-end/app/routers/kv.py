"""
Router do sistema de chave-valor (servicos, catalogo, config).

Endpoints:
  GET  /api/servicos   →  lista de serviços (público)
  PUT  /api/servicos   →  salva lista        (admin)
  GET  /api/catalogo   →  lista de fotos     (público)
  PUT  /api/catalogo   →  salva lista        (admin)
  GET  /api/config     →  objeto de config   (público)
  PUT  /api/config     →  salva objeto       (admin)
"""

import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse

from app.core.security import autenticar
from app.database.connection import get_conn

router = APIRouter(prefix="/api", tags=["KV"])

# Chaves permitidas e seus tipos esperados
_LISTAS = {"servicos", "catalogo"}
_OBJETOS = {"config"}
_TODAS = _LISTAS | _OBJETOS


def _validar_nome(nome: str) -> None:
    if nome not in _TODAS:
        raise HTTPException(status_code=404, detail="Recurso não encontrado.")


@router.get("/{nome}")
def kv_get(nome: str) -> JSONResponse:
    """Retorna o valor armazenado (lista ou objeto). Público."""
    _validar_nome(nome)
    with get_conn() as conn:
        row = conn.execute("SELECT valor FROM kv WHERE nome = ?", (nome,)).fetchone()
    dados = json.loads(row["valor"]) if row else None
    return JSONResponse(content=dados)


@router.put("/{nome}", dependencies=[Depends(autenticar)])
async def kv_put(nome: str, request: Request) -> dict:
    """Substitui o valor armazenado. Requer token de admin."""
    _validar_nome(nome)

    try:
        dados: Any = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="JSON inválido.")

    if nome in _LISTAS and not isinstance(dados, list):
        raise HTTPException(status_code=400, detail="Esperava uma lista JSON.")
    if nome in _OBJETOS and not isinstance(dados, dict):
        raise HTTPException(status_code=400, detail="Esperava um objeto JSON.")

    with get_conn() as conn:
        conn.execute(
            "INSERT INTO kv (nome, valor) VALUES (?, ?)"
            " ON CONFLICT(nome) DO UPDATE SET valor = excluded.valor",
            (nome, json.dumps(dados, ensure_ascii=False)),
        )

    return {"ok": True}
