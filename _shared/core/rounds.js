// Best of + bans per round. Table version of the roundName switch in 5EC27 / 5USC26 mappool

const ROUNDS = [
    { name: "Swiss Non-Elim",  bestOf: 9,  bans: 1, aliases: ["swissnonelim", "swissnonelimination", "nonelim"] },
    { name: "Swiss Elim",      bestOf: 11, bans: 1, aliases: ["swisselim", "swisselimination", "elim"] },
    { name: "Swiss Final",     bestOf: 11, bans: 2, aliases: ["swissfinal", "swissfinals"] },
    { name: "Quarterfinals",   bestOf: 9,  bans: 1, aliases: ["quarterfinals", "quarterfinal", "qf"] },
    { name: "Semifinals",      bestOf: 11, bans: 1, aliases: ["semifinals", "semifinal", "sf"] },
    { name: "Finals",          bestOf: 11, bans: 2, aliases: ["finals", "final", "f"] },
    { name: "Grand Finals",    bestOf: 13, bans: 2, aliases: ["grandfinals", "grandfinal", "gf"] },
]

/** "Quarter Finals" -> "quarterfinals" */
export const normaliseRoundName = name => String(name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "")

/** Round name -> config. No default: unknown round = 0 picks / bans / stars */
export function getRoundConfig(name) {
    const key = normaliseRoundName(name)
    const round = ROUNDS.find(r => normaliseRoundName(r.name) === key || r.aliases.includes(key))
    if (!round) {
        if (key) console.warn(`Unknown round "${name}": no pick/ban layout`)
        return { name: String(name ?? ""), bestOf: 0, bans: 0, firstTo: 0, picksPerTeam: 0, known: false }
    }

    const { bestOf, bans } = round
    return {
        name: round.name,
        bestOf,
        bans,
        firstTo: Math.ceil(bestOf / 2),
        picksPerTeam: (bestOf - 1) / 2,   // minus TB
        known: true,
    }
}
