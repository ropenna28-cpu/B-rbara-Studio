"""
Lógica de negócio dos agendamentos:
  - formatação de datas para PT-BR
  - montagem das mensagens de e-mail
  - disparo assíncrono de confirmação
"""

import threading
from datetime import date

from app.core.email import enviar
from app.services.email_template import montar_html

_DIAS = [
    "segunda-feira", "terça-feira", "quarta-feira",
    "quinta-feira", "sexta-feira", "sábado", "domingo",
]
_MESES = [
    "janeiro", "fevereiro", "março", "abril", "maio", "junho",
    "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
]


def _data_bonita(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f"{_DIAS[d.weekday()]}, {d.day} de {_MESES[d.month - 1]}"


def _dados_studio() -> dict:
    """Lê config do banco (importação local para evitar ciclo)."""
    from app.database.connection import get_conn
    import json

    with get_conn() as conn:
        row = conn.execute("SELECT valor FROM kv WHERE nome = 'config'").fetchone()
    cfg = json.loads(row["valor"]) if row else {}
    return {
        "nome": cfg.get("nome") or "Bárbara Studio Beauty",
        "endereco": cfg.get("endereco", ""),
        "whatsapp": cfg.get("whatsapp", ""),
    }


def montar_mensagem(ag: dict, tipo: str) -> tuple[str, str, str]:
    """
    Monta assunto + corpo em texto + corpo em HTML do e-mail.
    tipo: 'confirmacao' | 'lembrete'
    """
    studio = _dados_studio()
    quando = _data_bonita(ag["data"])
    if ag.get("horario"):
        quando += f" às {ag['horario']}"
    primeiro_nome = ag["nome"].split()[0]

    if tipo == "confirmacao":
        assunto = f"Seu horário está confirmado – {studio['nome']}"
        abertura = f"Oi, {primeiro_nome}! Seu horário foi confirmado."
    else:
        assunto = f"Lembrete: seu horário é amanhã – {studio['nome']}"
        abertura = f"Oi, {primeiro_nome}! Passando para lembrar do seu horário de amanhã."

    linhas = [abertura, "", f"Serviço: {ag['servico']}", f"Quando: {quando}"]

    if studio["endereco"]:
        linhas.append(f"Onde: {studio['endereco']}")

    whats = f" ou chame no WhatsApp {studio['whatsapp']}." if studio["whatsapp"] else "."
    linhas += [
        "",
        f"Se precisar remarcar, responda este e-mail{whats}",
        "",
        f"Até lá!\n{studio['nome']}",
    ]

    html = montar_html(
        tipo=tipo,
        primeiro_nome=primeiro_nome,
        servico=ag["servico"],
        quando=quando,
        studio=studio,
    )
    return assunto, "\n".join(linhas), html


def disparar_confirmacao(ag: dict) -> None:
    """Envia e-mail de confirmação em thread separada (não bloqueia a resposta)."""
    def _enviar():
        assunto, corpo, html = montar_mensagem(ag, "confirmacao")
        enviar(ag["email"], assunto, corpo, html)

    threading.Thread(target=_enviar, daemon=True).start()


def row_para_dict(row) -> dict:
    """Converte sqlite3.Row em dict com chave camelCase para o front-end."""
    d = dict(row)
    d["criadoEm"] = d.pop("criado_em")
    d.pop("lembrete_enviado", None)
    return d
