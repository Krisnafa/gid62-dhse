// Hook registry untuk memutus ketergantungan siklik antar modul
const hooks = {
  syncMenuToggles: null,
  skyPresetLabel: null,
  resetWorldPositions: null,
  applyFogState: null,
  applyColorSharpness: null,
  clearGestureState: null,
};

export function registerUiHooks(partial) {
  Object.assign(hooks, partial);
}

export function getUiHooks() {
  return hooks;
}
