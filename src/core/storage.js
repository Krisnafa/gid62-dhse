const SETTINGS_KEY = 'slamet_downhill_settings_v1';
const BEST_DIST_KEY = 'slamet_downhill_best_dist_v1';

export function loadSettings() {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch {
    return {};
  }
}

export function saveSettings(partial) {
  try {
    const merged = { ...loadSettings(), ...partial };
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
  } catch {
    // Abaikan jika browser memblokir storage (mode privat/sandbox)
  }
}

export function loadBestDistance() {
  try {
    const val = Number(window.localStorage.getItem(BEST_DIST_KEY));
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

export function saveBestDistance(distMeters) {
  try {
    const rounded = Math.floor(Number(distMeters) || 0);
    if (rounded > loadBestDistance()) {
      window.localStorage.setItem(BEST_DIST_KEY, String(rounded));
      return rounded;
    }
  } catch {
    // Abaikan jika storage tidak tersedia
  }
  return loadBestDistance();
}
