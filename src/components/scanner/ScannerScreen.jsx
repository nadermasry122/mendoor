import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { useServices } from '../../context/ServicesContext.jsx';
import { useScanner } from '../../hooks/useScanner.js';
import { Icon } from '../ui/Icon.jsx';
import { FeatureStatusDot } from '../ui/FeatureStatusDot.jsx';
import { OcrSheet } from './OcrSheet.jsx';
import { DebugPanel } from './DebugPanel.jsx';

/*
 * ScannerScreen — reine Darstellung des Scan-Ablaufs.
 *
 * Sämtliche Fachlogik (Bildaufnahme, OCR, Klassifikation) liegt in der
 * Kernschicht (ScannerController + TypePlateClassifier) und wird über
 * den `useScanner`-Adapter konsumiert. Die Komponente übersetzt nur
 * noch Nutzerinteraktionen in Befehle und Zustand in Markup
 * (Separation of Concerns).
 */
export function ScannerScreen() {
  const { navigate, goBack, openDevice, selectRecent, probeServices, showToast, recentScans } =
    useApp();
  const { vision, guides } = useServices();
  const suggestModels = useCallback(
    (query, options) => guides.suggestModels(query, options),
    [guides]
  );

  /*
   * Abschluss eines Scans: Gerät setzen und Ergebnis-Screen öffnen.
   * `useCallback` hält die Referenz stabil, damit der ScannerController
   * sie gefahrlos als Konstruktor-Abhängigkeit behalten kann.
   */
  const handleCommit = useCallback(
    (device, meta) => {
      openDevice(device, meta);
      navigate('result');
    },
    [openDevice, navigate]
  );

  const {
    camera,
    busy,
    status,
    sheet,
    debug,
    scan,
    confirm,
    cancel,
    openManual,
    closeDebug,
  } = useScanner({ vision, onCommit: handleCommit, showToast });

  const { videoRef, error, capabilities, torchOn, zoom } = camera;

  /* Beim Öffnen den OCR-Dienst prüfen, damit die Ampel aussagekräftig ist. */
  useEffect(() => {
    probeServices();
  }, [probeServices]);

  /* Tap-to-Focus: Fokuspunkt setzen und visuell quittieren (reine View-Logik). */
  const [focusRing, setFocusRing] = useState(null);

  const handleVideoTap = (event) => {
    const video = videoRef.current;
    if (!video) return;
    const rect = video.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    setFocusRing({ x, y, key: Date.now() });
    camera.focusAt(x / rect.width, y / rect.height);
  };

  const openRecent = (item) => {
    selectRecent(item.name);
    navigate('result');
  };

  const onFlip = () => showToast(camera.flip());
  const onLens = async () => showToast(await camera.cycleLens());
  const onTorch = async () => {
    const ok = await camera.toggleTorch();
    if (!ok) showToast('Blitz nicht verfügbar');
  };

  return (
    <div className="screen scanner-screen">
      <div className="cam-frame">
        <video
          ref={videoRef}
          className="cam-video"
          autoPlay
          playsInline
          muted
          onClick={handleVideoTap}
        />

        {/* Bühne: Rahmen + Hinweis, zentriert im verbleibenden Raum. Pointer-Events
            sind aus, damit Tippen weiterhin den Fokus auf das Video setzt. */}
        <div className="cam-stage">
          <div className="scan-frame">
            <span className="c-br" />
            <span className="c-bl" />
          </div>
          <p className="cam-hint">Typenschild in den Rahmen halten</p>
        </div>

        {error && (
          <div className="cam-error">
            <Icon name="info" size={40} weight="light" />
            <p>{error}</p>
            <button className="btn btn--primary" onClick={camera.restart}>
              Erneut versuchen
            </button>
          </div>
        )}

        <div className="cam-topbar">
          <button className="icon-btn" onClick={() => goBack('home')} aria-label="Zurück">
            <Icon name="arrowLeft" size={18} weight="bold" />
          </button>
          <div className="cam-topbar__right">
            <span className="cam-status">
              <FeatureStatusDot feature="vision" showLabel />
            </span>
            {capabilities.torch && (
              <button
                className={`icon-btn ${torchOn ? 'active' : ''}`}
                onClick={onTorch}
                aria-label="Blitz"
                aria-pressed={torchOn}
              >
                <Icon name="flash" size={20} />
              </button>
            )}
            {capabilities.lens && (
              <button className="icon-btn" onClick={onLens} aria-label="Objektiv wechseln">
                <Icon name="lens" size={20} />
              </button>
            )}
          </div>
        </div>

        {/* Unterer Bereich als Flex-Stack: Zoom, manuelle Eingabe und Steuerleiste
            können sich so nie überlagern. */}
        <div className="cam-bottom">
          {!error && capabilities.zoom && (
            <div className="cam-zoom">
              <span>{Number(zoom).toFixed(1)}×</span>
              <input
                type="range"
                min={capabilities.zoom.min}
                max={capabilities.zoom.max}
                step={capabilities.zoom.step}
                value={zoom}
                onChange={(e) => camera.applyZoom(e.target.value)}
                aria-label="Zoom"
              />
            </div>
          )}

          <button className="cam-manual" onClick={openManual}>
            <Icon name="keyboard" size={18} weight="bold" />
            Modell manuell eingeben
          </button>

          {!error && (
            <div className="cam-controls">
              <button
                className="btn-gallery"
                onClick={() => showToast('Galerie – coming soon')}
                aria-label="Aus Galerie wählen"
              >
                <Icon name="image" />
              </button>

              <button className="btn-shutter" onClick={scan} aria-label="Auslösen">
                <span className="btn-shutter__inner" />
              </button>

              <button className="btn-flip" onClick={onFlip} aria-label="Kamera wechseln">
                <Icon name="flip" />
              </button>
            </div>
          )}
        </div>

        {focusRing && (
          <span
            key={focusRing.key}
            className="focus-ring"
            style={{ left: focusRing.x, top: focusRing.y }}
          />
        )}

        {busy && (
          <div className="scan-overlay">
            <div className="spinner" />
            <p>{status}</p>
          </div>
        )}
      </div>

      <aside className="cam-side" aria-label="Scan-Hilfe">
        <div className="cam-side__card">
          <h2 className="cam-side__title">Typenschild scannen</h2>
          <ul className="cam-side__list">
            <li>Etikett vollständig in den Rahmen halten.</li>
            <li>Gleichmäßig beleuchten, Spiegelungen vermeiden.</li>
            <li>Abstand halten, bis der Text scharf ist.</li>
          </ul>
        </div>

        <div className="cam-side__card">
          <h2 className="cam-side__title">Zuletzt gescannt</h2>
          {recentScans.length > 0 ? (
            <div className="cam-side__recent">
              {recentScans.map((item) => (
                <button
                  key={item.id}
                  className="cam-side__recent-item"
                  onClick={() => openRecent(item)}
                >
                  <span className="cam-side__recent-icon" aria-hidden="true">
                    <Icon name={item.deviceClass.icon} size={16} />
                  </span>
                  <span className="cam-side__recent-body">
                    <strong>{item.name}</strong>
                    <span>{item.meta}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="cam-side__empty">Noch keine Scans. Das erste Gerät erscheint hier.</p>
          )}
        </div>
      </aside>

      <OcrSheet
        open={Boolean(sheet)}
        manual={Boolean(sheet?.manual)}
        raw={sheet?.raw}
        candidates={sheet?.candidates || []}
        onSuggest={suggestModels}
        onCancel={cancel}
        onConfirm={confirm}
      />

      {debug && (
        <DebugPanel
          data={debug.data}
          image={debug.image}
          onClose={() => {
            closeDebug();
            navigate('home');
          }}
        />
      )}
    </div>
  );
}
