// _data/*.json loading. Structure from 5EC27 data.js; cache-busting from 4wc.
// beatmaps.json = { "rounds": [ { "roundName", "beatmaps": [...] } ] }, online first (4wc-style), local fallback

$.ajaxSetup({ cache: false })

// Online beatmaps.json, "" = local only
//  https://api.npoint.io/59d9b951e02957fa7077
//  https://api.jsonbin.io/v3/b/6b0bbe8475de94618d333ece
export const BEATMAPS_URL = "https://api.npoint.io/59d9b951e02957fa7077"
const LOCAL_BEATMAPS_URL = "../_data/beatmaps.json"

let rounds = []
let activeBeatmaps = []
let teams = []
const resolvedNames = new Map()   // raw tosu name -> resolved

export async function loadBeatmaps() {
    for (const url of [BEATMAPS_URL, LOCAL_BEATMAPS_URL].filter(Boolean)) {
        try {
            // No timeout on purpose
            const json = await $.getJSON(url)
            if (!Array.isArray(json.rounds) || !json.rounds.length) throw new Error("no rounds array")
            rounds = json.rounds
            setActiveRound(rounds[0].roundName)
            return rounds
        } catch (error) {
            console.error(`Could not load beatmaps from ${url}`, error)
        }
    }
    rounds = []
    activeBeatmaps = []
    return rounds
}

export const getRoundNames = () => rounds.map(round => round.roundName)

/** Pool used by findBeatmap / getBeatmaps; unknown = first round */
export function setActiveRound(roundName) {
    const round = rounds.find(r => r.roundName === roundName) ?? rounds[0]
    activeBeatmaps = round?.beatmaps ?? []
    return round?.roundName ?? ""
}

export const getBeatmaps = () => activeBeatmaps

export function findBeatmap(beatmapId) {
    if (beatmapId === undefined || beatmapId === null || beatmapId === "") return undefined
    return activeBeatmaps.find(beatmap => Number(beatmap.beatmap_id) === Number(beatmapId))
}

/** "NM1" */
export const slotName = beatmap => beatmap ? `${beatmap.mod}${beatmap.order}` : ""

/** Rosters; optional */
export async function loadTeams() {
    try {
        teams = await $.getJSON("../_data/teams.json")
    } catch {
        console.warn("No _data/teams.json found; rosters unavailable")
        teams = []
    }
    resolvedNames.clear()
    return teams
}

const matchKey = name => String(name ?? "").trim().replace(/\s+/g, " ").toLowerCase()

export function findTeam(teamName) {
    const key = matchKey(teamName)
    return teams.find(team => matchKey(team.teamName) === key)
}

/**
 * Team name autocomplete: osu! cuts the room name, so long names lose their end
 * ("Elephant Greenscreen" -> "Elephant Green").
 * Exact match -> as is; exactly one team starting with it -> full name; else as is. Cached
 */
export function resolveTeamName(rawName) {
    const raw = String(rawName ?? "")
    if (!resolvedNames.has(raw)) resolvedNames.set(raw, autocompleteTeamName(raw))
    return resolvedNames.get(raw)
}

function autocompleteTeamName(raw) {
    if (!raw.trim() || findTeam(raw)) return raw
    const prefix = matchKey(raw.replace(/[\s)]+$/, ""))   // drop a stray ")" / spaces at the cut
    if (!prefix) return raw
    const matches = teams.filter(team => matchKey(team.teamName).startsWith(prefix))
    return matches.length === 1 ? String(matches[0].teamName) : raw
}

/** _shared/assets/teams/<Team Name>.png (5USC26 flags convention) */
export const teamImageUrl = teamName => `../_shared/assets/teams/${encodeURIComponent(teamName)}.png`
