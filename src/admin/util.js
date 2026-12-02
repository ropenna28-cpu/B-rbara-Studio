// Funções de apoio do painel: datas, dinheiro e imagens.
export const precoNum = (texto) => parseFloat(String(texto).replace(/\./g, '').replace(',', '.')) || 0;
export const dinheiro = (n) => `R$ ${Math.round(n).toLocaleString('pt-BR')}`;
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const inicioDaSemana = (d) => {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() - ((r.getDay() + 6) % 7)); // segunda-feira
  return r;
};
export const somaDias = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
export const doIso = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
export const iniciais = (nome) => nome.split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
export const foneLink = (tel, texto = '') => `https://wa.me/55${String(tel).replace(/\D/g, '')}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;
const DIAS_EXT = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const quando = (a) => `${DIAS_EXT[doIso(a.data).getDay()]}, ${doIso(a.data).getDate()}/${String(doIso(a.data).getMonth() + 1).padStart(2, '0')}${a.horario ? ` às ${a.horario}` : ''}`;
// Mensagens prontas para o WhatsApp (a Bárbara só aperta enviar).
export function mensagemWhats(a, tipo, estudio = {}) {
  const nome = a.nome.split(' ')[0];
  const fim = estudio.endereco ? `\nEndereço: ${estudio.endereco}` : '';
  if (tipo === 'lembrete') return `Oi, ${nome}! Passando para lembrar do seu horário de amanhã (${quando(a)}) para ${a.servico}.${fim}\nTe espero! Se precisar remarcar, é só avisar.`;
  return `Oi, ${nome}! Seu horário de ${a.servico} está confirmado para ${quando(a)}.${fim}\nAté lá!`;
}

// Reduz a foto antes de guardar (o navegador tem pouco espaço de armazenamento).
export function lerImagem(arquivo, max = 900) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onerror = reject;
    leitor.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const f = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * f);
        c.height = Math.round(img.height * f);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = leitor.result;
    };
    leitor.readAsDataURL(arquivo);
  });
}

export function agendamentosExemplo(servicos) {
  const hoje = new Date();
  const nomes = [['Larissa Ferreira', '(35) 99999-1111'], ['Marina Costa', '(35) 99999-2222'], ['Júlia Santos', '(35) 99999-3333'], ['Beatriz Lima', '(35) 99999-4444'], ['Ana Paula', '(35) 99999-5555']];
  const estados = ['confirmado', 'confirmado', 'pendente', 'confirmado', 'pendente'];
  const deslocs = [-20, -9, 1, 0, 2];
  return nomes.map((n, i) => ({
    id: Date.now() + i, nome: n[0], telefone: n[1], email: `${n[0].split(' ')[0].toLowerCase()}@exemplo.com`,
    servico: servicos[i % servicos.length].name, data: iso(somaDias(hoje, deslocs[i])), status: estados[i], exemplo: true,
  }));
}
