import { useApp } from '../../context/AppContext.jsx';
import { Icon } from './Icon.jsx';

/*
 * Persistente Desktop-Navigation (ADR C10).
 *
 * Mobil und auf Tablets bleibt die Bottom-Nav die primäre Navigation. Ab
 * Desktop übernimmt diese Sidebar dieselben Ziele und ergänzt die letzte
 * Scan-Historie sowie den primären Scan-Einstieg. Die Sichtbarkeit wird
 * ausschließlich per CSS gesteuert; es gibt keine Geräteerkennung im JS.
 */
export function AppSidebar() {
  const { screen, navigate, recentScans, selectRecent, showToast } = useApp();

  const active =
    screen === 'scanner'
      ? 'scan'
      : screen === 'profile'
        ? 'profile'
        : screen === 'help'
          ? 'help'
          : 'home';

  const go = (target) => {
    if (target === 'home') navigate('home');
    else if (target === 'scan') navigate('scanner');
    else if (target === 'help') navigate('help');
    else showToast('Profil – coming soon');
  };

  const openRecent = (item) => {
    selectRecent(item.name);
    navigate('result');
  };

  return (
    <aside className="app-sidebar" aria-label="Seitennavigation">
      <button className="sidebar-brand" onClick={() => navigate('home')}>
        <span className="sidebar-brand__mark" aria-hidden="true">
          <Icon name="recycle" size={22} weight="bold" />
        </span>
        <span className="sidebar-brand__word">mendooR</span>
      </button>

      <nav className="sidebar-nav" aria-label="Hauptnavigation">
        <button
          className={`sidebar-nav__item ${active === 'home' ? 'active' : ''}`}
          onClick={() => go('home')}
          aria-current={active === 'home' ? 'page' : undefined}
        >
          <Icon name="home" size={20} />
          <span>Start</span>
        </button>
        <button
          className={`sidebar-nav__item ${active === 'scan' ? 'active' : ''}`}
          onClick={() => go('scan')}
          aria-current={active === 'scan' ? 'page' : undefined}
        >
          <Icon name="scan" size={20} />
          <span>Scannen</span>
        </button>
        <button
          className={`sidebar-nav__item ${active === 'help' ? 'active' : ''}`}
          onClick={() => go('help')}
          aria-current={active === 'help' ? 'page' : undefined}
        >
          <Icon name="help" size={20} />
          <span>Hilfe</span>
        </button>
        <button
          className={`sidebar-nav__item ${active === 'profile' ? 'active' : ''}`}
          onClick={() => go('profile')}
          aria-current={active === 'profile' ? 'page' : undefined}
        >
          <Icon name="user" size={20} />
          <span>Profil</span>
        </button>
      </nav>

      <section className="sidebar-recent" aria-labelledby="sidebar-recent-title">
        <h2 className="sidebar-recent__title" id="sidebar-recent-title">
          Zuletzt gescannt
        </h2>
        {recentScans.length > 0 ? (
          <div className="sidebar-recent__list">
            {recentScans.map((item) => (
              <button
                key={item.id}
                className="sidebar-recent__item"
                onClick={() => openRecent(item)}
              >
                <span className="sidebar-recent__icon" aria-hidden="true">
                  <Icon name={item.deviceClass.icon} size={17} />
                </span>
                <span className="sidebar-recent__body">
                  <strong>{item.name}</strong>
                  <span>{item.meta}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="sidebar-recent__empty">Noch keine Scans. Starte mit einem Typenschild.</p>
        )}
      </section>

      <button className="btn btn--primary btn--block sidebar-scan" onClick={() => go('scan')}>
        <Icon name="scan" size={18} weight="bold" />
        Gerät scannen
      </button>
    </aside>
  );
}
