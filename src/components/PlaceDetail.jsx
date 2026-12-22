import { DAYS, groupsForPlace } from '../data/places';
import { googlePlaceUrl, walkingDirectionsUrl } from '../lib/session';

export default function PlaceDetail({ place, onClose, onOpenList }) {
  const groups = groupsForPlace(place).map((group) => DAYS[group]);
  const descriptions = place.description || [];
  const links = place.links || [];
  const imageSrc = place.image ? `${import.meta.env.BASE_URL}${place.image.src}` : null;

  return (
    <aside className="detail-card" aria-label="Geselecteerde plek" data-testid="place-detail">
      <div className="detail-topline">
        <div className="detail-day">
          {groups.map((group) => (
            <span className="detail-group" key={group.label}>
              <span className="day-dot" style={{ backgroundColor: group.color }} />
              <span>{group.label}</span>
            </span>
          ))}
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
      {place.timeMinutes && <p className="detail-meta"><strong>Bezoek:</strong> ± {place.timeMinutes} min</p>}
      {place.hours && <p className="detail-meta"><strong>Openingstijden:</strong> {place.hours}</p>}
      {place.note && <p className={place.noteTone === 'warning' ? 'detail-note detail-note-warning' : 'detail-note'}>{place.note}</p>}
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
      {place.image && (
        <figure className="detail-figure">
          <a className="detail-image-link" href={place.image.source} target="_blank" rel="noreferrer" aria-label="Fotobron openen">
            <img className="detail-image" data-testid="place-image" src={imageSrc} alt={place.image.alt} loading="lazy" />
          </a>
          <figcaption>
            Foto: {place.image.credit} · <a href={place.image.licenseUrl} target="_blank" rel="noreferrer">{place.image.license}</a> · <a href={place.image.source} target="_blank" rel="noreferrer">bron</a>
          </figcaption>
        </figure>
      )}
      {descriptions.map((paragraph) => (
        <p className="detail-description detail-extra" key={paragraph}>{paragraph}</p>
      ))}
      {links.length > 0 && (
        <section className="detail-links" aria-label="Verdieping en praktische info">
          <h3>Verdieping & praktische info</h3>
          <ul>
            {links.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noreferrer">{link.label}<span aria-hidden="true"> ↗</span></a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
