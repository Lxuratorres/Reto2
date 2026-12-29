import './FooterNote.css'

export default function FooterNote() {
  return (
    <footer className="footer-note">
      <p>
        Las cifras del mapa provienen de las fuentes citadas. Fotos de los
        premios: Unsplash. Las demás imágenes son ilustrativas.
      </p>
      <p className="footer-brand">
        <img src="/logo-heroica-verde-120.webp" alt="" width="28" height="28" />
        Heroica Verde · Cartagena
      </p>
      <p className="footer-rights">
        © 2026 <strong>CODNOVA</strong>. Todos los derechos reservados.
      </p>
    </footer>
  )
}
