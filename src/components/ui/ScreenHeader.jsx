import { Icon } from './Icon.jsx';
import { useApp } from '../../context/AppContext.jsx';

export function BackButton({ onClick, label = 'Zurück' }) {
  return (
    <button className="back-btn" onClick={onClick} aria-label={label}>
      <Icon name="arrowLeft" size={16} weight="bold" />
    </button>
  );
}

/* Kopfzeile für Unterseiten (Repairguides, Guide-Detail …). */
export function ScreenHeader({ onBack, title, subtitle, badge, right }) {
  const { screen, navigate } = useApp();

  return (
    <header className="screen-header">
      {onBack && <BackButton onClick={onBack} />}
      <div className="screen-header__text">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {badge && <span className="badge">{badge}</span>}
      {right}
      {/* „?“ als fester Hilfe-Einstieg in jeder Unterseite – auf dem
          Hilfe-Screen selbst entfällt er, um keine Schleife zu erzeugen. */}
      {screen !== 'help' && (
        <button
          className="icon-btn screen-header__help"
          onClick={() => navigate('help')}
          aria-label="Hilfe öffnen"
          title="Hilfe"
        >
          <Icon name="help" size={18} weight="bold" />
        </button>
      )}
    </header>
  );
}
