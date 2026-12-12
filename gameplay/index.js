// Gameplay. Read-only, picks / stars / round from shared state

import { updateChat } from "../_shared/core/chat.js"
import { loadBeatmaps, loadTeams, setActiveRound } from "../_shared/core/data.js"
import { getTeamNames, renderStars, setRoundName, updateTeams } from "../_shared/core/header.js"
import { renderNowPlaying, resolveNowPlaying } from "../_shared/core/nowplaying.js"
import { getRoundConfig } from "../_shared/core/rounds.js"
import { calculateTeamResult } from "../_shared/core/scores.js"
import { createDefaultState, findPicker, nowPlayingSlot, onStateChange } from "../_shared/core/state.js"
import { createTosuWsSocket } from "../_shared/core/websocket.js"
// Score bar curve from 5EC27 / 5USC26; full bar at max difference per wincon
const SCORE_BAR_MAX_WIDTH = 960
const SCORE_BAR_MAX_DIFFERENCE = { score: 1_000_000, accuracy: 7.5, misses: 20 }
const SCORE_BAR_EXPONENT = 0.75

let state = createDefaultState()
let round = { firstTo: 0 }

/* ============================================================
   Shared state: round + stars
   ============================================================ */
async function init() {
    await loadBeatmaps()
    loadTeams()   // name autocomplete only

    onStateChange(newState => {
        state = newState
        const roundName = setActiveRound(state.round)
        round = getRoundConfig(roundName)
        setRoundName(roundName)
        renderStars(state.stars, round.firstTo, state.starsVisible)
    })

    const socket = createTosuWsSocket()
    socket.onmessage = event => onTosuMessage(JSON.parse(event.data))
}

/* ============================================================
   Scores
   ============================================================ */
const countUpOptions = { useEasing: true, useGrouping: true, separator: ",", decimal: "." }
// Recreated on return to a score map (stale value after reset())
const createAnimations = () => ({
    left: new CountUp("score-left", 0, 0, 0, 0.3, countUpOptions),
    right: new CountUp("score-right", 0, 0, 0, 0.3, countUpOptions),
    diff: new CountUp("score-diff", 0, 0, 0, 0.3, countUpOptions),
})
let animations = createAnimations()
// Only update on change, restarting every message stalls it
let targets = {}
function countTo(key, value) {
    if (targets[key] === value) return
    targets[key] = value
    animations[key].update(value)
}

// Acc / miss maps: plain text, no count-up
const formatAccuracy = value => `${value.toFixed(2)}%`
const formatMisses = value => `${value} ${value === 1 ? "miss" : "misses"}`
let renderedWincon = "score"

function renderScores(result) {
    const { wincon, left, right, leader: lead, difference } = result

    if (wincon === "score") {
        if (renderedWincon !== "score") {
            animations = createAnimations()
            targets = {}
        }
        countTo("left", left)
        countTo("right", right)
        countTo("diff", difference)
    } else {
        // Stop count-ups overwriting the text
        if (renderedWincon === "score") Object.values(animations).forEach(animation => animation.reset())
        const format = wincon === "accuracy" ? formatAccuracy : formatMisses
        $("#score-left").text(format(left))
        $("#score-right").text(format(right))
        $("#score-diff").text(format(difference))
    }
    renderedWincon = wincon

    const percent = Math.min(difference / SCORE_BAR_MAX_DIFFERENCE[wincon], 1)
    const width = Math.pow(percent, SCORE_BAR_EXPONENT) * SCORE_BAR_MAX_WIDTH

    $("#score-bar-left").css("width", `${lead === "left" ? width : 0}px`)
    $("#score-bar-right").css("width", `${lead === "right" ? width : 0}px`)
    $("#score-left").toggleClass("score-lead", lead === "left")
    $("#score-right").toggleClass("score-lead", lead === "right")
    $("#score-diff-container")
        .toggleClass("lead-left", lead === "left")
        .toggleClass("lead-right", lead === "right")
        .toggleClass("tied", !lead)
}

/* ============================================================
   tosu
   ============================================================ */
let chatLen
let scoreVisible

function onTosuMessage(data) {
    const tourney = data.tourney ?? {}
    updateTeams(tourney.team)

    const np = resolveNowPlaying(data)
    const pickerSide = findPicker(state, np.id)
    np.slot = nowPlayingSlot(state, round.firstTo, np, pickerSide)
    renderNowPlaying($("#now-playing"), np, pickerSide ? getTeamNames()[pickerSide] : "")

    // Scores or chat (5USC26)
    if (scoreVisible !== tourney.scoreVisible) {
        scoreVisible = !!tourney.scoreVisible
        $("#scores").css("opacity", scoreVisible ? 1 : 0)
        $("#chat").toggleClass("chat-hidden", scoreVisible)
    }

    if (tourney.ipcState === 1) {
        // Idle: reset (4wc)
        renderScores(calculateTeamResult([], np.poolMap))
    } else if (scoreVisible) {
        renderScores(calculateTeamResult(tourney.clients, np.poolMap))
    }

    chatLen = updateChat(chatLen, tourney.chat, $("#chat-messages"))
}

// Debug: window.__5dnad2.onTosuMessage(mockData)
window.__5dnad2 = { onTosuMessage }

init()
