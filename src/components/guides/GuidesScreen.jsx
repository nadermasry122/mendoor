import { useApp } from '../../context/AppContext.jsx';
import { useServices } from '../../context/ServicesContext.jsx';
import { useAsyncData } from '../../hooks/useAsyncData.js';
import { ScreenHeader } from '../ui/ScreenHeader.jsx';
import { FeatureStatusDot } from '../ui/FeatureStatusDot.jsx';
import { SkeletonList } from '../ui/Skeleton.jsx';
import { StateBox } from '../ui/StateBox.jsx';
import { GuideCard } from './GuideCard.jsx';
import { guideSlugFromTitle } from '../../lib/routing.js';

export function GuidesScreen() {
  const { currentDevice, navigate, goBack } = useApp();
  const { guides } = useServices();
  const { status, data, reload } = useAsyncData(
    () => guides.searchForDevice(currentDevice),
    [currentDevice]
  );
  const results = data?.results ?? [];
  const match = data?.match ?? 'none';
  const resolvedLabel = data?.resolvedLabel || data?.canonical || null;

  /* Der Titel wandert als lesbarer Slug in die URL; die ID bleibt
     maßgeblich (siehe lib/routing.js). */
  const openGuide = (guide) =>
    navigate('guideDetail', {
      guideId: guide.guideid,
      guideSlug: guideSlugFromTitle(guide.title, currentDevice),
    });

  return (
    <div className="screen guides-screen">
      <ScreenHeader
        onBack={() => goBack('result')}
        title="Repairguides"
        subtitle={currentDevice}
        badge={status === 'ready' && results.length > 0 ? 'iFixit' : null}
        right={<FeatureStatusDot feature="guides" />}
      />

      <div className="scroll guides-list">
        {status === 'loading' && <SkeletonList count={4} />}

        {status === 'error' && (
          <StateBox
            icon="wifiOff"
            title="Verbindung fehlgeschlagen"
            actions={
              <button className="btn btn--primary" onClick={reload}>
                Erneut versuchen
              </button>
            }
          >
            Die iFixit-Datenbank ist gerade nicht erreichbar. Prüfe deine Internetverbindung und
            versuche es erneut.
          </StateBox>
        )}

        {status === 'ready' && results.length === 0 && (
          <StateBox
            icon="search"
            title="Keine Anleitungen gefunden"
            actions={
              <button
                className="btn btn--primary"
                onClick={() =>
                  window.open(
                    `https://de.ifixit.com/Suche?query=${encodeURIComponent(currentDevice)}`,
                    '_blank',
                    'noopener'
                  )
                }
              >
                Auf iFixit.com suchen
              </button>
            }
          >
            Für „{currentDevice}“ gibt es bei iFixit noch keine Reparaturanleitung. Versuche es mit
            einem anderen Gerät.
          </StateBox>
        )}

        {status === 'ready' && resolvedLabel && results.length > 0 && (
          <div className="guides-resolved" role="status">
            {`Erkannt als ${resolvedLabel} (Modell „${currentDevice}“).`}
          </div>
        )}

        {status === 'ready' && match === 'related' && results.length > 0 && (
          <div className="guides-notice" role="status">
            {`Genaues Modell '${currentDevice}' nicht gefunden – hier sind verwandte Modelle zur Orientierung:`}
          </div>
        )}

        {status === 'ready' &&
          results.map((guide) => (
            <GuideCard
              key={guide.guideid}
              guide={guide}
              related={match === 'related'}
              onOpen={() => openGuide(guide)}
            />
          ))}
      </div>
    </div>
  );
}
