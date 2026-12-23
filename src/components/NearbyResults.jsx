import { formatDistance, googleNearbyUrl } from '../lib/nearby';
import { googlePlaceUrl, walkingDirectionsUrl } from '../lib/session';

export default function NearbyResults({ search, onClose, onShowPlace }) {
  const food = search.kind === 'food';
  const title = food ? 'Vegetarisch eten in de buurt' : 'Dichtstbijzijnde Burger King';
  const query = food ? 'vegetarisch restaurant betaalbaar' : 'Burger King';
  const loading = search.status === 'loading';
  const failed = search.status === 'error';

  return (
    <aside className="list-sheet nearby-sheet" aria-label={title} data-testid="nearby-results">
      <div className="list-header">
        <div>
          <h2>{title}</h2>
          <p>{loading ? 'Locatie verversen en omgeving zoeken…' : food ? 'Dichtstbijzijnde resultaten op dit moment' : 'Dichtstbijzijnde vestiging op dit moment'}</p>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Zoekresultaten sluiten">
          ×
        </button>
      </div>
      <div className="list-content">
        {loading && (
          <div className="nearby-loading" role="status">
            <span aria-hidden="true">◎</span>
            <p>Je actuele positie wordt opgehaald. Daarna zoeken we in OpenStreetMap.</p>
          </div>
        )}

        {failed && (
          <div className="nearby-empty" role="alert">
            <h3>Zoeken lukt nu niet</h3>
            <p>{search.message}</p>
          </div>
        )}

        {search.status === 'success' && search.results.length === 0 && (
          <div className="nearby-empty">
            <h3>Geen passende plekken gevonden</h3>
            <p>{search.message}</p>
          </div>
        )}

        {search.status === 'success' && search.results.length > 0 && (
          <>
            <p className="nearby-summary">
              {food
                ? `${search.results.length} ${search.results.length === 1 ? 'plek' : 'plekken'}, gesorteerd op afstand.`
                : `${formatDistance(search.results[0].distance)} van je huidige locatie.`}
            </p>
            <ul className="nearby-list">
              {search.results.map((place, index) => (
                <li className="nearby-result" key={place.id} data-testid="nearby-result">
                  <div className="nearby-result-heading">
                    <span className={`nearby-number nearby-number-${place.kind}`} aria-hidden="true">
                      {food ? index + 1 : 'BK'}
                    </span>
                    <div>
                      <h3>{place.name}</h3>
                      <p>{formatDistance(place.distance)}{place.cuisine ? ` · ${place.cuisine}` : ''}</p>
                    </div>
                  </div>
                  {place.address && <p className="nearby-address">{place.address}</p>}
                  {(place.diet || place.price) && (
                    <div className="nearby-tags">
                      {place.diet && <span>{place.diet}</span>}
                      {place.price && <span>{place.price}</span>}
                    </div>
                  )}
                  <div className="nearby-result-actions">
                    <a className="button button-primary" href={walkingDirectionsUrl(place)} target="_blank" rel="noreferrer">
                      Route te voet
                    </a>
                    <button type="button" className="button button-secondary" onClick={() => onShowPlace(place)}>
                      Op kaart
                    </button>
                    <a className="button button-secondary" href={googlePlaceUrl(place)} target="_blank" rel="noreferrer">
                      Google Maps
                    </a>
                    {place.url && (
                      <a className="button button-secondary" href={place.url} target="_blank" rel="noreferrer">
                        Website
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <p className="nearby-disclaimer">
              {food
                ? 'Selectie: een vegetarische tag in OpenStreetMap en geen expliciet dure prijscategorie. Afstanden zijn in rechte lijn. Prijs, openingstijden, menu en sfeer zijn niet altijd actueel of bekend; controleer ze vóór je gaat.'
                : 'Dit is de dichtstbijzijnde Burger King die OpenStreetMap in de zoekstraal kent. De afstand is in rechte lijn. Controleer openingstijden en de vestiging via Google Maps.'}
            </p>
          </>
        )}

        {search.origin && (
          <a
            className="nearby-google-fallback"
            href={googleNearbyUrl(search.origin, query)}
            target="_blank"
            rel="noreferrer"
          >
            Zoek {query} in Google Maps <span aria-hidden="true">↗</span>
          </a>
        )}
        <p className="nearby-source">
          Zoekdata: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
          {search.results.length > 0 && search.results[0].osmUrl && (
            <> · <a href={search.results[0].osmUrl} target="_blank" rel="noreferrer">eerste resultaat in OSM</a></>
          )}
        </p>
      </div>
    </aside>
  );
}
