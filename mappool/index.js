// Mappool + control panel.
// Panel layout / clicks from 5EC27 & 5USC26 (LC/RC pick, Ctrl ban, next picker, autopick, scenes); Alt clears.
// Everything edits one shared state (state.js), DOM re-rendered from it

import { updateChat } from "../_shared/core/chat.js"
import { findBeatmap, getBeatmaps, getRoundNames, loadBeatmaps, loadTeams, setActiveRound, slotName } from "../_shared/core/data.js"
import { getTeamNames, renderStars, setRoundName, updateTeams } from "../_shared/core/header.js"
import { renderNowPlaying, resolveNowPlaying } from "../_shared/core/nowplaying.js"
import { buildSceneButtons, cancelSceneTransition, queueSceneTransition, scheduleSceneTransition, SCENES } from "../_shared/core/obs.js"
import { getRoundConfig } from "../_shared/core/rounds.js"
import { calculateTeamResult, formatResult, getWinCondition } from "../_shared/core/scores.js"
import { createDefaultState, findPicker, fitSlots, isTiebreakerState, isUsed, loadState, nowPlayingSlot, saveState } from "../_shared/core/state.js"
import { createTosuWsSocket } from "../_shared/core/websocket.js"

const SIDES = ["left", "right"]
// Auto advance delays (5EC27 PICK_TO_TRANSITION_DELAY_MS)
const PICK_TO_GAMEPLAY_DELAY_MS = 30_000
const QUEUED_PICK_TO_GAMEPLAY_DELAY_MS = 15_000   // pick / TB during results: Mappool shown this long
const RESULTS_TO_NEXT_SCENE_DELAY_MS = 30_000   // -> Mappool, or Winner if match over

/** @type {import("../_shared/core/state.js").MatchState} */
let state
let round

// Panel-only, not shared
let autopick = false     // auto on when next picker goes NONE -> side
let autoAdvance = true

const $autoAdvanceLabel = $("#auto-advance-label")

/* ============================================================
   Init
   ============================================================ */
async function init() {
    await loadBeatmaps()
    loadTeams()

    // Saved match if its round still exists, else first round
    const roundNames = getRoundNames()
    const saved = loadState()
    state = saved && roundNames.includes(saved.round) ? saved : createDefaultState(roundNames[0] ?? "")
    setActiveRound(state.round)
    dropUnknownMaps()

    $("#switch-pool").toggleClass("hidden", roundNames.length < 2)
    buildMapButtons()
    bindControls()
    buildSceneButtons($("#scene-buttons"))
    applyRound()

    const socket = createTosuWsSocket()
    socket.onmessage = event => onTosuMessage(JSON.parse(event.data))
}

/** Blank out picks / bans no longer in the pool */
function dropUnknownMaps() {
    for (const list of ["picks", "bans"]) {
        for (const side of SIDES) {
            state[list][side] = state[list][side].map(id => (id !== null && findBeatmap(id)) ? id : null)
        }
    }
}

/** Rebuild slots for the round, save + render */
function applyRound() {
    round = getRoundConfig(state.round)
    fitSlots(state, round)
    state.stars.left = Math.min(state.stars.left, round.firstTo)
    state.stars.right = Math.min(state.stars.right, round.firstTo)

    setRoundName(state.round)
    $("#round-current").text(state.round)
    // Unknown round: no format line
    $("#round-info").text(round.known ? `Bo${round.bestOf} · ${round.picksPerTeam} picks · ${round.bans} ban${round.bans > 1 ? "s" : ""}` : "")

    for (const side of SIDES) {
        $(`#bans-${side}`).empty().append(Array.from({ length: round.bans }, () => createSlot("ban")))
        $(`#picks-${side}`).empty().append(Array.from({ length: round.picksPerTeam }, () => createSlot("pick")))
    }
    commit()
}

/** "pick" / "ban" */
function createSlot(type) {
    const $slot = $("<div>", { class: `slot ${type}-slot` }).append(
        $("<div>", { class: "slot-image" }),
        $("<div>", { class: "slot-label" })
    )
    if (type === "ban") $slot.append($("<img>", { class: "slot-x", src: "../_shared/assets/star-filled.png" }))
    // "Won by …" / "Lost by …" tag once played
    if (type === "pick") $slot.append($("<div>", { class: "slot-result hidden" }).append(
        $("<span>", { class: "slot-result-text" }),
        $("<span>", { class: "slot-result-icon" })
    ))
    return $slot
}

/* ============================================================
   State -> DOM
   ============================================================ */
function commit() {
    saveState(state)
    render()
}

function render() {
    for (const side of SIDES) {
        renderSlots($(`#picks-${side}`), state.picks[side])
        renderSlots($(`#bans-${side}`), state.bans[side])
        renderPickResults(side)
    }

    renderStars(state.stars, round.firstTo, state.starsVisible)

    // Panel map buttons: red / blue, picks filled, bans struck through
    $(".map-button").each(function () {
        const id = Number(this.dataset.id)
        const has = (list, side) => state[list][side].includes(id)
        $(this)
            .toggleClass("picked-left", has("picks", "left"))
            .toggleClass("picked-right", has("picks", "right"))
            .toggleClass("banned-left", has("bans", "left"))
            .toggleClass("banned-right", has("bans", "right"))
    })
    $("#next-picker").text(state.nextPicker.toUpperCase())
    setToggle($("#toggle-stars"), state.starsVisible, "STARS")
}

function renderSlots($container, ids) {
    $container.children().each(function (i) {
        const $slot = $(this)
        const map = findBeatmap(ids[i])
        const id = map ? String(map.beatmap_id) : ""
        if ($slot.attr("data-id") === id) return

        $slot.attr("data-id", id).toggleClass("filled", !!map)
        $slot.find(".slot-label").text(slotName(map))
        $slot.find(".slot-image").css("background-image", map ? `url("https://assets.ppy.sh/beatmaps/${map.beatmapset_id}/covers/cover.jpg")` : "none")
    })
}

/** Won / lost tag on played picks (needs a recorded result, see onIpcState) */
function renderPickResults(side) {
    $(`#picks-${side}`).children().each(function (i) {
        const id = state.picks[side][i]
        // margins are only set together with winners
        const margin = state.margins[id]
        const played = margin !== undefined
        const won = state.winners[id] === side
        const $tag = $(this).find(".slot-result")
            .toggleClass("hidden", !played)
            .toggleClass("slot-result-lost", played && !won)
        if (played) $tag.find(".slot-result-text").text(`${won ? "Won" : "Lost"} by ${formatResult(margin, getWinCondition(findBeatmap(id)))}`)
    })
}

function setToggle($button, isOn, label) {
    $button.text(`${label}: ${isOn ? "ON" : "OFF"}`).toggleClass("toggle-active", isOn).toggleClass("toggle-inactive", !isOn)
}

/* ============================================================
   Picks / bans
   ============================================================ */

/** First free slot on that side; false if not placed */
function placeMap(beatmapId, side, action) {
    const map = findBeatmap(beatmapId)
    if (!map || isUsed(state, beatmapId)) return false

    const list = action === "ban" ? state.bans[side] : state.picks[side]
    const index = list.indexOf(null)
    if (index === -1) return false

    list[index] = Number(beatmapId)
    commit()

    if (action === "pick" && autoAdvance) queueSceneTransition(SCENES.gameplay, PICK_TO_GAMEPLAY_DELAY_MS, $autoAdvanceLabel, QUEUED_PICK_TO_GAMEPLAY_DELAY_MS)
    return true
}

/** TB is never placed as a pick, so loading it counts as the pick for auto advance */
function tryTiebreakerTransition(np) {
    if (!autoAdvance || !np.poolMap || isUsed(state, np.id)) return
    if (!isTiebreakerState(state, round.firstTo)) return
    queueSceneTransition(SCENES.gameplay, PICK_TO_GAMEPLAY_DELAY_MS, $autoAdvanceLabel, QUEUED_PICK_TO_GAMEPLAY_DELAY_MS)
}

/** Slot left empty (null), others don't shift */
function clearMap(beatmapId) {
    const id = Number(beatmapId)
    for (const list of ["picks", "bans"]) {
        for (const side of SIDES) {
            state[list][side] = state[list][side].map(used => Number(used) === id ? null : used)
        }
    }
    delete state.winners[id]
    delete state.margins[id]
    commit()
}

/** 5EC27 / 5USC26 mouse conventions */
function onMapButton(event) {
    const id = Number(this.dataset.id)
    if (event.altKey) {
        event.preventDefault()
        clearMap(id)
        return
    }

    const side = event.button === 0 ? "left" : event.button === 2 ? "right" : null
    if (!side) return
    placeMap(id, side, event.ctrlKey ? "ban" : "pick")
}

/* ============================================================
   Stars
   ============================================================ */
function changeStars(side, delta) {
    state.stars[side] = Math.max(0, Math.min(round.firstTo, state.stars[side] + delta))
    commit()
}

/* ============================================================
   tosu
   ============================================================ */
let chatLen
let currentMapId
let ipcState
let lastResult = { leader: null }

function onTosuMessage(data) {
    updateTeams(data.tourney?.team)

    chatLen = updateChat(chatLen, data.tourney?.chat, $("#chat-messages"))

    const np = resolveNowPlaying(data)
    if (np.id !== currentMapId) {
        // Not on the first message (no switch on reload)
        const isMapChange = currentMapId !== undefined
        currentMapId = np.id
        tryAutopick(np)
        if (isMapChange) tryTiebreakerTransition(np)
    }
    const pickerSide = findPicker(state, np.id)
    np.slot = nowPlayingSlot(state, round.firstTo, np, pickerSide)
    renderNowPlaying($("#now-playing"), np, pickerSide ? getTeamNames()[pickerSide] : "")

    // Only for the results star
    const result = calculateTeamResult(data.tourney?.clients, np.poolMap)
    if (data.tourney?.ipcState === 3 || data.tourney?.ipcState === 4) lastResult = result

    onIpcState(data.tourney?.ipcState, np)
}

/** Autopick (5EC27 / 5USC26): unused pool map loaded -> pick for next picker, flip */
function tryAutopick(np) {
    if (!autopick || state.nextPicker === "none" || !np.poolMap) return
    // TB is nobody's pick
    if (isTiebreakerState(state, round.firstTo)) return
    if (placeMap(np.id, state.nextPicker, "pick")) {
        state.nextPicker = state.nextPicker === "left" ? "right" : "left"
        commit()
    }
}

/**
 * From 5EC27 setWinner.
 * Results (4): star to the leader (stars on, pool map), then Mappool / Winner after a delay.
 * Playing (2 / 3): Gameplay now. First state after load is ignored (no double star on reload)
 */
function onIpcState(newState, np) {
    if (newState === undefined || newState === ipcState) return
    const isFirstMessage = ipcState === undefined
    ipcState = newState
    if (isFirstMessage) return

    if (ipcState === 4) {
        const winner = lastResult.leader
        if (winner && np.poolMap && state.starsVisible) {
            state.winners[np.id] = winner
            state.margins[np.id] = lastResult.difference
            changeStars(winner, 1)
        }

        // Unknown round: never over
        const matchOver = round.known && (state.stars.left >= round.firstTo || state.stars.right >= round.firstTo)
        if (autoAdvance) scheduleSceneTransition(matchOver ? SCENES.winner : SCENES.mappool, RESULTS_TO_NEXT_SCENE_DELAY_MS, $autoAdvanceLabel)
    } else if ((ipcState === 2 || ipcState === 3) && autoAdvance) {
        scheduleSceneTransition(SCENES.gameplay, 0, $autoAdvanceLabel)
    }
}

/* ============================================================
   Control panel
   ============================================================ */
/** Any picks / bans / stars / winners yet */
function matchHasProgress() {
    return SIDES.some(side =>
        state.picks[side].some(id => id !== null) ||
        state.bans[side].some(id => id !== null) ||
        state.stars[side] > 0
    ) || Object.keys(state.winners ?? {}).length > 0
}

/** Next round in the file (wraps), 2+ rounds only. Fresh match; double click if in progress */
let switchArmedUntil = 0
function onSwitchPool() {
    const roundNames = getRoundNames()
    if (roundNames.length < 2) return
    const $button = $("#switch-pool")

    if (matchHasProgress() && Date.now() > switchArmedUntil) {
        switchArmedUntil = Date.now() + 3000
        $button.text("CLICK AGAIN TO SWITCH")
        setTimeout(() => $button.text("SWITCH POOL"), 3000)
        return
    }
    switchArmedUntil = 0
    $button.text("SWITCH POOL")
    const next = roundNames[(roundNames.indexOf(state.round) + 1) % roundNames.length]
    startMatch(next)
}

/** Fresh match on a round */
function startMatch(roundName) {
    state = createDefaultState(roundName)
    setActiveRound(roundName)
    buildMapButtons()
    applyRound()
}

function buildMapButtons() {
    const $container = $("#map-buttons").empty()
    for (const map of getBeatmaps()) {
        $("<button>", { class: "map-button", text: slotName(map), "data-id": map.beatmap_id })
            .on("mousedown", onMapButton)
            .on("contextmenu", event => event.preventDefault())
            .appendTo($container)
    }
}

let resetArmedUntil = 0
function onResetMatch() {
    const $button = $("#reset-match")
    if (Date.now() > resetArmedUntil) {
        resetArmedUntil = Date.now() + 3000
        $button.text("CLICK AGAIN TO RESET")
        setTimeout(() => $button.text("RESET MATCH"), 3000)
        return
    }
    resetArmedUntil = 0
    $button.text("RESET MATCH")
    startMatch(state.round)
}

function setNextPicker(side) {
    // NONE -> side turns autopick on
    if (state.nextPicker === "none" && side !== "none") setAutopick(true)
    state.nextPicker = side
    commit()
}

function setAutopick(isOn) {
    autopick = isOn
    setToggle($("#toggle-autopick"), autopick, "AUTOPICK")
}

function bindControls() {
    $("#switch-pool").on("click", onSwitchPool)
    $("#reset-match").on("click", onResetMatch)

    $("#star-left-plus").on("click", () => changeStars("left", 1))
    $("#star-left-minus").on("click", () => changeStars("left", -1))
    $("#star-right-plus").on("click", () => changeStars("right", 1))
    $("#star-right-minus").on("click", () => changeStars("right", -1))
    $("#toggle-stars").on("click", () => { state.starsVisible = !state.starsVisible; commit() })

    $("#next-picker-left").on("click", () => setNextPicker("left"))
    $("#next-picker-right").on("click", () => setNextPicker("right"))
    $("#next-picker-none").on("click", () => setNextPicker("none"))
    $("#toggle-autopick").on("click", () => setAutopick(!autopick))

    $("#toggle-auto-advance").on("click", function () {
        autoAdvance = !autoAdvance
        setToggle($(this), autoAdvance, "AUTO ADVANCE")
        if (!autoAdvance) cancelSceneTransition($autoAdvanceLabel)
    })
}

// Debug: window.__5dnad2.onTosuMessage(mockData)
window.__5dnad2 = { onTosuMessage, getState: () => state }

init()
