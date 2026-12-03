export function PortfolioFrame({ url, frameable = false, showAddress = false }) {
  if (!url) return null
  return (
    <div className="portfolio-frame-block">
      <div className={`portfolio-frame${frameable ? '' : ' portfolio-frame--empty'}`}>
        {frameable ? (
          <iframe
            title="Vista previa del portafolio"
            src={url}
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            tabIndex={-1}
          />
        ) : (
          <span className="portfolio-frame__message">vista previa no disponible</span>
        )}
        <a className="portfolio-frame__open" href={url} target="_blank" rel="noreferrer">
          <span className="sr-only">Abrir portafolio</span>
        </a>
      </div>
      {showAddress ? (
        <span className="portfolio-link__text">
          <span>Portafolio</span>
          <a href={url} target="_blank" rel="noreferrer">
            {url}
          </a>
        </span>
      ) : null}
    </div>
  )
}
