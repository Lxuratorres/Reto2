import { featured, news, stats } from '../data/news'
import './NewsSection.css'

function Meta({ tag, date }) {
  return (
    <div className="news-meta">
      <span className="news-tag">{tag}</span>
      <span>{date}</span>
    </div>
  )
}

function ReadLink({ href, cta, title }) {
  return (
    <a
      className="news-link"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${cta}: ${title} (se abre en otra pestaña)`}
    >
      {cta} <span aria-hidden="true">↗</span>
    </a>
  )
}

export default function NewsSection() {
  return (
    <section className="news" id="cifras" aria-labelledby="news-title">
      <div className="news-head">
        <div>
          <div className="eyebrow">Datos y noticias</div>
          <h2 id="news-title">La Heroica en cifras</h2>
        </div>
        <p>Por qué cada kilo recuperado cuenta, en Colombia y en Cartagena.</p>
      </div>

      <ul className="news-stats">
        {stats.map((s) => (
          <li key={s.value}>
            <strong>{s.value}</strong>
            <p>{s.text}</p>
            <a href={s.href} target="_blank" rel="noopener noreferrer">
              Fuente: {s.source}
            </a>
          </li>
        ))}
      </ul>

      <article className="news-featured">
        <Meta {...featured} />
        <h3>{featured.title}</h3>
        <p>{featured.text}</p>
        <ReadLink {...featured} />
      </article>

      {news.map((n) => (
        <article className={`news-card news-card--${n.theme}`} key={n.title}>
          <Meta {...n} />
          <h3>{n.title}</h3>
          <p>{n.text}</p>
          <ReadLink {...n} />
        </article>
      ))}
    </section>
  )
}
