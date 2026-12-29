import { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { INSPIRATION } from '../../constants/content.js';
import { BottomNav } from '../ui/BottomNav.jsx';
import { Icon } from '../ui/Icon.jsx';
import { HeroBanner } from './HeroBanner.jsx';
import { CategoryChips } from './CategoryChips.jsx';
import { ScannerBox } from './ScannerBox.jsx';
import { RecentScans } from './RecentScans.jsx';
import { InspirationRow } from './InspirationRow.jsx';

const TIP_STORAGE_KEY = 'mendoor.help.tip.v1';

function loadTipVisible() {
  try {
    return localStorage.getItem(TIP_STORAGE_KEY) !== '1';
  } catch {
    /* localStorage kann blockiert sein (Privatmodus) — Tipp bleibt sichtbar. */
    return true;
  }
}

export function HomeScreen() {
  const { navigate, selectRecent, recentScans, showToast } = useApp();
  const [tipVisible, setTipVisible] = useState(loadTipVisible);

  const openScanner = () => navigate('scanner');

  const dismissTip = () => {
    setTipVisible(false);
    try {
      localStorage.setItem(TIP_STORAGE_KEY, '1');
    } catch {
      /* optional — Tipp bleibt in dieser Sitzung geschlossen. */
    }
  };

  /*
   * Ein Eintrag aus „Zuletzt gescannt“ muss das *angeklickte* Gerät
   * öffnen. `navigate('result')` allein behält den globalen Gerätekontext
   * (das zuletzt gescannte Gerät) und zeigt deshalb immer dieses an.
   * `selectRecent` setzt den Gerätenamen, ohne die Historie umzusortieren;
   * die Navigation schreibt den passenden Slug in die URL.
   */
  const handleOpenRecent = (item) => {
    if (!item?.name) return;
    selectRecent(item.name);
    navigate('result');
  };

  const handleNav = (target) => {
    if (target === 'home') navigate('home');
    else if (target === 'help') navigate('help');
    else showToast('Profil – coming soon');
  };

  /*
   * Inspirationen haben ein eigenes Ziel. Insbesondere darf hier niemals
   * der Ergebnis-Screen geöffnet werden: Der zeigt `currentDevice` und
   * würde die zuletzt gescannte Geräteansicht unterschieben.
   */
  const handleInspiration = (item) => {
    if (item.kind === 'guide') {
      navigate('inspirationDetail', { inspirationId: item.id });
    } else if (item.kind === 'external' && item.href) {
      window.open(item.href, '_blank', 'noopener,noreferrer');
    } else if (item.kind === 'assistant') {
      // Der KI-Assistent ist noch nicht implementiert (siehe ADR D6).
      showToast('KI-Hilfe folgt bald');
    } else {
      showToast('Guide folgt bald');
    }
  };

  return (
    <div className="screen home-screen">
      {/* Kopfzeile der Startseite: Marke + „?“ als direkter Hilfe-Einstieg. */}
      <header className="home-topbar">
        <span className="home-topbar__brand">mendooR</span>
        <button
          className="icon-btn home-topbar__help"
          onClick={() => navigate('help')}
          aria-label="Hilfe öffnen"
          title="Hilfe"
        >
          <Icon name="help" size={18} weight="bold" />
        </button>
      </header>

      <div className="scroll">
        <div className="home-layout">
          <div className="home-hero">
            <HeroBanner />
          </div>

          <div className="home-scan">
            <ScannerBox onClick={openScanner} />
          </div>

          <section className="home-steps" aria-label="So funktioniert's">
            <div className="home-step">
              <span className="home-step__num">1</span>
              <span>Typenschild scannen</span>
            </div>
            <div className="home-step">
              <span className="home-step__num">2</span>
              <span>Ergebnis lesen</span>
            </div>
            <div className="home-step">
              <span className="home-step__num">3</span>
              <span>Tipps &amp; Entsorgung</span>
            </div>
          </section>

          {tipVisible && (
            <div className="home-tip" role="note">
              <span className="home-tip__icon" aria-hidden="true">
                <Icon name="lightbulb" size={17} />
              </span>
              <p>
                <strong>Tipp:</strong> Scanne das Typenschild deines Gerätes – meist auf der Rück-
                oder Unterseite. Du kannst Marke und Modell auch von Hand eingeben.
              </p>
              <button className="home-tip__close" onClick={dismissTip} aria-label="Tipp schließen">
                <Icon name="close" size={15} weight="bold" />
              </button>
            </div>
          )}

          <section className="sec-block home-cats">
            <h2 className="section-label">Kategorien</h2>
            <CategoryChips />
          </section>

          <section className="sec-block home-recent">
            <h2 className="section-title">Zuletzt gescannt</h2>
            <RecentScans items={recentScans} onOpen={handleOpenRecent} />
          </section>

          <section className="sec-block home-insp">
            <h2 className="section-title">Inspiration</h2>
            <InspirationRow items={INSPIRATION} onSelect={handleInspiration} />
          </section>

          <div className="home-spacer" />
        </div>
      </div>

      <BottomNav active="home" onNavigate={handleNav} onScan={openScanner} />
    </div>
  );
}
