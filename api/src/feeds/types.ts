// Shared types for the Wave 1B feed jobs (SACHET, DUSIB occupancy, air quality).
// Every job is "pure parser + thin fetch wrapper with an injected fetch + a store interface".

/** The minimal slice of fetch() we use: GET, read text. Injected so tests never touch the network. */
export type TextFetch = (
  url: string,
  init?: { method?: 'GET'; headers?: Record<string, string>; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

/** Identify ourselves to public feeds. No personal details. */
export const USER_AGENT = 'BlanketRun/0.1 (volunteer relief project; polite, low-rate)';

export interface SachetAlert {
  /** CAP identifier without the "IN-" prefix. */
  id: string;
  sender: string;
  /** ISO timestamp the alert was sent. */
  sent: string;
  event: string;
  severity: string;
  urgency: string;
  /** ISO expiry (latest across languages). */
  expiresAt: string;
  districts: string[];
  /** Official text, verbatim, per language. */
  headline: { en?: string; hi?: string };
  instruction?: string;
  /** Link to the official CAP XML for this alert. */
  sourceUrl: string;
}

export interface ShelterNightCount {
  /** yyyy-mm-dd */
  date: string;
  day: number | null;
  night: number | null;
  /** When DUSIB's page says the count was entered (ISO, IST offset); null if not reported. */
  reportedAt: string | null;
}

export interface ShelterOccupancy {
  /** DUSIB NS code, e.g. "001". Our shelters.json id is "S" + this. */
  nsCode: string;
  shelterId: string;
  name: string;
  type: string;
  /** null = blank/unknown, never 0. */
  capacity: number | null;
  /** Free-text note on the shelter row such as "(2 Tents)". */
  note: string | null;
  nights: ShelterNightCount[];
  /** The most recent night with a reported count, if any. */
  latest: ShelterNightCount | null;
}

export interface OccupancySnapshot {
  source: 'DUSIB';
  sourceUrl: string;
  /** "Report Last Updated on ..." as ISO (IST), null if the page text changed. */
  asOf: string | null;
  fetchedAt: string;
  shelters: ShelterOccupancy[];
}

export interface AirQuality {
  source: 'open-meteo';
  /** ISO local time of the reading. */
  time: string;
  pm25: number | null;
  pm10: number | null;
  usAqi: number | null;
  fetchedAt: string;
}

export interface WeatherNow {
  source: 'open-meteo';
  /** ISO local time of the reading (IST). */
  time: string;
  tempC: number;
  feelsLikeC: number | null;
  humidityPct: number | null;
  windKmh: number | null;
  /** WMO weather code. */
  code: number | null;
  isDay: boolean | null;
  fetchedAt: string;
}

/** Where the feeds job writes. Implemented over DynamoDB in dynamo-store.ts; faked in tests. */
export interface FeedStore {
  putAlerts(alerts: SachetAlert[], fetchedAt: string): Promise<void>;
  putOccupancy(snapshot: OccupancySnapshot): Promise<void>;
  putAir(air: AirQuality): Promise<void>;
  putWeather(w: WeatherNow): Promise<void>;
}
