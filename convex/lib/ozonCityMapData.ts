import ozonCityMapJson from "./ozon-city-map.json";

/** From LART SYSTEM `Hassan - test1_city_options.csv` (Ozon parcel-city IDs). */
export const DEFAULT_OZON_CITY_MAP = ozonCityMapJson as Record<string, string>;

/** Sensible aliases when customers type a metro name without district. */
export const OZON_CITY_ALIASES: Record<string, string> = {
  casablanca: "2174", // Casablanca – Centre Ville
  casa: "2174",
  "dar beida": "2174",
  "dar el beida": "2174",
  sale: "1982",
  salé: "1982",
  "sallé": "1982",
  fes: "127",
  fès: "127",
  fez: "127",
  meknes: "211",
  meknès: "211",
};
