import { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { BottomNav } from '../ui/BottomNav.jsx';
import { BackButton } from '../ui/ScreenHeader.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Disclosure } from '../ui/Disclosure.jsx';
import { MenuItem } from '../ui/MenuItem.jsx';
import { FeatureStatusDot } from '../ui/FeatureStatusDot.jsx';
import { FeatureBoundary } from '../ui/FeatureBoundary.jsx';
import { ProductCard } from './ProductCard.jsx';
import { ScoreRow } from './ScoreRow.jsx';
import { ServiceStatusBar } from './ServiceStatusBar.jsx';
import { AiPanel } from './AiPanel.jsx';
import { CommunityPanel } from './CommunityPanel.jsx';
import { ArchivePanel } from './ArchivePanel.jsx';
import { WebSearchPanel } from './WebSearchPanel.jsx';
import { resolveMaterialProfile } from '../../lib/materials.js';
import { useDeviceSpecs } from '../../hooks/useDeviceSpecs.js';

export function ResultScreen() {
  const { currentDevice, deviceClass, navigate, goBack, showToast } = useApp();
  // Immer nur ein Disclosure-Bereich zugleich geöffnet (Apple-HIG-Muster).
  const [openPanel, setOpenPanel] = useState(null);
  const toggle = (id) => setOpenPanel((cur) => (cur === id ? null : id));

  const handleNav = (target) => {
    if (target === 'home') navigate('home');
    else if (target === 'help') navigate('help');
    else showToast('Profil – coming soon');
  };

  const classProfile = resolveMaterialProfile(currentDevice);
  const specs = useDeviceSpecs(currentDevice, classProfile.weightG);
  const materialProfile = resolveMaterialProfile(currentDevice, specs);

  return (
    <div className="screen result-screen">
      <header className="result-header">
        <BackButton onClick={() => goBack('home')} />
        <div className="result-header__text">
          <h1>mendooR</h1>
          <p>Aus alt mach neu – keine Wissenschaft</p>
        </div>
        <button
          className="icon-btn result-header__help"
          onClick={() => navigate('help')}
          aria-label="Hilfe öffnen"
          title="Hilfe"
        >
          <Icon name="help" size={18} weight="bold" />
        </button>
      </header>

      <div className="scroll">
        <div className="result-layout">
          <div className="result-overview">
            <ProductCard device={currentDevice} deviceClass={deviceClass} />
            <ScoreRow profile={materialProfile} />
          </div>

          <div className="result-main">
            <div className="section-label">Produktbeschreibung</div>

            <div className="menu-list">
              <MenuItem
                icon="wrench"
                title="Repairguides"
                subtitle="Community-Anleitungen von iFixit"
                status={<FeatureStatusDot feature="guides" />}
                onClick={() => navigate('guides')}
              />

              <MenuItem
                icon="clipboard"
                title="Einzelheiten"
                subtitle="Technische Daten & Materialzusammensetzung"
                status={<FeatureStatusDot feature="specs" />}
                onClick={() => navigate('details')}
              />

              <Disclosure
                id="webarchive"
                icon="globe"
                title="Web-Suche & Archiv"
                subtitle="Fachartikel und alte Bedienungsanleitungen"
                status={
                  <>
                    <FeatureStatusDot feature="archive" />
                    <FeatureStatusDot feature="websearch" />
                  </>
                }
                open={openPanel === 'webarchive'}
                onToggle={toggle}
              >
                <FeatureBoundary feature="archive" message="Das Archiv ist gerade nicht verfügbar. Alle anderen Bereiche funktionieren weiter.">
                  <section className="disclosure__section" data-panel="archive">
                    <h3 className="disclosure__section-title">Anleitungen im Archiv</h3>
                    <ArchivePanel device={currentDevice} active={openPanel === 'webarchive'} />
                  </section>
                </FeatureBoundary>

                <FeatureBoundary feature="websearch" message="Die Web-Suche ist gerade nicht verfügbar. Alle anderen Bereiche funktionieren weiter.">
                  <section className="disclosure__section" data-panel="websearch">
                    <h3 className="disclosure__section-title">Web-Suche</h3>
                    <WebSearchPanel device={currentDevice} active={openPanel === 'webarchive'} />
                  </section>
                </FeatureBoundary>
              </Disclosure>

              <Disclosure
                id="community"
                icon="message"
                title="Community & Foren"
                subtitle="Reparatur-Subreddits durchsuchen"
                status={<FeatureStatusDot feature="community" />}
                open={openPanel === 'community'}
                onToggle={toggle}
              >
                <FeatureBoundary feature="community" message="Die Community-Verknüpfungen konnten nicht geladen werden.">
                  <CommunityPanel device={currentDevice} />
                </FeatureBoundary>
              </Disclosure>

              <MenuItem
                icon="recycle"
                title="Gerät kaputt?"
                subtitle="Richtig recyceln oder neu verwenden"
                status={<FeatureStatusDot feature="disposal" />}
                onClick={() => navigate('disposal')}
              />

              <Disclosure
                id="ai"
                icon="sparkle"
                title="Reparaturassistent"
                subtitle="Frage stellen – belegte Schritte mit Bildern"
                status={<FeatureStatusDot feature="ai" />}
                open={openPanel === 'ai'}
                onToggle={toggle}
                className="disclosure--ai"
              >
                <FeatureBoundary feature="ai" message="Der Reparaturassistent ist gerade nicht verfügbar. Anleitungen, Archiv und Websuche funktionieren weiter.">
                  <AiPanel device={currentDevice} />
                </FeatureBoundary>
              </Disclosure>
            </div>

            {/* Status der Dienste steht unter der Tab-Auswahl: Erst die
                Bereiche, dann die Erreichbarkeit. */}
            <ServiceStatusBar />
          </div>

          <div className="result-spacer" />
        </div>
      </div>

      <BottomNav active="result" onNavigate={handleNav} onScan={() => navigate('scanner')} />
    </div>
  );
}
