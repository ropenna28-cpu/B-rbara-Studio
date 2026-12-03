"""
Disparo dos lembretes por um agendador externo (ex.: cron-job.org).

No plano Free do Render o servidor "dorme" quando ninguém acessa, e a rotina
interna de lembretes para junto. Um cron chamando esta rota de hora em hora
acorda o servidor e envia os lembretes do dia seguinte.

  GET/POST /api/lembretes/disparar?chave=SUA_CHAVE
"""

import hmac

from fastapi import APIRouter, HTTPException

from app.core.config import LEMBRETE_CHAVE
from app.services.lembrete import disparar_se_for_hora

router = APIRouter(prefix="/api/lembretes", tags=["Lembretes"])


@router.api_route("/disparar", methods=["GET", "POST"])
def disparar(chave: str = "") -> dict:
    if not LEMBRETE_CHAVE or not hmac.compare_digest(chave.encode(), LEMBRETE_CHAVE.encode()):
        raise HTTPException(status_code=403, detail="Chave inválida.")
    return {"ok": True, "enviados": disparar_se_for_hora()}
