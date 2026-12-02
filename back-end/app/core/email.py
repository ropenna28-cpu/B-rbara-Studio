"""
Envio de e-mail via Resend (api.resend.com).
Sem RESEND_API_KEY no .env, imprime no terminal (modo dev/teste).
"""

from __future__ import annotations

import os
import re
from abc import ABC, abstractmethod

import httpx

_QUEBRA = re.compile(r"[\r\n]+")


class FalhaNoEnvioDeEmail(Exception):
    """O serviço de e-mail recusou o envio ou não respondeu."""


class EnviadorDeEmail(ABC):
    @abstractmethod
    def enviar(self, para: str, assunto: str, corpo: str, html: str | None = None) -> None: ...


class EnviadorResend(EnviadorDeEmail):
    URL = "https://api.resend.com/emails"

    def __init__(self, chave: str, remetente: str) -> None:
        self._chave = chave
        self._remetente = remetente

    def enviar(self, para: str, assunto: str, corpo: str, html: str | None = None) -> None:
        payload = {
            "from": self._remetente,
            "to": [para],
            "subject": assunto,
            "text": corpo,  # versão simples, para apps que não mostram HTML
        }
        if html:
            payload["html"] = html
        try:
            with httpx.Client(timeout=10) as cliente:
                resposta = cliente.post(
                    self.URL,
                    headers={"Authorization": f"Bearer {self._chave}"},
                    json=payload,
                )
        except httpx.HTTPError as erro:
            print(f"[e-mail] falha de rede: {erro!r}", flush=True)
            raise FalhaNoEnvioDeEmail() from erro

        if resposta.is_error:
            print(f"[Resend] {resposta.status_code}: {resposta.text}", flush=True)
            raise FalhaNoEnvioDeEmail()


class EnviadorNoConsole(EnviadorDeEmail):
    def enviar(self, para: str, assunto: str, corpo: str, html: str | None = None) -> None:
        print(
            f"\n[e-mail simulado — RESEND_API_KEY não configurada]\n"
            f"  Para:    {para}\n"
            f"  Assunto: {assunto}\n"
            f"  Corpo:\n{corpo}\n",
            flush=True,
        )


def _criar_enviador() -> EnviadorDeEmail:
    chave = os.getenv("RESEND_API_KEY", "").strip()
    remetente = os.getenv(
        "EMAIL_REMETENTE",
        "Bárbara Studio Beauty <onboarding@resend.dev>",
    )
    if chave:
        return EnviadorResend(chave, remetente)
    return EnviadorNoConsole()


_enviador = _criar_enviador()


def enviar(para: str, assunto: str, corpo: str, html: str | None = None) -> bool:
    """
    Envia um e-mail via Resend (texto + HTML opcional).
    Retorna True em caso de sucesso, False em erro.
    """
    assunto = _QUEBRA.sub(" ", assunto)
    try:
        _enviador.enviar(para, assunto, corpo, html)
        return True
    except FalhaNoEnvioDeEmail:
        return False
