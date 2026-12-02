"""
Schemas para o sistema de chave-valor (servicos, catalogo, config).
"""

from typing import Any

from pydantic import BaseModel


class KvOutput(BaseModel):
    dados: Any  # lista ou objeto, dependendo da chave


class OkOutput(BaseModel):
    ok: bool = True
