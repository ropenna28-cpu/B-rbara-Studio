import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Menu,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { ServicesShowcase } from '../components/ServicesShowcase.jsx';
import { buscarHorarios, criarAgendamento, useServicos, useCatalogo } from '../data/store.js';
import { modoApi } from '../data/api.js';
import { lerSessao, entrarAdmin } from '../config/sessao.js';
import './studio.css';

// Serviços e fotos do carrossel vêm do painel da administradora (/admin).
// Os dados iniciais ficam em src/data/defaults.js.
const SLIDE_MS = 5500; // tempo de cada foto no modo automático

// Foto principal da tela inicial: inclina em 3D seguindo o mouse, com brilho e camadas em paralaxe.
function HeroTilt() {
  const ref = useRef(null);

  function setVars(vars) {
    const el = ref.current;
    if (el) Object.entries(vars).forEach(([key, value]) => el.style.setProperty(key, value));
  }

  function onMove(event) {
    if (event.pointerType !== 'mouse') return;
    const rect = ref.current.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    ref.current.classList.add('is-tilting');
    setVars({ '--rx': `${((0.5 - y) * 12).toFixed(2)}deg`, '--ry': `${((x - 0.5) * 14).toFixed(2)}deg`, '--tx': (x - 0.5).toFixed(3), '--ty': (y - 0.5).toFixed(3), '--mx': `${(x * 100).toFixed(1)}%`, '--my': `${(y * 100).toFixed(1)}%` });
  }

  function onLeave() {
    ref.current.classList.remove('is-tilting');
    setVars({ '--rx': '0deg', '--ry': '0deg', '--tx': 0, '--ty': 0 });
  }

  return (
    <div className="hero-visual tilt" ref={ref} onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="tilt-glow" aria-hidden="true" />
      <div className="tilt-back" aria-hidden="true" />
      <div className="tilt-card">
        <img src="/images/hero-image-b.webp" alt="Retrato que destaca a beleza do olhar e dos cílios" fetchPriority="high" />
        <span className="tilt-sheen" aria-hidden="true" />
      </div>
      <div className="tilt-chip">
        <span className="tilt-chip-icon"><Sparkles size={18} aria-hidden="true" /></span>
        <div><strong>Beleza natural</strong><small>Um olhar único, como você.</small></div>
      </div>
    </div>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const sessao = lerSessao();
  const closeMenu = () => setOpen(false);

  return (
    <header className="site-header">
      <div className="header-inner section-wrap">
        <Link className="brand" to="/" onClick={closeMenu} aria-label="Bárbara Studio Beauty, página inicial">
          <span className="brand-name">BÁRBARA<span className="brand-mark">✦</span></span>
          <span className="brand-subtitle">STUDIO BEAUTY</span>
        </Link>

        <button
          type="button"
          className="menu-toggle"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={open}
          aria-controls="site-navigation"
        >
          {open ? <X size={23} /> : <Menu size={23} />}
        </button>

        <nav id="site-navigation" className={`nav-links${open ? ' open' : ''}`} aria-label="Navegação principal">
          <a href="/#sobre" onClick={closeMenu}>Sobre nós</a>
          <a href="/#catalogo" onClick={closeMenu}>Catálogo</a>
          <a href="/#servicos" onClick={closeMenu}>Serviços</a>
          {sessao?.papel === 'admin' && <Link className="nav-login" to="/admin" onClick={closeMenu}>Painel</Link>}
          <Link className="button button-dark nav-booking" to="/agendar" onClick={closeMenu}>
            Agendar horário <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </header>
  );
}

function Layout({ children }) {
  return (
    <div className="studio-app">
      <a className="skip-link" href="#main-content">Pular para o conteúdo</a>
      <Header />
      {children}
      <footer className="site-footer">
        <div className="footer-inner section-wrap">
          <div className="footer-brand-block">
            <Link className="brand" to="/" aria-label="Voltar ao início">
              <span className="brand-name">BÁRBARA<span className="brand-mark">✦</span></span>
              <span className="brand-subtitle">STUDIO BEAUTY</span>
            </Link>
            <p>Realçando sua beleza, com cuidado e personalidade.</p>
          </div>
          <div className="footer-links">
            <strong>Explore</strong>
            <a href="/#sobre">Sobre o studio</a>
            <a href="/#catalogo">Nosso catálogo</a>
            <a href="/#servicos">Serviços e valores</a>
          </div>
          <div className="footer-links">
            <strong>Seu atendimento</strong>
            <Link to="/agendar">Solicitar agendamento</Link>
          </div>
        </div>
        <div className="footer-bottom section-wrap">
          <span>© {new Date().getFullYear()} Bárbara Studio Beauty.</span>
          <span>Beleza com atenção a cada detalhe <Heart size={13} aria-hidden="true" /></span>
        </div>
      </footer>
    </div>
  );
}

function CatalogCarousel({ items }) {
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(!reduceMotion);
  const [hovering, setHovering] = useState(false);
  const swipeStart = useRef(null);
  const dragged = useRef(false);
  const count = items.length;
  const go = (target) => setIndex((target + count) % count);
  const next = () => go(index + 1);
  const prev = () => go(index - 1);
  const running = playing && !hovering;

  function onKeyDown(event) {
    if (event.key === 'ArrowRight') { event.preventDefault(); next(); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); prev(); }
  }
  function onPointerDown(event) { swipeStart.current = event.clientX; dragged.current = false; }
  function onPointerUp(event) {
    if (swipeStart.current === null) return;
    const delta = event.clientX - swipeStart.current;
    swipeStart.current = null;
    if (Math.abs(delta) > 48) { dragged.current = true; (delta < 0 ? next() : prev()); }
  }

  return (
    <div className="coverflow-wrap">
      <div
        className="coverflow"
        role="group"
        aria-roledescription="carrossel"
        aria-label="Modelos de alongamento de cílios"
        aria-live={running ? 'off' : 'polite'}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { swipeStart.current = null; }}
        onPointerEnter={(event) => event.pointerType === 'mouse' && setHovering(true)}
        onPointerLeave={() => setHovering(false)}
      >
        <div className="coverflow-glows" aria-hidden="true">
          {items.map((slide, i) => (
            <img className={`coverflow-glow${i === index ? ' on' : ''}`} key={slide.name} src={slide.img} alt="" draggable="false" />
          ))}
        </div>

        <button type="button" className="cf-nav cf-prev" onClick={prev} aria-label="Modelo anterior"><ChevronLeft size={22} /></button>
        <button type="button" className="cf-nav cf-next" onClick={next} aria-label="Próximo modelo"><ChevronRight size={22} /></button>

        {items.map((slide, i) => {
          let offset = i - index;
          if (offset > count / 2) offset -= count;
          if (offset < -count / 2) offset += count;
          const distance = Math.abs(offset);
          const active = offset === 0;
          return (
            <article
              className={`cf-card${active ? ' is-active' : ''}${distance > 2 ? ' is-far' : ''}`}
              key={slide.name}
              style={{ '--off': offset, '--abs': Math.min(distance, 3) }}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} de ${count}: ${slide.name}`}
              aria-hidden={!active}
              onClick={() => { if (!active && !dragged.current) setIndex(i); }}
            >
              <img src={slide.img} alt={active ? `Exemplo de alongamento de cílios: ${slide.name}` : ''} draggable="false" />
              <div className="cf-tint" aria-hidden="true" />
              <div className="cf-info">
                <span className="cf-kicker">Alongamento de cílios</span>
                <h3>{slide.name}</h3>
                <p>{slide.desc}</p>
                <Link className="cf-pill" tabIndex={active ? 0 : -1} to={`/agendar?servico=${encodeURIComponent(slide.service)}`}>
                  Quero esse efeito <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      <div className="coverflow-bar">
        <button type="button" className="cf-play" onClick={() => setPlaying((value) => !value)} aria-label={playing ? 'Pausar passagem automática' : 'Retomar passagem automática'}>
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <div className="cf-dots">
          {items.map((slide, i) => (
            <button
              type="button"
              key={slide.name}
              className={`cf-dot${i === index ? ' active' : ''}`}
              onClick={() => setIndex(i)}
              aria-label={`Ir para ${slide.name}`}
              aria-current={i === index}
            >
              {i === index && (
                <span
                  key={index}
                  className={`cf-dot-fill${reduceMotion ? '' : ' run'}`}
                  style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: running ? 'running' : 'paused' }}
                  onAnimationEnd={next}
                />
              )}
            </button>
          ))}
        </div>
        <span className="cf-counter">0{index + 1} <span>/ 0{count}</span></span>
      </div>
    </div>
  );
}

export function LandingPage() {
  const servicosSite = useServicos();
  const catalogo = useCatalogo();
  return (
    <Layout>
      <main id="main-content">
        <section className="hero section-wrap" aria-labelledby="hero-title">
          <div className="hero-copy">
            <span className="eyebrow"><Sparkles size={15} aria-hidden="true" /> Beleza que valoriza você</span>
            <h1 id="hero-title">Seu olhar,<br /><em>sua beleza.</em><span className="hero-title-dot">✦</span></h1>
            <p>No Studio Bárbara Beauty, cada detalhe é pensado para realçar sua beleza natural e deixar seu olhar ainda mais especial.</p>
            <div className="hero-actions">
              <Link className="button button-dark button-large" to="/agendar">
                Agendar meu horário <ArrowUpRight size={19} aria-hidden="true" />
              </Link>
              <a className="text-link" href="#catalogo">Conhecer os modelos <ArrowRight size={17} aria-hidden="true" /></a>
            </div>
            <div className="hero-details" aria-label="Diferenciais do studio">
              <span><Check size={16} aria-hidden="true" /> Atendimento personalizado</span>
              <span><Check size={16} aria-hidden="true" /> Cuidado em cada detalhe</span>
            </div>
          </div>
          <HeroTilt />
        </section>

        <section className="values-band" aria-label="Nossa essência">
          <div className="values-inner section-wrap">
            <div><Sparkles size={23} aria-hidden="true" /><span>Beleza natural</span></div>
            <span className="values-separator" aria-hidden="true" />
            <div><Heart size={23} aria-hidden="true" /><span>Atendimento cuidadoso</span></div>
            <span className="values-separator" aria-hidden="true" />
            <div><ShieldCheck size={23} aria-hidden="true" /><span>Seu estilo em primeiro lugar</span></div>
          </div>
        </section>

        <section className="about section-wrap" id="sobre" aria-labelledby="about-title">
          <div className="about-image-wrap">
            <div className="about-photo"><img src="/images/shared-image.webp" alt="Retrato da profissional do studio" loading="lazy" /></div>
            <div className="about-image-caption"><span>✦</span> Cuidado que se vê no olhar</div>
          </div>
          <div className="about-copy">
            <span className="section-kicker">01 / SOBRE O STUDIO</span>
            <h2 id="about-title">Sua beleza merece <em>um cuidado especial.</em></h2>
            <div className="section-rule" aria-hidden="true" />
            <p>O Studio Bárbara Beauty é um espaço especializado em alongamento de cílios, criado para valorizar a beleza de cada olhar de forma única e personalizada.</p>
            <p>Trabalhamos com diferentes técnicas e efeitos, considerando o estilo, o formato do olhar e a estrutura dos fios naturais. Nosso objetivo é proporcionar um resultado bonito, harmonioso e adequado à personalidade de cada cliente.</p>
            <a className="text-link" href="#servicos">Descubra nossos serviços <ArrowUpRight size={17} aria-hidden="true" /></a>
          </div>
        </section>

        <section className="catalog-section" id="catalogo" aria-labelledby="catalog-title">
          <div className="section-wrap">
            <div className="section-heading section-heading-centered">
              <span className="section-kicker">02 / ENCONTRE O SEU ESTILO</span>
              <h2 id="catalog-title">Um olhar para <em>cada personalidade.</em></h2>
              <p>Conheça nossos modelos e encontre o efeito que mais combina com você.</p>
            </div>
            <CatalogCarousel items={catalogo} />
          </div>
        </section>

        <section className="services section-wrap" id="servicos" aria-labelledby="services-title">
          <div className="section-heading section-heading-split">
            <div><span className="section-kicker">03 / NOSSOS SERVIÇOS</span><h2 id="services-title">Escolha seu <em>próximo olhar.</em></h2></div>
            <p>Do mais delicado ao mais marcante: descubra nossas técnicas e encontre a sua favorita.</p>
          </div>
          <ServicesShowcase items={servicosSite} />
        </section>

        <div className="steps-band">
        <section className="steps-section section-wrap" aria-labelledby="steps-title">
          <div className="section-heading section-heading-centered">
            <span className="section-kicker">SIMPLIFICAMOS PARA VOCÊ</span>
            <h2 id="steps-title">Seu momento de beleza <em>em três passos.</em></h2>
          </div>
          <div className="steps-grid">
            <div className="step-item"><span className="step-number">01</span><h3>Escolha seu estilo</h3><p>Explore o catálogo e encontre o volume que combina com seu olhar.</p></div>
            <div className="step-item"><span className="step-number">02</span><h3>Solicite seu horário</h3><p>Preencha seus dados e envie sua solicitação de agendamento.</p></div>
            <div className="step-item"><span className="step-number">03</span><h3>Viva seu momento</h3><p>Um atendimento pensado para destacar a sua beleza natural.</p></div>
          </div>
        </section>
        </div>

        <section className="booking-cta" aria-labelledby="cta-title">
          <div className="booking-cta-inner section-wrap">
            <span className="section-kicker">SEU MOMENTO COMEÇA AQUI</span>
            <h2 id="cta-title">Pronta para realçar <em>seu olhar?</em></h2>
            <p>Escolha seu estilo favorito e dê o primeiro passo para um olhar ainda mais especial.</p>
            <Link className="button button-light button-large" to="/agendar">Solicitar agendamento <ArrowUpRight size={19} aria-hidden="true" /></Link>
          </div>
        </section>
      </main>
    </Layout>
  );
}

function AuthShell({ title, subtitle, children }) {
  return (
    <Layout>
      <main id="main-content" className="form-page">
        <div className="form-heading">
          <Link className="form-back" to="/">← Voltar ao início</Link>
          <span className="section-kicker">BÁRBARA STUDIO BEAUTY</span>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {children}
      </main>
    </Layout>
  );
}

export function RegisterPage() {
  const [accepted, setAccepted] = useState(false);
  const [msg, setMsg] = useState('');
  function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (data.senha !== data.confirmarSenha) return setMsg('As senhas não coincidem.');
    if (!accepted) return setMsg('Aceite os termos de uso para continuar.');
    localStorage.setItem('barbara-user', JSON.stringify({ nome: data.nome, email: data.email, senha: data.senha }));
    setMsg('Cadastro demonstrativo salvo neste navegador! Você já pode entrar.');
  }
  return (
    <AuthShell title="Crie sua conta" subtitle="Um espaço especial para cuidar do seu olhar.">
      <form className="form-card" onSubmit={submit}>
        <label>Nome completo<input name="nome" autoComplete="name" placeholder="Como podemos chamar você?" required /></label>
        <label>E-mail<input name="email" type="email" autoComplete="email" placeholder="nome@email.com" required /></label>
        <label>Senha<input name="senha" type="password" autoComplete="new-password" minLength="6" placeholder="Mínimo de 6 caracteres" required /></label>
        <label>Confirmar senha<input name="confirmarSenha" type="password" autoComplete="new-password" minLength="6" placeholder="Digite a senha novamente" required /></label>
        <label className="terms"><input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} /><span>Concordo com os <button type="button" className="text-button" onClick={() => setMsg('Protótipo demonstrativo: seus dados ficam apenas neste navegador.')}>Termos de Uso</button> deste site.</span></label>
        {msg && <p className="form-message" role="status">{msg}</p>}
        <button type="submit" className="button button-submit">Criar conta <ArrowRight size={18} aria-hidden="true" /></button>
        <p className="form-switch">Já tem uma conta? <Link to="/entrar">Entrar</Link></p>
        <p className="form-disclaimer">Ambiente de demonstração. Não use uma senha pessoal.</p>
      </form>
    </AuthShell>
  );
}

export function LoginPage() {
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();
  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setMsg('');
    const r = await entrarAdmin(data.email, data.senha);
    if (r.ok) navigate('/admin');
    else setMsg(r.erro);
  }
  return (
    <AuthShell title="Acesso da administradora" subtitle="Área restrita ao studio. Entre com seus dados para abrir o painel.">
      <form className="form-card" onSubmit={submit}>
        <label>E-mail<input name="email" type="email" autoComplete="email" placeholder="nome@email.com" required /></label>
        <label>Senha<input name="senha" type="password" autoComplete="current-password" placeholder="Sua senha" required /></label>
        <Link className="forgot-link" to="/recuperar-senha">Esqueci minha senha</Link>
        {msg && <p className="form-message" role="status">{msg}</p>}
        <button type="submit" className="button button-submit">Entrar <ArrowRight size={18} aria-hidden="true" /></button>
      </form>
    </AuthShell>
  );
}

export function BookingPage() {
  const servicosLista = useServicos();
  const [enviando, setEnviando] = useState(false);
  const query = new URLSearchParams(window.location.search);
  const [msg, setMsg] = useState('');
  const [servico, setServico] = useState(query.get('servico') || '');
  const [data, setData] = useState('');
  const [horario, setHorario] = useState('');
  const [livres, setLivres] = useState({ carregando: false, aberto: true, horarios: [], erro: '' });
  const [recarregar, setRecarregar] = useState(0);
  const today = new Date();
  const minDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const duracao = servicosLista.find((s) => s.name === servico)?.duracao;

  // Sempre que mudar o serviço ou o dia, busca os horários livres de novo
  useEffect(() => {
    setHorario('');
    if (!servico || !data) { setLivres({ carregando: false, aberto: true, horarios: [], erro: '' }); return undefined; }
    let ativo = true;
    setLivres((v) => ({ ...v, carregando: true, erro: '' }));
    buscarHorarios(data, servico).then((r) => {
      if (ativo) setLivres({ carregando: false, aberto: r.aberto !== false, horarios: r.horarios || [], erro: r.ok ? '' : r.erro });
    });
    return () => { ativo = false; };
  }, [servico, data, recarregar]);

  async function submit(event) {
    event.preventDefault();
    if (!horario) return setMsg('Escolha um dos horários disponíveis.');
    const form = event.currentTarget;
    const dados = { ...Object.fromEntries(new FormData(form)), servico, data, horario };
    setEnviando(true);
    const r = await criarAgendamento(dados);
    setEnviando(false);
    if (r.ok) {
      form.reset();
      setData('');
      setHorario('');
      setMsg(modoApi
        ? 'Pedido enviado! Assim que a Bárbara confirmar o horário, você recebe a confirmação por e-mail.'
        : 'Sua solicitação foi salva neste navegador. Este protótipo ainda não envia agendamentos ao studio.');
    } else {
      setMsg(r.erro);
      setRecarregar((n) => n + 1); // o horário pode ter sido pego por outra cliente
    }
  }

  let painel;
  if (!servico || !data) painel = <p className="slots-empty">Escolha o serviço e o dia para ver os horários livres.</p>;
  else if (livres.carregando) painel = <p className="slots-empty">Buscando horários…</p>;
  else if (livres.erro) painel = <p className="slots-empty">{livres.erro}</p>;
  else if (!livres.aberto) painel = <p className="slots-empty">O studio não atende neste dia. Escolha outra data.</p>;
  else if (livres.horarios.length === 0) painel = <p className="slots-empty">Este dia já está todo reservado. Tente outra data.</p>;
  else painel = (
    <div className="slots" role="radiogroup" aria-label="Horários disponíveis">
      {livres.horarios.map((h) => (
        <button type="button" key={h} role="radio" aria-checked={horario === h} className={`slot-btn${horario === h ? ' selected' : ''}`} onClick={() => { setHorario(h); setMsg(''); }}>{h}</button>
      ))}
    </div>
  );

  return (
    <AuthShell title="Reserve seu momento" subtitle="Escolha seu serviço, o dia e um dos horários livres.">
      <form className="form-card booking-form" onSubmit={submit}>
        <div className="form-section-title"><CalendarDays size={19} aria-hidden="true" /><span>Informações do agendamento</span></div>
        <label>Nome completo<input name="nome" autoComplete="name" placeholder="Seu nome completo" required /></label>
        <label>Telefone<input name="telefone" type="tel" autoComplete="tel" placeholder="(35) 99999-9999" required /></label>
        <label>E-mail<input name="email" type="email" autoComplete="email" placeholder="nome@email.com" required /></label>
        <label>Serviço desejado<select value={servico} onChange={(e) => setServico(e.target.value)} required><option value="" disabled>Selecione um serviço</option>{servicosLista.map((service) => <option key={service.name} value={service.name}>{service.name}</option>)}</select></label>
        <label className="booking-date">Data desejada<input type="date" min={minDate} value={data} onChange={(e) => setData(e.target.value)} required /></label>
        <div className="booking-slots">
          <div className="slots-title"><Clock size={17} aria-hidden="true" /><span>Horários disponíveis</span>{duracao && <small>duração de {duracao}</small>}</div>
          {painel}
        </div>
        <p className="booking-hint">Seu pedido fica reservado até a Bárbara confirmar. Você recebe a confirmação por e-mail.</p>
        {msg && <p className="form-message" role="status">{msg}</p>}
        <div className="form-actions"><button type="submit" className="button button-submit" disabled={enviando || !horario}>{enviando ? 'Enviando...' : horario ? `Solicitar às ${horario}` : 'Solicitar agendamento'} <ArrowRight size={18} aria-hidden="true" /></button><Link className="button button-outline" to="/#servicos">Voltar aos serviços</Link></div>
      </form>
    </AuthShell>
  );
}

export function PaymentPage() {
  const [method, setMethod] = useState('credito');
  const [msg, setMsg] = useState('');
  const options = [['credito', 'Cartão de crédito'], ['pix', 'Pix'], ['debito', 'Cartão de débito']];
  return (
    <AuthShell title="Forma de pagamento" subtitle="Visualize as opções disponíveis neste protótipo.">
      <div className="payment-panel">
        <div className="payment-grid">
          {options.map(([id, label]) => (
            <button type="button" className={`payment-option${method === id ? ' selected' : ''}`} key={id} aria-pressed={method === id} onClick={() => { setMethod(id); setMsg(''); }}>
              <span className="payment-option-icon">{method === id ? <Check size={19} /> : <span className="payment-radio" />}</span>
              <strong>{label}</strong>
              <small>{id === 'pix' ? 'Pagamento via Pix' : 'Pagamento com cartão'}</small>
            </button>
          ))}
        </div>
        <div className="form-card payment-form">
          <div className="form-section-title"><ShieldCheck size={19} aria-hidden="true" /><span>Pagamento demonstrativo</span></div>
          <p>Você selecionou <strong>{options.find(([id]) => id === method)?.[1]}</strong>. Este site é uma demonstração visual e ainda não processa pagamentos.</p>
          <p className="booking-hint">Não informe dados bancários ou de cartão neste protótipo.</p>
          <button type="button" className="button button-submit" onClick={() => setMsg('Etapa demonstrativa: nenhum pagamento foi realizado.')}>Continuar <ArrowRight size={18} aria-hidden="true" /></button>
          {msg && <p className="form-message" role="status">{msg}</p>}
        </div>
      </div>
      <div className="center-actions"><Link className="text-link" to="/agendar">Voltar ao agendamento <ArrowRight size={17} aria-hidden="true" /></Link></div>
    </AuthShell>
  );
}

export function RecoverPage() {
  const [msg, setMsg] = useState('');
  return (
    <AuthShell title="Recuperar senha" subtitle="Informe seu e-mail para continuar.">
      <form className="form-card" onSubmit={(event) => { event.preventDefault(); setMsg('A recuperação por e-mail ainda não está conectada neste protótipo.'); }}>
        <label>E-mail<input type="email" autoComplete="email" placeholder="nome@email.com" required /></label>
        <button type="submit" className="button button-submit">Continuar <ArrowRight size={18} aria-hidden="true" /></button>
        {msg && <p className="form-message" role="status">{msg}</p>}
        <p className="form-switch"><Link to="/entrar">Voltar para entrar</Link></p>
      </form>
    </AuthShell>
  );
}

export function NotFoundPage() {
  return (
    <AuthShell title="Página não encontrada" subtitle="Parece que esse endereço não existe.">
      <div className="form-card not-found-card"><p>Vamos te levar de volta para conhecer nossos serviços.</p><Link className="button button-submit" to="/">Voltar ao início <ArrowRight size={18} aria-hidden="true" /></Link></div>
    </AuthShell>
  );
}
