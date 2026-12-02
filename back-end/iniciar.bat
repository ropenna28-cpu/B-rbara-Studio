@echo off
cd /d "%~dp0"
echo ======================================
echo   Barbara Studio Beauty - Back-end
echo ======================================
if not exist ".venv" (
  echo [1/3] Criando ambiente virtual...
  python -m venv .venv
) else (
  echo [1/3] Ambiente virtual ja existe.
)
echo [2/3] Ativando ambiente virtual...
call .venv\Scripts\activate.bat
echo [3/3] Instalando dependencias...
pip install -r requirements.txt --quiet
if not exist ".env" (
  copy .env.example .env >nul
  echo Criei o arquivo .env - abra e preencha antes de usar de verdade.
)
echo.
echo Servidor em http://localhost:8000  (documentacao em /docs)
echo Ctrl+C para parar.
uvicorn app.main:app --reload --port 8000
