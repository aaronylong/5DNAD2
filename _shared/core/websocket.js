// From 5EC27 _shared/core/websocket.js (unchanged)

function registerSocketEventLoggers(socket) {
    socket.onopen = () => { console.log("Successfully Connected") }
    socket.onclose = event => { console.log("Socket Closed Connection: ", event); socket.send("Client Closed!") }
    socket.onerror = error => { console.log("Socket Error: ", error) }
}

/** tosu v2 websocket */
export function createTosuWsSocket(path = "/websocket/v2") {
    const socket = new ReconnectingWebSocket("ws://" + location.host + path)
    registerSocketEventLoggers(socket)
    return socket
}
