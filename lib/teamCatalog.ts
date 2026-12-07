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

export interface RedFlagFixtureAlert {
  teamName: string;
  match: string;
  kickoffEAT: string;
  competition: string;
  dateEAT: string;
  caveat: string;
}

export interface LiveMatchOddsSnapshot {
  id: string;
  competition: string;
  dateEAT: string;
  kickoffEAT: string;
  homeTeam: string;
  awayTeam: string;
  match: string;
  homeForm: string;
  awayForm: string;
  homeRecord: string;
  awayRecord: string;
  homeWinOdds: number | null;
  drawOdds: number | null;
  awayWinOdds: number | null;
  doubleChance1X: number | null;
  doubleChanceX2: number | null;
  doubleChance12: number | null;
  totalLine: number | null;
  overTotalOdds: number | null;
  underTotalOdds: number | null;
  spreadLine: string | null;
  homeSpreadOdds: number | null;
  awaySpreadOdds: number | null;
  oddsProvider: string;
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
  // Top & Lower Tier Domestic Club Leagues - Europe
  { code: 'eng.1', league: 'Premier League', country: 'England', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 100 },
  { code: 'eng.2', league: 'EFL Championship', country: 'England', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 90 },
  { code: 'eng.3', league: 'EFL League One', country: 'England', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 85 },
  { code: 'eng.4', league: 'EFL League Two', country: 'England', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 82 },
  { code: 'eng.fa', league: 'FA Cup', country: 'England', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 55 },
  { code: 'eng.league_cup', league: 'EFL Cup', country: 'England', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 50 },
  { code: 'esp.1', league: 'La Liga', country: 'Spain', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 100 },
  { code: 'esp.2', league: 'La Liga 2', country: 'Spain', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 88 },
  { code: 'esp.copa_del_rey', league: 'Copa del Rey', country: 'Spain', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 50 },
  { code: 'ita.1', league: 'Serie A', country: 'Italy', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 100 },
  { code: 'ita.2', league: 'Serie B', country: 'Italy', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 88 },
  { code: 'ita.coppa_italia', league: 'Coppa Italia', country: 'Italy', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 50 },
  { code: 'ger.1', league: 'Bundesliga', country: 'Germany', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 100 },
  { code: 'ger.2', league: '2. Bundesliga', country: 'Germany', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 88 },
  { code: 'ger.dfb_pokal', league: 'DFB-Pokal', country: 'Germany', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 50 },
  { code: 'fra.1', league: 'Ligue 1', country: 'France', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 100 },
  { code: 'fra.2', league: 'Ligue 2', country: 'France', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 88 },
  { code: 'fra.coupe_de_france', league: 'Coupe de France', country: 'France', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 50 },
  { code: 'ned.1', league: 'Eredivisie', country: 'Netherlands', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 95 },
  { code: 'ned.2', league: 'Eerste Divisie', country: 'Netherlands', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 85 },
  { code: 'por.1', league: 'Primeira Liga', country: 'Portugal', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 95 },
  { code: 'bel.1', league: 'Belgian Pro League', country: 'Belgium', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 95 },
  { code: 'sco.1', league: 'Scottish Premiership', country: 'Scotland', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 95 },
  { code: 'sco.2', league: 'Scottish Championship', country: 'Scotland', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 84 },
  { code: 'tur.1', league: 'Turkish Süper Lig', country: 'Turkey', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 95 },
  { code: 'sui.1', league: 'Swiss Super League', country: 'Switzerland', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 92 },
  { code: 'aut.1', league: 'Austrian Bundesliga', country: 'Austria', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 92 },
  { code: 'den.1', league: 'Danish Superliga', country: 'Denmark', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 92 },
  { code: 'nor.1', league: 'Eliteserien', country: 'Norway', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 92 },
  { code: 'swe.1', league: 'Allsvenskan', country: 'Sweden', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 92 },
  { code: 'gre.1', league: 'Super League Greece', country: 'Greece', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 92 },
  { code: 'rus.1', league: 'Russian Premier League', country: 'Russia', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 90 },
  { code: 'rou.1', league: 'Liga I Romania', country: 'Romania', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 88 },
  { code: 'isr.1', league: 'Israeli Premier League', country: 'Israel', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 88 },
  { code: 'cyp.1', league: 'Cypriot First Division', country: 'Cyprus', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 88 },

  // Domestic & Continental Club Leagues - Africa
  { code: 'ken.1', league: 'Kenyan Premier League', country: 'Kenya', confederation: 'CAF', continent: 'Africa', teamType: 'Club', priority: 100 },
  { code: 'rsa.1', league: 'South African PSL', country: 'South Africa', confederation: 'CAF', continent: 'Africa', teamType: 'Club', priority: 96 },
  { code: 'rsa.2', league: 'South African National First Division', country: 'South Africa', confederation: 'CAF', continent: 'Africa', teamType: 'Club', priority: 85 },
  { code: 'nga.1', league: 'Nigeria NPFL', country: 'Nigeria', confederation: 'CAF', continent: 'Africa', teamType: 'Club', priority: 96 },
  { code: 'gha.1', league: 'Ghana Premier League', country: 'Ghana', confederation: 'CAF', continent: 'Africa', teamType: 'Club', priority: 95 },
  { code: 'uga.1', league: 'Uganda Premier League', country: 'Uganda', confederation: 'CAF', continent: 'Africa', teamType: 'Club', priority: 95 },
  { code: 'zam.1', league: 'Zambia Super League', country: 'Zambia', confederation: 'CAF', continent: 'Africa', teamType: 'Club', priority: 95 },
  { code: 'caf.champions', league: 'CAF Champions League', country: 'Africa', confederation: 'CAF', continent: 'Africa', teamType: 'Club', priority: 60 },
  { code: 'caf.confed', league: 'CAF Confederation Cup', country: 'Africa', confederation: 'CAF', continent: 'Africa', teamType: 'Club', priority: 55 },

  // Domestic Club Leagues - Americas
  { code: 'usa.1', league: 'MLS', country: 'United States', confederation: 'CONCACAF', continent: 'North America', teamType: 'Club', priority: 100 },
  { code: 'usa.usl.1', league: 'USL Championship', country: 'United States', confederation: 'CONCACAF', continent: 'North America', teamType: 'Club', priority: 85 },
  { code: 'usa.nwsl', league: 'NWSL', country: 'United States', confederation: 'CONCACAF', continent: 'North America', teamType: 'Club', priority: 84 },
  { code: 'mex.1', league: 'Liga MX', country: 'Mexico', confederation: 'CONCACAF', continent: 'North America', teamType: 'Club', priority: 96 },
  { code: 'mex.2', league: 'Liga de Expansión MX', country: 'Mexico', confederation: 'CONCACAF', continent: 'North America', teamType: 'Club', priority: 84 },
  { code: 'crc.1', league: 'Liga FPD Costa Rica', country: 'Costa Rica', confederation: 'CONCACAF', continent: 'North America', teamType: 'Club', priority: 90 },
  { code: 'bra.1', league: 'Brasileirão Série A', country: 'Brazil', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 98 },
  { code: 'bra.2', league: 'Brasileirão Série B', country: 'Brazil', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 88 },
  { code: 'arg.1', league: 'Argentine Primera División', country: 'Argentina', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 98 },
  { code: 'arg.2', league: 'Primera Nacional Argentina', country: 'Argentina', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 86 },
  { code: 'col.1', league: 'Categoría Primera A Colombia', country: 'Colombia', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 94 },
  { code: 'chi.1', league: 'Chilean Primera División', country: 'Chile', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 93 },
  { code: 'per.1', league: 'Liga 1 Peru', country: 'Peru', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 92 },
  { code: 'ecu.1', league: 'LigaPro Ecuador', country: 'Ecuador', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 92 },
  { code: 'uru.1', league: 'Uruguayan Primera División', country: 'Uruguay', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 92 },
  { code: 'par.1', league: 'Paraguayan División Profesional', country: 'Paraguay', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 92 },
  { code: 'ven.1', league: 'Liga FUTVE Venezuela', country: 'Venezuela', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 90 },
  { code: 'bol.1', league: 'Bolivian División Profesional', country: 'Bolivia', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 90 },

  // Domestic Club Leagues - Asia & Oceania
  { code: 'ksa.1', league: 'Saudi Pro League', country: 'Saudi Arabia', confederation: 'AFC', continent: 'Asia', teamType: 'Club', priority: 96 },
  { code: 'jpn.1', league: 'J1 League', country: 'Japan', confederation: 'AFC', continent: 'Asia', teamType: 'Club', priority: 96 },
  { code: 'chn.1', league: 'Chinese Super League', country: 'China', confederation: 'AFC', continent: 'Asia', teamType: 'Club', priority: 93 },
  { code: 'ind.1', league: 'Indian Super League', country: 'India', confederation: 'AFC', continent: 'Asia', teamType: 'Club', priority: 92 },
  { code: 'idn.1', league: 'Liga 1 Indonesia', country: 'Indonesia', confederation: 'AFC', continent: 'Asia', teamType: 'Club', priority: 90 },
  { code: 'tha.1', league: 'Thai League 1', country: 'Thailand', confederation: 'AFC', continent: 'Asia', teamType: 'Club', priority: 90 },
  { code: 'aus.1', league: 'A-League Men', country: 'Australia', confederation: 'AFC', continent: 'Oceania', teamType: 'Club', priority: 94 },

  // Continental Club Competitions
  { code: 'uefa.champions', league: 'UEFA Champions League', country: 'Europe', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 60 },
  { code: 'uefa.europa', league: 'UEFA Europa League', country: 'Europe', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 55 },
  { code: 'uefa.europa.conf', league: 'UEFA Conference League', country: 'Europe', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 52 },
  { code: 'uefa.wchampions', league: 'UEFA Women Champions League', country: 'Europe', confederation: 'UEFA', continent: 'Europe', teamType: 'Club', priority: 48 },
  { code: 'conmebol.libertadores', league: 'Copa Libertadores', country: 'South America', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 60 },
  { code: 'conmebol.sudamericana', league: 'Copa Sudamericana', country: 'South America', confederation: 'CONMEBOL', continent: 'South America', teamType: 'Club', priority: 55 },
  { code: 'concacaf.champions', league: 'CONCACAF Champions Cup', country: 'North America', confederation: 'CONCACAF', continent: 'North America', teamType: 'Club', priority: 58 },
  { code: 'afc.champions', league: 'AFC Champions League', country: 'Asia', confederation: 'AFC', continent: 'Asia', teamType: 'Club', priority: 58 },

  // International National Teams (Confederation Qualifiers, Nations Leagues & Major Tournaments)
  { code: 'fifa.worldq.caf', league: 'CAF International', country: 'National Team', confederation: 'CAF', continent: 'Africa', teamType: 'National Team', priority: 90 },
  { code: 'fifa.worldq.uefa', league: 'UEFA International', country: 'National Team', confederation: 'UEFA', continent: 'Europe', teamType: 'National Team', priority: 90 },
  { code: 'fifa.worldq.conmebol', league: 'CONMEBOL International', country: 'National Team', confederation: 'CONMEBOL', continent: 'South America', teamType: 'National Team', priority: 90 },
  { code: 'fifa.worldq.concacaf', league: 'CONCACAF International', country: 'National Team', confederation: 'CONCACAF', continent: 'North America', teamType: 'National Team', priority: 90 },
  { code: 'fifa.worldq.afc', league: 'AFC International', country: 'National Team', confederation: 'AFC', continent: 'Asia', teamType: 'National Team', priority: 90 },
  { code: 'fifa.worldq.ofc', league: 'OFC International', country: 'National Team', confederation: 'OFC', continent: 'Oceania', teamType: 'National Team', priority: 90 },
  { code: 'caf.nations', league: 'Africa Cup of Nations', country: 'National Team', confederation: 'CAF', continent: 'Africa', teamType: 'National Team', priority: 70 },
  { code: 'uefa.euro', league: 'UEFA Euro', country: 'National Team', confederation: 'UEFA', continent: 'Europe', teamType: 'National Team', priority: 70 },
  { code: 'uefa.nations', league: 'UEFA Nations League', country: 'National Team', confederation: 'UEFA', continent: 'Europe', teamType: 'National Team', priority: 68 },
  { code: 'conmebol.america', league: 'Copa América', country: 'National Team', confederation: 'CONMEBOL', continent: 'South America', teamType: 'National Team', priority: 70 },
  { code: 'concacaf.gold', league: 'CONCACAF Gold Cup', country: 'National Team', confederation: 'CONCACAF', continent: 'North America', teamType: 'National Team', priority: 70 },
  { code: 'concacaf.nations.league', league: 'CONCACAF Nations League', country: 'National Team', confederation: 'CONCACAF', continent: 'North America', teamType: 'National Team', priority: 68 },
  { code: 'afc.asian.cup', league: 'AFC Asian Cup', country: 'National Team', confederation: 'AFC', continent: 'Asia', teamType: 'National Team', priority: 70 },
  { code: 'fifa.world', league: 'FIFA World Cup', country: 'National Team', confederation: 'FIFA', continent: 'Europe', teamType: 'National Team', priority: 40 },
  { code: 'fifa.wwc', league: 'FIFA Women World Cup', country: 'National Team', confederation: 'FIFA', continent: 'Europe', teamType: 'National Team', priority: 35 },
  { code: 'fifa.friendly', league: 'FIFA International Friendlies', country: 'National Team', confederation: 'FIFA', continent: 'Europe', teamType: 'National Team', priority: 30 },
];

const EXTRA_SPORTSDB_LEAGUES: Array<{
  query: string;
  league: string;
  country: string;
  confederation: ConfederationCode;
  continent: ContinentName;
}> = [
  { query: 'Kenyan Premier League', league: 'Kenyan Premier League', country: 'Kenya', confederation: 'CAF', continent: 'Africa' },
  { query: 'Egyptian Premier League', league: 'Egyptian Premier League', country: 'Egypt', confederation: 'CAF', continent: 'Africa' },
  { query: 'Moroccan Botola Pro', league: 'Botola Pro Morocco', country: 'Morocco', confederation: 'CAF', continent: 'Africa' },
  { query: 'Tunisian Ligue Professionnelle 1', league: 'Tunisian Ligue 1', country: 'Tunisia', confederation: 'CAF', continent: 'Africa' },
];

const SCOREBOARD_LEAGUE_CODES: Array<{ code: string; competition: string }> = [
  { code: 'eng.1', competition: 'Premier League' },
  { code: 'eng.2', competition: 'EFL Championship' },
  { code: 'esp.1', competition: 'La Liga' },
  { code: 'ita.1', competition: 'Serie A' },
  { code: 'ger.1', competition: 'Bundesliga' },
  { code: 'fra.1', competition: 'Ligue 1' },
  { code: 'ned.1', competition: 'Eredivisie' },
  { code: 'por.1', competition: 'Primeira Liga' },
  { code: 'bel.1', competition: 'Belgian Pro League' },
  { code: 'sco.1', competition: 'Scottish Premiership' },
  { code: 'tur.1', competition: 'Turkish Süper Lig' },
  { code: 'den.1', competition: 'Danish Superliga' },
  { code: 'sui.1', competition: 'Swiss Super League' },
  { code: 'aut.1', competition: 'Austrian Bundesliga' },
  { code: 'nor.1', competition: 'Eliteserien' },
  { code: 'swe.1', competition: 'Allsvenskan' },
  { code: 'gre.1', competition: 'Super League Greece' },
  { code: 'ken.1', competition: 'Kenyan Premier League' },
  { code: 'rsa.1', competition: 'South African PSL' },
  { code: 'nga.1', competition: 'Nigeria NPFL' },
  { code: 'usa.1', competition: 'MLS' },
  { code: 'mex.1', competition: 'Liga MX' },
  { code: 'bra.1', competition: 'Brasileirão Série A' },
  { code: 'arg.1', competition: 'Argentine Primera División' },
  { code: 'ksa.1', competition: 'Saudi Pro League' },
  { code: 'jpn.1', competition: 'J1 League' },
  { code: 'uefa.champions', competition: 'UEFA Champions League' },
  { code: 'uefa.europa', competition: 'UEFA Europa League' },
  { code: 'uefa.europa.conf', competition: 'UEFA Conference League' },
  { code: 'caf.champions', competition: 'CAF Champions League' },
  { code: 'afc.champions', competition: 'AFC Champions League' },
  { code: 'conmebol.libertadores', competition: 'Copa Libertadores' },
  { code: 'fifa.world', competition: 'FIFA World Cup' },
  { code: 'fifa.friendly', competition: 'FIFA International' },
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
  )}/teams?limit=250`;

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
      if (trimmed && trimmed.toLowerCase() !== officialName.toLowerCase()) {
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

async function fetchBatchedEspnLeagues(
  feeds: LeagueFeedSpec[],
  batchSize = 18
): Promise<InternalTeamEntry[]> {
  const allEntries: InternalTeamEntry[] = [];
  for (let i = 0; i < feeds.length; i += batchSize) {
    const chunk = feeds.slice(i, i + batchSize);
    const settled = await Promise.allSettled(chunk.map((feed) => fetchEspnLeague(feed)));
    for (const res of settled) {
      if (res.status === 'fulfilled') {
        allEntries.push(...res.value);
      }
    }
  }
  return allEntries;
}

async function fetchSportsDbSupplementalLeagues(): Promise<{
  entries: InternalTeamEntry[];
  enrichMap: Map<string, { crestUrl: string | null; nicknames: string[]; city: string }>;
}> {
  const entries: InternalTeamEntry[] = [];
  const enrichMap = new Map<
    string,
    { crestUrl: string | null; nicknames: string[]; city: string }
  >();

  for (const spec of EXTRA_SPORTSDB_LEAGUES) {
    try {
      const res = await fetch(
        `https://www.thesportsdb.com/api/v1/json/123/search_all_teams.php?l=${encodeURIComponent(
          spec.query
        )}`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (!res.ok) continue;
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
        const crestUrl = isSafeHttpsUrl(badge) ? badge : null;
        const nicknames = [t.strKeywords, t.strTeamAlternate]
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .flatMap((s) => s.split(','))
          .map((s) => s.trim())
          .filter((n) => Boolean(n) && n.toLowerCase() !== name.toLowerCase());
        const city = String(t.strLocation || '').split(',')[0]?.trim() || '';

        enrichMap.set(normalizeKey(name), { crestUrl, nicknames, city });
        entries.push({
          id: `club-${normalizeKey(name).replace(/\s+/g, '-')}`,
          name,
          nicknames,
          crestUrl,
          country: spec.country,
          confederation: spec.confederation,
          continent: spec.continent,
          league: spec.league,
          leagues: [spec.league],
          teamType: 'Club',
          city,
          priority: 92,
        });
      }
    } catch {
      // Non-blocking optional supplemental source
    }
  }

  return { entries, enrichMap };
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

  const [espnEntries, sportsDbData] = await Promise.all([
    fetchBatchedEspnLeagues(LEAGUE_FEEDS, 18),
    fetchSportsDbSupplementalLeagues(),
  ]);

  const mergedByKey = new Map<string, InternalTeamEntry>();

  for (const item of [...espnEntries, ...sportsDbData.entries]) {
    const dedupeKey = `${item.teamType}:${normalizeKey(item.name)}`;
    const existing = mergedByKey.get(dedupeKey);

    if (!existing) {
      mergedByKey.set(dedupeKey, item);
    } else {
      const mergedLeagues = Array.from(new Set([...existing.leagues, ...item.leagues]));
      const mergedNicknames = Array.from(
        new Set([...existing.nicknames, ...item.nicknames])
      );

      const preferNew = item.priority > existing.priority;
      mergedByKey.set(dedupeKey, {
        ...existing,
        league: preferNew ? item.league : existing.league,
        country:
          preferNew ||
          existing.country === 'Europe' ||
          existing.country === 'Africa' ||
          existing.country === 'South America' ||
          existing.country === 'North America' ||
          existing.country === 'Asia'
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

  // Enrich clubs with supplemental SportsDB badges/nicknames where missing
  for (const [key, entry] of mergedByKey.entries()) {
    const cleanNameKey = normalizeKey(entry.name);
    const extra = sportsDbData.enrichMap.get(cleanNameKey);
    if (extra) {
      mergedByKey.set(key, {
        ...entry,
        crestUrl: entry.crestUrl || extra.crestUrl,
        city: entry.city || extra.city,
        nicknames: Array.from(new Set([...entry.nicknames, ...extra.nicknames])).filter(
          (n) => n.toLowerCase() !== entry.name.toLowerCase()
        ),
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
    source: `Global Sports Web Sync (${LEAGUE_FEEDS.length} Leagues & Confederations)`,
    cached: false,
  };

  if (teams.length > 0) {
    cachedPayload = payload;
    cacheTimestamp = now;
  }

  return payload;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesTeamWholePhrase(haystack: string, teamName: string): boolean {
  const clean = teamName.trim();
  if (!clean) return false;
  return new RegExp(`(^|[^a-z0-9])${escapeRegExp(clean)}($|[^a-z0-9])`, 'i').test(
    haystack
  );
}

function formatIsoToEatTimeAndDate(isoDate: string): {
  dateEAT: string;
  kickoffEAT: string;
} {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return { dateEAT: '', kickoffEAT: 'TBD EAT' };
  }
  const dateEAT = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(parsed);
  const timeEAT = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(parsed);
  return { dateEAT, kickoffEAT: `${timeEAT} EAT` };
}

/**
 * Checks today's global scoreboards for any Red-Flagged teams playing on targetDateEAT
 * so the user sees exact kickoff times + risk caveats and avoids betting by mistake.
 */
export async function fetchRedFlagFixturesToday(options: {
  teamNames: string[];
  notesMap?: Record<string, string>;
  targetDateEAT?: string;
}): Promise<RedFlagFixtureAlert[]> {
  const cleanTeams = Array.from(
    new Set(options.teamNames.map((t) => t.trim()).filter(Boolean))
  );
  if (cleanTeams.length === 0) return [];

  const targetDateEAT =
    options.targetDateEAT && /^\d{4}-\d{2}-\d{2}$/.test(options.targetDateEAT)
      ? options.targetDateEAT
      : new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Africa/Nairobi',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date());

  const compactDate = targetDateEAT.replace(/-/g, '');
  const alerts: RedFlagFixtureAlert[] = [];
  const seenKeys = new Set<string>();

  const settled = await Promise.allSettled(
    SCOREBOARD_LEAGUE_CODES.map(async (spec) => {
      const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(
        spec.code
      )}/scoreboard?dates=${compactDate}`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(2500),
        headers: { 'User-Agent': 'SharkSyndicator/1.0' },
      });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        events?: Array<{
          name?: string;
          shortName?: string;
          date?: string;
          competitions?: Array<{
            competitors?: Array<{
              team?: { displayName?: string; name?: string; shortDisplayName?: string };
            }>;
          }>;
        }>;
      };
      return (data.events ?? []).map((ev) => ({
        competition: spec.competition,
        event: ev,
      }));
    })
  );

  for (const res of settled) {
    if (res.status !== 'fulfilled') continue;
    for (const { competition, event } of res.value) {
      const competitors = event.competitions?.[0]?.competitors ?? [];
      const teamStrings = competitors
        .flatMap((c) => [
          c.team?.displayName || '',
          c.team?.name || '',
          c.team?.shortDisplayName || '',
        ])
        .filter(Boolean);

      const matchTitle =
        competitors.length >= 2
          ? `${competitors[0].team?.displayName || competitors[0].team?.name || 'Home'} vs ${
              competitors[1].team?.displayName || competitors[1].team?.name || 'Away'
            }`
          : String(event.name || event.shortName || '').trim();

      const combinedHaystack = `${matchTitle} ${teamStrings.join(' ')}`;

      for (const redTeam of cleanTeams) {
        if (!matchesTeamWholePhrase(combinedHaystack, redTeam)) continue;
        const { dateEAT, kickoffEAT } = event.date
          ? formatIsoToEatTimeAndDate(event.date)
          : { dateEAT: targetDateEAT, kickoffEAT: 'TBD EAT' };

        const dedupeKey = `${redTeam.toLowerCase()}::${matchTitle.toLowerCase()}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);

        const note = options.notesMap?.[redTeam.toLowerCase()]?.trim();
        alerts.push({
          teamName: redTeam,
          match: matchTitle,
          kickoffEAT,
          competition,
          dateEAT: dateEAT || targetDateEAT,
          caveat: `RED-FLAG CAVEAT: ${redTeam} plays today (${kickoffEAT}, ${competition})${
            note ? ` — Risk note: ${note}` : ''
          }. Excluded from auto-slips to prevent accidental loss; review injury/volatility risk before backing manually.`,
        });
      }
    }
  }

  return alerts.sort((a, b) => a.kickoffEAT.localeCompare(b.kickoffEAT));
}

/**
 * Derives Red-Flag fixture caveats directly from already-fetched LiveMatchOddsSnapshot[]
 * in 0ms without firing a duplicate set of 34 scoreboard requests.
 */
export function extractRedFlagFixturesFromSnapshots(
  snapshots: LiveMatchOddsSnapshot[],
  options: {
    teamNames: string[];
    notesMap?: Record<string, string>;
    targetDateEAT: string;
  }
): RedFlagFixtureAlert[] {
  const cleanTeams = Array.from(
    new Set(options.teamNames.map((t) => t.trim()).filter(Boolean))
  );
  if (cleanTeams.length === 0 || snapshots.length === 0) return [];

  const alerts: RedFlagFixtureAlert[] = [];
  const seenKeys = new Set<string>();

  for (const snap of snapshots) {
    const haystack = `${snap.match} ${snap.homeTeam} ${snap.awayTeam}`;
    for (const redTeam of cleanTeams) {
      if (!matchesTeamWholePhrase(haystack, redTeam)) continue;
      const dedupeKey = `${redTeam.toLowerCase()}::${snap.match.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const note = options.notesMap?.[redTeam.toLowerCase()]?.trim();
      alerts.push({
        teamName: redTeam,
        match: snap.match,
        kickoffEAT: snap.kickoffEAT || 'TBD EAT',
        competition: snap.competition || 'Scheduled Today',
        dateEAT: snap.dateEAT || options.targetDateEAT,
        caveat: `RED-FLAG CAVEAT: ${redTeam} plays today (${snap.kickoffEAT}, ${snap.competition})${
          note ? ` — Risk note: ${note}` : ''
        }. Excluded from auto-slips to prevent accidental loss; review injury/volatility risk before backing manually.`,
      });
    }
  }

  return alerts.sort((a, b) => a.kickoffEAT.localeCompare(b.kickoffEAT));
}

function americanToDecimal(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') {
    const clean = raw.trim().toUpperCase();
    if (!clean) return null;
    if (clean === 'EVEN' || clean === 'EV') return 2.0;
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num === 0) return null;
  const decimal = num < 0 ? 1 + 100 / Math.abs(num) : 1 + num / 100;
  if (!Number.isFinite(decimal) || decimal <= 1.0) return null;
  return Math.min(50, Math.max(1.01, Math.round(decimal * 100) / 100));
}

function deriveDoubleChanceOdds(
  oddsA: number | null,
  oddsB: number | null
): number | null {
  if (!oddsA || !oddsB || oddsA <= 1 || oddsB <= 1) return null;
  const combinedProb = 1 / oddsA + 1 / oddsB;
  if (!Number.isFinite(combinedProb) || combinedProb <= 0) return null;
  // Account for standard sportsbook margin (~3%) so DC odds are realistic
  const fairDc = 1 / (combinedProb * 1.03);
  if (!Number.isFinite(fairDc) || fairDc <= 1.01) return 1.02;
  return Math.min(25, Math.max(1.02, Math.round(fairDc * 100) / 100));
}

function parseTotalLineNumber(rawLine: unknown, fallbackOverUnder: unknown): number | null {
  if (typeof rawLine === 'string') {
    const match = /(\d+(?:\.\d+)?)/.exec(rawLine);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > 0) return n;
    }
  }
  const num = Number(fallbackOverUnder);
  return Number.isFinite(num) && num > 0 ? num : null;
}

const liveOddsCache = new Map<
  string,
  { timestamp: number; snapshots: LiveMatchOddsSnapshot[] }
>();
const LIVE_ODDS_CACHE_TTL_MS = 5 * 60 * 1000;

interface EspnOddsRaw {
  provider?: { name?: string };
  overUnder?: number;
  overOdds?: number | string;
  underOdds?: number | string;
  drawOdds?: { moneyLine?: number | string };
  homeTeamOdds?: { moneyLine?: number | string };
  awayTeamOdds?: { moneyLine?: number | string };
  moneyline?: {
    home?: { close?: { odds?: string | number }; open?: { odds?: string | number } };
    away?: { close?: { odds?: string | number }; open?: { odds?: string | number } };
    draw?: { close?: { odds?: string | number }; open?: { odds?: string | number } };
  };
  total?: {
    over?: { close?: { line?: string; odds?: string | number }; open?: { line?: string; odds?: string | number } };
    under?: { close?: { line?: string; odds?: string | number }; open?: { line?: string; odds?: string | number } };
  };
  pointSpread?: {
    home?: { close?: { line?: string; odds?: string | number }; open?: { line?: string; odds?: string | number } };
    away?: { close?: { line?: string; odds?: string | number }; open?: { line?: string; odds?: string | number } };
  };
}

/**
 * Fetches today's live market odds (1X2, Double Chance approximations, O/U Totals)
 * and recent 5-match form + W-D-L records across global football scoreboards.
 */
export async function fetchLiveOddsAndTrends(
  targetDateEAT?: string
): Promise<LiveMatchOddsSnapshot[]> {
  const cleanDate =
    targetDateEAT && /^\d{4}-\d{2}-\d{2}$/.test(targetDateEAT)
      ? targetDateEAT
      : new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Africa/Nairobi',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date());

  const cached = liveOddsCache.get(cleanDate);
  if (cached && Date.now() - cached.timestamp < LIVE_ODDS_CACHE_TTL_MS) {
    return cached.snapshots;
  }

  const compactDate = cleanDate.replace(/-/g, '');
  const snapshots: LiveMatchOddsSnapshot[] = [];
  const seenMatches = new Set<string>();

  const settled = await Promise.allSettled(
    SCOREBOARD_LEAGUE_CODES.map(async (spec) => {
      const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(
        spec.code
      )}/scoreboard?dates=${compactDate}`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(2500),
        headers: { 'User-Agent': 'SharkSyndicator/1.0' },
      });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        events?: Array<{
          id?: string;
          name?: string;
          date?: string;
          competitions?: Array<{
            competitors?: Array<{
              homeAway?: string;
              form?: string;
              records?: Array<{ summary?: string }>;
              team?: { displayName?: string; name?: string; shortDisplayName?: string };
            }>;
            odds?: Array<EspnOddsRaw | null>;
          }>;
        }>;
      };
      return (data.events ?? []).map((event) => ({
        competition: spec.competition,
        event,
      }));
    })
  );

  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    for (const { competition, event } of result.value) {
      const comp = event.competitions?.[0];
      const competitors = comp?.competitors ?? [];
      if (competitors.length < 2) continue;

      const homeComp =
        competitors.find((c) => c.homeAway === 'home') ?? competitors[0];
      const awayComp =
        competitors.find((c) => c.homeAway === 'away') ?? competitors[1];

      const homeTeam = String(
        homeComp?.team?.displayName || homeComp?.team?.name || ''
      ).trim();
      const awayTeam = String(
        awayComp?.team?.displayName || awayComp?.team?.name || ''
      ).trim();

      if (!homeTeam || !awayTeam) continue;

      const match = `${homeTeam} vs ${awayTeam}`;
      const dedupeKey = match.toLowerCase();
      if (seenMatches.has(dedupeKey)) continue;
      seenMatches.add(dedupeKey);

      const { dateEAT, kickoffEAT } = event.date
        ? formatIsoToEatTimeAndDate(event.date)
        : { dateEAT: cleanDate, kickoffEAT: 'TBD EAT' };

      const rawOdds = (comp?.odds ?? []).find((o): o is EspnOddsRaw => Boolean(o));

      const homeWinOdds = americanToDecimal(
        rawOdds?.moneyline?.home?.close?.odds ??
          rawOdds?.moneyline?.home?.open?.odds ??
          rawOdds?.homeTeamOdds?.moneyLine
      );
      const drawOdds = americanToDecimal(
        rawOdds?.moneyline?.draw?.close?.odds ??
          rawOdds?.moneyline?.draw?.open?.odds ??
          rawOdds?.drawOdds?.moneyLine
      );
      const awayWinOdds = americanToDecimal(
        rawOdds?.moneyline?.away?.close?.odds ??
          rawOdds?.moneyline?.away?.open?.odds ??
          rawOdds?.awayTeamOdds?.moneyLine
      );

      const totalLine = parseTotalLineNumber(
        rawOdds?.total?.over?.close?.line ?? rawOdds?.total?.over?.open?.line,
        rawOdds?.overUnder
      );
      const overTotalOdds = americanToDecimal(
        rawOdds?.total?.over?.close?.odds ??
          rawOdds?.total?.over?.open?.odds ??
          rawOdds?.overOdds
      );
      const underTotalOdds = americanToDecimal(
        rawOdds?.total?.under?.close?.odds ??
          rawOdds?.total?.under?.open?.odds ??
          rawOdds?.underOdds
      );

      const spreadLine =
        rawOdds?.pointSpread?.home?.close?.line ??
        rawOdds?.pointSpread?.home?.open?.line ??
        null;
      const homeSpreadOdds = americanToDecimal(
        rawOdds?.pointSpread?.home?.close?.odds ??
          rawOdds?.pointSpread?.home?.open?.odds
      );
      const awaySpreadOdds = americanToDecimal(
        rawOdds?.pointSpread?.away?.close?.odds ??
          rawOdds?.pointSpread?.away?.open?.odds
      );

      snapshots.push({
        id: String(event.id || normalizeKey(match).replace(/\s+/g, '-')),
        competition,
        dateEAT: dateEAT || cleanDate,
        kickoffEAT,
        homeTeam,
        awayTeam,
        match,
        homeForm: String(homeComp?.form || '').trim(),
        awayForm: String(awayComp?.form || '').trim(),
        homeRecord: String(homeComp?.records?.[0]?.summary || '').trim(),
        awayRecord: String(awayComp?.records?.[0]?.summary || '').trim(),
        homeWinOdds,
        drawOdds,
        awayWinOdds,
        doubleChance1X: deriveDoubleChanceOdds(homeWinOdds, drawOdds),
        doubleChanceX2: deriveDoubleChanceOdds(awayWinOdds, drawOdds),
        doubleChance12: deriveDoubleChanceOdds(homeWinOdds, awayWinOdds),
        totalLine,
        overTotalOdds,
        underTotalOdds,
        spreadLine,
        homeSpreadOdds,
        awaySpreadOdds,
        oddsProvider: String(rawOdds?.provider?.name || 'Live Scoreboard Feed'),
      });
    }
  }

  snapshots.sort((a, b) => {
    const aHasOdds = a.homeWinOdds !== null ? 0 : 1;
    const bHasOdds = b.homeWinOdds !== null ? 0 : 1;
    if (aHasOdds !== bHasOdds) return aHasOdds - bHasOdds;
    return a.kickoffEAT.localeCompare(b.kickoffEAT);
  });

  liveOddsCache.set(cleanDate, { timestamp: Date.now(), snapshots });
  return snapshots;
}
