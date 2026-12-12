/**
 * Lobby chat, appends new messages only; clears if the chat shrank (new lobby).
 * From 5EC27 _shared/core/chat.js, via Victim Crasher:
 * https://github.com/VictimCrasher/static/tree/master/WaveTournament
 */
export function updateChat(chatLen, chatData, $chatContainer) {
    if (!Array.isArray(chatData) || chatLen === chatData.length) return chatLen

    if (!chatLen || chatLen > chatData.length) {
        $chatContainer.empty()
        chatLen = 0
    }

    let $messages = $()
    for (let i = chatLen; i < chatData.length; i++) {
        const { team, name, message } = chatData[i]
        $messages = $messages.add(
            $("<div>", { class: "chat-message" }).append(
                $("<span>", { class: `chat-name chat-${team}`, text: name }),
                $("<span>", { class: "chat-content", text: message })
            )
        )
    }

    $chatContainer.append($messages)
    $chatContainer.scrollTop($chatContainer[0].scrollHeight)
    return chatData.length
}
