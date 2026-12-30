import { useRef, useState } from 'react';
import { ScannerController } from '../core/scanner/ScannerController.js';
import { DEBUG_MODE } from '../lib/runtime.js';
import { useCamera } from './useCamera.js';

/*
 * useScanner — dünne Brücke zwischen React und der ScannerController-Klasse.
 *
 * Der Controller wird genau einmal erzeugt und über `useState` gespiegelt:
 * Jede Zustandsänderung im Controller löst ein React-Rendering aus. Die
 * Komponente selbst bleibt dadurch frei von Fachlogik.
 */

/**
 * Verdrahtet Kamera und Scan-Ablauf zu einer deklarativen API.
 *
 * @param {object} deps
 * @param {import('../core/services/VisionService.js').VisionService} deps.vision OCR-Dienst.
 * @param {(device: string, meta: object) => void} deps.onCommit Abschluss-Callback.
 * @param {(message: string) => void} deps.showToast Hinweis-Callback.
 * @returns {{
 *   camera: object,
 *   busy: boolean,
 *   status: string,
 *   sheet: object | null,
 *   debug: object | null,
 *   scan: () => Promise<void>,
 *   confirm: (device: string) => void,
 *   cancel: () => void,
 *   openManual: () => void,
 *   closeDebug: () => void,
 * }} Kamera-Zustand, Scan-Zustand und Befehle.
 */
export function useScanner({ vision, onCommit, showToast }) {
  const camera = useCamera();
  const [state, setState] = useState({ busy: false, status: '', sheet: null, debug: null });

  const controllerRef = useRef(null);
  if (controllerRef.current === null) {
    controllerRef.current = new ScannerController({
      vision,
      debugMode: DEBUG_MODE,
      getVideo: () => camera.videoRef.current,
      onCommit,
      showToast,
      onStateChange: setState,
    });
  }

  const controller = controllerRef.current;

  return {
    camera,
    busy: state.busy,
    status: state.status,
    sheet: state.sheet,
    debug: state.debug,
    scan: () => controller.scan(),
    confirm: (device) => controller.confirm(device),
    cancel: () => controller.cancel(),
    openManual: () => controller.openManual(),
    closeDebug: () => controller.closeDebug(),
  };
}
