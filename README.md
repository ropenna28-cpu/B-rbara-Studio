# Bárbara Studio Beauty

Site e painel de agendamentos de um studio de extensão de cílios.

- **Site** (React + Vite): página inicial, catálogo, serviços e agendamento online com os horários livres.
- **Painel da administradora** (`/admin`): agenda da semana, pedidos pendentes, clientes, financeiro, serviços, fotos e configurações.
- **Back-end** (FastAPI + SQLite): guarda os agendamentos e envia e-mails de confirmação e lembrete pelo [Resend](https://resend.com).

## Estrutura

```
Barbara-Studio-Beauty/
├── back-end/                 API em Python (FastAPI)
│   ├── app/
│   │   ├── core/             configuração, segurança (login/token) e envio de e-mail
│   │   ├── database/         conexão com o SQLite e criação das tabelas
│   │   ├── models/           formatos dos dados (Pydantic)
│   │   ├── routers/          rotas da API (/api/...)
│   │   ├── services/         regras: horários livres, mensagens, modelo do e-mail, lembretes
│   │   └── main.py           ponto de entrada
│   ├── .env.example          modelo das variáveis do back-end
│   ├── iniciar.bat           sobe o servidor no Windows
│   ├── iniciar.sh            sobe o servidor no Linux/macOS
│   └── requirements.txt
├── public/                   imagens e ícones servidos como estão
├── src/                      site em React
│   ├── admin/                painel da administradora
│   ├── components/           componentes compartilhados
│   ├── config/               sessão da administradora
│   ├── data/                 ligação com a API e dados padrão
│   ├── pages/                páginas públicas (início, agendar, entrar...)
│   ├── routes/               rotas do site
│   └── styles/               estilos globais
├── .env.example              modelo da variável do site
├── package.json
└── vite.config.js
```

## Como rodar no computador

Precisa de **Node.js 20.19+** e **Python 3.10+**.

### 1. Back-end

```powershell
cd back-end
copy .env.example .env      # depois abra o .env e preencha
.\iniciar.bat
```

O `iniciar.bat` cria o ambiente virtual, instala as dependências e sobe a API em `http://localhost:8000`. A documentação interativa fica em `http://localhost:8000/docs`.

### 2. Site

Em outro terminal, na pasta raiz do projeto:

```powershell
copy .env.example .env
npm install
npm run dev
```

Abra `http://localhost:5173`. O painel fica em `/entrar`, com o e-mail e a senha do `back-end/.env`.

> Sem o `.env` na raiz, o site roda em **modo local**: tudo fica salvo só no navegador. Serve para ver o visual, mas não envia e-mails.

## Variáveis de ambiente

| Arquivo | Variável | Para que serve |
| --- | --- | --- |
| `.env` | `VITE_API_URL` | Endereço do back-end |
| `back-end/.env` | `ADMIN_EMAIL` / `ADMIN_SENHA` | Login do painel |
| | `CORS_ORIGEM` | Endereço do site que pode chamar a API |
| | `RESEND_API_KEY` | Chave do Resend (sem ela, os e-mails só aparecem no terminal) |
| | `EMAIL_REMETENTE` | Remetente dos e-mails (precisa ser de um domínio verificado no Resend) |
| | `HORA_LEMBRETE` | Hora em que os lembretes do dia seguinte saem |

Os arquivos `.env` têm senhas e chaves e **nunca vão para o GitHub** (estão no `.gitignore`).

## Como funciona o agendamento

1. A cliente escolhe o serviço e o dia em `/agendar`, e o site mostra só os horários livres. A conta usa o horário de atendimento configurado no painel, a duração de cada serviço e os pedidos que já existem.
2. O pedido chega como **pendente** no painel.
3. Ao **aceitar**, a cliente recebe o e-mail de confirmação.
4. No dia anterior, sai um e-mail de lembrete automático.
5. O painel também tem botões para avisar de novo por WhatsApp ou e-mail.

## Rotas do site

| Caminho | Página |
| --- | --- |
| `/` | Início, sobre, catálogo e serviços |
| `/agendar` | Agendamento (`/agendar?servico=Volume%20Fox` já escolhe o serviço) |
| `/entrar` | Login da administradora |
| `/admin` | Painel |
| `/pagamento` | Formas de pagamento (demonstrativa) |

## Publicação

| Parte | Onde | Observação |
| --- | --- | --- |
| Banco | PostgreSQL no Render (Free) | o SQLite não serve lá: os arquivos são apagados a cada reinício |
| API | Web Service no Render (Free) | Root Directory `back-end` |
| Site | Vercel | Root Directory vazio (o site fica na raiz) |
| E-mails | Resend | para enviar a qualquer cliente, verifique um domínio |

O back-end escolhe o banco sozinho: com `DATABASE_URL` usa PostgreSQL, e sem ela usa SQLite.

**Render, Web Service:**
- Build Command: `pip install -r requirements.txt`
- Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Variáveis: `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_SENHA`, `RESEND_API_KEY`, `EMAIL_REMETENTE`, `CORS_ORIGEM`, `HORA_LEMBRETE`, `LEMBRETE_CHAVE`

**Vercel:** variável `VITE_API_URL` com o endereço da API no Render. Mudou a variável? Faça **Redeploy**.

**Lembretes no plano Free:** o Render desliga a API depois de 15 minutos sem acesso. Crie uma tarefa em [cron-job.org](https://cron-job.org) que chame, de hora em hora:

```
https://ENDERECO-DA-API.onrender.com/api/lembretes/disparar?chave=SUA_LEMBRETE_CHAVE
```

O banco Free do Render expira 30 dias depois de criado. Antes disso, faça backup ou mude de plano.
