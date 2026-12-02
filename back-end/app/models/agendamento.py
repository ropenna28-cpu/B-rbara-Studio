"""
Schemas Pydantic para agendamentos.
"""

import re
from datetime import date, datetime, timezone, timedelta
from typing import Optional

from pydantic import BaseModel, field_validator

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_FUSO = timezone(timedelta(hours=-3))


class AgendamentoInput(BaseModel):
    nome: str
    telefone: str
    email: str
    servico: str
    data: str
    horario: Optional[str] = ""

    @field_validator("nome")
    @classmethod
    def valida_nome(cls, v: str) -> str:
        v = v.strip()
        if not (2 <= len(v) <= 120):
            raise ValueError("Informe seu nome completo.")
        return v

    @field_validator("telefone")
    @classmethod
    def valida_telefone(cls, v: str) -> str:
        v = v.strip()
        digitos = re.sub(r"\D", "", v)
        if len(digitos) < 10 or len(v) > 30:
            raise ValueError("Informe um telefone com DDD.")
        return v

    @field_validator("email")
    @classmethod
    def valida_email(cls, v: str) -> str:
        v = v.strip()
        if not _EMAIL_RE.match(v) or len(v) > 160:
            raise ValueError("Informe um e-mail válido.")
        return v

    @field_validator("servico")
    @classmethod
    def valida_servico(cls, v: str) -> str:
        v = v.strip()
        if not v or len(v) > 120:
            raise ValueError("Escolha um serviço.")
        return v

    @field_validator("data")
    @classmethod
    def valida_data(cls, v: str) -> str:
        v = v.strip()
        try:
            d = date.fromisoformat(v)
        except ValueError:
            raise ValueError("Data inválida (use o formato AAAA-MM-DD).")
        if d < datetime.now(_FUSO).date():
            raise ValueError("Escolha uma data a partir de hoje.")
        return v


class AgendamentoPatch(BaseModel):
    status: str
    horario: Optional[str] = ""


class AgendamentoOutput(BaseModel):
    id: int
    nome: str
    telefone: str
    email: str
    servico: str
    data: str
    horario: str
    status: str
    criadoEm: str
