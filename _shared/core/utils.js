// Shared helpers

/** From 5EC27 / 5USC26 utils.js */
export const delay = time => new Promise(resolve => setTimeout(resolve, time))

/** m:ss, from 5EC27 setLengthDisplay (minus the zero-padded minutes) */
export function formatLength(seconds) {
    const total = Math.max(0, Math.round(Number(seconds) || 0))
    return `${Math.floor(total / 60)}:${(total % 60).toString().padStart(2, "0")}`
}

/** 1 decimal, no trailing ".0", "-" if unknown */
export function formatStat(value) {
    const number = Number(value)
    if (!Number.isFinite(number)) return "-"
    return String(Math.round(number * 10) / 10)
}

// AR / OD <-> ms
const arToMs = ar => ar <= 5 ? 1800 - 120 * ar : 1200 - 150 * (ar - 5)
const msToAr = ms => ms >= 1200 ? (1800 - ms) / 120 : 5 + (1200 - ms) / 150
const odToMs = od => 79.5 - 6 * od
const msToOd = ms => (79.5 - ms) / 6

/**
 * Slot mods applied to nomod stats (API v1 with mods only changes SR).
 * From 5EC27 getModDetails / 5USC26 main; ms-based AR/OD from 4wc getModStats. EZ added
 */
export function getModDetails({ cs, ar, od, hp, bpm, len }, mod) {
    const mods = String(mod ?? "").toUpperCase()
    const has = acronym => mods.includes(acronym)
    ;[cs, ar, od, hp, bpm, len] = [cs, ar, od, hp, bpm, len].map(Number)

    if (has("HR")) {
        cs = Math.min(cs * 1.3, 10)
        ar = Math.min(ar * 1.4, 10)
        od = Math.min(od * 1.4, 10)
        hp = Math.min(hp * 1.4, 10)
    } else if (has("EZ")) {
        cs *= 0.5
        ar *= 0.5
        od *= 0.5
        hp *= 0.5
    }

    const speed = has("DT") || has("NC") ? 1.5 : has("HT") ? 0.75 : 1
    if (speed !== 1) {
        ar = msToAr(arToMs(ar) / speed)
        od = msToOd(odToMs(od) / speed)
        bpm *= speed
        len /= speed
    }

    return { cs, ar, od, hp, bpm, len, speed }
}

/** tosu mods.name ("HDFL") split into 2-letter acronyms, so "DF" etc. can't match */
export function hasMod(mods, acronym) {
    const acronyms = String(mods?.name ?? "").toUpperCase().match(/[A-Z0-9]{2}/g) ?? []
    return acronyms.includes(acronym.toUpperCase())
}
