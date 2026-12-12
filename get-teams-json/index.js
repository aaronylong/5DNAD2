// Pasted sheet rows -> _data/teams.json. From 5EC27 get-teams-json
// Row (tabs): Team Name, name1..name8, id1..id8; empty pairs skipped

const PLAYERS_PER_TEAM = 8

function submit() {
    const teams = []
    const warnings = []

    for (const line of $("#textarea").val().split(/\r?\n/)) {
        if (!line.trim()) continue
        const cells = line.split("\t").map(cell => cell.trim())
        const teamName = cells[0]
        const names = cells.slice(1, 1 + PLAYERS_PER_TEAM)
        const ids = cells.slice(1 + PLAYERS_PER_TEAM, 1 + PLAYERS_PER_TEAM * 2)

        const players = []
        for (let i = 0; i < PLAYERS_PER_TEAM; i++) {
            const name = names[i] ?? ""
            const id = ids[i] ?? ""
            if (!name && !id) continue
            if (!name || !/^\d+$/.test(id)) warnings.push(`${teamName}: player ${i + 1} has name "${name}" / id "${id}"`)
            players.push({ id: /^\d+$/.test(id) ? Number(id) : null, name })
        }
        teams.push({ teamName, players })
    }

    const blob = new Blob([JSON.stringify(teams, null, 4)], { type: "application/json" })
    $("<a>", { href: URL.createObjectURL(blob), download: "teams.json" })[0].click()

    $("#status").text(`Done: ${teams.length} teams. Move teams.json into _data/.`)
    $("#warnings").text(warnings.length ? `Check these:\n${warnings.join("\n")}` : "")
}

$(() => $("#button").on("click", submit))
