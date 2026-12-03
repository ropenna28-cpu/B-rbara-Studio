"""
Router de agendamentos.

Endpoints:
  POST  /api/agendamentos        →  cria agendamento      (público)
  GET   /api/agendamentos        →  lista todos           (admin)
  GET   /api/agendamentos/disponiveis?data=&servico=  →  horários livres (público)
  PATCH /api/agendamentos/{id}   →  atualiza status/hora  (admin)
  POST  /api/agendamentos/{id}/avisar  →  reenvia e-mail  (admin)
"""

import re
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from app.core.security import autenticar, checar_limite, ip_de
from app.database.connection import get_conn
from app.models.agendamento import AgendamentoInput, AgendamentoPatch, AgendamentoOutput
from app.services.agendamento import disparar_confirmacao, montar_mensagem, row_para_dict
from app.services.disponibilidade import horarios_livres

router = APIRouter(prefix="/api/agendamentos", tags=["Agendamentos"])

_FUSO = timezone(timedelta(hours=-3))
_STATUS_VALIDOS = {"pendente", "confirmado", "recusado"}
_HORARIO_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


@router.get("/disponiveis")
def listar_disponiveis(data: str, servico: str = "") -> dict:
    """Horários livres de um dia para o serviço escolhido. Público."""
    return horarios_livres(data, servico)


@router.post("", status_code=201)
def criar_agendamento(body: AgendamentoInput, request: Request) -> dict:
    """
    Recebe a solicitação de horário do site público.
    - Máximo de 10 pedidos por IP por hora.
    - Validação completa pelo schema Pydantic.
    """
    ip = ip_de(request)

    if not checar_limite(f"agend:{ip}", maximo=10, janela_segundos=3600):
        raise HTTPException(
            status_code=429,
            detail="Muitos pedidos seguidos. Tente mais tarde.",
        )

    horario = (body.horario or "").strip()
    if not horario:
        raise HTTPException(status_code=422, detail="Escolha um horário.")
    if horario not in horarios_livres(body.data, body.servico)["horarios"]:
        raise HTTPException(
            status_code=409,
            detail="Esse horário acabou de ser reservado. Escolha outro, por favor.",
        )

    criado_em = datetime.now(_FUSO).isoformat()

    with get_conn() as conn:
        cursor = conn.execute(
            "INSERT INTO agendamentos "
            "(nome, telefone, email, servico, data, horario, criado_em) "
            "VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id",
            (
                body.nome,
                body.telefone,
                body.email,
                body.servico,
                body.data,
                horario,
                criado_em,
            ),
        )

        novo_id = cursor.fetchone()["id"]

    return {"id": novo_id}


@router.get("", dependencies=[Depends(autenticar)])
def listar_agendamentos() -> list[dict]:
    """Retorna todos os agendamentos ordenados por data. Requer token de admin."""
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM agendamentos ORDER BY data, id"
        ).fetchall()
    return [row_para_dict(r) for r in rows]


@router.patch("/{agendamento_id}", dependencies=[Depends(autenticar)])
def atualizar_agendamento(agendamento_id: int, body: AgendamentoPatch) -> dict:
    """
    Confirma, recusa ou altera o horário de um agendamento.
    Ao confirmar pela primeira vez, dispara o e-mail de confirmação.
    Requer token de admin.
    """
    status = body.status
    horario = (body.horario or "").strip()

    if status not in _STATUS_VALIDOS:
        raise HTTPException(status_code=400, detail="Status inválido.")

    if horario and not _HORARIO_RE.match(horario):
        raise HTTPException(status_code=400, detail="Horário inválido (use HH:MM).")

    with get_conn() as conn:
        antes = conn.execute(
            "SELECT * FROM agendamentos WHERE id = ?", (agendamento_id,)
        ).fetchone()

        if not antes:
            raise HTTPException(status_code=404, detail="Agendamento não encontrado.")

        novo_horario = horario if horario else antes["horario"]

        conn.execute(
            "UPDATE agendamentos SET status = ?, horario = ? WHERE id = ?",
            (status, novo_horario, agendamento_id),
        )

        atualizado = conn.execute(
            "SELECT * FROM agendamentos WHERE id = ?", (agendamento_id,)
        ).fetchone()

    email_disparado = None
    if status == "confirmado" and antes["status"] != "confirmado":
        disparar_confirmacao(dict(atualizado))
        email_disparado = True

    return {"ok": True, "emailEnviado": email_disparado}


class AvisarBody(BaseModel):
    tipo: str = "confirmacao"   # "confirmacao" | "lembrete"


@router.post("/{agendamento_id}/avisar", dependencies=[Depends(autenticar)])
def avisar_por_email(agendamento_id: int, body: AvisarBody) -> dict:
    """
    Envia e-mail de confirmação ou lembrete manualmente para uma cliente.
    Requer token de admin.
    """
    tipo = body.tipo if body.tipo in {"confirmacao", "lembrete"} else "confirmacao"

    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM agendamentos WHERE id = ?", (agendamento_id,)
        ).fetchone()

    if not row:
        raise HTTPException(status_code=404, detail="Agendamento não encontrado.")

    ag = dict(row)
    if not ag.get("email"):
        raise HTTPException(status_code=422, detail="Esta cliente não informou e-mail.")

    assunto, corpo, html = montar_mensagem(ag, tipo)
    from app.core.email import enviar
    ok = enviar(ag["email"], assunto, corpo, html)

    if not ok:
        raise HTTPException(status_code=503, detail="Falha ao enviar o e-mail. Tente novamente.")

    return {"ok": True}
