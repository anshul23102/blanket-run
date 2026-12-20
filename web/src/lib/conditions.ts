// Live Delhi conditions (GET /weather): what the screens show, how old it is, and whether it is simulated.
// A reading older than STALE_MIN minutes is marked old, never shown as current. Nothing stored = nothing shown.
export interface WeatherNowView {
  source: 'open-meteo';
  time: string;
  tempC: number;
  feelsLikeC: number | null;
  humidityPct: number | null;
  windKmh: number | null;
  code: number | null;
  isDay: boolean | null;
  fetchedAt: string;
}
export interface ConditionsReply { weather: WeatherNowView | null; air: { aqi: number; asOf: string } | null; at: string }

export const STALE_MIN = 45;

export function ageMinutes(fetchedAt: string, now: number = Date.now()): number | null {
  const ms = now - Date.parse(fetchedAt);
  return Number.isFinite(ms) ? Math.max(0, Math.round(ms / 60_000)) : null;
}

/** WMO weather code to a short plain phrase. Unknown codes give null (we say nothing rather than guess). */
export function skyWords(code: number | null): { hi: string; en: string } | null {
  if (code === null) return null;
  if (code === 0) return { hi: 'साफ़ आसमान', en: 'Clear sky' };
  if (code <= 3) return { hi: 'कुछ बादल', en: 'Partly cloudy' };
  if (code === 45 || code === 48) return { hi: 'कोहरा', en: 'Fog' };
  if (code >= 51 && code <= 57) return { hi: 'हल्की बूँदाबाँदी', en: 'Drizzle' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { hi: 'बारिश', en: 'Rain' };
  if (code >= 95 && code <= 99) return { hi: 'आँधी-बारिश', en: 'Thunderstorm' };
  return null;
}

/** US AQI bands in plain words (same cut points as the API's smog hint). */
export function aqiWords(aqi: number): { hi: string; en: string } {
  if (aqi > 300) return { hi: 'ख़तरनाक', en: 'Hazardous' };
  if (aqi > 200) return { hi: 'बहुत ख़राब', en: 'Very unhealthy' };
  if (aqi > 150) return { hi: 'ख़राब', en: 'Unhealthy' };
  if (aqi > 100) return { hi: 'संवेदनशील लोगों के लिए ख़राब', en: 'Unhealthy for sensitive groups' };
  return { hi: 'ठीक', en: 'OK' };
}

export function agoWords(min: number): { hi: string; en: string } {
  if (min < 2) return { hi: 'अभी', en: 'just now' };
  if (min < 60) return { hi: `${min} मिनट पहले`, en: `${min} min ago` };
  const h = Math.round(min / 60);
  return { hi: `${h} घंटे पहले`, en: `${h} h ago` };
}
