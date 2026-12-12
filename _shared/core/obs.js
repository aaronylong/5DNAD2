// OBS scene control (needs "Advanced access to OBS"), no-op outside OBS.
// From 5EC27 mappool scene management + scheduleSceneTransition (via 5USC26)

export const SCENES = {
    gameplay: "Gameplay",
    mappool: "Mappool",
    winner: "Winner",
}

const obsGetCurrentScene = window.obsstudio?.getCurrentScene?.bind(window.obsstudio) ?? (() => {})
const obsGetScenes = window.obsstudio?.getScenes?.bind(window.obsstudio) ?? (() => {})
const obsSetCurrentScene = window.obsstudio?.setCurrentScene?.bind(window.obsstudio) ?? (() => {})

let transitionTimeout
let countdownInterval
let pendingScene = null
let afterPending = null

/** "GO TO: <scene>" button per scene, active one highlighted */
export function buildSceneButtons($container) {
    obsGetScenes(scenes => {
        for (const scene of scenes) {
            $("<button>", { class: "full-width-button", id: `scene__${scene}`, text: `GO TO: ${scene}` })
                .on("click", () => obsSetCurrentScene(scene))
                .appendTo($container)
        }
        obsGetCurrentScene(scene => highlightScene($container, scene.name))
    })

    window.addEventListener("obsSceneChanged", event => highlightScene($container, event.detail.name))
}

function highlightScene($container, sceneName) {
    $container.children().removeClass("toggle-active")
    $(document.getElementById(`scene__${sceneName}`)).addClass("toggle-active")
}

/** Switch after delayMs with a countdown; replaces any pending switch */
export function scheduleSceneTransition(targetScene, delayMs, $label) {
    clearTimeout(transitionTimeout)
    clearInterval(countdownInterval)
    pendingScene = targetScene
    afterPending = null

    const endsAt = Date.now() + delayMs
    const tick = () => {
        const seconds = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
        $label?.text(`Switching to ${targetScene} in ${seconds}s`)
    }
    tick()
    countdownInterval = setInterval(tick, 250)

    transitionTimeout = setTimeout(() => {
        clearInterval(countdownInterval)
        $label?.text("")
        obsGetCurrentScene(currentScene => {
            if (currentScene?.name !== targetScene) obsSetCurrentScene(targetScene)
        })
        pendingScene = null
        afterPending?.()   // schedules (and clears afterPending)
    }, delayMs)
}

/** Same, but if a switch to another scene is pending, start after it with queuedDelayMs (pick / TB during results still shows Mappool briefly) */
export function queueSceneTransition(targetScene, delayMs, $label, queuedDelayMs) {
    if (pendingScene && pendingScene !== targetScene) {
        afterPending = () => scheduleSceneTransition(targetScene, queuedDelayMs, $label)
        return
    }
    scheduleSceneTransition(targetScene, delayMs, $label)
}

export function cancelSceneTransition($label) {
    clearTimeout(transitionTimeout)
    clearInterval(countdownInterval)
    pendingScene = null
    afterPending = null
    $label?.text("")
}
