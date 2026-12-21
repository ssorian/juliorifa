import { LoadingIndicator } from '../../components/LoadingIndicator'
import { PublicBusinessContact } from '../settings/PublicBusinessContact'
import { Catalog, PublicRules } from './components/Catalog'
import { ProductDetail } from './components/ProductDetail'
import BetterAuthHeader from '../../integrations/better-auth/header-user'
import { errorMessage } from './lib/presentation'
import { usePublicPageController } from './hooks/usePublicPageController'
import './design.css'
import './react.css'

export function Public() {
  const {
    recovering,
    recoveryError,
    id,
    offset,
    setOffset,
    list,
    detail,
    query,
  } = usePublicPageController()
  return (
    <div className="nova-public">
      <a className="skip-link" href="#content">
        Ir al contenido
      </a>
      <div className="side-signal" aria-hidden="true">
        ✦<span>MAKE YOUR LUCK</span>
        <i />
        <small>/// 001</small>
      </div>
      <span className="side-word" aria-hidden="true">
        NEXT LEVEL LUCK
      </span>
      <header className="site-header">
        <a className="logo" href="/#productos">
          <span className="logo-mark">C</span>
          <span>
            CHUYX<small>RIFAS</small>
          </span>
        </a>
        <nav>
          <a href="#productos">Rifas</a>
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#faq">FAQ</a>
          <BetterAuthHeader />
        </nav>
      </header>
      <main id="content" className="section-wrap">
        {recovering && (recoveryError ? (
          <p role="status">
            No pudimos consultar tu apartado. Recarga para reintentar; tu selección sigue guardada.
          </p>
        ) : (
          <LoadingIndicator label="Consultando selección guardada…" />
        ))}
        {!recovering && query.isPending && (
          <LoadingIndicator label="Cargando rifas…" />
        )}
        {query.isError && (
          <p role="alert">
            {errorMessage(query.error)}{' '}
            <button onClick={() => void query.refetch()}>Reintentar</button>
            {id && <a href="#productos">Volver al catálogo</a>}
          </p>
        )}
        {!recovering &&
          (id
            ? detail.data && (
                <>
                  <ProductDetail key={detail.data.id} raffle={detail.data} />
                  <PublicRules />
                </>
              )
            : list.data && (
                <>
                  <Catalog raffles={list.data} />
                  <div className="input-row">
                    <button
                      disabled={!offset}
                      onClick={() => setOffset(Math.max(0, offset - 24))}
                    >
                      Anterior
                    </button>
                    <button
                      disabled={list.data.length < 24}
                      onClick={() => setOffset(offset + 24)}
                    >
                      Más rifas
                    </button>
                  </div>
                </>
              ))}
      </main>
      <footer className="site-footer section-wrap">
        <a className="logo" href="#productos">
          <span className="logo-mark">C</span>
          <span>
            CHUYX<small>RIFAS</small>
          </span>
        </a>
        <PublicBusinessContact />
        <span>HECHO PARA TU PRÓXIMO NIVEL.</span>
        <small>© 2026 Chuyx Rifas · Transferencia y revisión manual</small>
      </footer>
    </div>
  )
}
