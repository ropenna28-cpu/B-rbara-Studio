// Sessão da administradora.
//  - Com servidor (VITE_API_URL): o login é conferido no servidor, que devolve um token.
//  - Sem servidor (modo local de teste): usa as constantes abaixo, que NÃO protegem nada.
import { API, chamar, guardarToken, lerToken } from '../data/api.js';

const CHAVE = 'barbara-sessao';
export async function entrarAdmin(email, senha) {
  if (API) {
    const r = await chamar('POST', '/login', { email, senha });
    if (!r.ok) return { ok: false, erro: r.erro || 'E-mail ou senha incorretos.' };
    guardarToken(r.dados.token);
    salvarSessao({ papel: 'admin', nome: 'Bárbara', email });
    return { ok: true };
  }
  // Só existe no modo local. Com servidor configurado, esta parte nem entra no site publicado.
  if (!import.meta.env.VITE_API_URL) {
    const LOCAL = { email: 'barbara@studio.com', senha: 'studio123' };
    if (String(email).trim().toLowerCase() === LOCAL.email && senha === LOCAL.senha) {
      salvarSessao({ papel: 'admin', nome: 'Bárbara', email });
      return { ok: true };
    }
  }
  return { ok: false, erro: 'E-mail ou senha incorretos.' };
}

export function lerSessao() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) || 'null');
  } catch {
    return null;
  }
}

function salvarSessao(sessao) {
  localStorage.setItem(CHAVE, JSON.stringify(sessao));
}

export function sairDaSessao() {
  localStorage.removeItem(CHAVE);
  guardarToken('');
}

export function ehAdmin() {
  return lerSessao()?.papel === 'admin' && (!API || Boolean(lerToken()));
}
