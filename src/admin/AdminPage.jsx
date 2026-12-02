import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Bell, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Coins, Download, Eye, EyeOff,
  Home, Image as ImageIcon, LogOut, Mail, Menu, MessageCircle, Package, Pencil, Plus, Search, Settings, Sparkles,
  Trash2, TrendingUp, Upload, UserPlus, Users, X, MapPin,
} from 'lucide-react';
import { ehAdmin, sairDaSessao } from '../config/sessao.js';
import { catalogoPadrao, servicosPadrao } from '../data/defaults.js';
import { atualizarAgendamento, salvar, useDado } from '../data/store.js';
import { chamar, modoApi } from '../data/api.js';
import { agendamentosExemplo, dinheiro, doIso, foneLink, iniciais, inicioDaSemana, iso, lerImagem, mensagemWhats, precoNum, quando, somaDias } from './util.js';
import './admin.css';

const Ic = ({ as: C, size }) => <C className="i" aria-hidden="true" style={size ? { width: size, height: size } : undefined} />;
const TITULOS = {
  inicio: ['Olá, Bárbara', 'Aqui está o resumo do seu studio hoje.'],
  agenda: ['Agenda', 'Gerencie horários e solicitações.'],
  clientes: ['Clientes', 'Quem já pediu um horário pelo site.'],
  produtos: ['Serviços e produtos', 'Tudo o que aparece no site é cadastrado aqui.'],
  catalogo: ['Catálogo de fotos', 'As imagens do carrossel do site.'],
  financeiro: ['Financeiro', 'Calculado a partir dos atendimentos confirmados.'],
  config: ['Configurações', 'Dados do studio e horário de atendimento.'],
};
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const HORARIOS_PADRAO = [['Segunda', '09:00', '18:00', true], ['Terça', '09:00', '18:00', true], ['Quarta', '09:00', '18:00', true], ['Quinta', '09:00', '18:00', true], ['Sexta', '09:00', '18:00', true], ['Sábado', '09:00', '14:00', true], ['Domingo', '—', '—', false]];
const CONFIG_PADRAO = { nome: 'Bárbara Studio Beauty', whatsapp: '', instagram: '', endereco: '', horarios: HORARIOS_PADRAO };

function Barras({ valores, rotulos, atual, formato }) {
  const max = Math.max(...valores, 1);
  return (
    <>
      <div className="bars">
        {valores.map((v, i) => (
          <div key={i} className={i === atual ? 'cur' : ''}><b>{formato(v)}</b><span style={{ height: `${(v / max) * 135}px` }} /></div>
        ))}
      </div>
      <div className="axis">{rotulos.map((l) => <em key={l}>{l}</em>)}</div>
    </>
  );
}
const curto = (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v));
const rotuloStatus = { confirmado: 'Confirmado', pendente: 'Pendente', recusado: 'Recusado' };
const classeStatus = { confirmado: '', pendente: 'wa', recusado: 'no' };

// Só abre com a sessão da administradora (criada pelo login em /entrar).
export default function AdminGate() {
  return ehAdmin() ? <AdminPage /> : <Navigate to="/entrar" replace />;
}

function AdminPage() {
  const navigate = useNavigate();
  const [view, setView] = useState('inicio');
  const [menuAberto, setMenuAberto] = useState(false);
  const [aviso, setAviso] = useState(null);
  const [busca, setBusca] = useState('');

  const servicos = useDado('servicos', servicosPadrao);
  const catalogo = useDado('catalogo', catalogoPadrao);
  const agend = useDado('agendamentos', []);
  const config = { ...CONFIG_PADRAO, ...useDado('config', {}) };

  const timer = useRef(null);
  function toast(texto) {
    setAviso(texto);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAviso(null), 2600);
  }
  function guardar(nome, valor, ok) {
    if (salvar(nome, valor)) { if (ok) toast(ok); } else toast('Sem espaço para guardar. Use fotos menores.');
  }

  useEffect(() => {
    const expirou = () => { sairDaSessao(); navigate('/entrar'); };
    const erro = (e) => toast(e.detail);
    window.addEventListener('barbara-expirou', expirou);
    window.addEventListener('barbara-erro', erro);
    return () => { window.removeEventListener('barbara-expirou', expirou); window.removeEventListener('barbara-erro', erro); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const preco = useMemo(() => Object.fromEntries(servicos.map((s) => [s.name, precoNum(s.price)])), [servicos]);
  const confirmados = agend.filter((a) => a.status === 'confirmado');
  const pendentes = agend.filter((a) => (a.status || 'pendente') === 'pendente');
  const hojeIso = iso(new Date());

  const ir = (v) => { setView(v); setMenuAberto(false); window.scrollTo(0, 0); };
  const sair = () => { sairDaSessao(); navigate('/'); };
  const responder = async (id, status, horario = '') => {
    const a = agend.find((x) => x.id === id);
    const r = await atualizarAgendamento(id, status, horario);
    if (!r.ok) return toast(r.erro);
    if (status !== 'confirmado') return toast('Solicitação recusada.');
    toast(modoApi ? `${a.nome} confirmada. O e-mail de confirmação já foi enviado.` : `${a.nome} confirmada. Use "Avisar" para chamar no WhatsApp.`);
  };

  // ---- Clientes (agrupadas pelo e-mail ou nome dos agendamentos)
  const clientes = useMemo(() => {
    const mapa = new Map();
    agend.forEach((a) => {
      const chave = (a.email || a.nome).toLowerCase();
      const c = mapa.get(chave) || { nome: a.nome, telefone: a.telefone, email: a.email || '', visitas: 0, total: 0, ultimo: '', servico: '' };
      if (a.status === 'confirmado') {
        c.visitas += 1;
        c.total += preco[a.servico] || 0;
        if (a.data >= c.ultimo) { c.ultimo = a.data; c.servico = a.servico; }
      } else if (!c.servico) c.servico = a.servico;
      mapa.set(chave, c);
    });
    return [...mapa.values()];
  }, [agend, preco]);

  // ---- Financeiro / início
  const receitaDe = (lista) => lista.reduce((t, a) => t + (preco[a.servico] || 0), 0);
  const hoje = new Date();
  const semanaIni = inicioDaSemana(hoje);
  const periodo = (de, ate) => confirmados.filter((a) => a.data >= iso(de) && a.data < iso(ate));
  const semanas8 = Array.from({ length: 8 }, (_, i) => {
    const ini = somaDias(semanaIni, (i - 7) * 7);
    return receitaDe(periodo(ini, somaDias(ini, 7)));
  });
  const mesIni = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const mesFim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1);
  const receitaMes = receitaDe(periodo(mesIni, mesFim));
  const hojeLista = agend.filter((a) => a.data === hojeIso && a.status !== 'recusado');
  const ranking = Object.entries(confirmados.reduce((m, a) => ({ ...m, [a.servico]: (m[a.servico] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const voltar = clientes.filter((c) => c.ultimo && (hoje - doIso(c.ultimo)) / 864e5 >= 18).slice(0, 4);

  return (
    <div className="adm">
      <div className="app">
        <aside className={`side${menuAberto ? ' open' : ''}`}>
          <div className="brand"><b>BÁRBARA<i>✦</i></b><small>STUDIO BEAUTY</small></div>
          <p className="sec">Principal</p>
          <nav className="nav">
            <button className={view === 'inicio' ? 'on' : ''} onClick={() => ir('inicio')}><Ic as={Home} />Início</button>
            <button className={view === 'agenda' ? 'on' : ''} onClick={() => ir('agenda')}><Ic as={CalendarDays} />Agenda{pendentes.length > 0 && <span className="badge">{pendentes.length}</span>}</button>
            <button className={view === 'clientes' ? 'on' : ''} onClick={() => ir('clientes')}><Ic as={Users} />Clientes</button>
            <p className="sec" style={{ marginLeft: 0 }}>Site</p>
            <button className={view === 'produtos' ? 'on' : ''} onClick={() => ir('produtos')}><Ic as={Package} />Serviços e produtos</button>
            <button className={view === 'catalogo' ? 'on' : ''} onClick={() => ir('catalogo')}><Ic as={ImageIcon} />Catálogo de fotos</button>
            <p className="sec" style={{ marginLeft: 0 }}>Gestão</p>
            <button className={view === 'financeiro' ? 'on' : ''} onClick={() => ir('financeiro')}><Ic as={Coins} />Financeiro</button>
            <button className={view === 'config' ? 'on' : ''} onClick={() => ir('config')}><Ic as={Settings} />Configurações</button>
          </nav>
          <Link className="back-site" to="/"><Ic as={ArrowLeft} size={16} />Ver o site</Link>
          <div className="me" style={{ marginTop: 8 }}>
            <div className="av">B</div>
            <div><strong>Bárbara</strong><small>Administradora</small></div>
            <button onClick={sair} aria-label="Sair" title="Sair"><Ic as={LogOut} /></button>
          </div>
        </aside>

        <main className="main">
          <div className="top">
            <button className="ibtn menu" onClick={() => setMenuAberto((v) => !v)} aria-label="Menu"><Ic as={Menu} /></button>
            <div><h1>{TITULOS[view][0]}</h1><p>{TITULOS[view][1]}</p></div>
            <label className="search"><Ic as={Search} size={16} /><input placeholder="Buscar cliente" value={busca} onChange={(e) => { setBusca(e.target.value); if (view !== 'clientes') setView('clientes'); }} /></label>
            <button className="ibtn" aria-label="Avisos" onClick={() => ir('agenda')}><Ic as={Bell} />{pendentes.length > 0 && <i />}</button>
          </div>

          {view === 'inicio' && (
            <section className="view on">
              <div className="grid kpis">
                <div className="card kpi"><small>Agendamentos hoje</small><span className="ic"><Ic as={CalendarDays} /></span><strong>{hojeLista.length}</strong><span className="d m">{hojeLista.length ? 'no seu dia' : 'nenhum por enquanto'}</span></div>
                <div className="card kpi"><small>Faturamento do mês</small><span className="ic"><Ic as={Coins} /></span><strong>{dinheiro(receitaMes)}</strong><span className="d m">atendimentos confirmados</span></div>
                <div className="card kpi"><small>Clientes</small><span className="ic"><Ic as={UserPlus} /></span><strong>{clientes.length}</strong><span className="d m">já pediram horário</span></div>
                <div className="card kpi"><small>Pendentes</small><span className="ic"><Ic as={Clock} /></span><strong>{pendentes.length}</strong><span className="d m">aguardando sua resposta</span></div>
              </div>
              <div className="grid cols">
                <div className="card"><h3><Ic as={Coins} />Faturamento</h3><p className="sub">Últimas 8 semanas</p>
                  <Barras valores={semanas8} rotulos={semanas8.map((_, i) => `S${i + 1}`)} atual={7} formato={curto} /></div>
                <div className="card"><h3><Ic as={Clock} />Hoje</h3><p className="sub">Clientes do dia</p>
                  <div className="list">
                    {hojeLista.length === 0 && <p className="empty">Nenhum atendimento para hoje.</p>}
                    {hojeLista.map((a) => (
                      <div className="row" key={a.id}><div className="mini">{iniciais(a.nome)}</div><div><strong>{a.nome}</strong><small>{a.horario ? `${a.horario} · ` : ''}{a.servico}</small></div><span className={`tg ${classeStatus[a.status || 'pendente']}`}>{rotuloStatus[a.status || 'pendente']}</span></div>
                    ))}
                  </div></div>
              </div>
              <div className="grid cols3">
                <div className="card rank"><h3><Ic as={Sparkles} />Mais pedidos</h3><p className="sub">Atendimentos confirmados</p>
                  {ranking.length === 0 && <p className="empty">Ainda sem dados.</p>}
                  {ranking.map(([nome, n]) => <div className="r" key={nome}><b>{nome}</b><div className="bar"><i style={{ width: `${(n / ranking[0][1]) * 100}%` }} /></div><em>{n}</em></div>)}</div>
                <div className="card"><h3><Ic as={Users} />Podem voltar</h3><p className="sub">Mais de 18 dias desde a última vez</p>
                  <div className="list">
                    {voltar.length === 0 && <p className="empty">Ninguém por enquanto.</p>}
                    {voltar.map((c) => (
                      <div className="row" key={c.nome}><div className="mini">{iniciais(c.nome)}</div><div><strong>{c.nome}</strong><small>última vez: {doIso(c.ultimo).toLocaleDateString('pt-BR')}</small></div>
                        <a className="wapp" href={foneLink(c.telefone)} target="_blank" rel="noreferrer"><Ic as={MessageCircle} />Chamar</a></div>
                    ))}
                  </div></div>
                <div className="card"><h3><Ic as={Plus} />Atalhos</h3><p className="sub">O que fazer agora</p>
                  <div className="short">
                    <button className="btn" onClick={() => ir('produtos')}><Ic as={Plus} />Novo serviço ou produto</button>
                    <button className="btn light" onClick={() => ir('agenda')}><Ic as={CalendarDays} />Ver agenda da semana</button>
                    <button className="btn light" onClick={() => ir('financeiro')}><Ic as={Coins} />Abrir financeiro</button>
                  </div></div>
              </div>
            </section>
          )}

          {view === 'agenda' && <Agenda agend={agend} semanaIni={semanaIni} responder={responder} estudio={config} carregarExemplos={() => guardar('agendamentos', [...agend, ...agendamentosExemplo(servicos.length ? servicos : servicosPadrao)], 'Exemplos carregados.')} limparExemplos={() => guardar('agendamentos', agend.filter((a) => !a.exemplo), 'Exemplos removidos.')} temExemplos={agend.some((a) => a.exemplo)} toast={toast} />}

          {view === 'clientes' && (
            <section className="view on">
              <div className="card wrap">
                <table>
                  <thead><tr><th>Cliente</th><th>Último serviço</th><th>Visitas</th><th>Total gasto</th><th /></tr></thead>
                  <tbody>
                    {clientes.filter((c) => c.nome.toLowerCase().includes(busca.toLowerCase())).map((c) => (
                      <tr key={c.nome + c.telefone}>
                        <td><span className="n"><span className="mini">{iniciais(c.nome)}</span>{c.nome}</span></td>
                        <td>{c.servico || '—'}</td><td>{c.visitas}</td><td><b>{dinheiro(c.total)}</b></td>
                        <td style={{ display: 'flex', gap: 6 }}>
                          <a className="wapp" href={foneLink(c.telefone)} target="_blank" rel="noreferrer"><Ic as={MessageCircle} />WhatsApp</a>
                          {c.email && <a className="wapp" href={`mailto:${c.email}`}><Ic as={Mail} />E-mail</a>}
                        </td>
                      </tr>
                    ))}
                    {clientes.length === 0 && <tr><td colSpan="5"><small>As clientes aparecem aqui quando pedem um horário pelo site.</small></td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {view === 'produtos' && <Produtos servicos={servicos} guardar={guardar} />}
          {view === 'catalogo' && <Catalogo catalogo={catalogo} servicos={servicos} guardar={guardar} />}
          {view === 'financeiro' && <Financeiro confirmados={confirmados} recusados={agend.filter((a) => a.status === 'recusado')} receitaDe={receitaDe} semanaIni={semanaIni} ranking={ranking} toast={toast} />}
          {view === 'config' && <Config config={config} guardar={guardar} />}
        </main>
      </div>
      <div className={`toast${aviso ? ' show' : ''}`} role="status"><Ic as={Check} />{aviso}</div>
    </div>
  );
}

function Agenda({ agend, semanaIni, responder, estudio, carregarExemplos, limparExemplos, temExemplos, toast }) {
  const [offset, setOffset] = useState(0);
  const [horas, setHoras] = useState({});
  const [enviando, setEnviando] = useState(null); // id do agendamento sendo enviado
  const amanha = iso(somaDias(new Date(), 1));
  const hojeD = iso(new Date());
  const amanhaLista = agend.filter((a) => a.status === 'confirmado' && a.data === amanha);
  const proximas = agend.filter((a) => a.status === 'confirmado' && a.data >= hojeD).sort((x, y) => (x.data + (x.horario || '')).localeCompare(y.data + (y.horario || ''))).slice(0, 8);
  const ini = somaDias(semanaIni, offset * 7);
  const dias = DIAS.map((d, i) => ({ nome: d, data: somaDias(ini, i) }));
  const pendentes = agend.filter((a) => (a.status || 'pendente') === 'pendente');
  const linhas = [0, 1, 2, 3];

  async function avisarEmail(a, tipo) {
    if (!a.email) { toast('Esta cliente não informou e-mail.'); return; }
    const chave = `${a.id}-${tipo}`;
    setEnviando(chave);
    try {
      const r = await chamar('POST', `/agendamentos/${a.id}/avisar`, { tipo }, true);
      if (r.ok) {
        toast(`E-mail enviado para ${a.nome}!`);
      } else {
        toast(r.dados?.detail || r.erro || 'Falha ao enviar o e-mail.');
      }
    } catch {
      toast('Sem conexão com o servidor.');
    } finally {
      setEnviando(null);
    }
  }

  return (
    <section className="view on">
      <div className="toolbar">
        <div className="chips"><button className="chip" onClick={() => setOffset(offset - 1)} aria-label="Semana anterior"><Ic as={ChevronLeft} size={15} /></button><button className="chip on" onClick={() => setOffset(0)}>Esta semana</button><button className="chip" onClick={() => setOffset(offset + 1)} aria-label="Próxima semana"><Ic as={ChevronRight} size={15} /></button></div>
        {!modoApi && agend.length === 0 && <button className="btn sm" onClick={carregarExemplos}><Ic as={Sparkles} size={15} />Carregar exemplos</button>}
        {!modoApi && temExemplos && <button className="btn sm light" onClick={limparExemplos}><Ic as={Trash2} size={15} />Remover exemplos</button>}
      </div>
      <div className="card wk">
        <h3 style={{ marginBottom: 16 }}><Ic as={CalendarDays} />{dias[0].data.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })} a {dias[5].data.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</h3>
        <div className="week">
          <div />
          {dias.map((d) => <div className="h" key={d.nome}>{d.nome}<small>{d.data.getDate()}</small></div>)}
          {linhas.map((r) => (
            <FragmentoLinha key={r} r={r} dias={dias} agend={agend} />
          ))}
        </div>
        <div className="legend"><span><i />Confirmado</span><span><i className="p" />Pendente</span></div>
        <p className="sub" style={{ marginTop: 10, marginBottom: 0 }}>A cliente escolhe um horário livre; você confirma ou ajusta ao aceitar.</p>
      </div>
      <div className="card" style={{ marginTop: 18 }}>
        <h3><Ic as={Clock} />Solicitações pendentes</h3><p className="sub">Vêm da página de agendamento do site</p>
        <div className="list">
          {pendentes.length === 0 && <p className="empty">Tudo respondido por enquanto.</p>}
          {pendentes.map((a) => (
            <div className="row" key={a.id}><div className="mini">{iniciais(a.nome)}</div>
              <div><strong>{a.nome}</strong><small>{a.servico} · {doIso(a.data).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}{a.horario ? ` às ${a.horario}` : ''}</small></div>
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                <a className="wapp" style={{ marginLeft: 0 }} href={foneLink(a.telefone)} target="_blank" rel="noreferrer"><Ic as={MessageCircle} />Chamar</a>
                <input className="hora" type="time" value={horas[a.id] ?? (a.horario || '09:00')} onChange={(e) => setHoras({ ...horas, [a.id]: e.target.value })} aria-label={`Horário de ${a.nome}`} />
                <button className="btn light sm" onClick={() => responder(a.id, 'recusado')}><Ic as={X} />Recusar</button>
                <button className="btn sm" onClick={() => responder(a.id, 'confirmado', horas[a.id] ?? (a.horario || '09:00'))}><Ic as={Check} />Aceitar</button>
              </span></div>
          ))}
        </div>
      </div>
      <div className="grid cols" style={{ marginTop: 18 }}>
        <div className="card"><h3><Ic as={CalendarDays} />Próximas confirmadas</h3><p className="sub">{modoApi ? 'O e-mail de confirmação sai sozinho. O WhatsApp é um aviso extra.' : 'Avise a cliente pelo WhatsApp com a mensagem pronta.'}</p>
          <div className="list">
            {proximas.length === 0 && <p className="empty">Nenhuma confirmada por enquanto.</p>}
            {proximas.map((a) => (
              <div className="row" key={a.id}><div className="mini">{iniciais(a.nome)}</div><div><strong>{a.nome}</strong><small>{a.servico} · {quando(a)}</small></div>
                <span style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
                  <a className="wapp" href={foneLink(a.telefone, mensagemWhats(a, 'confirmacao', estudio))} target="_blank" rel="noreferrer"><Ic as={MessageCircle} />Avisar</a>
                  <button className="wapp" disabled={enviando === `${a.id}-confirmacao`} onClick={() => avisarEmail(a, 'confirmacao')}><Ic as={Mail} />{enviando === `${a.id}-confirmacao` ? 'Enviando…' : 'E-mail'}</button>
                </span>
              </div>
            ))}
          </div></div>
        <div className="card"><h3><Ic as={Bell} />Lembrar amanhã</h3><p className="sub">{modoApi ? 'O lembrete por e-mail sai sozinho. Reforce pelo WhatsApp se quiser.' : 'Clientes com horário amanhã.'}</p>
          <div className="list">
            {amanhaLista.length === 0 && <p className="empty">Ninguém marcado para amanhã.</p>}
            {amanhaLista.map((a) => (
              <div className="row" key={a.id}><div className="mini">{iniciais(a.nome)}</div><div><strong>{a.nome}</strong><small>{a.horario || 'sem horário'} · {a.servico}</small></div>
                <span style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
                  <a className="wapp" href={foneLink(a.telefone, mensagemWhats(a, 'lembrete', estudio))} target="_blank" rel="noreferrer"><Ic as={MessageCircle} />Lembrar</a>
                  <button className="wapp" disabled={enviando === `${a.id}-lembrete`} onClick={() => avisarEmail(a, 'lembrete')}><Ic as={Mail} />{enviando === `${a.id}-lembrete` ? 'Enviando…' : 'E-mail'}</button>
                </span>
              </div>
            ))}
          </div></div>
      </div>
    </section>
  );
}

function FragmentoLinha({ r, dias, agend }) {
  return (
    <>
      <div className="hr">{['1º', '2º', '3º', '4º'][r]}</div>
      {dias.map((d) => {
        const doDia = agend.filter((a) => a.data === iso(d.data) && a.status !== 'recusado');
        const a = doDia[r];
        return a
          ? <div className={`slot ${a.status === 'confirmado' ? 'b' : 'p'}`} key={d.nome}>{a.nome.split(' ')[0]}<small>{a.servico}</small></div>
          : <div className="slot" key={d.nome} />;
      })}
    </>
  );
}

const FORM_VAZIO = { name: '', price: '', duracao: '2h', categoria: 'Alongamento', desc: '', img: '' };

function Produtos({ servicos, guardar }) {
  const [filtro, setFiltro] = useState('todos');
  const [form, setForm] = useState(null); // null fechado | {indice, ...dados}
  const lista = servicos.map((s, k) => ({ ...s, k })).filter((s) => filtro === 'todos' || s.categoria === filtro);
  const abrirNovo = () => setForm({ indice: null, ...FORM_VAZIO });
  const abrirEditar = (k) => setForm({ indice: k, ...FORM_VAZIO, ...servicos[k] });
  const alternar = (k) => guardar('servicos', servicos.map((s, i) => (i === k ? { ...s, on: s.on === false } : s)), servicos[k].on === false ? 'Visível no site.' : 'Oculto do site.');
  const excluir = (k) => { if (window.confirm(`Excluir "${servicos[k].name}"?`)) guardar('servicos', servicos.filter((_, i) => i !== k), 'Excluído.'); };
  async function escolherFoto(e) {
    const f = e.target.files[0];
    if (f) setForm({ ...form, img: await lerImagem(f) });
  }
  function enviar(e) {
    e.preventDefault();
    const { indice, ...dados } = form;
    dados.name = dados.name.trim();
    dados.desc = dados.desc.trim();
    if (indice === null) {
      guardar('servicos', [...servicos, { ...dados, on: true }], 'Publicado. Já aparece no site.');
      setFiltro('todos');
    } else guardar('servicos', servicos.map((s, i) => (i === indice ? { ...s, ...dados } : s)), 'Alterações salvas.');
    setForm(null);
  }
  return (
    <section className="view on">
      <div className="toolbar">
        <div className="chips">{[['todos', 'Todos'], ['Alongamento', 'Alongamento'], ['Manutenção', 'Manutenção'], ['Produto', 'Produtos']].map(([v, t]) => <button key={v} className={`chip${filtro === v ? ' on' : ''}`} onClick={() => setFiltro(v)}>{t}</button>)}</div>
        <button className="btn" onClick={abrirNovo}><Ic as={Plus} />Adicionar novo</button>
      </div>
      <div className="grid products">
        {lista.map((p) => (
          <article className={`card prod${p.on === false ? ' off' : ''}`} key={p.k}>
            <div className="ph" style={p.img ? { backgroundImage: `url("${p.img}")` } : undefined}><span className="cat">{p.categoria || 'Serviço'}</span><span className="vis">Oculto</span></div>
            <div className="bd"><h4>{p.name}</h4><p>{p.desc || 'Sem descrição.'}</p>
              <div className="ft"><span className="pr">R$ {p.price}<small><Ic as={Clock} />{p.duracao || '—'}</small></span>
                <span className="acts">
                  <button title="Editar" onClick={() => abrirEditar(p.k)}><Ic as={Pencil} size={16} /></button>
                  <button title={p.on === false ? 'Mostrar no site' : 'Ocultar do site'} onClick={() => alternar(p.k)}><Ic as={p.on === false ? EyeOff : Eye} size={16} /></button>
                  <button className="del" title="Excluir" onClick={() => excluir(p.k)}><Ic as={Trash2} size={16} /></button>
                </span></div></div>
          </article>
        ))}
        <button className="card add" onClick={abrirNovo}><span><span className="pl"><Ic as={Plus} /></span><strong>Adicionar novo</strong><small>serviço ou produto</small></span></button>
      </div>
      {form && (
        <div className="modal show" onMouseDown={(e) => e.target === e.currentTarget && setForm(null)}>
          <div className="box">
            <header><h2>{form.indice === null ? 'Adicionar novo' : `Editar ${form.name}`}</h2><button className="ibtn" onClick={() => setForm(null)} aria-label="Fechar"><Ic as={X} /></button></header>
            <form className="form" onSubmit={enviar}>
              <label className={`drop${form.img ? ' has' : ''}`} style={form.img ? { backgroundImage: `url("${form.img}")` } : undefined}>
                <input type="file" accept="image/*" onChange={escolherFoto} />
                <div><Ic as={Upload} /><b>Enviar foto</b>Escolha uma imagem do computador ou do celular</div>
              </label>
              <div>
                <div className="f"><label htmlFor="pn">Nome *</label><input id="pn" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Volume Russo" required /></div>
                <div className="two">
                  <div className="f"><label htmlFor="pp">Preço (R$) *</label><input id="pp" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="130,00" required /></div>
                  <div className="f"><label htmlFor="pd">Duração</label><select id="pd" value={form.duracao} onChange={(e) => setForm({ ...form, duracao: e.target.value })}>{['1h', '1h 30min', '2h', '2h 30min', '3h'].map((d) => <option key={d}>{d}</option>)}</select></div>
                </div>
                <div className="f"><label htmlFor="pc">Categoria</label><select id="pc" value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })}>{['Alongamento', 'Manutenção', 'Produto'].map((d) => <option key={d}>{d}</option>)}</select></div>
                <div className="f"><label htmlFor="px">Descrição</label><textarea id="px" value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} placeholder="Como é o resultado desse serviço?" /></div>
                <div className="foot"><button type="button" className="btn light" onClick={() => setForm(null)}>Cancelar</button><button className="btn" type="submit"><Ic as={Check} />Salvar e publicar</button></div>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

function Catalogo({ catalogo, servicos, guardar }) {
  const mover = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= catalogo.length) return;
    const nova = [...catalogo];
    [nova[i], nova[j]] = [nova[j], nova[i]];
    guardar('catalogo', nova);
  };
  async function adicionar(e) {
    const f = e.target.files[0];
    if (!f) return;
    const img = await lerImagem(f);
    const alvo = servicos[0]?.name || 'Volume Brasileiro';
    guardar('catalogo', [...catalogo, { id: `c${Date.now()}`, name: f.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Nova foto', service: alvo, img, desc: 'Um olhar feito sob medida para você.' }], 'Foto adicionada ao carrossel.');
    e.target.value = '';
  }
  const renomear = (i) => {
    const nome = window.prompt('Nome que aparece na foto:', catalogo[i].name);
    if (nome && nome.trim()) guardar('catalogo', catalogo.map((c, k) => (k === i ? { ...c, name: nome.trim() } : c)));
  };
  return (
    <section className="view on">
      <div className="toolbar"><p style={{ color: 'var(--text)' }}>Estas são as fotos do carrossel do site. A primeira aparece em destaque.</p>
        <label className="btn"><Ic as={Upload} />Adicionar foto<input type="file" accept="image/*" hidden onChange={adicionar} /></label></div>
      <div className="grid photos">
        {catalogo.map((c, i) => (
          <div className="photo" key={c.id || c.name + i} style={{ backgroundImage: `url("${c.img}")` }}>
            <span className="no">{i + 1}</span>
            <div className="ov"><span>{i === 0 ? 'Destaque' : c.name}</span>
              <button title="Renomear" onClick={() => renomear(i)}><Ic as={Pencil} size={15} /></button>
              <button title="Mover para trás" onClick={() => mover(i, -1)}><Ic as={ChevronLeft} size={15} /></button>
              <button title="Mover para frente" onClick={() => mover(i, 1)}><Ic as={ChevronRight} size={15} /></button>
              <button title="Remover" onClick={() => guardar('catalogo', catalogo.filter((_, k) => k !== i), 'Foto removida.')}><Ic as={Trash2} size={15} /></button></div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Financeiro({ confirmados, recusados, receitaDe, semanaIni, ranking, toast }) {
  const [p, setP] = useState(1);
  const hoje = new Date();
  let valores; let rotulos; let sub; let lista; let canc;
  if (p === 0) {
    const ini = semanaIni; const fim = somaDias(ini, 7);
    lista = confirmados.filter((a) => a.data >= iso(ini) && a.data < iso(fim));
    canc = recusados.filter((a) => a.data >= iso(ini) && a.data < iso(fim)).length;
    valores = DIAS.map((_, i) => receitaDe(lista.filter((a) => a.data === iso(somaDias(ini, i)))));
    rotulos = DIAS; sub = 'Esta semana, por dia';
  } else if (p === 1) {
    const ini = new Date(hoje.getFullYear(), hoje.getMonth(), 1); const fim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1);
    lista = confirmados.filter((a) => a.data >= iso(ini) && a.data < iso(fim));
    canc = recusados.filter((a) => a.data >= iso(ini) && a.data < iso(fim)).length;
    valores = [0, 1, 2, 3, 4].map((s) => receitaDe(lista.filter((a) => Math.floor((doIso(a.data).getDate() - 1) / 7) === s)));
    rotulos = ['1–7', '8–14', '15–21', '22–28', '29+']; sub = 'Este mês, por semana';
  } else {
    const ano = hoje.getFullYear();
    lista = confirmados.filter((a) => a.data.startsWith(String(ano)));
    canc = recusados.filter((a) => a.data.startsWith(String(ano))).length;
    valores = MESES.map((_, m) => receitaDe(lista.filter((a) => doIso(a.data).getMonth() === m)));
    rotulos = MESES; sub = `Receita por mês em ${ano}`;
  }
  const total = receitaDe(lista);
  const kpis = [['Receita', dinheiro(total), Coins], ['Atendimentos', lista.length, CalendarDays], ['Ticket médio', dinheiro(lista.length ? total / lista.length : 0), Sparkles], ['Recusados', canc, X]];
  const exportar = () => {
    const linhas = [['Data', 'Cliente', 'Serviço', 'Valor'], ...lista.map((a) => [a.data, a.nome, a.servico, receitaDe([a])])];
    const blob = new Blob([linhas.map((l) => l.join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'relatorio-barbara-studio.csv'; a.click();
    toast('Relatório baixado.');
  };
  return (
    <section className="view on">
      <div className="toolbar">
        <div className="chips">{['Semana', 'Mês', 'Ano'].map((t, i) => <button key={t} className={`chip${p === i ? ' on' : ''}`} onClick={() => setP(i)}>{t}</button>)}</div>
        <button className="btn sm" onClick={exportar}><Ic as={Download} size={15} />Exportar relatório</button>
      </div>
      <div className="grid kpis">{kpis.map(([t, v, I]) => <div className="card kpi" key={t}><small>{t}</small><span className="ic"><Ic as={I} /></span><strong>{v}</strong><span className="d m">&nbsp;</span></div>)}</div>
      <div className="grid split">
        <div className="card"><h3><Ic as={Coins} />Entradas</h3><p className="sub">{sub}</p><Barras valores={valores} rotulos={rotulos} atual={-1} formato={curto} /></div>
        <div className="card rank"><h3><Ic as={TrendingUp} />Serviços que mais rendem</h3><p className="sub">Atendimentos confirmados</p>
          {ranking.length === 0 && <p className="empty">Ainda sem dados.</p>}
          {ranking.map(([nome, n]) => <div className="r" key={nome}><b>{nome}</b><div className="bar"><i style={{ width: `${(n / ranking[0][1]) * 100}%` }} /></div><em>{n}</em></div>)}</div>
      </div>
    </section>
  );
}

function Config({ config, guardar }) {
  const [dados, setDados] = useState({ nome: config.nome, whatsapp: config.whatsapp, instagram: config.instagram, endereco: config.endereco });
  const [horarios, setHorarios] = useState(config.horarios);
  const campo = (k) => ({ value: dados[k], onChange: (e) => setDados({ ...dados, [k]: e.target.value }) });
  const setH = (i, parte) => setHorarios(horarios.map((h, k) => (k === i ? { ...h, ...parte } : h)));
  const hs = horarios.map((h) => (Array.isArray(h) ? { dia: h[0], de: h[1], ate: h[2], on: h[3] } : h));
  return (
    <section className="view on">
      <div className="grid set">
        <div className="card"><h3><MapPin />Dados do studio</h3><p className="sub">{modoApi ? 'Aparecem no site e nos e-mails para as clientes' : 'Ficam guardados neste navegador'}</p>
          <div className="f"><label>Nome</label><input {...campo('nome')} /></div>
          <div className="two"><div className="f"><label>WhatsApp</label><input placeholder="(35) 99999-0000" {...campo('whatsapp')} /></div><div className="f"><label>Instagram</label><input placeholder="@seu.studio" {...campo('instagram')} /></div></div>
          <div className="f"><label>Endereço</label><input {...campo('endereco')} /></div>
          <button className="btn sm" onClick={() => guardar('config', { ...dados, horarios: hs }, 'Dados salvos.')}><Ic as={Check} size={15} />Salvar</button></div>
        <div className="card hours"><h3><Clock />Horário de atendimento</h3><p className="sub">Os horários livres da página de agendamento saem daqui</p>
          {hs.map((h, i) => (
            <div className="r" key={h.dia}><b>{h.dia}</b>
              <input value={h.de} onChange={(e) => setH(i, { de: e.target.value })} aria-label={`${h.dia} abre`} /><span>às</span>
              <input value={h.ate} onChange={(e) => setH(i, { ate: e.target.value })} aria-label={`${h.dia} fecha`} />
              <button className={`sw${h.on ? ' on' : ''}`} style={{ marginLeft: 'auto' }} onClick={() => setH(i, { on: !h.on })} aria-label={`${h.dia} aberto`} aria-pressed={h.on} /></div>
          ))}
          <div style={{ marginTop: 14 }}><button className="btn sm" onClick={() => guardar('config', { ...dados, horarios: hs }, 'Horários salvos.')}><Ic as={Check} size={15} />Salvar horários</button></div></div>
      </div>
    </section>
  );
}