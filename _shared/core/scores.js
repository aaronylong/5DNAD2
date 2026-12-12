// Team totals by win condition.
// Multipliers per player: EZFL x2.5, FL x1.4, EZ = map's EZMultiplier (else x1; per-map like 5USC26)
// wincon (beatmaps-base.json): "accuracy" (team avg, higher), "misses" (total, lower), else score (total, higher)

import { hasMod } from "./utils.js"

const FL_MULTIPLIER = 1.4
const EZFL_MULTIPLIER = 2.5

export function getWinCondition(poolMap) {
    const value = String(poolMap?.wincon ?? "").toLowerCase().replace(/[^a-z]/g, "")
    if (value === "accuracy" || value === "acc") return "accuracy"
    if (value === "misses" || value === "miss" || value === "misscount") return "misses"
    return "score"
}

export function getScoreMultiplier(mods, poolMap) {
    const ez = hasMod(mods, "EZ")
    const fl = hasMod(mods, "FL")
    if (ez && fl) return EZFL_MULTIPLIER
    if (fl) return FL_MULTIPLIER
    if (ez) {
        const multiplier = Number(poolMap?.EZMultiplier)
        return Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1
    }
    return 1
}

/** Score "1,234,567" / acc "1.23%" / misses "3 misses" */
export function formatResult(value, wincon) {
    if (wincon === "accuracy") return `${value.toFixed(2)}%`
    if (wincon === "misses") return `${value} ${value === 1 ? "miss" : "misses"}`
    return Math.round(value).toLocaleString("en-US")
}

/** From 5EC27 calculateTeamScores */
export function calculateTeamResult(clients, poolMap) {
    const wincon = getWinCondition(poolMap)
    const sums = { left: 0, right: 0 }
    const players = { left: 0, right: 0 }

    for (const client of clients ?? []) {
        const side = client?.team
        if (side !== "left" && side !== "right") continue
        // Skip empty slots (no name, 100% acc)
        const name = client.user?.name || client.play?.playerName || ""
        if (!name.trim()) continue
        const play = client.play ?? {}
        players[side]++

        if (wincon === "accuracy") sums[side] += Number(play.accuracy) || 0
        else if (wincon === "misses") sums[side] += Number(play.hits?.["0"]) || 0
        else sums[side] += (Number(play.score) || 0) * getScoreMultiplier(play.mods, poolMap)
    }

    const total = side => {
        if (wincon === "accuracy") return players[side] ? sums[side] / players[side] : 0
        return Math.round(sums[side])
    }
    const left = total("left")
    const right = total("right")

    const leftAhead = wincon === "misses" ? left < right : left > right
    const leader = left === right ? null : leftAhead ? "left" : "right"

    return { wincon, left, right, leader, difference: Math.abs(left - right) }
}
