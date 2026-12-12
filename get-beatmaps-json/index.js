// beatmaps-base.json -> beatmaps.json via osu! API v1. From 5EC27 get-beatmaps-json, plus:
// multiple rounds, summed mod bits (HRDT), all base fields copied through. Key: _data/osu-api.json
// Only SR comes back modded; rest converted in getModDetails

const MOD_BITS = { EZ: 2, HD: 8, HR: 16, DT: 64, HT: 256, FL: 1024 }
// SR-changing mods only (not HD / FL in v1)
const SR_MODS = ["EZ", "HR", "DT", "HT"]

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
const $status = $("#status")
const $button = $("#button")

function modNumber(mod) {
    const mods = String(mod).toUpperCase()
    return SR_MODS.reduce((total, acronym) => mods.includes(acronym) ? total + MOD_BITS[acronym] : total, 0)
}

async function getBeatmaps() {
    const { api } = await $.getJSON("../_data/osu-api.json")
    const base = await $.getJSON("../_data/beatmaps-base.json")
    const total = base.rounds.reduce((sum, round) => sum + round.beatmaps.length, 0)
    const rounds = []
    let done = 0

    for (const baseRound of base.rounds) {
        const output = []
        for (const entry of baseRound.beatmaps) {
            done++
            $status.text(`Downloading ${done} / ${total} (${baseRound.roundName} ${entry.mod}${entry.order})`)

            const map = await fetchBeatmap(api, entry)
            if (!map) {
                $status.text(`Beatmap ${entry.beatmap_id} (${baseRound.roundName}) not found, stopping.`)
                return
            }
            output.push(map)
            await delay(1000)
        }
        rounds.push({ roundName: baseRound.roundName, beatmaps: output })
    }

    const json = JSON.stringify({ rounds }, null, 4)
    const blob = new Blob([json], { type: "application/json" })
    $("<a>", { href: URL.createObjectURL(blob), download: "beatmaps.json" })[0].click()
    $status.text(`Done: ${rounds.length} round(s), ${total} maps. Move beatmaps.json into _data/ (and upload it if hosted online).`)
}

/** One API call -> beatmaps.json entry (or undefined) */
async function fetchBeatmap(api, entry) {
    const [map] = await $.getJSON(
        `https://osu.ppy.sh/api/get_beatmaps?k=${api}&b=${entry.beatmap_id}&mods=${modNumber(entry.mod)}`
    )
    if (!map) return undefined

    return {
        artist: map.artist,
        beatmap_id: map.beatmap_id,
        beatmapset_id: map.beatmapset_id,
        bpm: map.bpm,
        creator: map.creator,
        diff_approach: map.diff_approach,
        diff_drain: map.diff_drain,
        diff_overall: map.diff_overall,
        diff_size: map.diff_size,
        difficultyrating: map.difficultyrating,
        title: map.title,
        total_length: map.total_length,
        version: map.version,
        ...entry,
        beatmap_id: map.beatmap_id,
    }
}

$(() => {
    $button.on("click", async () => {
        $button.prop("disabled", true)
        try {
            await getBeatmaps()
        } catch (error) {
            console.error(error)
            $status.text("Failed, see console (check _data/osu-api.json and beatmaps-base.json)")
        }
        $button.prop("disabled", false)
    })
})
