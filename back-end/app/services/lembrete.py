"""
Serviço de lembretes automáticos.
Roda em thread daemon e envia e-mail para clientes com atendimento amanhã
que ainda não receberam lembrete.
"""

import threading
import time
from datetime import datetime, timedelta, timezone

from app.core.config import HORA_LEMBRETE
from app.core.email import enviar
from app.database.connection import get_conn
from app.services.agendamento import montar_mensagem

_FUSO = timezone(timedelta(hours=-3))
_lock = threading.Lock()


def _enviar_lembretes() -> int:
    """Verifica e envia lembretes. Retorna o número de e-mails enviados."""
    amanha = (datetime.now(_FUSO).date() + timedelta(days=1)).isoformat()
    enviados = 0

    with _lock, get_conn() as conn:
        pendentes = conn.execute(
            "SELECT * FROM agendamentos "
            "WHERE status = 'confirmado' AND data = ? AND lembrete_enviado = 0",
            (amanha,),
        ).fetchall()

        for ag in pendentes:
            ag_dict = dict(ag)
            assunto, corpo, html = montar_mensagem(ag_dict, "lembrete")
            if enviar(ag_dict["email"], assunto, corpo, html):
                conn.execute(
                    "UPDATE agendamentos SET lembrete_enviado = 1 WHERE id = ?",
                    (ag_dict["id"],),
                )
                enviados += 1

    return enviados


def disparar_se_for_hora() -> int:
    """Envia os lembretes de amanhã se já passou do HORA_LEMBRETE. Retorna quantos foram."""
    if datetime.now(_FUSO).hour < HORA_LEMBRETE:
        return 0
    qtd = _enviar_lembretes()
    if qtd:
        print(f"[lembretes] {qtd} e-mail(s) enviado(s).", flush=True)
    return qtd


def _loop() -> None:
    """Loop infinito: verifica a cada 5 minutos se já passou da hora de enviar."""
    while True:
        try:
            disparar_se_for_hora()
        except Exception as exc:
            print(f"[lembretes] erro: {exc!r}", flush=True)

        time.sleep(300)  # aguarda 5 minutos


def iniciar() -> None:
    """Inicia a thread de lembretes. Chamado no lifespan da aplicação."""
    t = threading.Thread(target=_loop, daemon=True, name="lembrete-loop")
    t.start()
    print("[lembretes] serviço iniciado.", flush=True)
