import { DAYS, GROUP_ORDER, groupsForPlace } from '../data/places';

export default function PlaceList({ places, activeGroup, selectedId, onSelect, onClose, onReset }) {
  const order = activeGroup === 'Alle' ? GROUP_ORDER : [activeGroup];
  const groups = order.map((day) => ({
    day,
    items: places.filter((place) => groupsForPlace(place).includes(day)),
  })).filter((group) => group.items.length > 0);

  return (
    <aside className="list-sheet" aria-label="Alle plekken" data-testid="place-list">
      <div className="list-header">
        <div>
          <h2>Jullie Frankfurt</h2>
          <p>{places.length} {places.length === 1 ? 'plek' : 'plekken'} in deze weergave</p>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Lijst sluiten">
          ×
        </button>
      </div>
      <div className="list-content">
        {groups.map(({ day, items }) => (
          <section className="day-section" key={day}>
            <div className="day-heading">
              <span className="day-dot" style={{ backgroundColor: DAYS[day].color }} />
              <h3>{DAYS[day].label}</h3>
              <span className="day-count">{items.length}</span>
            </div>
            <p className="day-theme">{DAYS[day].theme}</p>
            <ul className="place-list">
              {items.map((place) => (
                <li key={place.id}>
                  <button
                    type="button"
                    className={place.id === selectedId ? 'place-list-button is-selected' : 'place-list-button'}
                    onClick={() => onSelect(place)}
                    aria-current={place.id === selectedId ? 'true' : undefined}
                  >
                    <span className="place-category" aria-hidden="true">{place.cat}</span>
                    <span className="place-name">{place.name}</span>
                    <span className="place-arrow" aria-hidden="true">→</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section className="notes-section">
          <h3>Goed om te weten</h3>
          <ul>
            <li>De kerstmarkt eindigt op dinsdag 22 december om 21:00.</li>
            <li>Brühmarkt in Bockenheim vervangt de gesloten locatie aan de Europa-Allee.</li>
            <li>Donderdag 24 december is jullie vertrekdag; feestdagen kunnen aangepaste openingstijden hebben.</li>
            <li>De historische Bücherwarte is geen betrouwbare winkelbackup; gebruik de boekhandelslijst van de Goethe-Universität.</li>
            <li>Controleer actuele uren via Website of Google Maps voordat jullie vertrekken.</li>
          </ul>
          <button type="button" className="reset-button" onClick={onReset}>
            Kaartweergave resetten
          </button>
        </section>
      </div>
    </aside>
  );
}
