import { useApp } from './context/AppContext.jsx';
import { Toast } from './components/ui/Toast.jsx';
import { AppSidebar } from './components/ui/AppSidebar.jsx';
import { HomeScreen } from './components/home/HomeScreen.jsx';
import { ScannerScreen } from './components/scanner/ScannerScreen.jsx';
import { ResultScreen } from './components/result/ResultScreen.jsx';
import { GuidesScreen } from './components/guides/GuidesScreen.jsx';
import { GuideDetailScreen } from './components/guides/GuideDetailScreen.jsx';
import { InspirationDetailScreen } from './components/inspiration/InspirationDetailScreen.jsx';
import { DisposalScreen } from './components/disposal/DisposalScreen.jsx';

/*
 * App-Shell: Auf Mobil/Tablet übernimmt die Bottom-Nav die Navigation, ab
 * Desktop die persistente Sidebar (ADR C10). Der Screen wird anhand des
 * Navigationszustands ausgetauscht. Die Navigation ist bewusst zustands-
 * (nicht URL-)basiert, damit das bestehende Worker-Asset-Deployment
 * unverändert weiterläuft.
 */
export function App() {
  const { screen, params, toast } = useApp();

  return (
    <div className="app-shell">
      <AppSidebar />

      <div className="app-main">
        {screen === 'home' && <HomeScreen />}
        {screen === 'scanner' && <ScannerScreen />}
        {screen === 'result' && <ResultScreen />}
        {screen === 'guides' && <GuidesScreen />}
        {screen === 'guideDetail' && <GuideDetailScreen guideId={params.guideId} />}
        {screen === 'inspirationDetail' && (
          <InspirationDetailScreen inspirationId={params.inspirationId} />
        )}
        {screen === 'disposal' && <DisposalScreen />}

        <Toast message={toast} />
      </div>
    </div>
  );
}
