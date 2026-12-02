#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

echo "======================================"
echo "  Barbara Studio Beauty - Back-end"
echo "======================================"
echo

# Cria o venv só na primeira vez
if [ ! -d ".venv" ]; then
    echo "[1/3] Criando ambiente virtual..."
    python3 -m venv .venv
else
    echo "[1/3] Ambiente virtual já existe."
fi

echo "[2/3] Ativando ambiente virtual..."
source .venv/bin/activate

echo "[3/3] Instalando dependências..."
pip install -r requirements.txt --quiet

echo
echo "Servidor iniciando em http://localhost:8000"
echo "Documentação em    http://localhost:8000/docs"
echo "Pressione Ctrl+C para parar."
echo

uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
