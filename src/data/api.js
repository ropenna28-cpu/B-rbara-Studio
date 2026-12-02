// Ligação com o servidor (pasta backend/).
// Com VITE_API_URL definido (arquivo .env na raiz do site), o site usa o servidor.
// Sem ela, funciona em "modo local": tudo fica só no navegador (bom para testar o visual).
export const API = String(import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const modoApi = API !== '';

const CHAVE_TOKEN = 'barbara-token';
export const lerToken = () => { try { return localStorage.getItem(CHAVE_TOKEN) || ''; } catch { return ''; } };
export const guardarToken = (t) => { try { t ? localStorage.setItem(CHAVE_TOKEN, t) : localStorage.removeItem(CHAVE_TOKEN); } catch { /* sem armazenamento */ } };

export async function chamar(metodo, caminho, corpo, comToken = false) {
  const cab = { 'Content-Type': 'application/json' };
  if (comToken) cab.Authorization = `Bearer ${lerToken()}`;
  let resp;
  try {
    resp = await fetch(`${API}/api${caminho}`, { method: metodo, headers: cab, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  } catch {
    return { ok: false, status: 0, erro: 'Não foi possível falar com o servidor. Tente novamente.' };
  }
  let dados = null;
  try { dados = await resp.json(); } catch { /* sem corpo */ }
  if (resp.status === 401 && comToken) window.dispatchEvent(new Event('barbara-expirou'));
  return { ok: resp.ok, status: resp.status, dados, erro: dados?.erro };
}
