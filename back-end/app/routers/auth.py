"""
Router de autenticação.

Endpoints:
  POST /api/login  →  retorna token JWT-like (HMAC)
"""

from fastapi import APIRouter, HTTPException, Request

from app.core.security import checar_limite, criar_token, ip_de, verificar_credenciais
from app.models.auth import LoginInput, TokenOutput

router = APIRouter(prefix="/api", tags=["Auth"])


@router.post("/login", response_model=TokenOutput)
def login(body: LoginInput, request: Request) -> TokenOutput:
    """
    Autentica a administradora.
    - Máximo de 8 tentativas por IP a cada 10 minutos.
    - Comparação resistente a timing attack (hmac.compare_digest).
    """
    ip = ip_de(request)

    if not checar_limite(f"login:{ip}", maximo=8, janela_segundos=600):
        raise HTTPException(
            status_code=429,
            detail="Muitas tentativas. Aguarde alguns minutos.",
        )

    if not verificar_credenciais(body.email, body.senha):
        raise HTTPException(
            status_code=401,
            detail="E-mail ou senha incorretos.",
        )

    return TokenOutput(token=criar_token())
