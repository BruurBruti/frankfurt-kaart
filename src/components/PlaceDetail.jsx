import { DAYS } from '../data/places';
import { googlePlaceUrl, walkingDirectionsUrl } from '../lib/session';

export default function PlaceDetail({ place, onClose, onOpenList }) {
  const day = DAYS[place.day];
  return (
    <aside className="detail-card" aria-label="Geselecteerde plek" data-testid="place-detail">
      <div className="detail-topline">
        <div className="detail-day">
          <span className="day-dot" style={{ backgroundColor: day.color }} />
          <span>{day.label}</span>
        </div>
        <div className="detail-header-actions">
          <button type="button" className="text-button" onClick={onOpenList} aria-label="Alle plekken openen">
            Lijst
          </button>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Detail sluiten">
            ×
          </button>
        </div>
      </div>
      <h2>{place.cat} {place.name}</h2>
      <p className="detail-description">{place.short}</p>
      {place.hours && <p className="detail-meta"><strong>Openingstijden:</strong> {place.hours}</p>}
      {place.note && <p className="detail-note">{place.note}</p>}
      <div className="detail-actions">
        <a
          className="button button-primary"
          href={walkingDirectionsUrl(place)}
          target="_blank"
          rel="noreferrer"
        >
          Route te voet
        </a>
        <div className="secondary-actions">
          <a
            className="button button-secondary"
            href={googlePlaceUrl(place)}
            target="_blank"
            rel="noreferrer"
          >
            Plek in Google Maps
          </a>
          {place.url && (
            <a className="button button-secondary" href={place.url} target="_blank" rel="noreferrer">
              Website
            </a>
          )}
        </div>
      </div>
    </aside>
  );
}
