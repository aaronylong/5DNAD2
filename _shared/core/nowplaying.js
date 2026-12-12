// Now playing data + [data-np="<field>"] filler, used by both cards.
// Pool maps: beatmaps.json (SR modded, rest via getModDetails), like 5EC27 / 5USC26
// Other maps: tosu live, like 5EC27 updateTosuStats / 5USC26 !mapFound; re-read every message
// Image: covers/fullsize.jpg (4wc), local Songs fallback (5USC26 path)

import { findBeatmap, slotName } from "./data.js"
import { formatLength, formatStat, getModDetails } from "./utils.js"

/** /Songs/... background served by tosu */
function localBackgroundUrl(data) {
    const folder = data?.folders?.beatmap
    const file = data?.files?.background
    if (!folder || !file) return ""
    const encodePath = path => String(path).split(/[\\/]/).map(encodeURIComponent).join("/")
    return `${location.origin}/Songs/${encodePath(folder)}/${encodePath(file)}`
}

export function resolveNowPlaying(data) {
    const beatmap = data?.beatmap ?? {}
    const poolMap = findBeatmap(beatmap.id)
    const live = beatmap.stats ?? {}
    const liveLength = (Number(beatmap.time?.lastObject) - Number(beatmap.time?.firstObject)) / 1000

    let stats
    if (poolMap) {
        const modded = getModDetails({
            cs: poolMap.diff_size,
            ar: poolMap.diff_approach,
            od: poolMap.diff_overall,
            hp: poolMap.diff_drain,
            bpm: poolMap.bpm,
            len: poolMap.total_length,
        }, poolMap.mod)
        stats = { ...modded, sr: Number(poolMap.difficultyrating) }
    } else {
        stats = {
            sr: Number(live.stars?.total),
            cs: Number(live.cs?.converted),
            ar: Number(live.ar?.converted),
            od: Number(live.od?.converted),
            hp: Number(live.hp?.converted),
            bpm: Number(live.bpm?.common),
            len: liveLength,
        }
    }

    const localImage = localBackgroundUrl(data)
    const cdnImage = poolMap ? `https://assets.ppy.sh/beatmaps/${poolMap.beatmapset_id}/covers/fullsize.jpg` : ""

    return {
        id: Number(beatmap.id) || 0,
        poolMap,
        slot: slotName(poolMap),
        artist: poolMap?.artist ?? beatmap.artist ?? "",
        title: poolMap?.title ?? beatmap.title ?? "",
        version: poolMap?.version ?? beatmap.version ?? "",
        mapper: poolMap?.creator ?? beatmap.mapper ?? "",
        imageUrl: cdnImage || localImage,
        fallbackImageUrl: cdnImage ? localImage : "",
        stats,
    }
}

/** Fills [data-np]; data-np-wrap="slot" / "picker" hidden when empty */
export function renderNowPlaying($root, np, pickerName) {
    const text = {
        slot: np.slot,
        picker: pickerName,
        artist: np.artist,
        title: np.title,
        version: np.version,
        mapper: np.mapper,
        sr: Number.isFinite(np.stats.sr) ? `${np.stats.sr.toFixed(2)}*` : "-",
        len: Number.isFinite(np.stats.len) ? formatLength(np.stats.len) : "-",
        bpm: Number.isFinite(np.stats.bpm) ? String(Math.round(np.stats.bpm)) : "-",
        ar: formatStat(np.stats.ar),
        cs: formatStat(np.stats.cs),
        od: formatStat(np.stats.od),
        hp: formatStat(np.stats.hp),
    }

    for (const [field, value] of Object.entries(text)) {
        $root.find(`[data-np="${field}"]`).each(function () {
            if (this.textContent !== value) this.textContent = value
        })
    }

    $root.find('[data-np-wrap="slot"]').toggleClass("hidden", !np.slot)
    $root.find('[data-np-wrap="picker"]').toggleClass("hidden", !pickerName)

    $root.find('img[data-np="image"]').each(function () {
        setImage($(this), np.imageUrl, np.fallbackImageUrl)
    })
}

/** One fallback, hidden if both fail */
function setImage($image, url, fallbackUrl) {
    if ($image.attr("data-requested") === url) return
    $image.attr("data-requested", url).removeClass("hidden")

    if (!url) {
        $image.addClass("hidden").removeAttr("src")
        return
    }

    $image.off("error").on("error", () => {
        if (fallbackUrl && $image.attr("src") !== fallbackUrl) $image.attr("src", fallbackUrl)
        else $image.addClass("hidden")
    }).attr("src", url)
}
