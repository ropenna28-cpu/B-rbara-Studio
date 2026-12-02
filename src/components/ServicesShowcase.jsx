import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Sparkles } from 'lucide-react';

// Painéis que se expandem: o serviço ativo abre grande, os outros viram faixas.
// items: [{ name, price, desc, img }]  (img opcional: sem foto aparece um fundo rosa)
export function ServicesShowcase({ items }) {
  const [active, setActive] = useState(0);
  const count = items.length;

  function onKeyDown(event) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((current) => (current + 1) % count);
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => (current - 1 + count) % count);
    }
  }

  return (
    <div className="sv-stage" role="group" aria-label="Nossos serviços" onKeyDown={onKeyDown}>
      {items.map((item, i) => {
        const isActive = i === active;
        return (
          <article
            className={`sv-panel${isActive ? ' is-active' : ''}${item.img ? '' : ' no-photo'}`}
            key={item.name}
            tabIndex={0}
            aria-label={`${item.name}, R$ ${item.price}`}
            aria-expanded={isActive}
            onClick={() => setActive(i)}
            onFocus={() => setActive(i)}
            onPointerEnter={(event) => event.pointerType === 'mouse' && setActive(i)}
          >
            {item.img ? (
              <img className="sv-photo" src={item.img} alt={isActive ? `Referência visual do estilo ${item.name}` : ''} draggable="false" />
            ) : (
              <span className="sv-placeholder" aria-hidden="true"><Sparkles size={34} /></span>
            )}
            <div className="sv-shade" aria-hidden="true" />

            <div className="sv-rail" aria-hidden={isActive}>
              <span className="sv-number">0{i + 1}</span>
              <span className="sv-rail-name">{item.name}</span>
              <span className="sv-rail-price">R$ {item.price}</span>
            </div>

            <div className="sv-detail" aria-hidden={!isActive}>
              <span className="sv-kicker">Alongamento de cílios</span>
              <h3>{item.name}</h3>
              <p>{item.desc}</p>
              <div className="sv-bottom">
                <div className="sv-price"><small>Valor do serviço</small><strong>R$ {item.price}</strong></div>
                <Link className="sv-cta" tabIndex={isActive ? 0 : -1} to={`/agendar?servico=${encodeURIComponent(item.name)}`}>
                  Agendar <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
