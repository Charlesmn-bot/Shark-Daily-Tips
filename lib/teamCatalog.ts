export type ConfederationCode =
  | 'UEFA'
  | 'CAF'
  | 'CONMEBOL'
  | 'CONCACAF'
  | 'AFC'
  | 'OFC'
  | 'FIFA';

export type ContinentName =
  | 'Europe'
  | 'Africa'
  | 'South America'
  | 'North America'
  | 'Asia'
  | 'Oceania';

export type TeamType = 'Club' | 'National Team';

export interface CatalogTeam {
  id: string;
  name: string;
  nicknames: string[];
  crestUrl: string | null;
  country: string;
  confederation: ConfederationCode;
  continent: ContinentName;
  league: string;
  leagues: string[];
  teamType: TeamType;
  city: string;
}

export interface TeamCatalogPayload {
  teams: CatalogTeam[];
  totalCount: number;
  syncedAt: string;
  source: string;
  cached: boolean;
}

interface LeagueFeedSpec {
  code: string;
  league: string;
  country: string;
  confederation: ConfederationCode;
  continent: ContinentName;
  teamType: TeamType;
  priority: number;
}

const LEAGUE_FEEDS: LeagueFeedSpec[] = [
  // Top Domestic Club Leagues (higher priority = primary league label)
  {
    code: 'eng.1',
    league: 'Premier League',
    country: 'England',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 100,
  },
  {
    code: 'esp.1',
    league: 'La Liga',
    country: 'Spain',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 100,
  },
  {
    code: 'ita.1',
    league: 'Serie A',
    country: 'Italy',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 100,
  },
  {
    code: 'ger.1',
    league: 'Bundesliga',
    country: 'Germany',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 100,
  },
  {
    code: 'fra.1',
    league: 'Ligue 1',
    country: 'France',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 100,
  },
  {
    code: 'ken.1',
    league: 'Kenyan Premier League',
    country: 'Kenya',
    confederation: 'CAF',
    continent: 'Africa',
    teamType: 'Club',
    priority: 100,
  },
  {
    code: 'usa.1',
    league: 'MLS',
    country: 'United States',
    confederation: 'CONCACAF',
    continent: 'North America',
    teamType: 'Club',
    priority: 100,
  },
  {
    code: 'ned.1',
    league: 'Eredivisie',
    country: 'Netherlands',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 95,
  },
  {
    code: 'por.1',
    league: 'Primeira Liga',
    country: 'Portugal',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 95,
  },
  {
    code: 'bel.1',
    league: 'Belgian Pro League',
    country: 'Belgium',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 95,
  },
  {
    code: 'sco.1',
    league: 'Scottish Premiership',
    country: 'Scotland',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 95,
  },
  {
    code: 'tur.1',
    league: 'Turkish Süper Lig',
    country: 'Turkey',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 95,
  },
  {
    code: 'eng.2',
    league: 'EFL Championship',
    country: 'England',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 90,
  },
  {
    code: 'bra.1',
    league: 'Brasileirão Série A',
    country: 'Brazil',
    confederation: 'CONMEBOL',
    continent: 'South America',
    teamType: 'Club',
    priority: 95,
  },
  {
    code: 'arg.1',
    league: 'Argentine Primera División',
    country: 'Argentina',
    confederation: 'CONMEBOL',
    continent: 'South America',
    teamType: 'Club',
    priority: 95,
  },
  {
    code: 'mex.1',
    league: 'Liga MX',
    country: 'Mexico',
    confederation: 'CONCACAF',
    continent: 'North America',
    teamType: 'Club',
    priority: 95,
  },
  {
    code: 'rsa.1',
    league: 'South African PSL',
    country: 'South Africa',
    confederation: 'CAF',
    continent: 'Africa',
    teamType: 'Club',
    priority: 95,
  },
  {
    code: 'nga.1',
    league: 'Nigeria NPFL',
    country: 'Nigeria',
    confederation: 'CAF',
    continent: 'Africa',
    teamType: 'Club',
    priority: 95,
  },
  {
    code: 'ksa.1',
    league: 'Saudi Pro League',
    country: 'Saudi Arabia',
    confederation: 'AFC',
    continent: 'Asia',
    teamType: 'Club',
    priority: 95,
  },
  {
    code: 'jpn.1',
    league: 'J1 League',
    country: 'Japan',
    confederation: 'AFC',
    continent: 'Asia',
    teamType: 'Club',
    priority: 95,
  },

  // Continental Club Competitions
  {
    code: 'uefa.champions',
    league: 'UEFA Champions League',
    country: 'Europe',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 60,
  },
  {
    code: 'uefa.europa',
    league: 'UEFA Europa League',
    country: 'Europe',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'Club',
    priority: 50,
  },
  {
    code: 'caf.champions',
    league: 'CAF Champions League',
    country: 'Africa',
    confederation: 'CAF',
    continent: 'Africa',
    teamType: 'Club',
    priority: 60,
  },

  // International National Teams (Confederation Qualifiers & Major Tournaments)
  {
    code: 'fifa.worldq.caf',
    league: 'CAF International',
    country: 'National Team',
    confederation: 'CAF',
    continent: 'Africa',
    teamType: 'National Team',
    priority: 90,
  },
  {
    code: 'fifa.worldq.uefa',
    league: 'UEFA International',
    country: 'National Team',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'National Team',
    priority: 90,
  },
  {
    code: 'fifa.worldq.conmebol',
    league: 'CONMEBOL International',
    country: 'National Team',
    confederation: 'CONMEBOL',
    continent: 'South America',
    teamType: 'National Team',
    priority: 90,
  },
  {
    code: 'fifa.worldq.concacaf',
    league: 'CONCACAF International',
    country: 'National Team',
    confederation: 'CONCACAF',
    continent: 'North America',
    teamType: 'National Team',
    priority: 90,
  },
  {
    code: 'fifa.worldq.afc',
    league: 'AFC International',
    country: 'National Team',
    confederation: 'AFC',
    continent: 'Asia',
    teamType: 'National Team',
    priority: 90,
  },
  {
    code: 'fifa.worldq.ofc',
    league: 'OFC International',
    country: 'National Team',
    confederation: 'OFC',
    continent: 'Oceania',
    teamType: 'National Team',
    priority: 90,
  },
  {
    code: 'caf.nations',
    league: 'Africa Cup of Nations',
    country: 'National Team',
    confederation: 'CAF',
    continent: 'Africa',
    teamType: 'National Team',
    priority: 70,
  },
  {
    code: 'uefa.euro',
    league: 'UEFA Euro',
    country: 'National Team',
    confederation: 'UEFA',
    continent: 'Europe',
    teamType: 'National Team',
    priority: 70,
  },
  {
    code: 'conmebol.america',
    league: 'Copa América',
    country: 'National Team',
    confederation: 'CONMEBOL',
    continent: 'South America',
    teamType: 'National Team',
    priority: 70,
  },
  {
    code: 'concacaf.gold',
    league: 'CONCACAF Gold Cup',
    country: 'National Team',
    confederation: 'CONCACAF',
    continent: 'North America',
    teamType: 'National Team',
    priority: 70,
  },
  {
    code: 'afc.asian.cup',
    league: 'AFC Asian Cup',
    country: 'National Team',
    confederation: 'AFC',
    continent: 'Asia',
    teamType: 'National Team',
    priority: 70,
  },
  {
    code: 'fifa.world',
    league: 'FIFA World Cup',
    country: 'National Team',
    confederation: 'FIFA',
    continent: 'Europe',
    teamType: 'National Team',
    priority: 40,
  },
];

interface TeamEnrichment {
  city?: string;
  country?: string;
  nicknames?: string[];
}

const TEAM_ENRICHMENT: Record<string, TeamEnrichment> = {
  arsenal: { city: 'London', nicknames: ['The Gunners', 'Gooners', 'AFC'] },
  chelsea: { city: 'London', nicknames: ['The Blues', 'CFC'] },
  liverpool: { city: 'Liverpool', nicknames: ['The Reds', 'LFC'] },
  'manchester city': { city: 'Manchester', nicknames: ['Man City', 'Citizens', 'Sky Blues'] },
  'manchester united': { city: 'Manchester', nicknames: ['Man Utd', 'Red Devils', 'MUFC'] },
  'tottenham hotspur': { city: 'London', nicknames: ['Spurs', 'Lilywhites'] },
  'aston villa': { city: 'Birmingham', nicknames: ['Villa', 'The Villans'] },
  'newcastle united': { city: 'Newcastle', nicknames: ['Magpies', 'Toon'] },
  'west ham united': { city: 'London', nicknames: ['Hammers', 'Irons'] },
  'brighton & hove albion': { city: 'Brighton', nicknames: ['Seagulls', 'Brighton'] },
  everton: { city: 'Liverpool', nicknames: ['Toffees'] },
  'real madrid': { city: 'Madrid', nicknames: ['Los Blancos', 'Merengues'] },
  barcelona: { city: 'Barcelona', nicknames: ['Barça', 'Blaugrana', 'Culés'] },
  'atlético madrid': { city: 'Madrid', nicknames: ['Atleti', 'Colchoneros'] },
  'athletic club': { city: 'Bilbao', nicknames: ['Athletic Bilbao', 'Lions'] },
  sevilla: { city: 'Seville', nicknames: ['Los Nervionenses'] },
  'real betis': { city: 'Seville', nicknames: ['Betis', 'Verdiblancos'] },
  villarreal: { city: 'Villarreal', nicknames: ['Yellow Submarine'] },
  'ac milan': { city: 'Milan', nicknames: ['Milan', 'Rossoneri'] },
  'inter milan': { city: 'Milan', nicknames: ['Internazionale', 'Nerazzurri', 'Inter'] },
  internazionale: { city: 'Milan', nicknames: ['Inter Milan', 'Inter', 'Nerazzurri'] },
  juventus: { city: 'Turin', nicknames: ['Juve', 'Old Lady', 'Bianconeri'] },
  napoli: { city: 'Naples', nicknames: ['Partenopei', 'Azzurri'] },
  'as roma': { city: 'Rome', nicknames: ['Roma', 'Giallorossi'] },
  lazio: { city: 'Rome', nicknames: ['Biancocelesti', 'Eagles'] },
  atalanta: { city: 'Bergamo', nicknames: ['La Dea'] },
  'bayern munich': { city: 'Munich', nicknames: ['Bayern', 'FCB', 'Die Roten'] },
  'borussia dortmund': { city: 'Dortmund', nicknames: ['BVB', 'Dortmund'] },
  'bayer leverkusen': { city: 'Leverkusen', nicknames: ['Leverkusen', 'Werkself'] },
  'rb leipzig': { city: 'Leipzig', nicknames: ['Leipzig', 'Die Roten Bullen'] },
  'paris saint-germain': { city: 'Paris', nicknames: ['PSG', 'Les Parisiens'] },
  marseille: { city: 'Marseille', nicknames: ['OM', 'Olympique Marseille'] },
  lyon: { city: 'Lyon', nicknames: ['OL', 'Olympique Lyonnais'] },
  'as monaco': { city: 'Monaco', nicknames: ['Monaco'] },
  ajax: { city: 'Amsterdam', nicknames: ['AFC Ajax', 'Godenzonen'] },
  psv: { city: 'Eindhoven', nicknames: ['PSV Eindhoven', 'Boeren'] },
  feyenoord: { city: 'Rotterdam', nicknames: ['De Club aan de Maas'] },
  benfica: { city: 'Lisbon', nicknames: ['SL Benfica', 'Águias'] },
  porto: { city: 'Porto', nicknames: ['FC Porto', 'Dragões'] },
  'sporting cp': { city: 'Lisbon', nicknames: ['Sporting Lisbon', 'Leões'] },
  celtic: { city: 'Glasgow', nicknames: ['The Bhoys', 'Hoops'] },
  rangers: { city: 'Glasgow', nicknames: ['Gers', 'Teddy Bears'] },
  galatasaray: { city: 'Istanbul', nicknames: ['Gala', 'Cimbom'] },
  fenerbahce: { city: 'Istanbul', nicknames: ['Fener', 'Yellow Canaries'] },
  'al ahly': { city: 'Cairo', country: 'Egypt', nicknames: ['Red Devils', 'Club of the Century'] },
  zamalek: { city: 'Cairo', country: 'Egypt', nicknames: ['White Knights'] },
  'mamelodi sundowns': { city: 'Pretoria', country: 'South Africa', nicknames: ['Sundowns', 'Bafana Ba Style', 'Masandawana'] },
  'esperance de tunis': { city: 'Tunis', country: 'Tunisia', nicknames: ['Esperance', 'Taraji', 'Blood and Gold'] },
  'espérance de tunis': { city: 'Tunis', country: 'Tunisia', nicknames: ['Esperance', 'Taraji'] },
  'wydad ac': { city: 'Casablanca', country: 'Morocco', nicknames: ['Wydad Casablanca', 'WAC'] },
  'raja casablanca': { city: 'Casablanca', country: 'Morocco', nicknames: ['Raja', 'Green Eagles'] },
  'young africans': { city: 'Dar es Salaam', country: 'Tanzania', nicknames: ['Yanga', 'Wananchi'] },
  'simba sc': { city: 'Dar es Salaam', country: 'Tanzania', nicknames: ['Simba', 'Wekundu wa Msimbazi'] },
  'gor mahia': { city: 'Nairobi', country: 'Kenya', nicknames: ["K'Ogalo", 'Green Army'] },
  'afc leopards': { city: 'Nairobi', country: 'Kenya', nicknames: ['Ingwe', 'Leopards'] },
  tusker: { city: 'Nairobi', country: 'Kenya', nicknames: ['Tusker FC', 'Brewers'] },
  'kenya police': { city: 'Nairobi', country: 'Kenya', nicknames: ['Police FC', 'Law Enforcers'] },
  kcb: { city: 'Nairobi', country: 'Kenya', nicknames: ['Bankers', 'KCB FC'] },
  'kakamega homeboyz': { city: 'Kakamega', country: 'Kenya', nicknames: ['Abana Abeingo', 'Homeboyz'] },
  bandari: { city: 'Mombasa', country: 'Kenya', nicknames: ['Dockers', 'Bandari FC'] },
  'inter miami cf': { city: 'Miami', nicknames: ['Inter Miami', 'The Herons'] },
  'la galaxy': { city: 'Los Angeles', nicknames: ['Galaxy'] },
  'al hilal': { city: 'Riyadh', country: 'Saudi Arabia', nicknames: ['Al-Hilal', 'Blue Waves'] },
  'al nassr': { city: 'Riyadh', country: 'Saudi Arabia', nicknames: ['Al-Nassr', 'Knights of Najd'] },
  kenya: { city: 'Nairobi', nicknames: ['Harambee Stars', 'KEN'] },
  nigeria: { city: 'Abuja', nicknames: ['Super Eagles', 'NGA'] },
  senegal: { city: 'Dakar', nicknames: ['Lions of Teranga', 'SEN'] },
  morocco: { city: 'Rabat', nicknames: ['Atlas Lions', 'MAR'] },
  egypt: { city: 'Cairo', nicknames: ['The Pharaohs', 'EGY'] },
  ghana: { city: 'Accra', nicknames: ['Black Stars', 'GHA'] },
  cameroon: { city: 'Yaoundé', nicknames: ['Indomitable Lions', 'CMR'] },
  'ivory coast': { city: 'Abidjan', nicknames: ['Elephants', "Côte d'Ivoire", 'CIV'] },
  'south africa': { city: 'Johannesburg', nicknames: ['Bafana Bafana', 'RSA'] },
  uganda: { city: 'Kampala', nicknames: ['Uganda Cranes', 'UGA'] },
  tanzania: { city: 'Dar es Salaam', nicknames: ['Taifa Stars', 'TAN'] },
  england: { city: 'London', nicknames: ['Three Lions', 'ENG'] },
  france: { city: 'Paris', nicknames: ['Les Bleus', 'FRA'] },
  spain: { city: 'Madrid', nicknames: ['La Roja', 'ESP'] },
  germany: { city: 'Berlin', nicknames: ['Die Mannschaft', 'GER'] },
  italy: { city: 'Rome', nicknames: ['Azzurri', 'ITA'] },
  portugal: { city: 'Lisbon', nicknames: ['Seleção', 'POR'] },
  netherlands: { city: 'Amsterdam', nicknames: ['Oranje', 'Holland', 'NED'] },
  argentina: { city: 'Buenos Aires', nicknames: ['La Albiceleste', 'ARG'] },
  brazil: { city: 'Rio de Janeiro', nicknames: ['Seleção', 'Canarinha', 'BRA'] },
  usa: { city: 'Washington D.C.', nicknames: ['USMNT', 'United States', 'Stars and Stripes'] },
  'united states': { city: 'Washington D.C.', nicknames: ['USMNT', 'USA'] },
  japan: { city: 'Tokyo', nicknames: ['Samurai Blue', 'JPN'] },
};

const UEFA_CITY_BY_CLUB_HINT: Array<[RegExp, string, string]> = [
  [/real sociedad|sociedad/i, 'San Sebastián', 'Spain'],
  [/celta|vigo/i, 'Vigo', 'Spain'],
  [/valencia/i, 'Valencia', 'Spain'],
  [/getafe|rayo vallecano|leganés|leganes/i, 'Madrid', 'Spain'],
  [/girona/i, 'Girona', 'Spain'],
  [/bologna/i, 'Bologna', 'Italy'],
  [/fiorentina/i, 'Florence', 'Italy'],
  [/torino/i, 'Turin', 'Italy'],
  [/genoa|sampdoria/i, 'Genoa', 'Italy'],
  [/verona/i, 'Verona', 'Italy'],
  [/stuttgart/i, 'Stuttgart', 'Germany'],
  [/frankfurt|eintracht/i, 'Frankfurt', 'Germany'],
  [/freiburg/i, 'Freiburg', 'Germany'],
  [/bremen|werder/i, 'Bremen', 'Germany'],
  [/gladbach|mönchengladbach/i, 'Mönchengladbach', 'Germany'],
  [/lille|losc/i, 'Lille', 'France'],
  [/nice/i, 'Nice', 'France'],
  [/rennes/i, 'Rennes', 'France'],
  [/nantes/i, 'Nantes', 'France'],
  [/birmingham/i, 'Birmingham', 'England'],
  [/leeds/i, 'Leeds', 'England'],
  [/leicester/i, 'Leicester', 'England'],
  [/nottingham/i, 'Nottingham', 'England'],
  [/wolverhampton|wolves/i, 'Wolverhampton', 'England'],
  [/brentford|fulham|crystal palace/i, 'London', 'England'],
  [/southampton/i, 'Southampton', 'England'],
  [/sheffield/i, 'Sheffield', 'England'],
  [/bristol/i, 'Bristol', 'England'],
  [/shabana/i, 'Kisii', 'Kenya'],
  [/mathare|kariobangi|sofapaka|posta rangers|bidco|muranga/i, 'Nairobi', 'Kenya'],
  [/ulinzi|nakuru/i, 'Nakuru', 'Kenya'],
  [/nzoia/i, 'Bungoma', 'Kenya'],
  [/kaizer chiefs|orlando pirates/i, 'Johannesburg', 'South Africa'],
  [/cape town/i, 'Cape Town', 'South Africa'],
  [/enyimba/i, 'Aba', 'Nigeria'],
  [/remo stars/i, 'Ikenne', 'Nigeria'],
  [/flamengo|fluminense|botafogo|vasco/i, 'Rio de Janeiro', 'Brazil'],
  [/palmeiras|corinthians|são paulo|sao paulo/i, 'São Paulo', 'Brazil'],
  [/boca juniors|river plate|racing|independiente|san lorenzo/i, 'Buenos Aires', 'Argentina'],
];

function isSafeHttpsUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeKey(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

interface EspnRawTeam {
  id?: string;
  name?: string;
  nickname?: string | null;
  location?: string | null;
  displayName?: string;
  shortDisplayName?: string;
  abbreviation?: string;
  logos?: Array<{ href?: string }> | null;
}

interface InternalTeamEntry extends CatalogTeam {
  priority: number;
}

let cachedPayload: TeamCatalogPayload | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours auto-refresh for promotions/relegations

async function fetchEspnLeague(feed: LeagueFeedSpec): Promise<InternalTeamEntry[]> {
  const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(
    feed.code
  )}/teams?limit=120`;

  const response = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    headers: { 'User-Agent': 'SharkSyndicator/1.0' },
  });

  if (!response.ok) {
    return [];
  }

  const data = (await response.json()) as {
    sports?: Array<{
      leagues?: Array<{
        teams?: Array<{ team?: EspnRawTeam }>;
      }>;
    }>;
  };

  const rawTeams = data.sports?.[0]?.leagues?.[0]?.teams ?? [];
  const entries: InternalTeamEntry[] = [];

  for (const wrapper of rawTeams) {
    const raw = wrapper.team;
    if (!raw) continue;

    const officialName = String(raw.displayName || raw.name || '').trim();
    if (!officialName) continue;

    const lookupKey = officialName.toLowerCase();
    const enrichment = TEAM_ENRICHMENT[lookupKey];

    const nicknameSet = new Set<string>();
    const addNick = (val: unknown) => {
      if (typeof val !== 'string') return;
      const trimmed = val.trim();
      if (
        trimmed &&
        trimmed.toLowerCase() !== officialName.toLowerCase()
      ) {
        nicknameSet.add(trimmed);
      }
    };

    addNick(raw.nickname);
    addNick(raw.shortDisplayName);
    addNick(raw.abbreviation);
    for (const nick of enrichment?.nicknames ?? []) {
      addNick(nick);
    }

    const rawLogo = raw.logos?.[0]?.href;
    const crestUrl = isSafeHttpsUrl(rawLogo) ? rawLogo : null;

    let resolvedCountry =
      feed.teamType === 'National Team'
        ? officialName
        : enrichment?.country || feed.country;

    let resolvedCity = enrichment?.city || '';
    if (!resolvedCity && feed.teamType === 'Club') {
      const loc = typeof raw.location === 'string' ? raw.location.trim() : '';
      if (loc && loc.toLowerCase() !== officialName.toLowerCase()) {
        resolvedCity = loc;
      } else {
        for (const [pattern, city, country] of UEFA_CITY_BY_CLUB_HINT) {
          if (pattern.test(officialName)) {
            resolvedCity = city;
            if (resolvedCountry === 'Europe' || resolvedCountry === 'Africa') {
              resolvedCountry = country;
            }
            break;
          }
        }
      }
    }

    entries.push({
      id: `${feed.teamType === 'National Team' ? 'nat' : 'club'}-${normalizeKey(officialName).replace(/\s+/g, '-')}`,
      name: officialName,
      nicknames: Array.from(nicknameSet),
      crestUrl,
      country: resolvedCountry,
      confederation: feed.confederation,
      continent: feed.continent,
      league: feed.league,
      leagues: [feed.league],
      teamType: feed.teamType,
      city: resolvedCity,
      priority: feed.priority,
    });
  }

  return entries;
}

async function fetchKenyanSportsDbEnrichment(): Promise<
  Map<string, { crestUrl: string | null; nicknames: string[]; city: string }>
> {
  const map = new Map<
    string,
    { crestUrl: string | null; nicknames: string[]; city: string }
  >();
  try {
    const res = await fetch(
      'https://www.thesportsdb.com/api/v1/json/123/search_all_teams.php?l=Kenyan%20Premier%20League',
      { signal: AbortSignal.timeout(6000) }
    );
    if (!res.ok) return map;
    const data = (await res.json()) as {
      teams?: Array<{
        strTeam?: string;
        strTeamAlternate?: string;
        strKeywords?: string;
        strBadge?: string;
        strTeamBadge?: string;
        strLocation?: string;
      }>;
    };
    for (const t of data.teams ?? []) {
      const name = String(t.strTeam || '').trim();
      if (!name) continue;
      const badge = t.strBadge || t.strTeamBadge;
      const nicknames = [t.strKeywords, t.strTeamAlternate]
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .flatMap((s) => s.split(','))
        .map((s) => s.trim())
        .filter(Boolean);

      map.set(normalizeKey(name), {
        crestUrl: isSafeHttpsUrl(badge) ? badge : null,
        nicknames,
        city: String(t.strLocation || '').split(',')[0]?.trim() || '',
      });
    }
  } catch {
    // Non-blocking optional enrichment
  }
  return map;
}

export async function getGlobalTeamCatalog(options?: {
  forceRefresh?: boolean;
}): Promise<TeamCatalogPayload> {
  const now = Date.now();
  if (
    !options?.forceRefresh &&
    cachedPayload &&
    now - cacheTimestamp < CACHE_TTL_MS
  ) {
    return {
      ...cachedPayload,
      cached: true,
    };
  }

  const [feedResults, kenyaEnrichMap] = await Promise.all([
    Promise.allSettled(LEAGUE_FEEDS.map((feed) => fetchEspnLeague(feed))),
    fetchKenyanSportsDbEnrichment(),
  ]);

  const mergedByKey = new Map<string, InternalTeamEntry>();

  for (const settled of feedResults) {
    if (settled.status !== 'fulfilled') continue;
    for (const item of settled.value) {
      const dedupeKey = `${item.teamType}:${normalizeKey(item.name)}`;
      const existing = mergedByKey.get(dedupeKey);

      if (!existing) {
        mergedByKey.set(dedupeKey, item);
      } else {
        const mergedLeagues = Array.from(
          new Set([...existing.leagues, ...item.leagues])
        );
        const mergedNicknames = Array.from(
          new Set([...existing.nicknames, ...item.nicknames])
        );

        const preferNew = item.priority > existing.priority;
        mergedByKey.set(dedupeKey, {
          ...existing,
          league: preferNew ? item.league : existing.league,
          country:
            preferNew || existing.country === 'Europe' || existing.country === 'Africa'
              ? item.country
              : existing.country,
          confederation:
            existing.confederation === 'FIFA' ? item.confederation : existing.confederation,
          continent: preferNew ? item.continent : existing.continent,
          city: existing.city || item.city,
          crestUrl: existing.crestUrl || item.crestUrl,
          leagues: mergedLeagues,
          nicknames: mergedNicknames,
          priority: Math.max(existing.priority, item.priority),
        });
      }
    }
  }

  // Enrich Kenyan clubs (or any matches) with TheSportsDB badges/nicknames where missing
  for (const [key, entry] of mergedByKey.entries()) {
    const cleanNameKey = normalizeKey(entry.name);
    const kenyaExtra = kenyaEnrichMap.get(cleanNameKey);
    if (kenyaExtra) {
      mergedByKey.set(key, {
        ...entry,
        crestUrl: entry.crestUrl || kenyaExtra.crestUrl,
        city: entry.city || kenyaExtra.city,
        nicknames: Array.from(
          new Set([...entry.nicknames, ...kenyaExtra.nicknames])
        ).filter((n) => n.toLowerCase() !== entry.name.toLowerCase()),
      });
    }
  }

  const teams: CatalogTeam[] = Array.from(mergedByKey.values())
    .map(({ priority: _priority, ...team }) => team)
    .sort((a, b) => a.name.localeCompare(b.name));

  const payload: TeamCatalogPayload = {
    teams,
    totalCount: teams.length,
    syncedAt: new Date().toISOString(),
    source: 'Live Sports Feeds (Global Club & National Leagues)',
    cached: false,
  };

  if (teams.length > 0) {
    cachedPayload = payload;
    cacheTimestamp = now;
  }

  return payload;
}
