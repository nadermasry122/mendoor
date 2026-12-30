import { useApp } from './context/AppContext.jsx';
import { FeatureBoundary } from './components/ui/FeatureBoundary.jsx';
import { Toast } from './components/ui/Toast.jsx';
import { AppSidebar } from './components/ui/AppSidebar.jsx';
import { HomeScreen } from './components/home/HomeScreen.jsx';
import { ScannerScreen } from './components/scanner/ScannerScreen.jsx';
import { ResultScreen } from './components/result/ResultScreen.jsx';
import { GuidesScreen } from './components/guides/GuidesScreen.jsx';
import { GuideDetailScreen } from './components/guides/GuideDetailScreen.jsx';
import { InspirationDetailScreen } from './components/inspiration/InspirationDetailScreen.jsx';
import { DisposalScreen } from './components/disposal/DisposalScreen.jsx';
import { DeviceDetailsScreen } from './components/result/DeviceDetailsScreen.jsx';
import { HelpScreen } from './components/help/HelpScreen.jsx';

/*
 * App-Shell: Auf Mobil/Tablet übernimmt die Bottom-Nav die Navigation, ab
 * Desktop die persistente Sidebar (ADR C10). Der Screen wird anhand des
 * Navigationszustands ausgetauscht; jeder Screen hat dabei einen echten
 * Pfad samt History-Eintrag (ADR C11, lib/routing.js).
 */
export function App() {
  const { screen, params, toast } = useApp();

  return (
    <div className="app-shell">
      <AppSidebar />

      <div className="app-main">
        {/* Fehlergrenze je Screen: ein Ausfall kippt nie die ganze App.
            Der Key setzt die Grenze beim Screenwechsel zurück. */}
        <FeatureBoundary
          key={screen}
          feature={screen}
          message="Dieser Bereich konnte nicht geladen werden. Über die Navigation bleiben alle anderen Bereiche erreichbar."
        >
          {screen === 'home' && <HomeScreen />}
          {screen === 'scanner' && <ScannerScreen />}
          {screen === 'result' && <ResultScreen />}
          {screen === 'guides' && <GuidesScreen />}
          {screen === 'guideDetail' && <GuideDetailScreen guideId={params.guideId} />}
          {screen === 'inspirationDetail' && (
            <InspirationDetailScreen inspirationId={params.inspirationId} />
          )}
          {screen === 'disposal' && <DisposalScreen />}
          {screen === 'details' && <DeviceDetailsScreen focus="specs" />}
          {screen === 'materials' && <DeviceDetailsScreen focus="materials" />}
          {screen === 'help' && <HelpScreen />}
        </FeatureBoundary>

        <Toast message={toast} />
      </div>
    </div>
  );
}
