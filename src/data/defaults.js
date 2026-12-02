// Dados iniciais do site. Depois que a administradora edita pelo painel (/admin),
// o que ela salvou passa a valer no lugar destes.
export const servicosPadrao = [
  { name: 'Volume Brasileiro', price: '130,00', desc: 'Resultado natural, com fios que se encaixam perfeitamente, realçando o olhar sem exageros.', img: '/images/volume brasileiro.jpg', categoria: 'Alongamento', duracao: '2h 30min', on: true },
  { name: 'Modelo rímel', price: '130,00', desc: 'Olhar definido e intenso, como se estivesse com rímel, com praticidade e durabilidade.', img: '/images/volume rimel.webp', categoria: 'Alongamento', duracao: '2h 30min', on: true },
  { name: 'Volume Fox', price: '110,00', desc: 'Efeito de olhar de raposa, com curvatura e alongamento nos cantos externos.', img: '/images/volume fox.webp', categoria: 'Alongamento', duracao: '2h', on: true },
  { name: 'Volume 3D', price: '100,00', desc: 'Resultado preenchido e definido, com três fios formando cada leque.', img: '/images/volume 3d.webp', categoria: 'Alongamento', duracao: '2h', on: true },
  { name: 'Volume 4D', price: '110,00', desc: 'Efeito volumoso e marcante, com quatro fios em cada leque.', img: '/images/volume 4d.webp', categoria: 'Alongamento', duracao: '2h 30min', on: true },
];

export const catalogoPadrao = [
  { id: 'c1', name: 'Volume Brasileiro', service: 'Volume Brasileiro', img: '/images/volume brasileiro.jpg', desc: 'Delicadeza e naturalidade em cada fio.' },
  { id: 'c2', name: 'Modelo rímel', service: 'Modelo rímel', img: '/images/volume rimel.webp', desc: 'Definição e intensidade para o olhar.' },
  { id: 'c3', name: 'Fox Eyes', service: 'Volume Fox', img: '/images/volume fox.webp', desc: 'Um efeito alongado e cheio de personalidade.' },
];
