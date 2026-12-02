import { useEffect, useState } from 'react';
import { servicosPadrao, catalogoPadrao } from './defaults.js';
import { chamar, lerToken, modoApi } from './api.js';

// Camada de dados. Dois modos:
//  - modo API (VITE_API_URL definido): lê e grava no servidor; o navegador guarda só uma cópia para abrir rápido.
//  - modo local: tudo fica no navegador (protótipo).
const CHAVES = { servicos: 'barbara-servicos', catalogo: 'barbara-catalogo', agendamentos: 'barbara-bookings', config: 'barbara-config' };
const EVENTO = 'barbara-dados';
const NO_SERVIDOR = new Set(['servicos', 'catalogo', 'config']);
const memoria = {};

export function ler(nome, padrao) {
  if (nome in memoria) return memoria[nome] ?? padrao;
  try {
    const bruto = localStorage.getItem(CHAVES[nome]);
    return bruto === null ? padrao : (JSON.parse(bruto) ?? padrao);
  } catch {
    return padrao;
  }
}

function gravarLocal(nome, valor) {
  try {
    localStorage.setItem(CHAVES[nome], JSON.stringify(valor));
    return true;
  } catch {
    return false; // armazenamento cheio (fotos muito grandes)
  }
}

const avisar = () => window.dispatchEvent(new Event(EVENTO));
const erroServidor = (mensagem) => window.dispatchEvent(new CustomEvent('barbara-erro', { detail: mensagem }));

export function salvar(nome, valor) {
  if (modoApi && NO_SERVIDOR.has(nome)) {
    memoria[nome] = valor;
    gravarLocal(nome, valor); // cópia para abrir rápido; se não couber, o servidor continua valendo
    avisar();
    chamar('PUT', `/${nome}`, valor, true).then((r) => { if (!r.ok) erroServidor(r.erro || 'Não foi possível salvar no servidor.'); });
    return true;
  }
  if (!gravarLocal(nome, valor)) return false;
  memoria[nome] = valor;
  avisar();
  return true;
}

async function buscarDoServidor(nome) {
  const r = await chamar('GET', `/${nome}`, undefined, nome === 'agendamentos');
  if (!r.ok) return;
  // servicos/catalogo/config vêm como null quando ainda não foram editados: vale o padrão
  memoria[nome] = r.dados;
  if (nome !== 'agendamentos') gravarLocal(nome, r.dados);
  avisar();
}

export function useDado(nome, padrao) {
  const [valor, setValor] = useState(() => ler(nome, padrao));
  useEffect(() => {
    const atualizar = () => setValor(ler(nome, padrao));
    window.addEventListener(EVENTO, atualizar);
    window.addEventListener('storage', atualizar);
    const buscar = () => { if (modoApi && (nome !== 'agendamentos' || lerToken())) buscarDoServidor(nome); };
    buscar();
    // pedidos novos chegam enquanto o painel está aberto: confere de tempos em tempos e ao voltar para a aba
    const relogio = nome === 'agendamentos' && modoApi ? setInterval(buscar, 30000) : null;
    if (relogio) window.addEventListener('focus', buscar);
    return () => {
      if (relogio) { clearInterval(relogio); window.removeEventListener('focus', buscar); }
      window.removeEventListener(EVENTO, atualizar);
      window.removeEventListener('storage', atualizar);
    };
  }, [nome]); // eslint-disable-line react-hooks/exhaustive-deps
  return valor;
}

// Serviços visíveis no site (os ocultos pela administradora não aparecem).
export function useServicos() {
  return useDado('servicos', servicosPadrao).filter((item) => item.on !== false);
}

export function useCatalogo() {
  return useDado('catalogo', catalogoPadrao);
}

// ---------- Agendamentos
export async function criarAgendamento(dados) {
  if (modoApi) {
    const r = await chamar('POST', '/agendamentos', dados);
    return r.ok ? { ok: true } : { ok: false, erro: r.erro || 'Não foi possível enviar o pedido.' };
  }
  const todos = ler('agendamentos', []);
  todos.push({ ...dados, id: Date.now(), status: 'pendente', criadoEm: new Date().toISOString() });
  return salvar('agendamentos', todos) ? { ok: true } : { ok: false, erro: 'Sem espaço para guardar o pedido.' };
}

export async function atualizarAgendamento(id, status, horario = '') {
  if (modoApi) {
    const r = await chamar('PATCH', `/agendamentos/${id}`, { status, horario }, true);
    if (r.ok) await buscarDoServidor('agendamentos');
    return r.ok ? { ok: true } : { ok: false, erro: r.erro || 'Não foi possível atualizar.' };
  }
  const todos = ler('agendamentos', []).map((a) => (a.id === id ? { ...a, status, horario: horario || a.horario || '' } : a));
  salvar('agendamentos', todos);
  return { ok: true };
}

// ---------- Horários disponíveis
// No modo servidor quem calcula é o back-end (app/services/disponibilidade.py).
// No modo local, a mesma regra roda aqui com os dados do navegador.
const PASSO_MIN = 30;
const DURACAO_PADRAO = 120;
const HORARIOS_PADRAO = [
  { de: '09:00', ate: '18:00', on: true }, { de: '09:00', ate: '18:00', on: true }, { de: '09:00', ate: '18:00', on: true },
  { de: '09:00', ate: '18:00', on: true }, { de: '09:00', ate: '18:00', on: true }, { de: '09:00', ate: '14:00', on: true },
  { de: '—', ate: '—', on: false },
];
const paraMin = (t) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(t || '') ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null);
const paraHora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function duracaoEmMinutos(texto) {
  const t = String(texto || '').toLowerCase();
  const h = t.match(/(\d+)\s*h/);
  const m = t.match(/(\d+)\s*min/);
  return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0) || DURACAO_PADRAO;
}

function horariosLocais(data, servico) {
  const [a, m, d] = data.split('-').map(Number);
  const dia = new Date(a, m - 1, d);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  if (Number.isNaN(dia.getTime()) || dia < hoje) return { aberto: false, horarios: [] };

  const tabela = ler('config', {}).horarios || HORARIOS_PADRAO;
  let h = tabela[(dia.getDay() + 6) % 7]; // painel começa na segunda
  if (Array.isArray(h)) h = { de: h[1], ate: h[2], on: h[3] };
  const abre = paraMin(h?.de);
  const fecha = paraMin(h?.ate);
  if (!h?.on || abre === null || fecha === null || fecha <= abre) return { aberto: false, horarios: [] };

  const servicos = ler('servicos', servicosPadrao);
  const dur = (nome) => duracaoEmMinutos(servicos.find((s) => s.name === nome)?.duracao);
  const ocupados = ler('agendamentos', [])
    .filter((x) => x.data === data && x.status !== 'recusado' && paraMin(x.horario) !== null)
    .map((x) => [paraMin(x.horario), paraMin(x.horario) + dur(x.servico)]);

  const agora = new Date();
  const agoraMin = dia.getTime() === hoje.getTime() ? agora.getHours() * 60 + agora.getMinutes() : -1;
  const tamanho = dur(servico);
  const horarios = [];
  for (let ini = abre; ini + tamanho <= fecha; ini += PASSO_MIN) {
    const fim = ini + tamanho;
    if (ini > agoraMin && !ocupados.some(([oi, of]) => ini < of && oi < fim)) horarios.push(paraHora(ini));
  }
  return { aberto: true, horarios };
}

export async function buscarHorarios(data, servico) {
  if (!data || !servico) return { ok: true, aberto: true, horarios: [] };
  if (modoApi) {
    const q = new URLSearchParams({ data, servico });
    const r = await chamar('GET', `/agendamentos/disponiveis?${q}`);
    return r.ok ? { ok: true, ...r.dados } : { ok: false, aberto: true, horarios: [], erro: r.erro || 'Não foi possível carregar os horários.' };
  }
  return { ok: true, ...horariosLocais(data, servico) };
}
