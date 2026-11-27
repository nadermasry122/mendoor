import { useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { BottomNav } from '../ui/BottomNav.jsx';
import { BackButton } from '../ui/ScreenHeader.jsx';
import { Disclosure } from '../ui/Disclosure.jsx';
import { MenuItem } from '../ui/MenuItem.jsx';
import { ProductCard } from './ProductCard.jsx';
import { ScoreRow } from './ScoreRow.jsx';
import { AiPanel } from './AiPanel.jsx';
import { CommunityPanel } from './CommunityPanel.jsx';
import { ArchivePanel } from './ArchivePanel.jsx';
import { WebSearchPanel } from './WebSearchPanel.jsx';
import { resolveMaterialProfile } from '../../lib/materials.js';
import { useDeviceSpecs } from '../../hooks/useDeviceSpecs.js';

export function ResultScreen() {
  const { currentDevice, navigate, goBack, showToast } = useApp();
  // Immer nur ein Disclosure-Bereich zugleich geöffnet (Apple-HIG-Muster).
  const [openPanel, setOpenPanel] = useState(null);
  const toggle = (id) => setOpenPanel((cur) => (cur === id ? null : id));

  const handleNav = (target) => {
    if (target === 'home') navigate('home');
    else showToast('Profil – coming soon');
  };

  const classProfile = resolveMaterialProfile(currentDevice);
  const specs = useDeviceSpecs(currentDevice, classProfile.weightG);
  const materialProfile = resolveMaterialProfile(currentDevice, specs);

  return (
    <div className="screen result-screen">
      <header className="result-header">
        <BackButton onClick={() => goBack('home')} />
        <div>
          <h1>mendooR</h1>
          <p>Aus alt mach neu – keine Wissenschaft</p>
        </div>
      </header>

      <div className="scroll">
        <div className="result-layout">
          <div className="result-overview">
            <ProductCard device={currentDevice} />
            <ScoreRow profile={materialProfile} />
          </div>

          <div className="result-main">
            <div className="section-label">Produktbeschreibung</div>

            <div className="menu-list">
              <MenuItem
                icon="clipboard"
                title="Einzelheiten"
                subtitle="Technische Daten und Materialien"
                onClick={() => navigate('details')}
              />
              <MenuItem
                icon="flask"
                title="Zusammensetzung"
                subtitle="Verbaute Materialien & Rohstoffe"
                onClick={() => navigate('materials')}
              />
              <MenuItem
                icon="wrench"
                title="Repairguides"
                subtitle="Community-Anleitungen von iFixit"
                onClick={() => navigate('guides')}
              />

              <Disclosure
                id="community"
                icon="message"
                title="Community & Foren"
                subtitle="Reparatur-Subreddits durchsuchen"
                open={openPanel === 'community'}
                onToggle={toggle}
              >
                <CommunityPanel device={currentDevice} />
              </Disclosure>

              <Disclosure
                id="archive"
                icon="file"
                title="Anleitungen im Archiv"
                subtitle="Alte Bedienungsanleitungen finden"
                open={openPanel === 'archive'}
                onToggle={toggle}
              >
                <ArchivePanel device={currentDevice} active={openPanel === 'archive'} />
              </Disclosure>

              <Disclosure
                id="websearch"
                icon="globe"
                title="Web-Suche"
                subtitle="Fachartikel auf vertrauenswürdigen Seiten"
                open={openPanel === 'websearch'}
                onToggle={toggle}
              >
                <WebSearchPanel device={currentDevice} active={openPanel === 'websearch'} />
              </Disclosure>

              <Disclosure
                id="ai"
                icon="sparkle"
                title="Reparaturassistent"
                subtitle="Frage stellen – belegte Schritte mit Bildern"
                open={openPanel === 'ai'}
                onToggle={toggle}
                className="disclosure--ai"
              >
                <AiPanel device={currentDevice} />
              </Disclosure>

              <MenuItem
                icon="recycle"
                title="Gerät kaputt?"
                subtitle="Richtig recyceln oder neu verwenden"
                onClick={() => navigate('disposal')}
              />
            </div>
          </div>

          <div className="result-spacer" />
        </div>
      </div>

      <BottomNav active="result" onNavigate={handleNav} onScan={() => navigate('scanner')} />
    </div>
  );
}
