import { useApp } from '../../context/AppContext.jsx';
import { INSPIRATION } from '../../constants/content.js';
import { BottomNav } from '../ui/BottomNav.jsx';
import { HeroBanner } from './HeroBanner.jsx';
import { CategoryChips } from './CategoryChips.jsx';
import { ScannerBox } from './ScannerBox.jsx';
import { RecentScans } from './RecentScans.jsx';
import { InspirationRow } from './InspirationRow.jsx';

export function HomeScreen() {
  const { navigate, selectRecent, recentScans, showToast } = useApp();

  const openScanner = () => navigate('scanner');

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
      <div className="scroll">
        <div className="home-layout">
          <div className="home-hero">
            <HeroBanner />
          </div>

          <div className="home-scan">
            <ScannerBox onClick={openScanner} />
          </div>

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
