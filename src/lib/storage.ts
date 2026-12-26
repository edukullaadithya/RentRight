const PREFIX = 'rentright:v2:';

// Remove legacy cached sample data from earlier versions once.
try {
  Object.keys(localStorage)
    .filter((k) => k.startsWith('rentright:v1:'))
    .forEach((k) => localStorage.removeItem(k));
} catch {
  // ignore storage access errors
}

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Returns false when the browser refuses to store (usually the quota is full). */
export function save<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearAll() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX) || k.startsWith('rentright:v1:'))
    .forEach((k) => localStorage.removeItem(k));
}
