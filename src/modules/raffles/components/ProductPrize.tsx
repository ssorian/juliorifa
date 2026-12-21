import type { PublicRaffleDTO } from '../types/public'

type ProductPrizeProps = {
  features: PublicRaffleDTO['features']
  terminal: boolean
}

export function ProductPrize({ features, terminal }: ProductPrizeProps) {
  if (!features.length && terminal) return null
  return (
    <div className="detail-extra">
      {features.length > 0 && (
        <>
          <h2>Conoce el premio</h2>
          <dl className="prize-features">
            {features.map((f, i) => (
              <div key={i}>
                <dt>{f.title}</dt>
                <dd>{f.description}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {!terminal && (
        <p className="detail-bottom-note">
          Al apartar tienes 24 horas para enviar tu comprobante. Lo revisamos a
          mano y solo los pagos aprobados participan.{' '}
          <a href="#faq">Preguntas frecuentes</a>
        </p>
      )}
    </div>
  )
}
