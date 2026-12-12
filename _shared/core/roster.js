// Team images + rosters (teams.json, first player = captain)

import { findTeam, teamImageUrl } from "./data.js"

/** Image by team name, "missing" on error. From 5USC26 setFlagAndTeamName */
export function setTeamImage($image, teamName) {
    $image.removeClass("missing")
    if (!teamName) {
        $image.addClass("missing").removeAttr("src")
        return
    }
    $image.off("error").on("error", () => $image.addClass("missing")).attr("src", teamImageUrl(teamName))
}

export const getPlayers = teamName => findTeam(teamName)?.players ?? []

/** Captain (index 0) bold */
export const createPlayer = (player, index) =>
    $("<div>", { class: `roster-player${index === 0 ? " roster-captain" : ""}`, text: player.name })

/** Columns of `rows` players, column-major */
export function createRosterColumns(players, rows) {
    const columns = []
    for (let start = 0; start < players.length; start += rows) {
        columns.push($("<div>", { class: "roster-column" }).append(
            players.slice(start, start + rows).map((player, i) => createPlayer(player, start + i))
        ))
    }
    return columns
}
