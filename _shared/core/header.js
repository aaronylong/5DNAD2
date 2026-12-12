// Header: team images / names, stars, round name.
// Names: 5EC27 updateTeams (DOM only on change). Images: 5USC26 setFlagAndTeamName

import { resolveTeamName } from "./data.js"
import { setTeamImage } from "./roster.js"

const STAR_FILLED = "../_shared/assets/star-filled.png"
const STAR_BLANK = "../_shared/assets/star-blank.png"

const currentNames = { left: undefined, right: undefined }

/** Resolved every message, so cut-off names complete once teams.json loads */
export function updateTeams(teamNames) {
    for (const side of ["left", "right"]) {
        const name = resolveTeamName(teamNames?.[side] ?? "")
        if (currentNames[side] === name) continue
        currentNames[side] = name

        $(`#team-name-${side}`).text(name)
        setTeamImage($(`#team-image-${side}`), name)
    }
}

/** Last names from tosu (autocompleted) */
export const getTeamNames = () => ({ left: currentNames.left ?? "", right: currentNames.right ?? "" })

export const setRoundName = roundName => $("#round-name").text(roundName)

/** Both star rows, skipped if unchanged */
let lastStarKey
export function renderStars(stars, firstTo, visible) {
    const key = `${stars.left}|${stars.right}|${firstTo}|${visible}`
    if (key === lastStarKey) return
    lastStarKey = key

    for (const side of ["left", "right"]) {
        const $container = $(`#team-stars-${side}`).empty().toggleClass("hidden", !visible)
        for (let i = 0; i < firstTo; i++) {
            $container.append($("<img>", { class: "star", src: i < stars[side] ? STAR_FILLED : STAR_BLANK }))
        }
    }
}
