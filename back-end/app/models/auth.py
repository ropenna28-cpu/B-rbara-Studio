"""
Schemas Pydantic para autenticação.
"""

from pydantic import BaseModel


class LoginInput(BaseModel):
    email: str = ""
    senha: str = ""


class TokenOutput(BaseModel):
    token: str
