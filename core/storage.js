const STORAGE_KEY = "studio_state";
const PRESETS_KEY = "studio_presents";

export function loadStudioState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function saveStudioState(payload) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch { }
}

export function clearStudioState() {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch { }
}

export function loadPresetsMap() {
    try {
        const raw = localStorage.getItem(PRESETS_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
}

export function savePresetsMap(map) {
    try {
        localStorage.setItem(PRESETS_KEY, JSON.stringify(map));
    } catch { }
}
