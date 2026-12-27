import { writable, derived } from 'svelte/store';

const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('lang') : null;
export const lang = writable(stored === 'en' ? 'en' : 'de');

// Persist to localStorage whenever it changes
lang.subscribe(l => {
  if (typeof localStorage !== 'undefined') localStorage.setItem('lang', l);
});

const translations = {
  en: {
    // App shell
    appName: 'RC Explorer',
    tagline: 'Ratings Central Player Lookup',
    dataFrom: 'Data from',
    ratingscentral: 'Ratings Central',

    // Search page
    findAPlayer: 'Find a Player',
    searchSubtitle: "Search Ratings Central's database of 128,000+ players",
    enterPlayerName: 'Enter player name',
    enterNameOrId: 'Enter name or player ID',
    openSearch: 'Search players',
    search: 'Search',
    searching: 'Searching…',
    searchMinChars: 'Type at least 2 characters to search',
    noPlayersFound: (q) => `No players found for "${q}"`,
    playersFound: (n) => `${n} player${n !== 1 ? 's' : ''} found`,
    colRating: 'Rating',
    colName: 'Name',
    colId: 'ID',
    colLastPlayed: 'Last Played',
    exactMatches: 'Exact matches',
    similarNames: 'Similar names',
    sortBy: 'Sort by',
    sortRelevance: 'Relevance',
    sortRating: 'Rating',
    sortRecent: 'Recently active',
    activeOnly: 'Active only',
    playersShownOf: (n, all) => `${n} active of ${all} players found`,
    noActivePlayers: 'None of the players found has played in the last 24 months.',
    showInactive: 'Show inactive players',
    ratingDeviationHint: (d) => `±${d} is the rating's uncertainty: fewer or older games mean a larger range`,
    lastPlayedLabel: 'Last played',

    // Player page
    backToSearch: '← Back to Search',
    loadingPlayer: 'Loading player data…',
    uncertainty: (d) => `±${d} uncertainty`,
    lastActive: (d) => `Last active ${d}`,
    sexMale: 'Men',
    sexFemale: 'Women',
    kpiCurrent: 'Current rating',
    kpiPeak: 'Peak',
    kpiLowest: (n) => `Lowest ${n}`,
    kpiProvisional: 'provisional',
    kpiWinRate: 'Win rate',
    kpiRecord: (w, l) => `${w} W · ${l} L`,
    kpiMatches: 'Matches',
    kpiOpponents: (n) => `against ${n} opponents`,
    kpiEvents: 'Events',
    kpiSince: (y) => `since ${y}`,
    kpiForm: 'Form (last 5 events)',
    kpiFormSub: (up, down) => `${up} up · ${down} down`,
    recentMatches: 'Latest matches',
    allMatches: (n) => `All ${n} →`,
    recentlyViewed: 'Recently viewed',
    clearRecent: 'Clear',
    range1y: '1Y',
    range5y: '5Y',
    rangeAll: 'All',
    chartRange: 'Time range',
    chartLegend: 'Line = rating · band = ± uncertainty',
    chartPeak: (r) => `Peak ${r}`,
    chartEarlyNote: (d) => `Peak and lowest rating only count ratings with an uncertainty of ±${d} or less. The line is dashed where it is higher.`,
    chartProvisionalOnly: (d) => `All ratings so far are provisional: their uncertainty is above ±${d}.`,
    chartShowEarly: 'Show early phase in full',
    chartHideEarly: 'Zoom to settled ratings',
    setsLabel: 'Game scores',
    wonShort: 'W',
    showMore: 'Show more',
    lostShort: 'L',
    tabOverview: 'Overview',
    tabSeason: 'Season',
    tabHistory: 'Rating History',
    tabMatches: 'Matches',
    tabH2H: 'Head-to-Head',
    cardRatingHistory: 'Rating History',
    cardStats: 'Stats',
    statTotalEvents: 'Total Events',
    statTotalMatches: 'Total Matches',
    statWinRate: 'Win Rate',
    statOpponentsFaced: 'Opponents Faced',
    statHighestRating: 'Highest Rating',
    statLowestRating: 'Lowest Rating',
    cardRecentEvents: 'Recent Events',

    // Season tab
    seasonTitle: 'Season Statistics',
    seasonSelect: 'Select Season',
    seasonRecord: 'Record',
    seasonSets: 'Sets',
    seasonRatingChange: 'Rating change',
    seasonMatchPoints: 'Match points',
    seasonCompetitions: 'Competitions',
    seasonPrevious: (v) => `Last season: ${v}`,
    seasonNoMatches: 'No matches in this season',
    seasonVsStronger: 'vs. Stronger',
    seasonVsWeaker: 'vs. Weaker',
    seasonStrengthNote: 'Stronger and weaker: by both players\u2019 ratings at the time of the match.',

    // Event page
    back: '← Back',
    loadingEvent: 'Loading event details…',
    statInitial: 'Initial',
    statChange: 'Change',
    statFinal: 'Final',
    statRecord: 'Record',
    matches: 'Matches',
    matchesPlayed: (n) => `${n} played`,
    colResult: 'Result',
    colOpponent: 'Opponent',
    colOppRating: 'Opp. Rating',
    colPtChange: 'Pt Change',
    colScore: 'Score',
    noMatchData: 'No match data available for this player.',
    eventAllPlayers: 'All participants',
    eventPlayerCount: (n) => `${n} participant${n !== 1 ? 's' : ''}`,
    eventFilter: 'Filter by name…',
    eventSortGain: 'Biggest gain',
    eventSortLoss: 'Biggest loss',
    eventNoPlayers: 'No participants found',

    // History table
    noRatingHistory: 'No rating history available',
    colDate: 'Date',
    colEvent: 'Event',

    // Match table
    record: 'Record:',
    filterByOpponent: 'Filter by opponent…',
    filterAll: 'All',
    filterWins: 'Wins only',
    filterLosses: 'Losses only',
    noMatchesFound: 'No matches found',
    matchCount: (n) => `${n} match${n !== 1 ? 'es' : ''}`,
    colRatingHeader: 'Rating',

    // Head-to-head
    h2hTitle: 'Head-to-Head Records',
    noH2HData: 'No head-to-head data available',
    colMatches: 'Matches',
    colWins: 'Wins',
    colLosses: 'Losses',
    colWinPct: 'Win %',

    // Comparison page
    compareHeading: 'Player comparison',
    commonOpponents: 'Common opponents',
    noCommonOpponents: 'These two have not met any of the same opponents.',
    compareTitle: 'Head-to-head vs.',
    searchOpponent: 'Search any player to compare against…',
    h2hHint: 'Click an opponent to see every match against them and compare with other players.',
    addPlayerToCompare: 'Add a player to the comparison',
    noMatchesVsOpponent: 'No matches against this opponent',
    removePlayer: 'Remove',
    removePlayerNamed: (n) => `Remove ${n} from the comparison`,
    basePlayer: 'Base',
    colSets: 'Sets',
    errNetwork: 'Network error — check your connection',
    errNotFound: 'Not found',
    errUpstream: 'Ratings Central is currently unavailable',
    errGeneric: 'Something went wrong',
    compareInvalid: 'This comparison link is missing a player.',

    // Rankings page
    navRankings: 'Rankings',
    rankingsTitle: 'Rankings',
    rankingsCountry: 'Country',
    rankingsGender: 'Gender',
    rankingsActivity: 'Played within',
    rankingsMonths: (n) => `${n} months`,
    rankingsFindName: 'Find in this ranking…',
    rankingsEmpty: 'No players match these filters.',
    rankingsNote: 'Only players with an uncertainty of ±100 or less are ranked. Updated several times a day.',

    // Chart
    chartRating: 'Rating',
    chartUpperBand: 'Rating ±1 SD (upper)',
    chartLowerBand: 'Rating ±1 SD (lower)',
    chartTooltipRating: (r, c) => `Rating: ${r} (change: ${c})`,
    noHistoryData: 'No history data available',
  },
  de: {
    // App shell
    appName: 'RC Explorer',
    tagline: 'Ratings Central Spielersuche',
    dataFrom: 'Daten von',
    ratingscentral: 'Ratings Central',

    // Search page
    findAPlayer: 'Spieler suchen',
    searchSubtitle: 'Durchsuche die Ratings-Central-Datenbank mit über 128.000 Spielern',
    enterPlayerName: 'Spielername eingeben',
    enterNameOrId: 'Name oder Spieler-ID eingeben',
    openSearch: 'Spieler suchen',
    search: 'Suchen',
    searching: 'Suche läuft…',
    searchMinChars: 'Gib mindestens 2 Zeichen ein, um zu suchen',
    noPlayersFound: (q) => `Keine Spieler gefunden für „${q}“`,
    playersFound: (n) => `${n} Spieler gefunden`,
    colRating: 'Wertung',
    colName: 'Name',
    colId: 'ID',
    colLastPlayed: 'Zuletzt gespielt',
    exactMatches: 'Exakte Treffer',
    similarNames: 'Ähnliche Namen',
    sortBy: 'Sortieren nach',
    sortRelevance: 'Relevanz',
    sortRating: 'Wertung',
    sortRecent: 'Zuletzt aktiv',
    activeOnly: 'Nur Aktive',
    playersShownOf: (n, all) => `${n} aktive von ${all} gefundenen Spielern`,
    noActivePlayers: 'Keiner der gefundenen Spieler hat in den letzten 24 Monaten gespielt.',
    showInactive: 'Inaktive anzeigen',
    ratingDeviationHint: (d) => `±${d} ist die Unsicherheit der Wertung: wenige oder alte Spiele bedeuten eine größere Spanne`,
    lastPlayedLabel: 'Zuletzt gespielt',

    // Player page
    backToSearch: '← Zurück zur Suche',
    loadingPlayer: 'Spielerdaten werden geladen…',
    uncertainty: (d) => `±${d} Unsicherheit`,
    lastActive: (d) => `Zuletzt aktiv ${d}`,
    sexMale: 'Herren',
    sexFemale: 'Damen',
    kpiCurrent: 'Aktuelle Wertung',
    kpiPeak: 'Höchstwert',
    kpiLowest: (n) => `Tiefstwert ${n}`,
    kpiProvisional: 'vorläufig',
    kpiWinRate: 'Siegquote',
    kpiRecord: (w, l) => `${w} S · ${l} N`,
    kpiMatches: 'Spiele',
    kpiOpponents: (n) => `gegen ${n} Gegner`,
    kpiEvents: 'Turniere',
    kpiSince: (y) => `seit ${y}`,
    kpiForm: 'Form (letzte 5 Turniere)',
    kpiFormSub: (up, down) => `${up} ↑ · ${down} ↓`,
    recentMatches: 'Letzte Spiele',
    allMatches: (n) => `Alle ${n} →`,
    recentlyViewed: 'Zuletzt angesehen',
    clearRecent: 'Leeren',
    range1y: '1J',
    range5y: '5J',
    rangeAll: 'Alle',
    chartRange: 'Zeitraum',
    chartLegend: 'Linie = Wertung · Fläche = ± Unsicherheit',
    chartPeak: (r) => `Höchstwert ${r}`,
    chartEarlyNote: (d) => `Höchst- und Tiefstwert berücksichtigen nur Wertungen mit höchstens ±${d} Unsicherheit. Wo sie größer ist, ist die Linie gestrichelt.`,
    chartProvisionalOnly: (d) => `Alle bisherigen Wertungen sind vorläufig: Ihre Unsicherheit liegt über ±${d}.`,
    chartShowEarly: 'Anfangsphase ganz zeigen',
    chartHideEarly: 'Auf gesicherte Wertungen zoomen',
    setsLabel: 'Satzergebnisse',
    wonShort: 'S',
    showMore: 'Mehr anzeigen',
    lostShort: 'N',
    tabOverview: 'Übersicht',
    tabSeason: 'Saison',
    tabHistory: 'Wertungsverlauf',
    tabMatches: 'Spiele',
    tabH2H: 'Direkte Duelle',
    cardRatingHistory: 'Wertungsverlauf',
    cardStats: 'Statistik',
    statTotalEvents: 'Turniere gesamt',
    statTotalMatches: 'Spiele gesamt',
    statWinRate: 'Siegquote',
    statOpponentsFaced: 'Gegner',
    statHighestRating: 'Höchste Wertung',
    statLowestRating: 'Niedrigste Wertung',
    cardRecentEvents: 'Letzte Turniere',

    // Season tab
    seasonTitle: 'Saison-Statistik',
    seasonSelect: 'Saison wählen',
    seasonRecord: 'Bilanz',
    seasonSets: 'Sätze',
    seasonRatingChange: 'Wertungsänderung',
    seasonMatchPoints: 'Spielpunkte',
    seasonCompetitions: 'Bewerbe',
    seasonPrevious: (v) => `Vorsaison: ${v}`,
    seasonNoMatches: 'Keine Spiele in dieser Saison',
    seasonVsStronger: 'gg. Stärkere',
    seasonVsWeaker: 'gg. Schwächere',
    seasonStrengthNote: 'Stärkere und Schwächere: nach den Wertungen beider Spieler zum Zeitpunkt des Spiels.',

    // Event page
    back: '← Zurück',
    loadingEvent: 'Turnierdaten werden geladen…',
    statInitial: 'Startwertung',
    statChange: 'Änderung',
    statFinal: 'Endwertung',
    statRecord: 'Bilanz',
    matches: 'Spiele',
    matchesPlayed: (n) => `${n} gespielt`,
    colResult: 'Ergebnis',
    colOpponent: 'Gegner',
    colOppRating: 'Gegnerwertung',
    colPtChange: 'Punktänderung',
    colScore: 'Spielstand',
    noMatchData: 'Keine Spieldaten für diesen Spieler verfügbar.',
    eventAllPlayers: 'Alle Teilnehmer',
    eventPlayerCount: (n) => `${n} Teilnehmer`,
    eventFilter: 'Nach Name filtern…',
    eventSortGain: 'Größter Gewinn',
    eventSortLoss: 'Größter Verlust',
    eventNoPlayers: 'Keine Teilnehmer gefunden',

    // History table
    noRatingHistory: 'Kein Wertungsverlauf verfügbar',
    colDate: 'Datum',
    colEvent: 'Turnier',

    // Match table
    record: 'Bilanz:',
    filterByOpponent: 'Nach Gegner filtern…',
    filterAll: 'Alle',
    filterWins: 'Nur Siege',
    filterLosses: 'Nur Niederlagen',
    noMatchesFound: 'Keine Spiele gefunden',
    matchCount: (n) => `${n} Spiel${n !== 1 ? 'e' : ''}`,
    colRatingHeader: 'Wertung',

    // Head-to-head
    h2hTitle: 'Direkte Duelle',
    noH2HData: 'Keine Duell-Daten verfügbar',
    colMatches: 'Spiele',
    colWins: 'Siege',
    colLosses: 'Niederl.',
    colWinPct: 'Siegquote',

    // Comparison page
    compareHeading: 'Spielervergleich',
    commonOpponents: 'Gemeinsame Gegner',
    noCommonOpponents: 'Die beiden haben keine gemeinsamen Gegner.',
    compareTitle: 'Direkte Duelle gegen',
    searchOpponent: 'Beliebigen Spieler zum Vergleich suchen…',
    h2hHint: 'Klicke auf einen Gegner, um alle Spiele gegen ihn zu sehen und mit anderen Spielern zu vergleichen.',
    addPlayerToCompare: 'Spieler zum Vergleich hinzufügen',
    noMatchesVsOpponent: 'Keine Spiele gegen diesen Gegner',
    removePlayer: 'Entfernen',
    removePlayerNamed: (n) => `${n} aus dem Vergleich entfernen`,
    basePlayer: 'Basis',
    colSets: 'Sätze',
    errNetwork: 'Netzwerkfehler — bitte Verbindung prüfen',
    errNotFound: 'Nicht gefunden',
    errUpstream: 'Ratings Central ist derzeit nicht erreichbar',
    errGeneric: 'Etwas ist schiefgelaufen',
    compareInvalid: 'In diesem Vergleichslink fehlt ein Spieler.',

    // Rankings page
    navRankings: 'Rangliste',
    rankingsTitle: 'Rangliste',
    rankingsCountry: 'Land',
    rankingsGender: 'Geschlecht',
    rankingsActivity: 'Gespielt in den letzten',
    rankingsMonths: (n) => `${n} Monaten`,
    rankingsFindName: 'In dieser Rangliste suchen…',
    rankingsEmpty: 'Keine Spieler für diese Filter.',
    rankingsNote: 'Gereiht werden nur Spieler mit höchstens ±100 Unsicherheit. Mehrmals täglich aktualisiert.',

    // Chart
    chartRating: 'Wertung',
    chartUpperBand: 'Wertung ±1 SD (oben)',
    chartLowerBand: 'Wertung ±1 SD (unten)',
    chartTooltipRating: (r, c) => `Wertung: ${r} (Änderung: ${c})`,
    noHistoryData: 'Keine Verlaufsdaten verfügbar',
  },
};

export const t = derived(lang, $lang => translations[$lang]);

/** Translate an error thrown by src/lib/api.js into the given translation table. */
export function errorText(tr, e) {
  switch (e?.code) {
    case 'network': return tr.errNetwork;
    case 'notFound': return tr.errNotFound;
    case 'upstream': return tr.errUpstream;
    default: return tr.errGeneric;
  }
}

// Keep <html lang> in step with the UI language (screen readers, translation prompts).
lang.subscribe(l => {
  if (typeof document !== 'undefined') document.documentElement.lang = l;
});

const APP_TITLE = 'RC Explorer';

/**
 * Sets the browser title to "<name> – RC Explorer" (or just the app name when
 * there is no name yet). Returns a cleanup that restores the app name, for use
 * as the return value of an $effect.
 */
export function setPageTitle(name) {
  if (typeof document === 'undefined') return;
  document.title = name ? `${name} – ${APP_TITLE}` : APP_TITLE;
  return () => { document.title = APP_TITLE; };
}
