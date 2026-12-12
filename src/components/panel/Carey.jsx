import { useEffect, useRef, useState } from 'react'
import { api } from '../../api'
import Icon from './Icon'
import './Carey.css'

// Carey, la asistente de Heroica Verde. Responde con datos reales del panel de cada rol.
// Cada emoción de la respuesta tiene su pose de la mascota.
const poses = { ALERTA: 'alerta', ÉXITO: 'exito', RETO: 'datos', CONSEJO: 'consejo' }
const tags = { ALERTA: 'Alerta', ÉXITO: 'Buenas noticias', RETO: 'Reto', CONSEJO: 'Consejo' }

const ideas = {
  comunidad: ['¿Dónde hace más falta reportar?', '¿Cuánto me falta para un premio?'],
  admin: ['¿Qué debo revisar primero?', '¿Qué zonas están críticas?'],
  acopio: ['¿A dónde mando la gente hoy?', '¿Qué pedidos puedo armar?'],
  empresa: ['¿Cómo reducimos plásticos?', '¿Qué zona conviene patrocinar?'],
  transformadora: ['¿Qué lotes hay disponibles?', '¿Qué tengo por recibir?'],
  alcaldia: ['¿Qué zonas requieren inspección?', '¿Cómo va la reducción de basura?'],
}

export default function Carey({ role }) {
  const [open, setOpen] = useState(false)
  // Conversación: lo que pregunta la persona y lo que responde Carey
  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState('')
  const [waiting, setWaiting] = useState(false)
  const started = useRef(false)
  const end = useRef(null)
  const last = [...messages].reverse().find((m) => m.carey)

  const ask = async (text) => {
    if (waiting) return
    setWaiting(true)
    if (text) setMessages((list) => [...list, { text }])
    try {
      const carey = await api('/carey', { method: 'POST', body: { consulta: text || null } })
      setMessages((list) => [...list, { carey }])
    } catch (error) {
      setMessages((list) => [...list, { error: error.message }])
    } finally {
      setWaiting(false)
    }
  }

  // Al abrir por primera vez, Carey saluda con lo más importante del panel
  useEffect(() => {
    if (!open || started.current) return
    started.current = true
    ask('')
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [messages, waiting])

  const onSubmit = (e) => {
    e.preventDefault()
    const text = question.trim()
    if (!text) return
    setQuestion('')
    ask(text)
  }

  if (!open) {
    return (
      <button type="button" className="carey-open" onClick={() => setOpen(true)} aria-label="Preguntarle a Carey">
        <img src="/carey/saludo.webp" alt="" />
        <span>Pregúntale a Carey</span>
      </button>
    )
  }

  return (
    <section className="carey" aria-label="Carey, asistente de Heroica Verde">
      <header>
        <img src={`/carey/${poses[last?.carey.insignia_emocion] ?? 'saludo'}.webp`} alt="" />
        <div>
          <b>Carey</b>
          <small>Tu guía de Heroica Verde</small>
        </div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar a Carey">
          <Icon name="close" size={18} />
        </button>
      </header>

      <div className="carey-chat" aria-live="polite">
        {messages.map((m, i) =>
          m.carey ? (
            <article key={i} className={`carey-answer carey-answer--${poses[m.carey.insignia_emocion] ?? 'consejo'}`}>
              <span className="carey-tag">{tags[m.carey.insignia_emocion] ?? 'Consejo'}</span>
              <h3>{m.carey.titulo_accion}</h3>
              <p>{m.carey.mensaje_principal}</p>
              {m.carey.datos_clave.length > 0 && (
                <ul>
                  {m.carey.datos_clave.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
              <p className="carey-tip">
                <b>Qué hacer ahora:</b> {m.carey.sugerencia_inmediata}
              </p>
            </article>
          ) : (
            <p key={i} className={m.error ? 'carey-error' : 'carey-question'} role={m.error ? 'alert' : undefined}>
              {m.error ?? m.text}
            </p>
          ),
        )}
        {waiting && <p className="carey-wait">Carey está revisando los datos…</p>}
        <div ref={end} />
      </div>

      {!waiting && (
        <div className="carey-ideas">
          {(ideas[role] ?? []).map((idea) => (
            <button key={idea} type="button" onClick={() => ask(idea)}>
              {idea}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={onSubmit}>
        <input
          type="text"
          value={question}
          maxLength={400}
          placeholder="Escribe tu pregunta"
          aria-label="Pregunta para Carey"
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button type="submit" disabled={waiting || !question.trim()}>
          Enviar
        </button>
      </form>
    </section>
  )
}
