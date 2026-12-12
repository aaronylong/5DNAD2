// Shared match state: one JSON object in localStorage, mappool writes, others read.
// localStorage like 4wc / Catfe (5EC27 / 5USC26 use polled cookies). storage event + polling fallback

const STORAGE_KEY = "5dnad2:match"
const POLL_MS = 300

/**
 * @typedef {object} MatchState
 * @property {string} round
 * @property {{left: number, right: number}} stars
 * @property {boolean} starsVisible
 * @property {{left: (number|null)[], right: (number|null)[]}} bans   beatmap IDs per slot
 * @property {{left: (number|null)[], right: (number|null)[]}} picks  beatmap IDs per slot
 * @property {Object<string, "left"|"right">} winners  beatmap ID -> side
 * @property {Object<string, number>} margins  beatmap ID -> winning difference (wincon units)
 * @property {"left"|"right"|"none"} nextPicker
 */

/** @returns {MatchState} */
export function createDefaultState(round = "") {
    return {
        round,
        stars: { left: 0, right: 0 },
        starsVisible: true,
        bans: { left: [], right: [] },
        picks: { left: [], right: [] },
        winners: {},
        margins: {},
        nextPicker: "none",
    }
}

/** @returns {MatchState|null} */
export function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (!raw) return null
        return { ...createDefaultState(), ...JSON.parse(raw) }
    } catch {
        return null
    }
}

export function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

/** callback(state) on every change, plus once now */
export function onStateChange(callback) {
    let last
    const check = () => {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (raw === last) return
        last = raw
        callback(loadState() ?? createDefaultState())
    }
    window.addEventListener("storage", event => { if (event.key === STORAGE_KEY) check() })
    setInterval(check, POLL_MS)
    check()
}

/** "left" / "right" / null */
export function findPicker(state, beatmapId) {
    const id = Number(beatmapId)
    if (state.picks.left.some(pick => Number(pick) === id)) return "left"
    if (state.picks.right.some(pick => Number(pick) === id)) return "right"
    return null
}

/** Both one star off (4-4 / 5-5 / 6-6). No TB slot, next pool map gets "(TB)" */
export function isTiebreakerState(state, firstTo) {
    return firstTo >= 2 && state.stars.left === firstTo - 1 && state.stars.right === firstTo - 1
}

/** "<SLOT> (TB)" for an unpicked pool map at TB, else plain slot */
export function nowPlayingSlot(state, firstTo, np, pickerSide) {
    if (np.poolMap && !pickerSide && isTiebreakerState(state, firstTo)) return `${np.slot} (TB)`
    return np.slot
}

/** Picked or banned by anyone */
export function isUsed(state, beatmapId) {
    const id = Number(beatmapId)
    return [...state.picks.left, ...state.picks.right, ...state.bans.left, ...state.bans.right]
        .some(used => Number(used) === id)
}

/** Pad / trim pick + ban arrays to the round */
export function fitSlots(state, round) {
    const fit = (array, length) => Array.from({ length }, (_, i) => array[i] ?? null)
    for (const side of ["left", "right"]) {
        state.picks[side] = fit(state.picks[side], round.picksPerTeam)
        state.bans[side] = fit(state.bans[side], round.bans)
    }
    return state
}
