// Winner. Read-only; winner from shared state stars (5EC27 used a winnerTeam cookie)
// Team at firstTo, else star leader, tie = empty

import { loadBeatmaps, loadTeams, resolveTeamName, setActiveRound } from "../_shared/core/data.js"
import { getRoundConfig } from "../_shared/core/rounds.js"
import { createPlayer, getPlayers, setTeamImage } from "../_shared/core/roster.js"
import { createDefaultState, onStateChange } from "../_shared/core/state.js"
import { createTosuWsSocket } from "../_shared/core/websocket.js"
let state = createDefaultState()
let firstTo = 0
let teamNames = { left: "", right: "" }
let teamsLoaded = false
let renderedKey

/** @returns {"left"|"right"|null} */
function winnerSide() {
    const { left, right } = state.stars
    if (firstTo > 0 && left >= firstTo) return "left"
    if (firstTo > 0 && right >= firstTo) return "right"
    return left > right ? "left" : right > left ? "right" : null
}

function render() {
    const side = winnerSide()
    // Autocompleted, re-resolved once teams.json loads
    const name = side ? resolveTeamName(teamNames[side]) : ""
    const key = `${name}|${teamsLoaded}`
    if (key === renderedKey) return
    renderedKey = key

    $("#winner-content").toggleClass("hidden", !name)
    if (!name) return

    $("#winner-name").text(name)
    setTeamImage($("#winner-image"), name)
    $("#winner-roster").empty().append(getPlayers(name).map(createPlayer))
}

function onTosuMessage(data) {
    const team = data.tourney?.team
    if (!team) return
    teamNames = { left: team.left ?? "", right: team.right ?? "" }
    render()
}

async function init() {
    await loadBeatmaps()
    loadTeams().then(() => {
        teamsLoaded = true
        render()
    })

    onStateChange(newState => {
        state = newState
        firstTo = getRoundConfig(setActiveRound(state.round)).firstTo
        render()
    })

    const socket = createTosuWsSocket()
    socket.onmessage = event => onTosuMessage(JSON.parse(event.data))
}

// Debug: window.__5dnad2.onTosuMessage(mockData)
window.__5dnad2 = { onTosuMessage }

init()
