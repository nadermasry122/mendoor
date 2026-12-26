import { HttpClient } from './HttpClient.js';
import { FeatureStatusStore } from './FeatureStatusStore.js';
import { FeatureRegistry, FEATURE_DEFINITIONS } from './features/FeatureRegistry.js';
import { FeatureMonitor } from './features/FeatureMonitor.js';
import { NavigationService, usesDeviceScreen } from './navigation/NavigationService.js';
import { DeviceClassifier } from './device/DeviceClassifier.js';
import { DeviceSession } from './device/DeviceSession.js';
import { ToastService } from './ToastService.js';
import { VisionService } from './services/VisionService.js';
import { IfixitService } from './services/IfixitService.js';
import { SpecsService } from './services/SpecsService.js';
import { ArchiveService } from './services/ArchiveService.js';
import { WebSearchService } from './services/WebSearchService.js';
import { AiService } from './services/AiService.js';
import { CommunityService } from './services/CommunityService.js';
import { HealthService } from './services/HealthService.js';

/* ══════════════════════════════════════════════════════════════
   AppContainer — Kompositionswurzel (Composition Root)
   ──────────────────────────────────────────────────────────────
   Einzige Stelle, an der konkrete Klassen instanziiert und verdrahtet
   werden. Alle anderen Schichten bekommen ihre Abhängigkeiten
   hineingereicht (Dependency Injection) und kennen keine Globals:

     HttpClient ─┬─ VisionService, IfixitService, SpecsService,
                 ├─ ArchiveService, WebSearchService, AiService
                 └─ HealthService

     FeatureStatusStore ── FeatureMonitor ── FeatureRegistry
     NavigationService ── DeviceSession ── ToastService

   Die React-Schicht (AppProvider) liest nur Snapshots und ruft die
   hier gebundenen Methoden auf.
   ══════════════════════════════════════════════════════════════ */
export class AppContainer {
  #unsubscribeNavigation;

  constructor({ window: win = typeof window !== 'undefined' ? window : null } = {}) {
    this.http = new HttpClient();
    this.status = new FeatureStatusStore(FEATURE_DEFINITIONS);
    this.registry = new FeatureRegistry(FEATURE_DEFINITIONS);

    const status = this.status;
    this.services = Object.freeze({
      vision: new VisionService({ status, http: this.http }),
      guides: new IfixitService({ status, http: this.http }),
      specs: new SpecsService({ status, http: this.http }),
      archive: new ArchiveService({ status, http: this.http }),
      websearch: new WebSearchService({ status, http: this.http }),
      ai: new AiService({ status, http: this.http }),
      community: new CommunityService(),
      health: new HealthService({ http: this.http }),
    });

    this.monitor = new FeatureMonitor({
      registry: this.registry,
      status: this.status,
      services: this.services,
    });

    this.navigation = new NavigationService({ window: win });
    const deviceClassifier = new DeviceClassifier();
    this.devices = new DeviceSession({
      initialName: this.navigation.deviceName,
      classifier: deviceClassifier,
    });
    this.toast = new ToastService();

    /* Route → Gerätesitzung. Nur Geräte-Screens tragen einen Namen. */
    this.#unsubscribeNavigation = this.navigation.subscribe((route) => {
      if (!usesDeviceScreen(route.screen) || !route.deviceName) return;
      const changed = this.devices.adoptRouteName(route.deviceName);
      if (changed) this.#onDeviceChanged(changed);
    });

    /* Gebundene Fassaden für die React-Schicht. */
    this.navigate = this.navigation.navigate;
    this.goBack = this.navigation.goBack;
    this.canonicalizeGuide = this.navigation.canonicalizeGuide;
    this.showToast = this.toast.show;
    this.openDevice = this.openDevice.bind(this);
    this.updateDevice = this.updateDevice.bind(this);
    this.selectRecent = this.selectRecent.bind(this);
    this.probeServices = this.probeServices.bind(this);
    this.probeCurrentRoute = this.probeCurrentRoute.bind(this);
  }

  /* Neuer Scan / manuelle Eingabe: Gerät setzen, dann Ampel prüfen. */
  openDevice(name, meta = {}) {
    const opened = this.devices.open(name, meta);
    if (!opened) return null;
    this.navigation.setDeviceName(opened);
    this.#onDeviceChanged(opened);
    return opened;
  }

  /* Korrektur (z. B. Vorschlag des Assistenten). */
  updateDevice(name) {
    const updated = this.devices.update(name);
    if (!updated) return null;
    this.navigation.setDeviceName(updated);
    this.#onDeviceChanged(updated);
    return updated;
  }

  /* Eintrag aus „Zuletzt gescannt“ öffnen: Historie bleibt unverändert. */
  selectRecent(name) {
    const selected = this.devices.select(name);
    if (!selected) return null;
    this.navigation.setDeviceName(selected);
    this.#onDeviceChanged(selected);
    return selected;
  }

  /* Ein Gerätewechsel stößt Statusprüfung und externe Verfeinerung an. */
  #onDeviceChanged(device) {
    this.probeServices(device);
    this.#refineDeviceClass(device);
  }

  /* Wikidata-Beschreibung (inkl. `instance of`) als Klassenhinweis nutzen.
     Lokal klassifiziert bleibt der sofortige Fallback, offline/Fehler
     ändern daran nichts. */
  #refineDeviceClass(name) {
    return this.services.specs
      .get(name)
      .then((data) => {
        if (!data?.found || !data.specs) return null;
        const hints = [
          data.specs.description,
          ...(Array.isArray(data.specs.instanceOf) ? data.specs.instanceOf : []),
        ].filter(Boolean);
        if (hints.length === 0) return null;
        return this.devices.refineClass(name, hints.join(' '));
      })
      .catch(() => null);
  }

  probeServices(device = this.devices.name, options = {}) {
    return this.monitor.probe(device, options);
  }

  /* Beim Start (auch Deep-Link) die Ampel des aktuellen Geräts prüfen. */
  probeCurrentRoute() {
    if (!usesDeviceScreen(this.navigation.screen)) return Promise.resolve(null);
    this.#refineDeviceClass(this.devices.name);
    return this.probeServices(this.devices.name);
  }

  destroy() {
    this.#unsubscribeNavigation?.();
    this.navigation.destroy();
    this.devices.destroy();
    this.status.destroy();
    this.toast.destroy();
  }
}
