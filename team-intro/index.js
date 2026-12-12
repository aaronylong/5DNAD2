// Team intro. Names from tosu, rosters from teams.json

import { loadTeams } from "../_shared/core/data.js"
import { getTeamNames, updateTeams } from "../_shared/core/header.js"
import { createRosterColumns, getPlayers } from "../_shared/core/roster.js"
import { createTosuWsSocket } from "../_shared/core/websocket.js"
const ROWS_PER_COLUMN = 4
let teamsLoaded = false
let renderedKey

/** On name change or teams.json load */
function renderRosters() {
    const names = getTeamNames()
    const key = `${names.left}|${names.right}|${teamsLoaded}`
    if (key === renderedKey) return
    renderedKey = key

    for (const side of ["left", "right"]) {
        const columns = createRosterColumns(getPlayers(names[side]), ROWS_PER_COLUMN)
        // Mirrored: captain column on the outer edge
        if (side === "right") columns.reverse()
        $(`#roster-${side}`).empty().append(columns)
    }
}

function onTosuMessage(data) {
    updateTeams(data.tourney?.team)
    renderRosters()
}

loadTeams().then(() => {
    teamsLoaded = true
    renderRosters()
})

const socket = createTosuWsSocket()
socket.onmessage = event => onTosuMessage(JSON.parse(event.data))

// Debug: window.__5dnad2.onTosuMessage(mockData)
window.__5dnad2 = { onTosuMessage }
