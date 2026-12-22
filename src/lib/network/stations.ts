/**
 * Singapore MRT and LRT stations and lines.
 *
 * Coordinates are approximate (within a few hundred metres) and were written
 * by hand. Run `npm run data:coords` to replace them with OneMap's
 * coordinates; that writes data/station-coords.json, which overrides these.
 *
 * Line data is as of December 2026:
 * - Circle Line Stage 6 (Keppel, Cantonment, Prince Edward Road) opened on
 *   12 Jul 2026.
 * - Bedok South, Sungei Bedok (TEL) and Xilin, Sungei Bedok (DTL) open on
 *   26 Dec 2026, so they carry `openedOn` and are skipped before that date.
 * Add new stations here as lines open (for example the Jurong Region Line).
 */

export type StationKind = "mrt" | "lrt";

export interface Station {
  id: string;
  name: string;
  codes: string[];
  lat: number;
  lng: number;
  kind: StationKind;
  /** ISO date the station opens. Missing means it is already open. */
  openedOn?: string;
}

export interface Line {
  id: string;
  name: string;
  color: string;
  kind: StationKind;
  /** Each segment is an ordered list of station codes, travelled both ways. */
  segments: string[][];
}

type Row = [name: string, codes: string, lat: number, lng: number, openedOn?: string];

// MRT stations. Interchanges list every code once, separated by "/".
const MRT: Row[] = [
  ["Jurong East", "NS1/EW24", 1.3332, 103.7422],
  ["Bukit Batok", "NS2", 1.349, 103.7496],
  ["Bukit Gombak", "NS3", 1.3587, 103.7518],
  ["Choa Chu Kang", "NS4/BP1", 1.3854, 103.7444],
  ["Yew Tee", "NS5", 1.3973, 103.7474],
  ["Kranji", "NS7", 1.4251, 103.762],
  ["Marsiling", "NS8", 1.4326, 103.7741],
  ["Woodlands", "NS9/TE2", 1.437, 103.7865],
  ["Admiralty", "NS10", 1.4406, 103.801],
  ["Sembawang", "NS11", 1.4491, 103.8201],
  ["Canberra", "NS12", 1.4431, 103.8297],
  ["Yishun", "NS13", 1.4295, 103.835],
  ["Khatib", "NS14", 1.4173, 103.8329],
  ["Yio Chu Kang", "NS15", 1.3817, 103.8449],
  ["Ang Mo Kio", "NS16", 1.37, 103.8496],
  ["Bishan", "NS17/CC15", 1.351, 103.8485],
  ["Braddell", "NS18", 1.3404, 103.8468],
  ["Toa Payoh", "NS19", 1.3327, 103.8474],
  ["Novena", "NS20", 1.3204, 103.8438],
  ["Newton", "NS21/DT11", 1.3138, 103.838],
  ["Orchard", "NS22/TE14", 1.3043, 103.832],
  ["Somerset", "NS23", 1.3006, 103.8389],
  ["Dhoby Ghaut", "NS24/NE6/CC1", 1.299, 103.8456],
  ["City Hall", "NS25/EW13", 1.2931, 103.852],
  ["Raffles Place", "NS26/EW14", 1.284, 103.8515],
  ["Marina Bay", "NS27/CE2/TE20", 1.2763, 103.8546],
  ["Marina South Pier", "NS28", 1.2711, 103.8634],
  ["Pasir Ris", "EW1", 1.3731, 103.9493],
  ["Tampines", "EW2/DT32", 1.3534, 103.9452],
  ["Simei", "EW3", 1.3432, 103.9532],
  ["Tanah Merah", "EW4", 1.3272, 103.9465],
  ["Bedok", "EW5", 1.324, 103.93],
  ["Kembangan", "EW6", 1.321, 103.9129],
  ["Eunos", "EW7", 1.3197, 103.903],
  ["Paya Lebar", "EW8/CC9", 1.3176, 103.8926],
  ["Aljunied", "EW9", 1.3164, 103.8829],
  ["Kallang", "EW10", 1.3115, 103.8714],
  ["Lavender", "EW11", 1.3073, 103.863],
  ["Bugis", "EW12/DT14", 1.3009, 103.8559],
  ["Tanjong Pagar", "EW15", 1.2765, 103.8455],
  ["Outram Park", "EW16/NE3/TE17", 1.2803, 103.8395],
  ["Tiong Bahru", "EW17", 1.2862, 103.827],
  ["Redhill", "EW18", 1.2896, 103.8168],
  ["Queenstown", "EW19", 1.2945, 103.806],
  ["Commonwealth", "EW20", 1.3025, 103.7983],
  ["Buona Vista", "EW21/CC22", 1.3072, 103.79],
  ["Dover", "EW22", 1.3114, 103.7786],
  ["Clementi", "EW23", 1.3151, 103.7652],
  ["Chinese Garden", "EW25", 1.3424, 103.7326],
  ["Lakeside", "EW26", 1.3442, 103.7209],
  ["Boon Lay", "EW27", 1.3386, 103.7058],
  ["Pioneer", "EW28", 1.3376, 103.6974],
  ["Joo Koon", "EW29", 1.3277, 103.6783],
  ["Gul Circle", "EW30", 1.3195, 103.6605],
  ["Tuas Crescent", "EW31", 1.321, 103.6492],
  ["Tuas West Road", "EW32", 1.33, 103.6397],
  ["Tuas Link", "EW33", 1.3404, 103.6368],
  ["Expo", "CG1/DT35", 1.3355, 103.9615],
  ["Changi Airport", "CG2", 1.3573, 103.9886],
  ["HarbourFront", "NE1/CC29", 1.2653, 103.8221],
  ["Chinatown", "NE4/DT19", 1.2844, 103.8443],
  ["Clarke Quay", "NE5", 1.2886, 103.8466],
  ["Little India", "NE7/DT12", 1.3066, 103.8496],
  ["Farrer Park", "NE8", 1.3124, 103.8541],
  ["Boon Keng", "NE9", 1.3195, 103.8617],
  ["Potong Pasir", "NE10", 1.3313, 103.8688],
  ["Woodleigh", "NE11", 1.3393, 103.8707],
  ["Serangoon", "NE12/CC13", 1.3498, 103.8735],
  ["Kovan", "NE13", 1.3601, 103.8851],
  ["Hougang", "NE14", 1.3713, 103.8923],
  ["Buangkok", "NE15", 1.3829, 103.8929],
  ["Sengkang", "NE16/STC", 1.3917, 103.8953],
  ["Punggol", "NE17/PTC", 1.4052, 103.9024],
  ["Punggol Coast", "NE18", 1.4152, 103.9107],
  ["Bras Basah", "CC2", 1.2969, 103.8506],
  ["Esplanade", "CC3", 1.2934, 103.8556],
  ["Promenade", "CC4/DT15", 1.294, 103.8603],
  ["Nicoll Highway", "CC5", 1.2999, 103.8636],
  ["Stadium", "CC6", 1.3029, 103.8754],
  ["Mountbatten", "CC7", 1.3063, 103.8828],
  ["Dakota", "CC8", 1.3083, 103.8888],
  ["MacPherson", "CC10/DT26", 1.3266, 103.89],
  ["Tai Seng", "CC11", 1.3359, 103.888],
  ["Bartley", "CC12", 1.3424, 103.8798],
  ["Lorong Chuan", "CC14", 1.3517, 103.864],
  ["Marymount", "CC16", 1.3487, 103.8394],
  ["Caldecott", "CC17/TE9", 1.3374, 103.8394],
  ["Botanic Gardens", "CC19/DT9", 1.3224, 103.8152],
  ["Farrer Road", "CC20", 1.3174, 103.8077],
  ["Holland Village", "CC21", 1.3117, 103.7961],
  ["one-north", "CC23", 1.2995, 103.7874],
  ["Kent Ridge", "CC24", 1.2934, 103.7845],
  ["Haw Par Villa", "CC25", 1.2826, 103.7817],
  ["Pasir Panjang", "CC26", 1.2761, 103.7914],
  ["Labrador Park", "CC27", 1.2722, 103.8028],
  ["Telok Blangah", "CC28", 1.2707, 103.8097],
  ["Keppel", "CC30", 1.2708, 103.8338],
  ["Cantonment", "CC31", 1.2738, 103.8396],
  ["Prince Edward Road", "CC32", 1.273, 103.8487],
  ["Bayfront", "CE1/DT16", 1.2818, 103.859],
  ["Bukit Panjang", "DT1/BP6", 1.3787, 103.7618],
  ["Cashew", "DT2", 1.3693, 103.7646],
  ["Hillview", "DT3", 1.3626, 103.7673],
  ["Hume", "DT4", 1.3546, 103.769],
  ["Beauty World", "DT5", 1.3411, 103.7759],
  ["King Albert Park", "DT6", 1.3355, 103.7832],
  ["Sixth Avenue", "DT7", 1.3307, 103.7973],
  ["Tan Kah Kee", "DT8", 1.3258, 103.8073],
  ["Stevens", "DT10/TE11", 1.32, 103.8259],
  ["Rochor", "DT13", 1.3039, 103.8526],
  ["Downtown", "DT17", 1.2795, 103.8529],
  ["Telok Ayer", "DT18", 1.2822, 103.8486],
  ["Fort Canning", "DT20", 1.2924, 103.8444],
  ["Bencoolen", "DT21", 1.2989, 103.8501],
  ["Jalan Besar", "DT22", 1.3052, 103.8553],
  ["Bendemeer", "DT23", 1.3138, 103.8628],
  ["Geylang Bahru", "DT24", 1.3214, 103.8716],
  ["Mattar", "DT25", 1.3268, 103.883],
  ["Ubi", "DT27", 1.33, 103.899],
  ["Kaki Bukit", "DT28", 1.3349, 103.9085],
  ["Bedok North", "DT29", 1.3348, 103.918],
  ["Bedok Reservoir", "DT30", 1.3365, 103.9321],
  ["Tampines West", "DT31", 1.3456, 103.9384],
  ["Tampines East", "DT33", 1.3562, 103.9554],
  ["Upper Changi", "DT34", 1.3418, 103.9614],
  ["Xilin", "DT36", 1.329, 103.967, "2026-12-26"],
  ["Sungei Bedok", "DT37/TE31", 1.3215, 103.959, "2026-12-26"],
  ["Woodlands North", "TE1", 1.4482, 103.7857],
  ["Woodlands South", "TE3", 1.4273, 103.7939],
  ["Springleaf", "TE4", 1.3975, 103.8178],
  ["Lentor", "TE5", 1.385, 103.8364],
  ["Mayflower", "TE6", 1.3713, 103.8364],
  ["Bright Hill", "TE7", 1.3634, 103.8331],
  ["Upper Thomson", "TE8", 1.3546, 103.8326],
  ["Napier", "TE12", 1.3068, 103.8191],
  ["Orchard Boulevard", "TE13", 1.3022, 103.8243],
  ["Great World", "TE15", 1.2938, 103.8318],
  ["Havelock", "TE16", 1.2886, 103.8337],
  ["Maxwell", "TE18", 1.2806, 103.8442],
  ["Shenton Way", "TE19", 1.2775, 103.8502],
  ["Gardens by the Bay", "TE22", 1.2795, 103.8687],
  ["Tanjong Rhu", "TE23", 1.2975, 103.8733],
  ["Katong Park", "TE24", 1.2981, 103.8853],
  ["Tanjong Katong", "TE25", 1.2993, 103.896],
  ["Marine Parade", "TE26", 1.3029, 103.9055],
  ["Marine Terrace", "TE27", 1.3066, 103.915],
  ["Siglap", "TE28", 1.3101, 103.9302],
  ["Bayshore", "TE29", 1.3135, 103.9419],
  ["Bedok South", "TE30", 1.317, 103.9478, "2026-12-26"],
];

const LRT: Row[] = [
  ["South View", "BP2", 1.3803, 103.7453],
  ["Keat Hong", "BP3", 1.3786, 103.749],
  ["Teck Whye", "BP4", 1.3765, 103.7536],
  ["Phoenix", "BP5", 1.3786, 103.758],
  ["Petir", "BP7", 1.3778, 103.7665],
  ["Pending", "BP8", 1.3762, 103.7712],
  ["Bangkit", "BP9", 1.3803, 103.7726],
  ["Fajar", "BP10", 1.3845, 103.7708],
  ["Segar", "BP11", 1.3877, 103.7697],
  ["Jelapang", "BP12", 1.3868, 103.7645],
  ["Senja", "BP13", 1.3827, 103.7623],
  ["Compassvale", "SE1", 1.3946, 103.9005],
  ["Rumbia", "SE2", 1.3914, 103.906],
  ["Bakau", "SE3", 1.388, 103.9055],
  ["Kangkar", "SE4", 1.3838, 103.9022],
  ["Ranggung", "SE5", 1.3843, 103.8973],
  ["Cheng Lim", "SW1", 1.3964, 103.8937],
  ["Farmway", "SW2", 1.3971, 103.889],
  ["Kupang", "SW3", 1.3983, 103.8813],
  ["Thanggam", "SW4", 1.3973, 103.8756],
  ["Fernvale", "SW5", 1.392, 103.8763],
  ["Layar", "SW6", 1.392, 103.88],
  ["Tongkang", "SW7", 1.3895, 103.8857],
  ["Renjong", "SW8", 1.3866, 103.8904],
  ["Cove", "PE1", 1.3995, 103.9058],
  ["Meridian", "PE2", 1.3969, 103.9088],
  ["Coral Edge", "PE3", 1.3939, 103.9126],
  ["Riviera", "PE4", 1.3945, 103.9161],
  ["Kadaloor", "PE5", 1.3996, 103.9165],
  ["Oasis", "PE6", 1.4023, 103.9127],
  ["Damai", "PE7", 1.4052, 103.9086],
  ["Sam Kee", "PW1", 1.4097, 103.9049],
  ["Teck Lee", "PW2", 1.4127, 103.9066],
  ["Punggol Point", "PW3", 1.4167, 103.9067],
  ["Samudera", "PW4", 1.4159, 103.9021],
  ["Nibong", "PW5", 1.4118, 103.9002],
  ["Sumang", "PW6", 1.4085, 103.8985],
  ["Soo Teck", "PW7", 1.4052, 103.8972],
];

const range = (prefix: string, from: number, to: number, skip: number[] = []) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i)
    .filter((n) => !skip.includes(n))
    .map((n) => `${prefix}${n}`);

export const LINES: Line[] = [
  {
    id: "NSL",
    name: "North South Line",
    color: "#D42E12",
    kind: "mrt",
    segments: [range("NS", 1, 28, [6])],
  },
  {
    id: "EWL",
    name: "East West Line",
    color: "#009645",
    kind: "mrt",
    segments: [range("EW", 1, 33), ["EW4", "CG1", "CG2"]],
  },
  {
    id: "NEL",
    name: "North East Line",
    color: "#9900AA",
    kind: "mrt",
    segments: [range("NE", 1, 18, [2])],
  },
  {
    id: "CCL",
    name: "Circle Line",
    color: "#FA9E0D",
    kind: "mrt",
    // With Stage 6 the line runs on from HarbourFront to Marina Bay, and the
    // Bayfront and Marina Bay stub links back to Promenade.
    segments: [[...range("CC", 1, 32, [18]), "CE2", "CE1", "CC4"]],
  },
  {
    id: "DTL",
    name: "Downtown Line",
    color: "#005EC4",
    kind: "mrt",
    segments: [range("DT", 1, 37)],
  },
  {
    id: "TEL",
    name: "Thomson-East Coast Line",
    color: "#9D5B25",
    kind: "mrt",
    // TE10 Mount Pleasant and TE21 Marina South are not open yet.
    segments: [range("TE", 1, 31, [10, 21])],
  },
  {
    id: "BPLRT",
    name: "Bukit Panjang LRT",
    color: "#748477",
    kind: "lrt",
    segments: [range("BP", 1, 13).concat(["BP6"])],
  },
  {
    id: "SKLRT",
    name: "Sengkang LRT",
    color: "#748477",
    kind: "lrt",
    segments: [
      ["STC", "SE1", "SE2", "SE3", "SE4", "SE5", "STC"],
      ["STC", "SW1", "SW2", "SW3", "SW4", "SW5", "SW6", "SW7", "SW8", "STC"],
    ],
  },
  {
    id: "PGLRT",
    name: "Punggol LRT",
    color: "#748477",
    kind: "lrt",
    segments: [
      ["PTC", "PE1", "PE2", "PE3", "PE4", "PE5", "PE6", "PE7", "PTC"],
      ["PTC", "PW1", "PW2", "PW3", "PW4", "PW5", "PW6", "PW7", "PTC"],
    ],
  },
];

/** Short walking links between stations that are connected underground. */
export const WALK_LINKS: Array<[from: string, to: string, minutes: number]> = [
  ["Esplanade", "City Hall", 6],
  ["Bras Basah", "Bencoolen", 5],
  ["Raffles Place", "Downtown", 7],
];

export function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function toStation(row: Row, kind: StationKind): Station {
  const [name, codes, lat, lng, openedOn] = row;
  return { id: slug(name), name, codes: codes.split("/"), lat, lng, kind, ...(openedOn ? { openedOn } : {}) };
}

/** The base station list, before any coordinate overrides. */
export const BASE_STATIONS: Station[] = [
  ...MRT.map((r) => toStation(r, "mrt")),
  ...LRT.map((r) => toStation(r, "lrt")),
];

/** True when the station is open on the given date (YYYY-MM-DD, Singapore time). */
export function isOpen(station: Station, onDate: string): boolean {
  return !station.openedOn || station.openedOn <= onDate;
}

/** Today's date in Singapore as YYYY-MM-DD. */
export function singaporeDate(now: Date = new Date()): string {
  return new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
}

/** The line ids that serve a station, for showing coloured line chips. */
export function linesForStation(station: Station): Line[] {
  return LINES.filter((line) => line.segments.some((seg) => seg.some((code) => station.codes.includes(code))));
}
