"""
Horários disponíveis para agendamento.

Um horário está livre quando:
  - o dia está aberto no "Horário de atendimento" do painel;
  - o serviço inteiro cabe antes do fechamento;
  - não encosta em nenhum outro pedido pendente ou confirmado do mesmo dia;
  - (hoje) ainda não passou.
"""

import json
import re
from datetime import date, datetime, timedelta, timezone

from app.database.connection import get_conn

_FUSO = timezone(timedelta(hours=-3))
PASSO_MIN = 30          # de quanto em quanto tempo os horários são oferecidos
DURACAO_PADRAO = 120    # minutos, quando o serviço não informa a duração
_HORA_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")

# Mesmos padrões do site (src/data/defaults.js), usados enquanto a Bárbara
# ainda não editou nada no painel.
_HORARIOS_PADRAO = [
    {"dia": "Segunda", "de": "09:00", "ate": "18:00", "on": True},
    {"dia": "Terça", "de": "09:00", "ate": "18:00", "on": True},
    {"dia": "Quarta", "de": "09:00", "ate": "18:00", "on": True},
    {"dia": "Quinta", "de": "09:00", "ate": "18:00", "on": True},
    {"dia": "Sexta", "de": "09:00", "ate": "18:00", "on": True},
    {"dia": "Sábado", "de": "09:00", "ate": "14:00", "on": True},
    {"dia": "Domingo", "de": "—", "ate": "—", "on": False},
]
_DURACOES_PADRAO = {
    "Volume Brasileiro": "2h 30min",
    "Modelo rímel": "2h 30min",
    "Volume Fox": "2h",
    "Volume 3D": "2h",
    "Volume 4D": "2h 30min",
}


def _ler_kv(conn, nome: str):
    row = conn.execute("SELECT valor FROM kv WHERE nome = ?", (nome,)).fetchone()
    return json.loads(row["valor"]) if row else None


def _minutos(hhmm: str) -> int | None:
    if not isinstance(hhmm, str) or not _HORA_RE.match(hhmm.strip()):
        return None
    h, m = hhmm.strip().split(":")
    return int(h) * 60 + int(m)


def _hhmm(minutos: int) -> str:
    return f"{minutos // 60:02d}:{minutos % 60:02d}"


def duracao_em_minutos(texto: str | None) -> int:
    """'2h 30min' → 150, '1h' → 60, '45min' → 45."""
    if not texto:
        return DURACAO_PADRAO
    t = texto.lower()
    h = re.search(r"(\d+)\s*h", t)
    m = re.search(r"(\d+)\s*min", t)
    total = (int(h.group(1)) * 60 if h else 0) + (int(m.group(1)) if m else 0)
    return total or DURACAO_PADRAO


def _expediente(config: dict | None, dia: date) -> tuple[int, int] | None:
    horarios = (config or {}).get("horarios") or _HORARIOS_PADRAO
    if len(horarios) < 7:
        return None
    h = horarios[dia.weekday()]  # 0 = segunda … 6 = domingo, mesma ordem do painel
    if isinstance(h, list):
        h = {"de": h[1], "ate": h[2], "on": h[3]}
    if not h.get("on"):
        return None
    ini, fim = _minutos(h.get("de")), _minutos(h.get("ate"))
    if ini is None or fim is None or fim <= ini:
        return None
    return ini, fim


def horarios_livres(data_iso: str, servico: str) -> dict:
    """Retorna {"aberto": bool, "horarios": ["09:00", ...]}."""
    try:
        dia = date.fromisoformat(data_iso)
    except ValueError:
        return {"aberto": False, "horarios": []}

    agora = datetime.now(_FUSO)
    if dia < agora.date():
        return {"aberto": False, "horarios": []}

    with get_conn() as conn:
        config = _ler_kv(conn, "config")
        servicos = _ler_kv(conn, "servicos")
        ocupados_rows = conn.execute(
            "SELECT servico, horario FROM agendamentos "
            "WHERE data = ? AND status != 'recusado' AND horario != ''",
            (data_iso,),
        ).fetchall()

    expediente = _expediente(config, dia)
    if not expediente:
        return {"aberto": False, "horarios": []}
    abre, fecha = expediente

    duracoes = dict(_DURACOES_PADRAO)
    for s in servicos or []:
        if isinstance(s, dict) and s.get("name"):
            duracoes[s["name"]] = s.get("duracao") or ""

    def dur(nome: str) -> int:
        return duracao_em_minutos(duracoes.get(nome))

    ocupados = []
    for r in ocupados_rows:
        ini = _minutos(r["horario"])
        if ini is not None:
            ocupados.append((ini, ini + dur(r["servico"])))

    tamanho = dur(servico)
    agora_min = agora.hour * 60 + agora.minute if dia == agora.date() else -1

    livres = []
    inicio = abre
    while inicio + tamanho <= fecha:
        fim = inicio + tamanho
        choca = any(inicio < o_fim and o_ini < fim for o_ini, o_fim in ocupados)
        if not choca and inicio > agora_min:
            livres.append(_hhmm(inicio))
        inicio += PASSO_MIN

    return {"aberto": True, "horarios": livres}
