"""
Modelo HTML dos e-mails para as clientes (confirmação e lembrete).
Usa só tabelas e estilos inline, para funcionar no Gmail, Outlook e iCloud.
"""

from html import escape
import re

# Cores do site (studio.css)
_FUNDO = "#f7f1f4"
_PAINEL = "#eadce3"
_ROSA = "#cb82a7"
_MALVA = "#ad879b"
_AMEIXA = "#785f6d"
_BRANCO = "#ffffff"
_FONTE = "'Helvetica Neue', Helvetica, Arial, sans-serif"


def _link_whatsapp(numero: str) -> str:
    digitos = re.sub(r"\D", "", numero or "")
    if not digitos:
        return ""
    if not digitos.startswith("55"):
        digitos = "55" + digitos
    return f"https://wa.me/{digitos}"


def _linha_detalhe(rotulo: str, valor: str, ultima: bool = False) -> str:
    borda = "" if ultima else f"border-bottom:1px solid {_PAINEL};"
    return f"""
      <tr>
        <td style="padding:14px 0;{borda}font:700 11px/1.4 {_FONTE};letter-spacing:.14em;text-transform:uppercase;color:{_MALVA};width:96px;vertical-align:top;">{escape(rotulo)}</td>
        <td style="padding:14px 0;{borda}font:600 15px/1.5 {_FONTE};color:{_AMEIXA};vertical-align:top;">{escape(valor)}</td>
      </tr>"""


def montar_html(*, tipo: str, primeiro_nome: str, servico: str, quando: str, studio: dict) -> str:
    if tipo == "confirmacao":
        selo = "Horário confirmado"
        titulo = f"Oi, {primeiro_nome}! Está tudo certo."
        texto = "Seu horário foi confirmado. Já estamos esperando por você."
        previa = f"Seu horário de {servico} está confirmado: {quando}."
    else:
        selo = "Lembrete"
        titulo = f"Oi, {primeiro_nome}! É amanhã."
        texto = "Passando para lembrar do seu horário. Até lá!"
        previa = f"Lembrete: {servico} amanhã, {quando}."

    detalhes = [("Serviço", servico), ("Quando", quando)]
    if studio.get("endereco"):
        detalhes.append(("Onde", studio["endereco"]))
    linhas = "".join(
        _linha_detalhe(r, v, ultima=(i == len(detalhes) - 1)) for i, (r, v) in enumerate(detalhes)
    )

    zap = _link_whatsapp(studio.get("whatsapp", ""))
    botao = ""
    if zap:
        botao = f"""
          <tr><td align="center" style="padding:8px 40px 4px;">
            <a href="{escape(zap)}" style="display:inline-block;background:{_AMEIXA};color:{_BRANCO};text-decoration:none;font:700 14px/1 {_FONTE};padding:16px 30px;border-radius:999px;">Falar no WhatsApp</a>
          </td></tr>"""
    remarcar = "Precisa remarcar? É só responder este e-mail" + (" ou chamar no WhatsApp." if zap else ".")

    nome = escape(studio.get("nome") or "Bárbara Studio Beauty")

    return f"""<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(selo)}</title></head>
<body style="margin:0;padding:0;background:{_FUNDO};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">{escape(previa)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{_FUNDO};">
    <tr><td align="center" style="padding:40px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">

        <tr><td align="center" style="padding:0 0 28px;">
          <div style="font:800 28px/1 {_FONTE};letter-spacing:-1.5px;color:{_AMEIXA};">BÁRBARA<span style="color:{_ROSA};font-size:18px;vertical-align:top;padding-left:3px;">&#10022;</span></div>
          <div style="font:700 10px/1 {_FONTE};letter-spacing:.38em;color:{_MALVA};padding-top:8px;">STUDIO BEAUTY</div>
        </td></tr>

        <tr><td style="background:{_BRANCO};border-radius:24px;box-shadow:0 10px 30px rgba(120,95,109,.10);">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="height:6px;background:{_ROSA};border-radius:24px 24px 0 0;font-size:0;line-height:0;">&nbsp;</td></tr>
            <tr><td align="center" style="padding:36px 40px 0;">
              <span style="display:inline-block;background:{_FUNDO};color:{_ROSA};font:700 11px/1 {_FONTE};letter-spacing:.16em;text-transform:uppercase;padding:9px 16px;border-radius:999px;">&#10022; {escape(selo)}</span>
            </td></tr>
            <tr><td align="center" style="padding:20px 40px 0;font:800 26px/1.25 {_FONTE};letter-spacing:-.5px;color:{_AMEIXA};">{escape(titulo)}</td></tr>
            <tr><td align="center" style="padding:12px 40px 0;font:400 15px/1.6 {_FONTE};color:{_MALVA};">{escape(texto)}</td></tr>
            <tr><td style="padding:28px 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{_FUNDO};border-radius:16px;">
                <tr><td style="padding:6px 22px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">{linhas}
                  </table>
                </td></tr>
              </table>
            </td></tr>{botao}
            <tr><td align="center" style="padding:18px 40px 36px;font:400 13px/1.6 {_FONTE};color:{_MALVA};">{escape(remarcar)}</td></tr>
          </table>
        </td></tr>

        <tr><td align="center" style="padding:26px 16px 0;font:400 12px/1.6 {_FONTE};color:{_MALVA};">
          Com carinho,<br><b style="color:{_AMEIXA};">{nome}</b>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>"""
