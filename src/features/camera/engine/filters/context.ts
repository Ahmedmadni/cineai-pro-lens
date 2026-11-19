// Time & place context for filter recommendations. Uses the device clock and,
// only if location permission was ALREADY granted, the coarse position to
// compute real sunrise/sunset (no permission prompt is ever triggered here).

export type DayPhase = "blue-morning" | "golden-morning" | "day" | "midday" | "golden-evening" | "blue-evening" | "night";
export type Season = "winter" | "spring" | "summer" | "autumn";
export type ShootContext = { phase: DayPhase; season: Season; usingLocation: boolean };

export const PHASE_LABEL: Record<DayPhase, string> = {
  "blue-morning": "الساعة الزرقاء",
  "golden-morning": "ذهبية الصباح",
  day: "نهار",
  midday: "ظهيرة قوية",
  "golden-evening": "الساعة الذهبية",
  "blue-evening": "الساعة الزرقاء",
  night: "ليل",
};

/** Filters that suit each light phase (best first). */
export const PHASE_FILTERS: Record<DayPhase, string[]> = {
  "blue-morning": ["ocean", "cinestill", "mint"],
  "golden-morning": ["portra", "golden", "kodak"],
  day: ["fuji", "ektar", "ai-enhance"],
  midday: ["ai-hdr", "teal-orange", "fuji"],
  "golden-evening": ["sunset", "golden", "portra"],
  "blue-evening": ["cinestill", "teal-orange", "nolan"],
  night: ["ai-night", "cinestill", "cyberpunk"],
};

export const SEASON_FILTERS: Record<Season, string> = {
  winter: "silver", spring: "rose", summer: "ektar", autumn: "kodak",
};

let coords: { lat: number; lon: number } | null = null;
let requested = false;
/** Reads location silently when permission is already granted. */
export function primeLocation() {
  if (requested || typeof navigator === "undefined" || !navigator.permissions || !navigator.geolocation) return;
  requested = true;
  navigator.permissions.query({ name: "geolocation" as PermissionName }).then((st) => {
    if (st.state !== "granted") return;
    navigator.geolocation.getCurrentPosition(
      (p) => { coords = { lat: p.coords.latitude, lon: p.coords.longitude }; },
      () => {}, { maximumAge: 30 * 60_000, enableHighAccuracy: false, timeout: 8000 },
    );
  }).catch(() => {});
}

const rad = Math.PI / 180;
/** Sun elevation in degrees (NOAA simplified). */
export function sunElevation(date: Date, lat: number, lon: number): number {
  const day = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5;
  const hourUTC = date.getUTCHours() + date.getUTCMinutes() / 60;
  const g = (2 * Math.PI / 365) * (day - 1 + (hourUTC - 12) / 24);
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const solarMin = hourUTC * 60 + eqt + 4 * lon;
  const ha = (solarMin / 4 - 180) * rad;
  const cosZ = Math.sin(lat * rad) * Math.sin(decl) + Math.cos(lat * rad) * Math.cos(decl) * Math.cos(ha);
  return 90 - Math.acos(Math.max(-1, Math.min(1, cosZ))) / rad;
}

export function phaseFromElevation(elev: number, morning: boolean): DayPhase {
  if (elev < -6) return "night";
  if (elev < 0) return morning ? "blue-morning" : "blue-evening";
  if (elev < 8) return morning ? "golden-morning" : "golden-evening";
  if (elev > 55) return "midday";
  return "day";
}

export function phaseFromHour(h: number): DayPhase {
  if (h < 5 || h >= 20) return "night";
  if (h < 6) return "blue-morning";
  if (h < 8) return "golden-morning";
  if (h >= 11 && h < 14) return "midday";
  if (h < 17) return "day";
  if (h < 19) return "golden-evening";
  return "blue-evening";
}

export function seasonOf(month: number, lat = 30): Season {
  const north = lat >= 0;
  const s: Season[] = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"];
  const v = s[month];
  if (north) return v;
  return ({ winter: "summer", summer: "winter", spring: "autumn", autumn: "spring" } as const)[v];
}

export function solarMorning(now: Date, lon: number): boolean {
  const solarHour = ((now.getUTCHours() + now.getUTCMinutes() / 60 + lon / 15) % 24 + 24) % 24;
  return solarHour < 12;
}

export function getShootContext(now = new Date()): ShootContext {
  if (coords) {
    const elev = sunElevation(now, coords.lat, coords.lon);
    return { phase: phaseFromElevation(elev, solarMorning(now, coords.lon)), season: seasonOf(now.getMonth(), coords.lat), usingLocation: true };
  }
  return { phase: phaseFromHour(now.getHours()), season: seasonOf(now.getMonth()), usingLocation: false };
}
