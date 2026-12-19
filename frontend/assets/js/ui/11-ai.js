/* --------------------------------------------------------------------------
   SECTION: 11-ai.js
   -------------------------------------------------------------------------- */
// 11-ai.js - split from app.js (source lines 9446-10161).
// ==========================================================================
// STARTUPBRIDGE AI — GLOBAL FLOATING ASSISTANT (Gemini-only)
// One reusable component mounted from the shared render() path:
// floating button (bottom-right) -> right-side chat panel.
// Backend: POST /api/ai/chat plus GET/DELETE /api/ai/history.
// Chat scope = authenticated userId + role. Backend remains the source of
// truth (history/clear filter by authenticated user); the scoped
// localStorage key only selects which conversationId belongs to this portal.
let aiConversationId = '';

let aiChatScope = '';

let aiChatBusy = false;

let aiLastFailedMsg = '';

let aiChatLoadedFor = '';

function aiChatScopeKey() {
    const u = state.user;

    if (u && u.id && u.role) {
        return 'startupbridge_ai_v4_chat_' + u.role + '_' + u.id;
    }

    return 'startupbridge_ai_chat_guest';
}

function aiLoadScopedConversation() {
    const key = aiChatScopeKey();

    if (key !== aiChatScope) {
        aiChatScope = key;
        aiConversationId = '';

        try {
            aiConversationId = localStorage.getItem(key) || '';
        } catch (_x) {
            aiConversationId = '';
        }
    } else if (!aiConversationId) {
        try {
            aiConversationId = localStorage.getItem(key) || '';
        } catch (_x) {
            aiConversationId = '';
        }


    }

    return aiConversationId;
}

function aiPersistScopedConversation() {
    try {
        if (aiConversationId) {
            localStorage.setItem(aiChatScopeKey(), aiConversationId);
        }
    } catch (_x) {}
}

function resetChatbotForAuth() {
    aiConversationId = '';
    aiChatScope = '';
    aiChatBusy = false;
    aiLastFailedMsg = '';
    aiChatLoadedFor = '';

    const panel = document.getElementById('sbAiPanel');

    if (panel) {
        panel.style.display = 'none';
    }

    const backdrop = document.getElementById('sbAiBackdrop');

    if (backdrop) {
        backdrop.style.display = 'none';
    }

    const box = document.getElementById('aiChatMessages');

    if (box) {
        box.innerHTML = '';
    }

    const sug = document.getElementById('aiChatSuggestions');

    if (sug) {
        sug.innerHTML = '';
    }
}

function sbAiIsAuthenticated() {
    return !!(
        state.user
        && state.user.id
    );
}

function ensureChatbotWidget() {
    try {
        const legacy = document.getElementById('sbChatRoot');

        if (legacy) {
            legacy.remove();
        }
    } catch (_x) {}

    if (!sbAiIsAuthenticated()) {
        try {
            const root = document.getElementById('sbAiRoot');

            if (root) {
                root.remove();
            }
        } catch (_x) {}

        return;
    }

    const previousScope = aiChatScope;

    aiLoadScopedConversation();

    let root = document.getElementById('sbAiRoot');

    if (!root) {
        root = sbAiBuild();
    }

    if (previousScope && previousScope !== aiChatScope) {
        aiChatLoadedFor = '';

        const box = document.getElementById('aiChatMessages');

        if (box) {
            box.innerHTML = '';
        }

        const sug = document.getElementById('aiChatSuggestions');

        if (sug) {
            sug.innerHTML = '';
        }

        sbAiClose();
    }

    sbAiSyncTopButton();
}

function sbAiBuild() {
    const root = document.createElement('div');
    root.id = 'sbAiRoot';

    root.innerHTML = `
        <div
            class="ai-drawer-overlay"
            id="sbAiBackdrop"
            style="display: none;"
            onclick="sbAiClose()"
        >
        </div>
        <aside
            class="ai-drawer-panel"
            id="sbAiPanel"
            style="display: none;"
            role="dialog"
            aria-label="StartupBridge AI Assistant"
        >
            <div class="ai-drawer-header">
                <div class="ai-drawer-title">
                    <span class="avatar-badge">
                        ${iconSvg('sparkles')}
                    </span>
                    <div class="ai-drawer-title-text">
                        <b>
                            StartupBridge AI
                        </b>
                        <small class="text-muted">
                            Your StartupBridge assistant
                        </small>
                    </div>
                </div>
                <div class="ai-drawer-actions">
                    <button
                        class="btn ghost sm"
                        onclick="sbAiClear()"
                        title="Clear chat"
                        aria-label="Clear StartupBridge AI conversation"
                    >
                        Clear
                    </button>
                    <button
                        class="btn icon-only ghost"
                        onclick="sbAiClose()"
                        title="Close panel"
                        aria-label="Close StartupBridge AI"
                    >
                        ${iconSvg('close')}
                    </button>
                </div>
            </div>
            <div
                class="ai-drawer-body"
                id="aiChatMessages"
                aria-live="polite"
            >
            </div>
            <div
                class="ai-drawer-suggestions"
                id="aiChatSuggestions"
            >
            </div>
            <div class="ai-drawer-footer">
                <form
                    class="ai-chat-form"
                    onsubmit="aiChatSend(event)"
                >
                    <input
                        class="input ai-chat-input"
                        id="aiChatInput"
                        placeholder="Ask StartupBridge AI..."
                        autocomplete="off"
                        aria-label="Ask StartupBridge AI"
                        oninput="sbAiSyncInputState()"
                    >
                    <button
                        class="btn primary ai-chat-send"
                        id="sbAiSendBtn"
                        type="submit"
                        aria-label="Send message"
                    >
                        ${iconSvg('send')}
                    </button>
                </form>
            </div>
        </aside>
    `;

    document.body.appendChild(root);
    sbAiSyncInputState();

    return root;
}

function sbAiIsOpen() {
    const panel = document.getElementById('sbAiPanel');

    return !!(
        panel
        && panel.style.display === 'flex'
    );
}

function sbAiOpen() {
    if (!sbAiIsAuthenticated()) {
        return;
    }

    aiLoadScopedConversation();

    const backdrop = document.getElementById('sbAiBackdrop');

    if (backdrop) {
        backdrop.style.display = 'block';
    }

    const panel = document.getElementById('sbAiPanel');

    if (panel) {
        panel.style.display = 'flex';
    }

    sbAiSyncTopButton();

    aiChatBoot();

    requestAnimationFrame(function() {
        const input = document.getElementById('aiChatInput');

        if (input) {
            input.focus();
        }
    });
}

function sbAiClose() {
    const panel = document.getElementById('sbAiPanel');

    if (panel) {
        panel.style.display = 'none';
    }

    const backdrop = document.getElementById('sbAiBackdrop');

    if (backdrop) {
        backdrop.style.display = 'none';
    }

    sbAiSyncTopButton();
}

/**
 * Keeps the sidebar (and standalone profile) AI button in sync with the
 * panel state, so every visible trigger reflects whether the assistant is open.
 */
function sbAiSyncTopButton() {
    const buttons = document.querySelectorAll('#sbAiSideBtn, #sbAiTopBtn');
    if (!buttons.length) {
        return;
    }

    const open = sbAiIsOpen();

    buttons.forEach(btn => {
        btn.setAttribute('aria-expanded', String(open));
        btn.setAttribute(
            'aria-label',
            open ? 'Close StartupBridge AI' : 'Open StartupBridge AI'
        );
        btn.classList.toggle('active', open);
    });
}

function sbAiToggle() {
    if (sbAiIsOpen()) {
        sbAiClose();
    } else {
        sbAiOpen();
    }
}

function sbAiSyncInputState() {
    const input = document.getElementById('aiChatInput');
    const sendBtn = document.getElementById('sbAiSendBtn');

    if (!sendBtn) {
        return;
    }

    const hasText = !!(
        input
        && input.value.trim()
    );

    sendBtn.disabled = !hasText;
}

function aiChatSuggestions() {
    return [
        'What is StartupBridge?',
        'What is a startup?',
        'Explain investor discovery',
        'Help with my startup'
    ];
}

// NOTE: The standalone AI Chat page was removed. StartupBridge AI is now a
// assistant launched from the top bar (right-side panel) built by sbAiBuild().
// This stub only guards stale in-memory views; it never renders AI content.
function screenAiChat() {
    return `
        <div class="page-header">
            <div>
                <h1>StartupBridge AI</h1>
                <p>Use the StartupBridge AI button in the top bar to chat.</p>
            </div>
        </div>
    `;
}

async function aiChatBoot() {
    const box = document.getElementById('aiChatMessages');

    if (!box) {
        return;
    }

    const scopeKey = aiChatScopeKey() + '|' + aiConversationId;

    if (aiChatLoadedFor === scopeKey && box.childElementCount > 0) {
        return;
    }

    aiChatLoadedFor = scopeKey;
    box.innerHTML = '';

    if (aiConversationId) {
        try {
            const hist = await api(
                '/ai/history?conversationId=' + encodeURIComponent(aiConversationId)
            );
            const msgs = hist && hist.messages
                ? hist.messages
                : [];

            if (msgs.length > 0) {
                msgs.forEach(function(m) {
                    aiChatAppend(
                        m.role === 'user' ? 'user' : 'bot',
                        m.content || ''
                    );
                });
                aiChatSuggest([]);
                return;
            }
        } catch (_x) {}
    }

    aiChatEmptyState();
    aiChatSuggest(aiChatSuggestions());
}

function aiChatEmptyState() {
    const box = document.getElementById('aiChatMessages');

    if (!box) {
        return;
    }

    box.innerHTML = `
        <div class="ai-empty-state">
            <div class="ai-empty-icon">
                ✨
            </div>
            <b>
                StartupBridge AI
            </b>
            <p class="text-muted">
                How can I help you today?
            </p>
            <p
                class="text-muted"
                style="font-size: 12px;"
            >
                Ask about startups, investors, or your own StartupBridge data.
            </p>
        </div>
    `;
}

function aiChatAppend(who, text) {
    const box = document.getElementById('aiChatMessages');

    if (!box) {
        return null;
    }

    const row = document.createElement('div');
    row.className = 'chat-row ' + (who === 'user' ? 'outgoing' : 'incoming');

    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble';

    if (who === 'bot' && text) {
        const html = esc(text).split(/\r?\n/).map(line=>{
            const inline=line.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
            if(/^#{1,4}\s/.test(line))return '<strong class="sb-ai-heading">'+inline.replace(/^#{1,4}\s+/,'')+'</strong>';
            if(/^\s*[-*]\s+/.test(line))return '<span class="sb-ai-bullet">• '+inline.replace(/^\s*[-*]\s+/,'')+'</span>';
            return inline;
        }).join('<br>');
        bubble.innerHTML = html;
    } else {
        bubble.textContent = text;
    }

    row.appendChild(bubble);
    box.appendChild(row);
    box.scrollTop = box.scrollHeight;

    return row;
}

function aiChatSuggest(chips) {
    const box = document.getElementById('aiChatSuggestions');

    if (!box) {
        return;
    }

    const list = chips || [];

    box.innerHTML = list
        .map(function(c) {
            return '<button '
                + 'class="ai-suggestion-chip" '
                + 'onclick="aiChatChip(this)"'
                + '>'
                + esc(c)
                + '</button>';
        })
        .join('');
}

function aiChatChip(btn) {
    const input = document.getElementById('aiChatInput');

    if (!input) {
        return;
    }

    const text = btn.textContent;

    if (text === 'Retry') {
        if (aiLastFailedMsg && !aiChatBusy) {
            aiChatSendText(aiLastFailedMsg);
        }

        return;
    }

    input.value = text;

    aiChatSend({
        preventDefault() {}
    });
}

async function sbAiClear() {
    if (aiChatBusy) {
        return;
    }

    const key = aiChatScopeKey();
    const cid = aiConversationId;

    try {
        if (cid) {
            await api(
                '/ai/history?conversationId=' + encodeURIComponent(cid),
                {
                    method: 'DELETE'
                }
            );
        }
    } catch (e) {
        toast('Unable to clear the conversation. Please try again.');
        return;
    }

    try {
        localStorage.removeItem(key);
    } catch (_x) {}

    try {
        localStorage.removeItem('sb_ai_conversation');
    } catch (_x) {}

    aiConversationId = '';
    aiLastFailedMsg = '';
    aiChatLoadedFor = '';

    const box = document.getElementById('aiChatMessages');

    if (box) {
        box.innerHTML = '';
    }

    aiChatEmptyState();
    aiChatSuggest([]);
    aiChatLoadedFor = aiChatScopeKey() + '|';
}

async function aiChatSend(e) {
    if (e && e.preventDefault) {
        e.preventDefault();
    }

    const input = document.getElementById('aiChatInput');

    if (!input) {
        return;
    }

    const msg = input.value.trim();

    if (!msg) {
        aiChatAppend('bot', 'Please enter a message.');
        return;
    }

    if (aiChatBusy) {
        return;
    }

    input.value = '';
    await aiChatSendText(msg);
}

async function aiChatSendText(msg) {
    if (aiChatBusy) {
        return;
    }

    aiChatBusy = true;
    aiLastFailedMsg = msg;

    const sendBtn = document.querySelector('#sbAiPanel .ai-chat-send');

    if (sendBtn) {
        sendBtn.disabled = true;
    }

    aiChatSuggest([]);

    const emptyState = document.querySelector('#aiChatMessages .ai-empty-state');

    if (emptyState) {
        emptyState.remove();
    }

    aiChatAppend('user', msg);

    const thinking = aiChatAppend('bot', 'Thinking...');

    try {
        const res = await api(
            '/ai/chat',
            {
                method: 'POST',
                body: JSON.stringify({
                    message: msg,
                    conversationId: aiConversationId || undefined
                })
            }
        );

        if (thinking) {
            thinking.remove();
        }

        if (res && res.conversationId) {
            aiConversationId = res.conversationId;
            aiPersistScopedConversation();
            aiChatLoadedFor = aiChatScopeKey() + '|' + aiConversationId;
        }

        const reply = res && typeof res.reply === 'string'
            ? res.reply
            : '';

        if (reply && reply.trim()) {
            aiLastFailedMsg = '';
            aiChatAppend('bot', reply);
        } else {
            aiChatAppend('bot', "I couldn't generate a response. Please try rephrasing your question.");
            aiChatSuggest(['Retry']);
        }
    } catch (err) {
        if (thinking) {
            thinking.remove();
        }

        let errMsg = 'Sorry, I could not process your request right now.';

        if (err && err.message) {
            const m = err.message.toLowerCase();

            if (m.includes('404')) {
                errMsg = "Oops! The AI assistant endpoint wasn't found. Please try again later.";
            } else if (m.includes('401') || m.includes('403')) {
                errMsg = 'Your session is not allowed to use the AI assistant. Please sign in again.';
            } else if (m.includes('408') || m.includes('timeout')) {
                errMsg = 'The AI assistant took too long to respond. Please try again.';
            } else if (m.includes('429') || m.includes('rate') || m.includes('too many')) {
                errMsg = 'The AI assistant is temporarily busy. Please try again shortly.';
            } else if (
                m.includes('500')
                || m.includes('502')
                || m.includes('503')
                || m.includes('504')
            ) {
                errMsg = 'The AI service is temporarily unavailable. Please try again.';
            } else if (
                m.includes('not configured')
                || m.includes('api_key')
                || m.includes('unavailable')
            ) {
                errMsg = 'The AI service is temporarily unavailable. Please try again later.';
            }
        }

        aiChatAppend('bot', errMsg);
        aiChatSuggest(['Retry']);
    } finally {
        aiChatBusy = false;

        if (sendBtn) {
            sendBtn.disabled = false;
        }

        sbAiSyncInputState();
    }
}



