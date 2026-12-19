/* --------------------------------------------------------------------------
   SECTION: 06-chat.js
   -------------------------------------------------------------------------- */
// 06-chat.js - split from app.js (source lines 4064-5983).
// Screen 20: Messages / Real-Time Chat
let _msgSearchQuery = '';
let _msgCtxMenu = null;
let _msgEmojiPicker = null;

function avatarBubble(thread, size, fs) {
  const px = size || 40;
  if (thread && thread.photoUrl) {
    return '<div class="brand-logo-icon" style="width:' + px + 'px;height:' + px + 'px;font-size:' + (fs || 14) + 'px;overflow:hidden;border-radius:50%;">' +
      '<img src="' + esc(thread.photoUrl) + '" style="width:100%;height:100%;object-fit:cover;display:block;" onerror="this.parentNode.innerHTML=\'' + esc(thread.avatar) + '\'">' +
      '</div>';
  }
  return '<div class="brand-logo-icon" style="width:' + px + 'px;height:' + px + 'px;font-size:' + (fs || 14) + 'px;">' + esc(thread ? thread.avatar : '?') + '</div>';
}

function screenMessages() {
  const activeThread = state.chatThreads.find(t => t.id === state.activeChatRoom) || state.chatThreads[0];
  if (activeThread && !state.activeChatRoom) state.activeChatRoom = activeThread.id;
  const searchQ = (_msgSearchQuery || '').trim().toLowerCase();

  if (!activeThread) {
    return '<div class="page-header" style="margin-bottom:16px;"><div><h1>Messages</h1><p>Conversations with founders and investors.</p></div></div>' +
      '<div class="panel text-center" style="padding:56px 20px;"><div style="font-size:38px;margin-bottom:12px;">💬</div><h3 style="font-size:17px;font-weight:800;margin-bottom:6px;">No conversations yet</h3><p class="text-muted" style="font-size:13px;max-width:480px;margin:0 auto;line-height:1.6;">Start messaging from any founder or investor profile — open a profile and click the Message button.</p></div>';
  }

  const filtered = searchQ ? state.chatThreads.filter(t => t.name.toLowerCase().includes(searchQ) || (t.lastMsg || '').toLowerCase().includes(searchQ)) : state.chatThreads;
  const onlineDot = '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#3769B0;margin-left:4px;vertical-align:middle;"></span>';

  const threadListHTML = filtered.map(t => {
    const isActive = t.id === activeThread.id;
    const unread = t.unread || 0;
    return '<button class="chat-thread-item' + (isActive ? ' active' : '') + '" onclick="chatOpenThread(' + t.id + ')">' +
      '<div style="position:relative;width:40px;height:40px;flex-shrink:0;">' +
        avatarBubble(t, 40, 14) +
        (t.online ? '<span style="position:absolute;bottom:0;right:0;width:9px;height:9px;border-radius:50%;background:#3769B0;border:2px solid var(--surface-color, #FFFFFF);"></span>' : '') +
      '</div>' +
      '<div style="flex:1;min-width:0;">' +
        '<div class="flex justify-between items-center">' +
          '<b style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(t.name) + (t.muted ? ' 🔇' : '') + (t.pinned ? ' 📌' : '') + '</b>' +
          '<small class="text-muted" style="font-size:10px;">' + esc(t.time) + '</small>' +
        '</div>' +
        '<div class="flex justify-between items-center" style="margin-top:2px;">' +
          '<p class="text-muted" style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0;flex:1;">' + esc(t.lastMsg || 'No messages yet') + '</p>' +
          (unread > 0 ? '<span style="background:var(--primary);color:#FFFFFF;font-size:9px;font-weight:700;border-radius:9px;padding:1px 5px;margin-left:6px;flex-shrink:0;">' + unread + '</span>' : '') +
        '</div>' +
      '</div></button>';
  }).join('');

  const threadList = '<div class="chat-thread-list">' +
    '<div style="padding:12px;border-bottom:1px solid var(--border-color);">' +
      '<div class="flex gap-2 items-center">' +
        '<div style="flex:1;position:relative;">' +
          '<input class="input" placeholder="Search conversations..." style="font-size:12px;padding:7px 10px;width:100%;" value="' + esc(_msgSearchQuery || '') + '" oninput="chatSearchMsgs(this.value)">' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div id="chatThreadListInner" style="overflow-y:auto;flex:1;">' + threadListHTML + '</div>' +
    '</div>';

  const headerHTML = '<div class="flex items-center justify-between" style="padding:14px 20px;border-bottom:1px solid var(--border-color);">' +
    '<div class="flex items-center" style="gap:10px;">' +
      '<div style="position:relative;width:38px;height:38px;flex-shrink:0;">' +
        avatarBubble(activeThread, 38, 14) +
        (activeThread.online ? '<span style="position:absolute;bottom:0;right:0;width:9px;height:9px;border-radius:50%;background:#3769B0;border:2px solid var(--surface-color, #FFFFFF);"></span>' : '') +
      '</div>' +
      '<div>' +
        '<b style="font-size:14px;display:block;">' + esc(activeThread.name) + '</b>' +
        '<small style="font-size:11px;color:' + (activeThread.online ? '#3769B0' : 'var(--text-muted, #999999)') + ';">' +
          (activeThread.online ? 'Online' : 'Offline') +
        '</small>' +
      '</div>' +
    '</div>' +
    '<div class="flex gap-2">' +
      '<button class="btn icon-only ghost" title="Search in conversation" onclick="chatSearchMsgs(\'\')" style="width:32px;height:32px;">' + iconSvg('search') + '</button>' +
      '<button class="btn icon-only ghost" title="Mute" onclick="chatToggleMute(' + activeThread.id + ')" style="width:32px;height:32px;">' + (activeThread.muted ? '🔇' : '🔔') + '</button>' +

    '</div>' +
    '</div>';

  const threadBlocked = activeThread.blockedByMe || activeThread.blockedMe;
  let replyPreviewHTML = '';
  try { if (window._chatReplyTo) { const rmsg = activeThread.messages.find(m => m.id === window._chatReplyTo); if (rmsg) replyPreviewHTML = '<div id="chatReplyPreview" class="flex items-center justify-between" style="padding:6px 14px;background:var(--surface-2, #F5F5F5);border-radius:8px 8px 0 0;font-size:11px;"><div style="flex:1;overflow:hidden;"><span style="color:var(--primary);font-weight:600;">Replying to ' + esc(rmsg.sender) + '</span><span style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-muted);">' + esc(rmsg.text).substring(0, 80) + '</span></div><button class="btn icon-only ghost" onclick="chatCancelReply()" style="width:20px;height:20px;">✕</button></div>'; } } catch (_x) {}

  let editPreviewHTML = '';
  try { if (window._chatEditId) { const emsg = activeThread.messages.find(m => m.id === window._chatEditId); if (emsg) editPreviewHTML = '<div id="chatEditPreview" class="flex items-center justify-between" style="padding:6px 14px;background:var(--surface-2, #F5F5F5);border-radius:8px 8px 0 0;font-size:11px;"><span style="color:var(--primary);font-weight:600;">Editing message</span><button class="btn icon-only ghost" onclick="chatCancelEdit()" style="width:20px;height:20px;">✕</button></div>'; } } catch (_x) {}

  const messagesHTML = activeThread.messages.map(m => {
    if (m.deletedForEveryone) return '<div style="text-align:center;font-size:11px;color:var(--text-muted);padding:6px 0;font-style:italic;">This message was deleted.</div>';
    const timeStr = m.time || '';
    let readStr = '';
    if (m.mine) readStr = m.seen ? '<span style="color:#3769B0;">✓✓</span>' : (m.delivered ? '<span style="color:var(--text-muted);">✓✓</span>' : '<span style="color:var(--text-muted);">✓</span>');
    let attachHTML = '';
    if (m.attachmentName) {
      const aUrl = messageAttachmentUrl(m, activeThread.id);
      if (m.attachmentType && m.attachmentType.startsWith('image/')) {
        attachHTML = '<div style="margin-top:4px;"><a href="' + aUrl + '" target="_blank" rel="noopener"><img src="' + aUrl + '" alt="' + esc(m.attachmentName) + '" style="max-width:220px;max-height:160px;border-radius:6px;display:block;cursor:pointer;"></a></div>';
      } else {
        attachHTML = '<div style="margin-top:4px;background:var(--surface-2, #F5F5F5);padding:6px 8px;border-radius:6px;font-size:11px;"><a href="' + aUrl + '" target="_blank" rel="noopener" style="color:var(--primary);text-decoration:underline;">📎 ' + esc(m.attachmentName) + '</a></div>';
      }
    }
    let replyRefHTML = '';
    if (m.replyTo && m.replyPreview) {
      const rmsg = activeThread.messages.find(x => x.id === m.replyTo);
      const rSender = rmsg ? rmsg.sender : '';
      replyRefHTML = '<div style="font-size:10px;color:var(--primary);opacity:.7;margin-bottom:3px;border-left:2px solid var(--primary);padding-left:6px;">↳ ' + esc(rSender ? rSender + ': ' : '') + esc(m.replyPreview).substring(0, 80) + '</div>';
    }
    let typeLabelHTML = '';
    if (m.type === 'FORWARD') typeLabelHTML = '<div style="font-size:9px;color:var(--text-muted);margin-bottom:2px;font-style:italic;">↪ Forwarded</div>';
    if (m.edited) typeLabelHTML += '<span style="font-size:9px;color:var(--text-muted);font-style:italic;">(edited) </span>';
    const reactionsHTML = (m.reactions && m.reactions.length) ? '<div class="flex gap-1" style="margin-top:4px;flex-wrap:wrap;">' + m.reactions.map(r => '<span onclick="chatReactMsg(' + activeThread.id + ',' + m.id + ',\'' + esc(r.emoji) + '\')" style="cursor:pointer;font-size:12px;padding:1px 5px;border-radius:8px;background:' + (r.mine ? 'var(--primary-light, #E3EBF6)' : 'var(--surface-2, #F3F4F6)') + ';border:1px solid ' + (r.mine ? 'var(--primary, #638FCE)' : 'var(--border-color, #E5E7EB)') + ';">' + esc(r.emoji) + ' ' + r.count + '</span>').join('') + '</div>' : '';
    const pinLabel = m.pinned ? '<span style="font-size:9px;color:#3E74C2;margin-left:4px;">📌</span>' : '';
    const savedLabel = m.saved ? '<span style="font-size:9px;color:#3769B0;margin-left:4px;">🔖</span>' : '';

    return '<div class="chat-bubble-wrap' + (m.mine ? ' outgoing' : ' incoming') + '" style="position:relative;max-width:76%;' + (m.mine ? 'margin-left:auto;' : 'margin-right:auto;') + 'margin-bottom:4px;">' +
      '<div class="chat-bubble' + (m.mine ? ' outgoing' : ' incoming') + '" style="position:relative;cursor:pointer;" onclick="chatShowCtx(event,' + m.id + ',' + activeThread.id + ',' + (m.mine ? 'true' : 'false') + ')" data-msg-id="' + m.id + '">' +
        (typeLabelHTML || (m.replyTo ? replyRefHTML : '')) +
        (!m.mine ? '<div style="font-size:10px;opacity:.7;margin-bottom:1px;">' + esc(m.sender) + '</div>' : '') +
        '<div>' + esc(m.text || (m.attachmentName || '')) + '</div>' +
        attachHTML +
        '<div class="flex justify-between items-center" style="font-size:9px;opacity:.6;margin-top:3px;">' +
          '<span>' + timeStr + typeLabelHTML + pinLabel + savedLabel + '</span>' +
          (m.mine ? '<span>' + readStr + '</span>' : '') +
        '</div>' +
        reactionsHTML +
      '</div>' +
    '</div>';
  }).join('');

  return '<div class="page-header" style="margin-bottom:16px;"><div><h1>Messages & Deal Rooms</h1><p>Real-time communication with investors.</p></div></div>' +
    '<div class="chat-layout-grid">' + threadList +
    '<div class="chat-main-pane">' + headerHTML +
      '<div class="chat-messages-scroll" id="chatScroll" style="flex:1;overflow-y:auto;padding:16px 20px;">' +
        '<div id="chatTypingIndicator" style="display:none;font-size:11px;color:var(--text-muted);padding:4px 0;">Typing...</div>' +
        messagesHTML +
      '</div>' +
      (threadBlocked ? '<div class="text-center text-muted" style="padding:16px;font-size:12px;">' + (activeThread.blockedByMe ? 'You blocked this user.' : 'You cannot send messages to this user.') + '</div>' :
      '<div style="padding:12px 16px;border-top:1px solid var(--border-color);">' +
        replyPreviewHTML + editPreviewHTML +
        '<form class="flex gap-2 items-end" onsubmit="sendChatMessage(event,' + activeThread.id + ')">' +
          '<div id="chatFilePreview" style="display:none; align-items:center; gap:8px; padding:6px 10px; background: var(--bg-surface-2); border:1px solid var(--border-color); border-radius:8px; margin-bottom:6px;"></div>' +
          '<input type="file" id="chatFileInput" style="display:none;" onchange="chatFileSelected(this)">' +
          '<button type="button" class="btn icon-only ghost" onclick="document.getElementById(\'chatFileInput\').click()" title="Attach file" style="width:32px;height:32px;flex-shrink:0;">📎</button>' +
          '<textarea id="chatInput" class="input" rows="1" placeholder="Type a message..." oninput="chatOnType(this,' + activeThread.id + ')" style="flex:1;resize:none;min-height:38px;max-height:100px;padding:8px 12px;font-size:13px;"></textarea>' +
          '<button class="btn primary" type="submit" style="height:38px;padding:0 14px;flex-shrink:0;">' + iconSvg('send') + '</button>' +
        '</form>' +
      '</div>') +
    '</div></div>';
}

function renderChatThreads() {
  const el = document.getElementById('chatThreadListInner');
  if (!el) return;
  const searchQ = (_msgSearchQuery || '').trim().toLowerCase();
  const filtered = searchQ ? state.chatThreads.filter(t => t.name.toLowerCase().includes(searchQ) || (t.lastMsg || '').toLowerCase().includes(searchQ)) : state.chatThreads;
  el.innerHTML = filtered.map(t => {
    const isActive = t.id === state.activeChatRoom;
    const unread = t.unread || 0;
    return '<button class="chat-thread-item' + (isActive ? ' active' : '') + '" onclick="chatOpenThread(' + t.id + ')">' +
      '<div style="position:relative;width:40px;height:40px;flex-shrink:0;">' +
        avatarBubble(t, 40, 14) +
        (t.online ? '<span style="position:absolute;bottom:0;right:0;width:9px;height:9px;border-radius:50%;background:#3769B0;border:2px solid var(--surface-color, #FFFFFF);"></span>' : '') +
      '</div>' +
      '<div style="flex:1;min-width:0;">' +
        '<div class="flex justify-between items-center">' +
          '<b style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(t.name) + (t.muted ? ' 🔇' : '') + (t.pinned ? ' 📌' : '') + '</b>' +
          '<small class="text-muted" style="font-size:10px;">' + esc(t.time) + '</small>' +
        '</div>' +
        '<div class="flex justify-between items-center" style="margin-top:2px;">' +
          '<p class="text-muted" style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0;flex:1;">' + esc(t.lastMsg || 'No messages yet') + '</p>' +
          (unread > 0 ? '<span style="background:var(--primary);color:#FFFFFF;font-size:9px;font-weight:700;border-radius:9px;padding:1px 5px;margin-left:6px;flex-shrink:0;">' + unread + '</span>' : '') +
        '</div>' +
      '</div></button>';
  }).join('');
}

function renderMessages() {
  const el = document.getElementById('chatScroll');
  if (!el) return;
  const thread = state.chatThreads.find(t => t.id === state.activeChatRoom);
  if (!thread) return;
  const typingHTML = '<div id="chatTypingIndicator" style="display:none;font-size:11px;color:var(--text-muted);padding:4px 0;">Typing...</div>';
  el.innerHTML = typingHTML + thread.messages.map(m => {
    if (m.deletedForEveryone) return '<div style="text-align:center;font-size:11px;color:var(--text-muted);padding:6px 0;font-style:italic;">This message was deleted.</div>';
    const timeStr = m.time || '';
    let readStr = '';
    if (m.mine) readStr = m.seen ? '<span style="color:#3769B0;">✓✓</span>' : (m.delivered ? '<span style="color:var(--text-muted);">✓✓</span>' : '<span style="color:var(--text-muted);">✓</span>');
    let attachHTML = '';
    if (m.attachmentName) {
      const aUrl = messageAttachmentUrl(m, thread.id);
      if (m.attachmentType && m.attachmentType.startsWith('image/')) {
        attachHTML = '<div style="margin-top:4px;"><a href="' + aUrl + '" target="_blank" rel="noopener"><img src="' + aUrl + '" alt="' + esc(m.attachmentName) + '" style="max-width:220px;max-height:160px;border-radius:6px;display:block;cursor:pointer;"></a></div>';
      } else {
        attachHTML = '<div style="margin-top:4px;background:var(--surface-2, #F5F5F5);padding:6px 8px;border-radius:6px;font-size:11px;"><a href="' + aUrl + '" target="_blank" rel="noopener" style="color:var(--primary);text-decoration:underline;">📎 ' + esc(m.attachmentName) + '</a></div>';
      }
    }
    let replyRefHTML = '';
    if (m.replyTo && m.replyPreview) {
      const rmsg = thread.messages.find(x => x.id === m.replyTo);
      const rSender = rmsg ? rmsg.sender : '';
      replyRefHTML = '<div style="font-size:10px;color:var(--primary);opacity:.7;margin-bottom:3px;border-left:2px solid var(--primary);padding-left:6px;">↳ ' + esc(rSender ? rSender + ': ' : '') + esc(m.replyPreview).substring(0, 80) + '</div>';
    }
    let typeLabelHTML = '';
    if (m.type === 'FORWARD') typeLabelHTML = '<div style="font-size:9px;color:var(--text-muted);margin-bottom:2px;font-style:italic;">↪ Forwarded</div>';
    if (m.edited) typeLabelHTML += '<span style="font-size:9px;color:var(--text-muted);font-style:italic;">(edited) </span>';
    const reactionsHTML = (m.reactions && m.reactions.length) ? '<div class="flex gap-1" style="margin-top:4px;flex-wrap:wrap;">' + m.reactions.map(r => '<span onclick="chatReactMsg(' + thread.id + ',' + m.id + ',\'' + esc(r.emoji) + '\')" style="cursor:pointer;font-size:12px;padding:1px 5px;border-radius:8px;background:' + (r.mine ? 'var(--primary-light, #E3EBF6)' : 'var(--surface-2, #F3F4F6)') + ';border:1px solid ' + (r.mine ? 'var(--primary, #638FCE)' : 'var(--border-color, #E5E7EB)') + ';">' + esc(r.emoji) + ' ' + r.count + '</span>').join('') + '</div>' : '';
    const pinLabel = m.pinned ? '<span style="font-size:9px;color:#3E74C2;margin-left:4px;">📌</span>' : '';
    const savedLabel = m.saved ? '<span style="font-size:9px;color:#3769B0;margin-left:4px;">🔖</span>' : '';
    return '<div class="chat-bubble-wrap' + (m.mine ? ' outgoing' : ' incoming') + '" style="position:relative;max-width:76%;' + (m.mine ? 'margin-left:auto;' : 'margin-right:auto;') + 'margin-bottom:4px;">' +
      '<div class="chat-bubble' + (m.mine ? ' outgoing' : ' incoming') + '" style="position:relative;cursor:pointer;" onclick="chatShowCtx(event,' + m.id + ',' + thread.id + ',' + (m.mine ? 'true' : 'false') + ')" data-msg-id="' + m.id + '">' +
        (typeLabelHTML || (m.replyTo ? replyRefHTML : '')) +
        (!m.mine ? '<div style="font-size:10px;opacity:.7;margin-bottom:1px;">' + esc(m.sender) + '</div>' : '') +
        '<div>' + esc(m.text || (m.attachmentName || '')) + '</div>' + attachHTML +
        '<div class="flex justify-between items-center" style="font-size:9px;opacity:.6;margin-top:3px;"><span>' + timeStr + typeLabelHTML + pinLabel + savedLabel + '</span>' + (m.mine ? '<span>' + readStr + '</span>' : '') + '</div>' +
        reactionsHTML +
      '</div></div>';
  }).join('');
  el.scrollTop = el.scrollHeight;
}

async function chatOpenThread(roomId) {
  state.activeChatRoom = roomId;
  window._chatReplyTo = null;
  window._chatEditId = null;
  const thread = state.chatThreads.find(t => t.id === roomId);
  if (thread && (!thread.messages || !thread.messages.length)) {
    try {
      const data = await sbLoadMessages(roomId, null, 50);
      thread.messages = (data.messages || []).map(mapMessage);
      thread.unread = data.unread || 0;
    } catch (_x) {}
  }
  render();
  sbMarkRead(roomId).catch(function(){});
}

function chatOnType(el, roomId) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 100) + 'px';
  clearTimeout(window._chatTypingTimeout);
  sbSendTyping(roomId, true).catch(function(){});
  window._chatTypingTimeout = setTimeout(function(){ sbSendTyping(roomId, false).catch(function(){}); }, 2000);
}

function chatSearchMsgs(q) {
  _msgSearchQuery = q || '';
  renderChatThreads();
}

async function chatReactMsg(roomId, msgId, emoji) {
  try {
    const d = await sbReactMessage(roomId, msgId, emoji);
    const thread = state.chatThreads.find(t => t.id === roomId);
    if (thread) {
      const msg = thread.messages.find(m => m.id === msgId);
      if (msg) msg.reactions = d.reactions || [];
      renderMessages();
    }
  } catch (err) { toast('Failed to react: ' + (err.message || 'Error')); }
}

function chatShowCtx(e, msgId, roomId, isMine) {
  e.stopPropagation();
  chatHideCtx();
  const thread = state.chatThreads.find(t => t.id === roomId);
  const msg = thread && thread.messages.find(m => m.id === msgId);
  if (!msg) return;
  let items = '<div style="padding:4px 0;">';
  items += '<button class="ctx-item" onclick="chatCtxReact(' + roomId + ',' + msgId + ')">😊 React</button>';
  items += '<button class="ctx-item" onclick="chatCtxReply(' + roomId + ',' + msgId + ')">↩ Reply</button>';
  if (msg.attachmentName || msg.text) items += '<button class="ctx-item" onclick="chatCtxForward(' + msgId + ')">↪ Forward</button>';
  if (msg.saved) items += '<button class="ctx-item" onclick="chatCtxUnsave(' + roomId + ',' + msgId + ')">🔖 Unsave</button>';
  else items += '<button class="ctx-item" onclick="chatCtxSave(' + roomId + ',' + msgId + ')">🔖 Save</button>';
  if (msg.pinned) items += '<button class="ctx-item" onclick="chatCtxUnpin(' + roomId + ',' + msgId + ')">📌 Unpin</button>';
  else items += '<button class="ctx-item" onclick="chatCtxPin(' + roomId + ',' + msgId + ')">📌 Pin</button>';
  if (isMine && !msg.deletedForEveryone) items += '<button class="ctx-item" onclick="chatCtxEdit(' + roomId + ',' + msgId + ')">✏️ Edit</button>';
  if (!isMine) items += '<button class="ctx-item" onclick="chatCtxReport(' + roomId + ',' + msgId + ')">⚠️ Report</button>';
  items += '</div>';
  const menu = document.createElement('div');
  menu.className = 'chat-ctx-menu';
  menu.innerHTML = items;
  menu.style.position = 'fixed';
  menu.style.left = Math.min(e.clientX, window.innerWidth - 180) + 'px';
  menu.style.top = Math.min(e.clientY, window.innerHeight - 200) + 'px';
  menu.style.zIndex = '10002';
  document.body.appendChild(menu);
  _msgCtxMenu = menu;
}

function chatHideCtx() { if (_msgCtxMenu) { _msgCtxMenu.remove(); _msgCtxMenu = null; } }
function chatHideEmoji() { if (_msgEmojiPicker) { _msgEmojiPicker.remove(); _msgEmojiPicker = null; } }

function chatCtxReact(roomId, msgId) {
  chatHideCtx();
  const emojis = ['👍','❤️','😂','😮','🎉','🔥','👏','💯'];
  const picker = document.createElement('div');
  picker.className = 'chat-emoji-picker';
  picker.innerHTML = emojis.map(e => '<span onclick="chatPickEmoji(' + roomId + ',' + msgId + ',\'' + e + '\')" style="cursor:pointer;font-size:18px;padding:4px 6px;border-radius:6px;display:inline-block;" onmouseover="this.style.background=\'var(--surface-2,#F3F4F6)\'" onmouseout="this.style.background=\'none\'">' + e + '</span>').join('');
  picker.style.position = 'fixed';
  picker.style.zIndex = '10003';
  const target = document.querySelector('[data-msg-id="' + msgId + '"]');
  if (target) {
    const rect = target.getBoundingClientRect();
    picker.style.left = Math.min(rect.left, window.innerWidth - 200) + 'px';
    picker.style.top = Math.max(rect.top - 36, 4) + 'px';
  } else { picker.style.left = '50%'; picker.style.top = '40%'; }
  document.body.appendChild(picker);
  _msgEmojiPicker = picker;
}

async function chatPickEmoji(roomId, msgId, emoji) {
  chatHideEmoji();
  await chatReactMsg(roomId, msgId, emoji);
}

function chatCtxReply(roomId, msgId) { chatHideCtx(); window._chatReplyTo = msgId; window._chatEditId = null; renderMessages(); setTimeout(function(){ var el = document.getElementById('chatInput'); if (el) el.focus(); }, 100); }
function chatCancelReply() { window._chatReplyTo = null; renderMessages(); }
function chatCtxEdit(roomId, msgId) {
  chatHideCtx();
  const thread = state.chatThreads.find(t => t.id === roomId);
  const msg = thread && thread.messages.find(m => m.id === msgId);
  if (!msg) return;
  window._chatEditId = msgId;
  window._chatReplyTo = null;
  renderMessages();
  setTimeout(function(){ var el = document.getElementById('chatInput'); if (el) { el.value = msg.text; el.focus(); } }, 100);
}
function chatCancelEdit() { window._chatEditId = null; renderMessages(); }
function chatCtxForward(msgId) {
  chatHideCtx();
  const rooms = state.chatThreads.filter(function(t){ return true; });
  openModal('Forward Message', '<div style="padding:4px 0;">' +
    '<p style="font-size:13px;margin-bottom:12px;">Select a conversation to forward this message to:</p>' +
    rooms.map(function(r){ return '<button class="btn ghost w-full text-left" style="margin-bottom:6px;padding:10px;" onclick="chatDoForward(' + msgId + ',' + r.id + ');closeModal();">' + esc(r.name) + '</button>'; }).join('') +
    '<div class="flex gap-2 justify-end" style="margin-top:12px;"><button class="btn ghost sm" onclick="closeModal()">Cancel</button></div></div>');
}
async function chatDoForward(msgId, targetRoomId) {
  try { await sbForwardMessage(msgId, targetRoomId); toast('Message forwarded.'); } catch (err) { toast('Failed: ' + (err.message || 'Error')); }
}
async function chatCtxPin(roomId, msgId) { chatHideCtx(); try { await sbPinMessage(roomId, msgId); toast('Message pinned.'); const t = state.chatThreads.find(x => x.id === roomId); if (t) { const m = t.messages.find(x => x.id === msgId); if (m) m.pinned = true; renderMessages(); } } catch (err) { toast(err.message || 'Error'); } }
async function chatCtxUnpin(roomId, msgId) { chatHideCtx(); try { await sbPinMessage(roomId, msgId); toast('Message unpinned.'); const t = state.chatThreads.find(x => x.id === roomId); if (t) { const m = t.messages.find(x => x.id === msgId); if (m) m.pinned = false; renderMessages(); } } catch (err) { toast(err.message || 'Error'); } }
async function chatCtxSave(roomId, msgId) { chatHideCtx(); try { await sbSaveMessage(roomId, msgId); toast('Message saved.'); const t = state.chatThreads.find(x => x.id === roomId); if (t) { const m = t.messages.find(x => x.id === msgId); if (m) m.saved = true; renderMessages(); } } catch (err) { toast(err.message || 'Error'); } }
async function chatCtxUnsave(roomId, msgId) { chatHideCtx(); try { await sbSaveMessage(roomId, msgId); toast('Message unsaved.'); const t = state.chatThreads.find(x => x.id === roomId); if (t) { const m = t.messages.find(x => x.id === msgId); if (m) m.saved = false; renderMessages(); } } catch (err) { toast(err.message || 'Error'); } }
async function chatCtxReport(roomId, msgId) { chatHideCtx(); try { await sbReportMessage(roomId, msgId, 'Reported by user'); toast('Message reported.'); } catch (err) { toast(err.message || 'Error'); } }
async function chatToggleMute(roomId) {
  const t = state.chatThreads.find(x => x.id === roomId);
  if (!t) return;
  try { const d = await sbUpdateRoomPrefs(roomId, { muted: !t.muted }); t.muted = d.prefs && d.prefs.muted; render(); toast(t.muted ? 'Room muted' : 'Room unmuted'); } catch (err) { toast(err.message || 'Error'); }
}

/**
 * Builds the download URL for a message attachment.
 *
 * <p>The URL always comes from the server-provided `attachmentUrl` so that the
 * stored file reference is used. Rebuilding it from the display name would
 * break for every attachment, because files are stored under a unique name.</p>
 */
function messageAttachmentUrl(m, roomId) {
  const base = API.replace(/\/api$/, '');

  if (m.attachmentUrl) {
    return base + m.attachmentUrl;
  }

  return base + '/api/files/messages/' + roomId + '/' + encodeURIComponent(m.attachmentName || '');
}

const CHAT_FILE_MAX_BYTES = 10 * 1024 * 1024;

const CHAT_FILE_EXTS = [
  '.jpg', '.jpeg', '.png', '.gif', '.webp',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.txt', '.csv', '.zip',
  '.mp4', '.webm', '.mov', '.mkv', '.avi', '.mp3', '.wav', '.m4a', '.ogg'
];

/**
 * Validates a file chosen in the composer and shows a preview for images.
 * The same rules are enforced again by the backend.
 */
function chatFileSelected(input) {
  const file = input.files && input.files[0] ? input.files[0] : null;
  const preview = document.getElementById('chatFilePreview');

  if (!preview) {
    return;
  }

  if (!file) {
    preview.innerHTML = '';
    preview.style.display = 'none';
    return;
  }

  const name = (file.name || '').toLowerCase();
  const dot = name.lastIndexOf('.');
  const ext = dot >= 0 ? name.slice(dot) : '';

  if (CHAT_FILE_EXTS.indexOf(ext) === -1) {
    toast('That file type is not supported.');
    input.value = '';
    preview.innerHTML = '';
    preview.style.display = 'none';
    return;
  }

  if (file.size > CHAT_FILE_MAX_BYTES) {
    toast('Attachment must be 10 MB or smaller.');
    input.value = '';
    preview.innerHTML = '';
    preview.style.display = 'none';
    return;
  }

  if (file.type && file.type.startsWith('image/')) {
    const reader = new FileReader();

    reader.onload = function(e) {
      preview.innerHTML = '<img src="' + e.target.result + '" alt="" style="max-height: 60px; border-radius: 6px;">';
      preview.style.display = 'flex';
    };

    reader.readAsDataURL(file);
  } else {
    preview.innerHTML = '<span style="font-size: 12px;">📎 ' + esc(file.name) + '</span>';
    preview.style.display = 'flex';
  }
}

async function sendChatMessage(e, roomId) {
  e.preventDefault();
  const input = document.getElementById('chatInput');
  const fileInput = document.getElementById('chatFileInput');
  const txt = (input ? input.value.trim() : '');
  const file = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
  if (!txt && !file) return;
  const thread = state.chatThreads.find(x => x.id === roomId);
  const opts = {};
  if (window._chatReplyTo) { opts.replyTo = window._chatReplyTo; window._chatReplyTo = null; }
  try {
    let d;
    if (file) { opts.message = txt; d = await sbSendMessageFile(roomId, file, opts); }
    else if (window._chatEditId) { d = await sbEditMessage(roomId, window._chatEditId, txt); window._chatEditId = null; }
    else { d = await sbSendMessage(roomId, txt, opts); }
    if (d && d.message) {
      if (thread) {
        const exists = thread.messages.find(m => m.id === d.message.id);
        if (exists) { Object.assign(exists, mapMessage(d.message)); }
        else { thread.messages.push(mapMessage(d.message)); }
        thread.lastMsg = d.message.message || d.message.attachmentName || '';
        thread.time = prettyTime(d.message.createdAt);
      }
    }
    if (input) input.value = '';
    if (fileInput) fileInput.value = '';
    const preview = document.getElementById('chatFilePreview');
    if (preview) { preview.innerHTML = ''; preview.style.display = 'none'; }
    renderMessages();
    renderChatThreads();
  } catch (err) {
    toast('Failed to send: ' + (err.message || 'Could not send message.'));
  }
}

function chatInitials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  const first = (parts[0] || '?').charAt(0);
  const second = parts.length > 1 ? parts[1].charAt(0) : '';
  return (first + second).toUpperCase();
}

function chatAvatarMarkup(thread, size) {
  const px = Number(size) || 40;
  const style = 'width:' + px + 'px;height:' + px + 'px;font-size:' + Math.max(10, Math.round(px * 0.34)) + 'px;';
  const label = esc(chatInitials(thread && (thread.name || thread.avatar)));
  if (thread && thread.photoUrl) {
    return '<span class="sb-msg-avatar" style="' + style + '"><span class="sb-msg-avatar-fallback">' + label + '</span><img src="' + esc(thread.photoUrl) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'"></span>';
  }
  return '<span class="sb-msg-avatar" style="' + style + '">' + label + '</span>';
}

function chatPresenceLabel(thread) {
  if (!thread) return 'Offline';
  if (thread.online) return 'Online';
  if (thread.lastSeen) return 'Last seen ' + prettyDate(thread.lastSeen);
  return 'Offline';
}

function chatStartOfDay(value) {
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function chatListTimestamp(thread) {
  if (!thread || !thread.lastMsgAt) return (thread && thread.time) || '';
  const d = new Date(thread.lastMsgAt);
  if (isNaN(d.getTime())) return thread.time || '';
  const today = chatStartOfDay(new Date());
  const day = chatStartOfDay(d);
  const diff = Math.round((today - day) / 86400000);
  if (diff === 0) return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  if (diff === 1) return 'Yesterday';
  if (diff > 1 && diff < 7) return d.toLocaleDateString('en-IN', { weekday: 'short' });
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function chatSortedThreads() {
  const query = String(state.chatListQuery || '').trim().toLowerCase();
  const filter = state.chatListFilter || 'all';
  let list = (state.chatThreads || []).filter(function (thread) {
    if (filter === 'archived') return !!thread.archived;
    if (thread.archived) return false;
    if (filter === 'unread') return Number(thread.unread || 0) > 0;
    return true;
  });
  if (query) {
    list = list.filter(function (thread) {
      return String(thread.name || '').toLowerCase().includes(query) ||
        String(thread.lastMsg || '').toLowerCase().includes(query) ||
        String(thread.startup || '').toLowerCase().includes(query) ||
        String(thread.investor || '').toLowerCase().includes(query);
    });
  }
  return list.slice().sort(function (a, b) {
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
    const ta = a.lastMsgAt ? new Date(a.lastMsgAt).getTime() : 0;
    const tb = b.lastMsgAt ? new Date(b.lastMsgAt).getTime() : 0;
    if (ta !== tb) return tb - ta;
    return Number(b.id) - Number(a.id);
  });
}

function chatThreadMarkup(thread) {
  const active = String(thread.id) === String(state.activeChatRoom);
  const unread = Number(thread.unread || 0);
  let preview = thread.lastMsg || 'No messages yet';
  if (thread.lastMsgMine && preview && preview !== 'Message deleted') preview = 'You: ' + preview;
  const flags = (thread.pinned ? '<span class="sb-msg-thread-flag" title="Pinned">' + iconSvg('pin') + '</span>' : '') +
    (thread.muted ? '<span class="sb-msg-thread-flag" title="Muted">' + iconSvg('volume-x') + '</span>' : '');
  return '<button type="button" class="sb-msg-thread' + (active ? ' active' : '') + '" onclick="chatOpenThread(' + Number(thread.id) + ')" aria-current="' + (active ? 'true' : 'false') + '">' +
    '<span class="sb-msg-thread-avatar">' + chatAvatarMarkup(thread, 46) + (thread.online ? '<span class="sb-msg-online-dot" aria-label="Online"></span>' : '') + '</span>' +
    '<span class="sb-msg-thread-body">' +
      '<span class="sb-msg-thread-top"><b>' + esc(thread.name) + '</b><time>' + esc(chatListTimestamp(thread)) + '</time></span>' +
      '<span class="sb-msg-thread-bottom"><span class="sb-msg-thread-preview">' + esc(preview) + '</span>' + (unread > 0 ? '<span class="sb-msg-unread">' + (unread > 99 ? '99+' : unread) + '</span>' : '') + '</span>' +
      (flags ? '<span class="sb-msg-thread-flags">' + flags + '</span>' : '') +
    '</span>' +
  '</button>';
}

function chatThreadListMarkup() {
  const list = chatSortedThreads();
  if (!(state.chatThreads || []).length) {
    return '<div class="sb-msg-list-empty"><span class="sb-msg-empty-icon">' + iconSvg('messages') + '</span><b>No conversations yet</b><p>Open a founder or investor profile and choose Message to start.</p></div>';
  }
  if (!list.length) {
    return '<div class="sb-msg-list-empty"><span class="sb-msg-empty-icon">' + iconSvg('search') + '</span><b>No conversations match</b><p>Try a different search or filter.</p></div>';
  }
  return list.map(chatThreadMarkup).join('');
}

function chatFilterButtonMarkup(key, label, count) {
  const active = (state.chatListFilter || 'all') === key;
  return '<button type="button" class="sb-msg-filter' + (active ? ' active' : '') + '" onclick="chatSetListFilter(\'' + key + '\')" role="tab" aria-selected="' + (active ? 'true' : 'false') + '">' + esc(label) + '<span>' + count + '</span></button>';
}

function screenMessages() {
  const threads = state.chatThreads || [];
  let activeThread = threads.find(function (thread) { return String(thread.id) === String(state.activeChatRoom); }) || null;
  if (!activeThread && state.activeChatRoom) state.activeChatRoom = null;
  if (!activeThread && threads.length && window.innerWidth > 760 && !state.chatSuppressAutoOpen) {
    activeThread = threads[0];
    state.activeChatRoom = activeThread.id;
  }
  if (activeThread) setTimeout(chatEnsureActiveLoaded, 0);
  if (activeThread && state.chatScrollOnRender) {
    state.chatScrollOnRender = false;
    setTimeout(chatScrollToBottom, 0);
  }
  setTimeout(chatRenderUploadPreview, 0);
  const totalUnread = threads.reduce(function (sum, thread) { return sum + Number(thread.unread || 0); }, 0);
  const archivedCount = threads.filter(function (thread) { return !!thread.archived; }).length;
  const unreadCount = threads.filter(function (thread) { return !thread.archived && Number(thread.unread || 0) > 0; }).length;
  const allCount = threads.filter(function (thread) { return !thread.archived; }).length;
  const listHTML = chatThreadListMarkup();
  const chatHTML = activeThread ? chatPaneMarkup(activeThread) : chatEmptyMarkup(threads.length);
  const detailsHTML = activeThread && state.chatShowDetails ? chatDetailsMarkup(activeThread) : '';
  return '<div class="sb-msg-page">' +
    '<div class="sb-msg-workspace' + (state.chatShowDetails ? ' details-open' : '') + (state.chatMobilePane === 'chat' ? ' mobile-chat' : '') + '">' +
      '<aside class="sb-msg-sidebar" aria-label="Conversations">' +
        '<div class="sb-msg-side-head">' +
          '<div><h1>Messages</h1><p><span id="sbMsgListCount">' + threads.length + '</span> conversations' + (totalUnread ? ' &middot; ' + totalUnread + ' unread' : '') + '</p></div>' +
          '<button type="button" class="sb-msg-icon-btn sb-msg-new" onclick="chatStartNew()" title="Start a new conversation" aria-label="Start a new conversation">' + iconSvg('plus') + '</button>' +
        '</div>' +
        '<div class="sb-msg-list-tools">' +
          '<label class="sb-msg-search-field">' + iconSvg('search') +
            '<input id="sbMsgListSearch" type="search" placeholder="Search conversations" value="' + esc(state.chatListQuery || '') + '" oninput="chatListSearch(this.value)" aria-label="Search conversations">' +
          '</label>' +
          '<div class="sb-msg-filter-row" role="tablist" aria-label="Conversation filters">' +
            chatFilterButtonMarkup('all', 'All', allCount) +
            chatFilterButtonMarkup('unread', 'Unread', unreadCount) +
            chatFilterButtonMarkup('archived', 'Archived', archivedCount) +
          '</div>' +
        '</div>' +
        '<div class="sb-msg-thread-list" id="sbMsgThreadList">' + listHTML + '</div>' +
      '</aside>' +
      chatHTML +
      detailsHTML +
    '</div>' +
  '</div>';
}

function chatEmptyMarkup(hasThreads) {
  return '<section class="sb-msg-chat sb-msg-chat-empty">' +
    '<div class="sb-msg-empty">' +
      '<span class="sb-msg-empty-icon">' + iconSvg(hasThreads ? 'messages' : 'users') + '</span>' +
      '<h2>' + (hasThreads ? 'Select a conversation' : 'No conversations yet') + '</h2>' +
      '<p>' + (hasThreads ? 'Choose a conversation from the list to read and reply.' : 'Open a founder or investor profile and choose Message to start a private conversation.') + '</p>' +
      '<button type="button" class="btn primary" onclick="chatStartNew()">' + iconSvg(hasThreads ? 'plus' : 'compass') + (hasThreads ? ' Start a conversation' : (state.user.role === 'INVESTOR' ? ' Discover startups' : ' Find investors')) + '</button>' +
    '</div>' +
  '</section>';
}

function chatPaneMarkup(thread) {
  const blocked = thread.blockedByMe || thread.blockedMe;
  const presence = chatPresenceLabel(thread);
  return '<section class="sb-msg-chat" aria-label="Conversation with ' + esc(thread.name) + '">' +
    '<header class="sb-msg-chat-head">' +
      '<button type="button" class="sb-msg-icon-btn sb-msg-back" onclick="chatBackToList()" title="Back to conversations" aria-label="Back to conversations">' + iconSvg('arrow-left') + '</button>' +
      chatAvatarMarkup(thread, 42) +
      '<div class="sb-msg-chat-identity">' +
        '<b>' + esc(thread.name) + '</b>' +
        '<span id="sbMsgPresence" class="sb-msg-presence' + (thread.online ? ' online' : '') + '"><span class="sb-msg-presence-dot"></span>' + esc(presence) + '</span>' +
      '</div>' +
      '<div class="sb-msg-chat-actions">' +
        '<button type="button" class="sb-msg-icon-btn' + (state.chatSearchOpen ? ' active' : '') + '" onclick="chatToggleSearch()" title="Search in conversation" aria-label="Search in conversation">' + iconSvg('search') + '</button>' +

        '<button type="button" class="sb-msg-icon-btn' + (state.chatShowDetails ? ' active' : '') + '" onclick="chatToggleDetails()" title="Conversation details" aria-label="Conversation details">' + sbContactIcon() + '</button>' +
      '</div>' +
    '</header>' +
    (state.chatSearchOpen ? chatSearchPanelMarkup(thread) : '') +
    '<div id="sbMsgRealtimeBanner" class="sb-msg-realtime' + (state.chatRealtimeConnected ? '' : ' show') + '">' + iconSvg('alert') + '<span>Reconnecting live updates...</span></div>' +
    '<div class="sb-msg-messages" id="sbMsgScroll">' + (state.chatMessagesLoading ? chatMessagesSkeleton() : chatMessagesHtml(thread)) + '</div>' +
    (blocked ? chatBlockedComposerMarkup(thread) : chatComposerMarkup(thread)) +
  '</section>';
}

function chatMessagesSkeleton() {
  return '<div class="sb-msg-skeleton" aria-label="Loading messages">' +
    '<span class="sb-msg-skeleton-row in"></span><span class="sb-msg-skeleton-row out"></span><span class="sb-msg-skeleton-row in short"></span><span class="sb-msg-skeleton-row out"></span>' +
  '</div>';
}

function chatBlockedComposerMarkup(thread) {
  return '<div class="sb-msg-composer sb-msg-composer-blocked">' +
    iconSvg('shield') +
    '<div><b>' + (thread.blockedByMe ? 'You blocked this user' : 'Messaging is unavailable') + '</b><p>' + (thread.blockedByMe ? 'Unblock this user from conversation details to send messages again.' : 'You cannot send messages while a block is active in this conversation.') + '</p></div>' +
  '</div>';
}

function chatComposerMarkup(thread) {
  let draft = state.chatDrafts[thread.id] || '';
  if (window._chatEditId) {
    const editing = (thread.messages || []).find(function (message) { return String(message.id) === String(window._chatEditId); });
    if (editing) draft = editing.text || '';
  }
  return '<div class="sb-msg-composer">' +
    '<div id="sbMsgComposerNotices">' + chatComposerNoticesHtml(thread) + '</div>' +
    '<div id="sbMsgUploadPreview" class="sb-msg-upload-preview" style="display:none;"></div>' +
    '<form id="sbMsgComposerForm" class="sb-msg-composer-form" onsubmit="sendChatMessage(event,' + Number(thread.id) + ')">' +
      '<input type="file" id="sbMsgFileInput" class="sb-msg-file-input" accept="' + esc(CHAT_FILE_EXTS.join(',')) + '" onchange="chatFileSelected(this)">' +
      '<input type="file" id="sbMsgCameraInput" class="sb-msg-file-input" accept="image/*" capture="environment" onchange="chatFileSelected(this)">' +
      '<button type="button" class="sb-msg-icon-btn sb-msg-attach" onclick="document.getElementById(\'sbMsgFileInput\').click()" title="Attach a file" aria-label="Attach a file">' + iconSvg('paperclip') + '</button>' +
      '<button type="button" class="sb-msg-icon-btn sb-msg-camera" onclick="document.getElementById(\'sbMsgCameraInput\').click()" title="Take a photo" aria-label="Take a photo">' + iconSvg('camera') + '</button>' +
      '<textarea id="chatInput" class="sb-msg-input" rows="1" placeholder="Message" oninput="chatOnType(this,' + Number(thread.id) + ')" onkeydown="chatComposerKey(event,' + Number(thread.id) + ')" aria-label="Message">' + esc(draft) + '</textarea>' +
      '<button id="sbMsgSendBtn" class="sb-msg-send" type="submit" title="Send message" aria-label="Send message">' + iconSvg('send') + '</button>' +
    '</form>' +
    '<div class="sb-msg-composer-hint">Enter to send &middot; Shift + Enter for a new line</div>' +
  '</div>';
}

function chatComposerNoticesHtml(thread) {
  let html = '';
  if (window._chatReplyTo) {
    const message = (thread.messages || []).find(function (item) { return String(item.id) === String(window._chatReplyTo); });
    const text = message ? (message.text || message.attachmentName || '') : '';
    html += '<div class="sb-msg-reply-bar">' + iconSvg('reply') +
      '<div><b>Replying to ' + esc(message ? message.sender : 'message') + '</b><span>' + esc(text.slice(0, 140)) + '</span></div>' +
      '<button type="button" class="sb-msg-icon-btn" onclick="chatCancelReply()" aria-label="Cancel reply">' + iconSvg('close') + '</button>' +
    '</div>';
  }
  if (window._chatEditId) {
    const message = (thread.messages || []).find(function (item) { return String(item.id) === String(window._chatEditId); });
    html += '<div class="sb-msg-reply-bar sb-msg-edit-bar">' + iconSvg('edit') +
      '<div><b>Editing message</b><span>' + esc(message ? (message.text || '').slice(0, 140) : '') + '</span></div>' +
      '<button type="button" class="sb-msg-icon-btn" onclick="chatCancelEdit()" aria-label="Cancel edit">' + iconSvg('close') + '</button>' +
    '</div>';
  }
  return html;
}

function chatRenderUploadPreview() {
  const el = document.getElementById('sbMsgUploadPreview');
  if (!el) return;
  const upload = state.chatUpload;
  if (!upload) {
    el.innerHTML = '';
    el.style.display = 'none';
    return;
  }
  el.innerHTML = '<span class="sb-msg-upload-thumb">' + (upload.previewUrl ? '<img src="' + esc(upload.previewUrl) + '" alt="">' : iconSvg('file')) + '</span>' +
    '<span class="sb-msg-upload-meta"><b>' + esc(upload.name) + '</b><small>' + esc(formatSize(upload.size)) + '</small></span>' +
    '<button type="button" class="sb-msg-icon-btn" onclick="chatClearUpload()" aria-label="Remove attachment">' + iconSvg('close') + '</button>';
  el.style.display = 'flex';
}

function chatDayKey(value) {
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
}

function chatDayLabel(value) {
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  const today = chatStartOfDay(new Date());
  const day = chatStartOfDay(d);
  const diff = Math.round((today - day) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}

function chatMessagesHtml(thread) {
  const messages = thread.messages || [];
  let html = '';
  if (thread.hasMore) {
    html += '<button type="button" class="sb-msg-load-more" onclick="chatLoadOlder()"' + (state.chatLoadingOlder ? ' disabled' : '') + '>' + (state.chatLoadingOlder ? 'Loading...' : 'Load earlier messages') + '</button>';
  }
  if (!messages.length) {
    html += '<div class="sb-msg-chat-empty-state"><span class="sb-msg-empty-icon">' + iconSvg('messages') + '</span><b>No messages yet</b><p>Send the first message to start the conversation.</p></div>';
  } else {
    let lastDay = '';
    messages.forEach(function (message, index) {
      const day = chatDayKey(message.createdAt);
      if (day && day !== lastDay) {
        html += '<div class="sb-msg-day"><span>' + esc(chatDayLabel(message.createdAt)) + '</span></div>';
        lastDay = day;
      }
      html += chatMessageMarkup(message, thread, messages[index - 1]);
    });
  }
  html += '<div id="chatTypingIndicator" class="sb-msg-typing' + (state.chatTypingName ? ' show' : '') + '">' + esc(state.chatTypingName || '') + (state.chatTypingName ? ' is typing...' : '') + '</div>';
  return html;
}

function chatStatusInfo(message) {
  if (message.status === 'failed') return { key: 'failed', label: 'Failed', icon: iconSvg('alert') };
  if (message.status === 'sending') return { key: 'sending', label: 'Sending', icon: iconSvg('clock') };
  if (message.seen) return { key: 'seen', label: 'Seen', icon: iconSvg('check-check') };
  if (message.delivered) return { key: 'delivered', label: 'Delivered', icon: iconSvg('check-check') };
  return { key: 'sent', label: 'Sent', icon: iconSvg('check') };
}

function chatReplyQuote(message, thread) {
  const replied = (thread.messages || []).find(function (item) { return String(item.id) === String(message.replyTo); });
  const sender = replied ? replied.sender : '';
  const text = replied ? (replied.text || replied.attachmentName || '') : (message.replyPreview || '');
  return '<div class="sb-msg-reply-quote">' + iconSvg('reply') + '<span>' + (sender ? '<b>' + esc(sender) + '</b> ' : '') + esc(String(text).slice(0, 140)) + '</span></div>';
}

function chatAttachmentMarkup(message, thread) {
  if (!message.attachmentName && !message.attachmentUrl) return '';
  const url = message.localPreviewUrl || messageAttachmentUrl(message, thread.id);
  const type = String(message.attachmentType || '').toLowerCase();
  const name = message.attachmentName || 'Attachment';
  if (!url) {
    return '<div class="sb-msg-file-card pending">' + iconSvg('file') + '<span><b>' + esc(name) + '</b><small>' + esc(formatSize(message.attachmentSize || 0)) + '</small></span></div>';
  }
  if (type.indexOf('image/') === 0) {
    return '<a class="sb-msg-image" href="' + esc(url) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()"><img src="' + esc(url) + '" alt="' + esc(name) + '" loading="lazy"></a>';
  }
  if (type.indexOf('video/') === 0) {
    return '<video class="sb-msg-video" src="' + esc(url) + '" controls preload="metadata" onclick="event.stopPropagation()"></video>';
  }
  if (type.indexOf('audio/') === 0) {
    return '<audio class="sb-msg-audio" src="' + esc(url) + '" controls preload="metadata" onclick="event.stopPropagation()"></audio>';
  }
  return '<a class="sb-msg-file-card" href="' + esc(url) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">' +
    iconSvg('file') +
    '<span><b>' + esc(name) + '</b><small>' + esc(formatSize(message.attachmentSize || 0)) + '</small></span>' +
    '<span class="sb-msg-file-download">' + iconSvg('download') + '</span>' +
  '</a>';
}

function chatMessageMarkup(message, thread, previous) {
  const mine = !!message.mine;
  const deleted = !!message.deletedForEveryone;
  const status = chatStatusInfo(message);
  const time = esc(message.time || prettyTime(message.createdAt));
  const progress = message.status === 'sending' && message.uploadProgress != null ? Math.max(0, Math.min(100, Math.round(message.uploadProgress))) : null;
  const reactions = (message.reactions && message.reactions.length) ?
    '<div class="sb-msg-reactions">' + message.reactions.map(function (reaction) {
      return '<button type="button" class="sb-msg-reaction' + (reaction.mine ? ' mine' : '') + '" onclick="event.stopPropagation();chatReactMsg(' + Number(thread.id) + ',' + Number(message.id) + ',\'' + esc(reaction.emoji) + '\')">' + esc(reaction.emoji) + ' <span>' + Number(reaction.count || 0) + '</span></button>';
    }).join('') + '</div>' : '';
  const flags = (message.pinned ? '<span title="Pinned">' + iconSvg('pin') + '</span>' : '') + (message.saved ? '<span title="Saved">' + iconSvg('saved') + '</span>' : '');
  const sender = !mine && thread.isGroup === true ? '<span class="sb-msg-sender">' + esc(message.sender || thread.name) + '</span>' : '';
  const forwarded = message.type === 'FORWARD' ? '<span class="sb-msg-forwarded">Forwarded</span>' : '';
  const edited = message.edited ? '<span>Edited</span>' : '';
  const body = deleted ?
    '<div class="sb-msg-deleted">This message was deleted</div>' :
    sender + forwarded + (message.replyTo ? chatReplyQuote(message, thread) : '') +
    (message.text ? '<div class="sb-msg-text">' + esc(message.text) + '</div>' : '') +
    chatAttachmentMarkup(message, thread);
  const failure = message.status === 'failed' ?
    '<div class="sb-msg-failure">' + iconSvg('alert') + '<span>' + esc(message.error || 'Message was not sent') + '</span><button type="button" onclick="event.stopPropagation();chatRetryMessage(this.closest(\'.sb-msg-row\').dataset.tempId)">Retry</button></div>' : '';
  return '<div class="sb-msg-row ' + (mine ? 'out' : 'in') + (message.status === 'failed' ? ' failed' : '') + '" data-msg-id="' + esc(String(message.id)) + '" data-temp-id="' + esc(String(message.tempId || '')) + '">' +
    (!mine ? '<span class="sb-msg-row-avatar">' + chatAvatarMarkup(thread, 30) + '</span>' : '') +
    '<div class="sb-msg-bubble ' + (mine ? 'out' : 'in') + '" onclick="chatShowCtx(event,this.dataset.msgId,' + Number(thread.id) + ',' + mine + ')">' +
      body +
      (progress != null ? '<div class="sb-msg-progress"><span class="sb-msg-progress-fill" style="width:' + progress + '%"></span></div><span class="sb-msg-progress-label">' + progress + '%</span>' : '') +
      reactions +
      '<div class="sb-msg-meta"><span class="sb-msg-time">' + time + '</span>' + edited + flags + (mine ? '<span class="sb-msg-status ' + status.key + '" title="' + status.label + '">' + status.icon + '<span>' + status.label + '</span></span>' : '') + '</div>' +
      failure +
    '</div>' +
  '</div>';
}

function chatSearchPanelMarkup(thread) {
  return '<div class="sb-msg-inchat-search">' +
    '<div class="sb-msg-inchat-field">' + iconSvg('search') +
      '<input id="sbMsgRoomSearch" type="search" placeholder="Search this conversation" value="' + esc(state.chatSearchQuery || '') + '" oninput="chatRoomSearchInput(this.value)" aria-label="Search this conversation">' +
      '<button type="button" class="sb-msg-icon-btn" onclick="chatToggleSearch()" aria-label="Close search">' + iconSvg('close') + '</button>' +
    '</div>' +
    '<div id="sbMsgSearchResults" class="sb-msg-search-results">' + chatSearchResultsMarkup(thread) + '</div>' +
  '</div>';
}

function chatHighlight(text, query) {
  const value = String(text || '');
  const q = String(query || '').trim();
  if (!q) return esc(value);
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return value.split(new RegExp('(' + escaped + ')', 'ig')).map(function (part, index) {
    return index % 2 ? '<mark>' + esc(part) + '</mark>' : esc(part);
  }).join('');
}

function chatSearchResultsMarkup(thread) {
  const query = String(state.chatSearchQuery || '').trim();
  if (!query) return '<p class="sb-msg-search-hint">Type to search messages in this conversation.</p>';
  if (state.chatSearchLoading) return '<p class="sb-msg-search-hint">Searching...</p>';
  const store = state.chatSearchResults;
  if (!store || String(store.roomId) !== String(thread.id)) return '<p class="sb-msg-search-hint">Searching...</p>';
  if (!store.items.length) return '<p class="sb-msg-search-hint">No messages found for "' + esc(query) + '".</p>';
  return store.items.slice(0, 20).map(function (item) {
    const message = item.message || {};
    const text = message.deletedForEveryone ? 'Message deleted' : (message.message || message.attachmentName || '');
    return '<button type="button" class="sb-msg-search-hit" onclick="chatJumpToMessage(' + Number(message.id) + ')">' +
      '<span class="sb-msg-search-hit-top"><b>' + esc(message.sender || thread.name) + '</b><time>' + esc(prettyDate(message.createdAt)) + '</time></span>' +
      '<span class="sb-msg-search-hit-text">' + chatHighlight(text, query) + '</span>' +
    '</button>';
  }).join('');
}

function chatDetailsMarkup(thread) {
  const details = state.chatDetails && String(state.chatDetails.roomId) === String(thread.id) ? state.chatDetails : null;
  const other = details && details.otherUser ? details.otherUser : null;
  const name = other ? other.name : thread.name;
  const role = other ? other.role : (state.user.role === 'INVESTOR' ? 'ENTREPRENEUR' : 'INVESTOR');
  const subtitle = other ? [other.title, other.company].filter(Boolean).join(' &middot; ') : [thread.startup, thread.investor].filter(Boolean).join(' &middot; ');
  const tab = state.chatDetailsTab || 'overview';
  const attachments = details ? (details.attachments || []) : [];
  const sharedCount = details ? Number(details.sharedCount || attachments.length) : 0;
  let body = '';
  if (state.chatDetailsLoading || !details) {
    body = '<div class="sb-msg-details-loading"><span></span><span></span><span></span></div>';
  } else if (tab === 'media') {
    body = chatDetailsMediaMarkup(attachments, thread);
  } else if (tab === 'files') {
    body = chatDetailsFilesMarkup(attachments, thread);
  } else {
    body = '<div class="sb-msg-detail-profile">' + chatAvatarMarkup({ name: name, photoUrl: other ? other.photoUrl : thread.photoUrl }, 64) +
      '<b>' + esc(name) + '</b>' +
      (subtitle ? '<span>' + subtitle + '</span>' : '') +
      '<small class="sb-msg-detail-presence' + (other && other.online ? ' online' : '') + '"><span></span>' + esc(other && other.online ? 'Online' : (other && other.lastSeen ? 'Last seen ' + prettyDate(other.lastSeen) : 'Offline')) + '</small>' +
    '</div>' +
    '<div class="sb-msg-detail-section"><h3>Conversation</h3>' +
      chatDetailRow('Role', String(role || '').charAt(0) + String(role || '').slice(1).toLowerCase()) +
      chatDetailRow('Startup', thread.startup || 'Not linked') +
      chatDetailRow('Investor', thread.investor || 'Not linked') +
      chatDetailRow('Status', thread.status || 'Active') +
      chatDetailRow('Shared files', String(sharedCount)) +
    '</div>' +
    '<div class="sb-msg-detail-section"><h3>Preferences</h3>' +
      chatDetailToggle('Mute notifications', thread.muted, 'chatSetPref(\'muted\',' + (!thread.muted) + ')', thread.muted ? 'volume-x' : 'volume') +
      chatDetailToggle('Pin conversation', thread.pinned, 'chatSetPref(\'pinned\',' + (!thread.pinned) + ')', 'pin') +
      chatDetailToggle('Archive conversation', thread.archived, 'chatSetPref(\'archived\',' + (!thread.archived) + ')', 'archive') +
    '</div>' +
    '<div class="sb-msg-detail-section sb-msg-detail-danger"><h3>Manage</h3>' +
      (thread.otherUserId ? '<button type="button" class="sb-msg-detail-action danger-soft" onclick="chatBlockToggle(' + Number(thread.id) + ')">' + iconSvg('shield') + '<span>' + (thread.blockedByMe ? 'Unblock user' : 'Block user') + '</span></button>' : '') +
      '<button type="button" class="sb-msg-detail-action danger" onclick="chatDeleteConversation(' + Number(thread.id) + ')">' + iconSvg('trash') + '<span>Delete conversation</span></button>' +
    '</div>';
  }
  return '<aside class="sb-msg-details" aria-label="Conversation details">' +
    '<div class="sb-msg-details-head"><div><b>Conversation details</b><small>' + esc(thread.name) + '</small></div><button type="button" class="sb-msg-icon-btn" onclick="chatToggleDetails()" aria-label="Close details">' + iconSvg('close') + '</button></div>' +
    '<div class="sb-msg-detail-tabs" role="tablist">' +
      '<button type="button" class="' + (tab === 'overview' ? 'active' : '') + '" onclick="chatDetailsTab(\'overview\')">Overview</button>' +
      '<button type="button" class="' + (tab === 'media' ? 'active' : '') + '" onclick="chatDetailsTab(\'media\')">Media</button>' +
      '<button type="button" class="' + (tab === 'files' ? 'active' : '') + '" onclick="chatDetailsTab(\'files\')">Files</button>' +
    '</div>' +
    '<div class="sb-msg-details-body">' + body + '</div>' +
  '</aside>';
}

function chatDetailRow(label, value) {
  return '<div class="sb-msg-detail-row"><span>' + esc(label) + '</span><b>' + esc(value || 'Not set') + '</b></div>';
}

function chatDetailToggle(label, active, action, icon) {
  return '<button type="button" class="sb-msg-detail-action" onclick="' + action + '">' + iconSvg(icon) + '<span>' + esc(label) + '</span><i class="sb-msg-switch' + (active ? ' on' : '') + '" aria-hidden="true"></i></button>';
}

function chatDetailsMediaMarkup(attachments, thread) {
  const media = (attachments || []).filter(function (message) {
    const type = String(message.attachmentType || '').toLowerCase();
    return !message.deletedForEveryone && (type.indexOf('image/') === 0 || type.indexOf('video/') === 0);
  });
  if (!media.length) return '<div class="sb-msg-detail-empty">' + iconSvg('image') + '<b>No shared media</b><p>Photos and videos shared in this conversation will appear here.</p></div>';
  return '<div class="sb-msg-media-grid">' + media.map(function (message) {
    const url = messageAttachmentUrl(message, thread.id);
    const type = String(message.attachmentType || '').toLowerCase();
    if (type.indexOf('image/') === 0) {
      return '<a href="' + esc(url) + '" target="_blank" rel="noopener" class="sb-msg-media-tile" title="' + esc(message.attachmentName) + '"><img src="' + esc(url) + '" alt="' + esc(message.attachmentName) + '" loading="lazy"></a>';
    }
    return '<a href="' + esc(url) + '" target="_blank" rel="noopener" class="sb-msg-media-tile is-video" title="' + esc(message.attachmentName) + '"><video src="' + esc(url) + '" muted preload="metadata"></video><span>' + iconSvg('video') + '</span></a>';
  }).join('') + '</div>';
}

function chatDetailsFilesMarkup(attachments, thread) {
  const files = (attachments || []).filter(function (message) {
    const type = String(message.attachmentType || '').toLowerCase();
    return !message.deletedForEveryone && type.indexOf('image/') !== 0 && type.indexOf('video/') !== 0;
  });
  if (!files.length) return '<div class="sb-msg-detail-empty">' + iconSvg('file') + '<b>No shared files</b><p>Documents and other files shared here will appear in this list.</p></div>';
  return '<div class="sb-msg-detail-files">' + files.map(function (message) {
    return '<a class="sb-msg-detail-file" href="' + esc(messageAttachmentUrl(message, thread.id)) + '" target="_blank" rel="noopener">' +
      '<span class="sb-msg-detail-file-icon">' + iconSvg('file') + '</span>' +
      '<span><b>' + esc(message.attachmentName) + '</b><small>' + esc(formatSize(message.attachmentSize || 0)) + ' &middot; ' + esc(prettyDate(message.createdAt)) + '</small></span>' +
      iconSvg('download') +
    '</a>';
  }).join('') + '</div>';
}

async function chatLoadMessagesFor(roomId, reset) {
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  if (!thread) return false;
  try {
    const data = await sbLoadMessages(roomId, null, 100);
    const mapped = (data.messages || []).map(mapMessage);
    thread.messages = mapped;
    thread.messagesLoaded = true;
    thread.hasMore = !!data.hasMore;
    thread.unread = Number(data.unread || 0);
    if (mapped.length) {
      const last = mapped[mapped.length - 1];
      thread.lastMsg = last.text || last.attachmentName || '';
      thread.lastMsgAt = last.createdAt;
      thread.lastMsgMine = !!last.mine;
    }
    return true;
  } catch (err) {
    thread.messagesLoaded = true;
    toast('Could not load messages: ' + (err.message || 'Please try again.'));
    return false;
  }
}

async function chatEnsureActiveLoaded() {
  if (state.view !== 'messages') return;
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  if (!thread || thread.messagesLoaded || state.chatMessagesLoading) return;
  state.chatMessagesLoading = true;
  renderMessages();
  await chatLoadMessagesFor(thread.id, true);
  state.chatMessagesLoading = false;
  if (state.view !== 'messages') return;
  render();
  setTimeout(chatScrollToBottom, 0);
  chatMarkActiveRead();
}

async function chatOpenThread(roomId) {
  roomId = Number(roomId);
  const previous = (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  const currentInput = document.getElementById('chatInput');
  if (previous && previous.id !== roomId && currentInput && !window._chatEditId) state.chatDrafts[previous.id] = currentInput.value;
  state.activeChatRoom = roomId;
  state.chatSuppressAutoOpen = false;
  state.chatMobilePane = 'chat';
  state.chatShowDetails = false;
  state.chatDetails = null;
  state.chatDetailsLoading = false;
  state.chatSearchOpen = false;
  state.chatSearchQuery = '';
  state.chatSearchResults = null;
  state.chatTypingName = '';
  // Reset scroll state so the previous conversation's pinned-to-bottom
  // flag does not carry over to the newly selected conversation.
  _chatPinnedToBottom = true;
  window._chatReplyTo = null;
  window._chatEditId = null;
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  if (thread && thread.messagesLoaded) {
    state.chatMessagesLoading = false;
    render();
    setTimeout(chatScrollToBottom, 0);
    chatMarkActiveRead();
    return;
  }
  state.chatMessagesLoading = true;
  render();
  await chatLoadMessagesFor(roomId, true);
  state.chatMessagesLoading = false;
  render();
  setTimeout(chatScrollToBottom, 0);
  chatMarkActiveRead();
}

function chatBackToList() {
  state.chatMobilePane = 'list';
  state.chatShowDetails = false;
  render();
}

function chatStartNew() {
  chatOpenNewChatPopup();
}

/**
 * New Chat (+) popup: shows eligible members (accepted investment requests)
 * and lets the user open a conversation with one of them.
 */
async function chatOpenNewChatPopup() {
  let members = [];
  try {
    members = await sbGetEligibleMembers();
  } catch (err) {
    toast('Could not load eligible members: ' + (err.message || 'Please try again.'));
    return;
  }
  members = members || [];
  const myRole = state.user && state.user.role;
  const isEnt = myRole === 'ENTREPRENEUR';

  let html = '<div class="sb-new-chat-popup" style="padding:16px;">';
  html += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">';
  html += '<input type="search" id="sbNewChatSearch" placeholder="Search by name or startup..."';
  html += ' style="flex:1;padding:8px 12px;border:1px solid var(--border-color,#E5E7EB);border-radius:8px;background:var(--surface-color,#FFFFFF);color:var(--text-color,#111111);font-size:13px;"';
  html += ' oninput="chatFilterNewChat(this.value)">';
  html += '</div>';
  html += '<div id="sbNewChatList" style="max-height:340px;overflow-y:auto;border:1px solid var(--border-color,#E5E7EB);border-radius:8px;background:var(--surface-color,#FFFFFF);">';
  if (members.length === 0) {
    html += '<div style="padding:20px;text-align:center;color:var(--text-muted,#666666);font-size:13px;">';
    html += 'No eligible members found.';
    html += '<div style="margin-top:8px;font-size:12px;">You can message founders or investors after an accepted investment request.</div>';
    html += '</div>';
  } else {
    members.forEach(function (m) {
      const otherRole = String(m.role || '');
      const showStartup = isEnt ? (m.startup || '') : '';
      const initials = (m.name || '?').split(' ').map(function (p) { return p[0]; }).join('').substring(0, 2).toUpperCase();
      const photoUrl = m.photoUrl || '';
      const avatarHtml = photoUrl
        ? '<img src="' + esc(photoUrl) + '" style="width:40px;height:40px;border-radius:50%;object-fit:cover;">'
        : '<div style="width:40px;height:40px;border-radius:50%;background:var(--primary,#638FCE);color:#FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;">' + esc(initials) + '</div>';
      html += '<div class="sb-new-chat-member" style="display:flex;align-items:center;gap:12px;padding:12px;border-bottom:1px solid var(--border-subtle,#F3F4F6);cursor:pointer;" onclick="chatNewChatSendMessage(' + Number(m.id) + ', \'' + esc(String(m.name || '').replace(/'/g, "\\'")) + '\')">';
      html += '<div style="flex-shrink:0;">' + avatarHtml + '</div>';
      html += '<div style="flex:1;min-width:0;">';
      html += '<div style="font-weight:600;font-size:14px;color:var(--text-color,#111111);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(m.name || 'Member') + '</div>';
      html += '<div style="font-size:11.5px;color:var(--text-muted,#666666);display:flex;align-items:center;gap:6px;margin-top:2px;">';
      html += '<span style="background:var(--surface-2,#F3F4F6);color:var(--text-muted,#666666);padding:1px 6px;border-radius:10px;font-size:10px;">' + esc(otherRole) + '</span>';
      if (showStartup) {
        html += '<span style="font-size:10px;">&middot; ' + esc(showStartup) + '</span>';
      }
      html += '</div>';
      html += '</div>';
      html += '<button class="btn sm primary" style="flex-shrink:0;">Send Message</button>';
      html += '</div>';
    });
  }
  html += '</div>';
  html += '<div style="margin-top:12px;font-size:12px;color:var(--text-muted,#666666);">';
  html += 'Only members with accepted investment requests appear here.';
  html += '</div>';
  html += '</div>';

  openModal('New Chat', html);
}

function chatFilterNewChat(query) {
  const q = String(query || '').toLowerCase().trim();
  const list = document.getElementById('sbNewChatList');
  if (!list) return;
  const members = list.querySelectorAll('.sb-new-chat-member');
  members.forEach(function (el) {
    const text = el.innerText.toLowerCase();
    el.style.display = text.includes(q) ? '' : 'none';
  });
}

async function chatNewChatSendMessage(targetId, targetName) {
  closeModal();
  await openSendMessageModal(targetId, targetName);
}

function chatSetListFilter(filter) {
  state.chatListFilter = filter === 'unread' || filter === 'archived' ? filter : 'all';
  render();
}

function chatListSearch(value) {
  state.chatListQuery = value || '';
  renderChatThreads();
}

function chatClearListSearch() {
  state.chatListQuery = '';
  const input = document.getElementById('sbMsgListSearch');
  if (input) input.value = '';
  renderChatThreads();
}

function chatToggleSearch() {
  state.chatSearchOpen = !state.chatSearchOpen;
  state.chatSearchQuery = '';
  state.chatSearchResults = null;
  state.chatSearchLoading = false;
  render();
  if (state.chatSearchOpen) setTimeout(function () { const input = document.getElementById('sbMsgRoomSearch'); if (input) input.focus(); }, 30);
}

function chatRoomSearchInput(value) {
  state.chatSearchQuery = value || '';
  state.chatSearchResults = null;
  state.chatSearchLoading = !!String(value || '').trim();
  const results = document.getElementById('sbMsgSearchResults');
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  if (results && thread) results.innerHTML = chatSearchResultsMarkup(thread);
  clearTimeout(window._chatRoomSearchTimer);
  if (!String(value || '').trim()) {
    state.chatSearchLoading = false;
    if (results && thread) results.innerHTML = chatSearchResultsMarkup(thread);
    return;
  }
  window._chatRoomSearchTimer = setTimeout(chatRunRoomSearch, 260);
}

async function chatRunRoomSearch() {
  const roomId = state.activeChatRoom;
  const query = String(state.chatSearchQuery || '').trim();
  if (!roomId || !query) return;
  state.chatSearchLoading = true;
  try {
    const data = await sbRoomSearch(roomId, query);
    if (String(state.activeChatRoom) !== String(roomId) || String(state.chatSearchQuery || '').trim() !== query) return;
    state.chatSearchResults = { roomId: roomId, items: data.results || [] };
  } catch (err) {
    if (String(state.activeChatRoom) === String(roomId)) {
      state.chatSearchResults = { roomId: roomId, items: [] };
      toast('Search failed: ' + (err.message || 'Please try again.'));
    }
  } finally {
    if (String(state.activeChatRoom) === String(roomId)) {
      state.chatSearchLoading = false;
      const results = document.getElementById('sbMsgSearchResults');
      const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
      if (results && thread) results.innerHTML = chatSearchResultsMarkup(thread);
    }
  }
}

function chatMergeOlder(thread, older) {
  const existing = new Set((thread.messages || []).map(function (message) { return String(message.id); }));
  const additions = older.filter(function (message) { return !existing.has(String(message.id)); });
  thread.messages = additions.concat(thread.messages || []);
}

async function chatJumpToMessage(messageId) {
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  if (!thread) return;
  let target = (thread.messages || []).find(function (message) { return String(message.id) === String(messageId); });
  if (!target) {
    let before = thread.messages && thread.messages.length ? thread.messages[0].id : null;
    for (let page = 0; page < 6 && before; page += 1) {
      try {
        const data = await sbLoadMessages(thread.id, before, 100);
        const older = (data.messages || []).map(mapMessage);
        if (!older.length) break;
        chatMergeOlder(thread, older);
        thread.hasMore = !!data.hasMore;
        before = older[0].id;
        target = thread.messages.find(function (message) { return String(message.id) === String(messageId); });
        if (target) break;
      } catch (err) {
        break;
      }
    }
  }
  if (!target) {
    toast('That message is outside the loaded conversation history.');
    return;
  }
  state.chatSearchOpen = false;
  state.chatSearchQuery = '';
  state.chatSearchResults = null;
  state.chatMobilePane = 'chat';
  render();
  setTimeout(function () {
    const row = document.querySelector('[data-msg-id="' + String(messageId).replace(/"/g, '') + '"]');
    if (!row) return;
    row.scrollIntoView({ block: 'center' });
    row.classList.add('sb-msg-flash');
    setTimeout(function () { row.classList.remove('sb-msg-flash'); }, 1600);
  }, 40);
}

async function chatLoadOlder() {
  if (state.chatLoadingOlder) return;
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  if (!thread || !thread.messages || !thread.messages.length) return;
  const before = thread.messages[0].id;
  const el = document.getElementById('sbMsgScroll');
  const previousHeight = el ? el.scrollHeight : 0;
  const previousTop = el ? el.scrollTop : 0;
  state.chatLoadingOlder = true;
  renderMessages({ keepScroll: true });
  try {
    const data = await sbLoadMessages(thread.id, before, 100);
    const older = (data.messages || []).map(mapMessage);
    chatMergeOlder(thread, older);
    thread.hasMore = !!data.hasMore;
    if (!older.length) toast('No earlier messages.');
  } catch (err) {
    toast('Could not load earlier messages: ' + (err.message || 'Please try again.'));
  } finally {
    state.chatLoadingOlder = false;
    renderMessages({ keepScroll: true });
    if (el) el.scrollTop = el.scrollHeight - previousHeight + previousTop;
  }
}

let _chatPinnedToBottom = true;
let _chatScrollToken = 0;

function chatIsNearBottom(el, slack) {
  if (!el) return true;
  return el.scrollHeight - el.scrollTop - el.clientHeight <= (slack || 0);
}

function chatBindMessageScroller(el) {
  if (!el) return;
  if (el.dataset.chatScrollBound !== '1') {
    el.dataset.chatScrollBound = '1';
    el.addEventListener('scroll', function () {
      _chatPinnedToBottom = chatIsNearBottom(el, 12);
    }, { passive: true });
  }
  el.querySelectorAll('.sb-msg-image img, .sb-msg-media-tile img').forEach(function (img) {
    if (img.dataset.chatScrollWatched === '1') return;
    img.dataset.chatScrollWatched = '1';
    img.addEventListener('load', function () {
      if (_chatPinnedToBottom && el.isConnected) el.scrollTop = el.scrollHeight;
    }, { once: true });
  });
  el.querySelectorAll('.sb-msg-video, .sb-msg-media-tile video').forEach(function (video) {
    if (video.dataset.chatScrollWatched === '1') return;
    video.dataset.chatScrollWatched = '1';
    video.addEventListener('loadedmetadata', function () {
      if (_chatPinnedToBottom && el.isConnected) el.scrollTop = el.scrollHeight;
    }, { once: true });
  });
}

function chatScrollToBottom() {
  const el = document.getElementById('sbMsgScroll');
  if (!el) return;
  _chatPinnedToBottom = true;
  chatBindMessageScroller(el);
  el.scrollTop = el.scrollHeight;
  const token = ++_chatScrollToken;
  requestAnimationFrame(function () {
    if (token !== _chatScrollToken || !el.isConnected) return;
    chatBindMessageScroller(el);
    if (_chatPinnedToBottom) el.scrollTop = el.scrollHeight;
  });
}

function renderMessages(options) {
  const el = document.getElementById('sbMsgScroll');
  if (!el) return;
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  if (!thread) return;
  const nearBottom = chatIsNearBottom(el, 140);
  const previousHeight = el.scrollHeight;
  const previousTop = el.scrollTop;
  el.innerHTML = state.chatMessagesLoading ? chatMessagesSkeleton() : chatMessagesHtml(thread);
  if (options && options.keepScroll) {
    el.scrollTop = el.scrollHeight - previousHeight + previousTop;
    _chatPinnedToBottom = false;
    chatBindMessageScroller(el);
  } else if ((options && options.forceBottom) || nearBottom) {
    chatScrollToBottom();
  } else {
    el.scrollTop = previousTop;
    _chatPinnedToBottom = false;
    chatBindMessageScroller(el);
  }
}

function renderChatThreads() {
  const list = document.getElementById('sbMsgThreadList');
  if (!list) return;
  list.innerHTML = chatThreadListMarkup();
  const head = document.querySelector('.sb-msg-side-head p');
  if (head) {
    const threads = state.chatThreads || [];
    const totalUnread = threads.reduce(function (sum, thread) { return sum + Number(thread.unread || 0); }, 0);
    head.innerHTML = '<span id="sbMsgListCount">' + threads.length + '</span> conversations' + (totalUnread ? ' &middot; ' + totalUnread + ' unread' : '');
  }
}

function chatUpdateHeaderPresence(roomId) {
  if (String(state.activeChatRoom) !== String(roomId)) return;
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  const el = document.getElementById('sbMsgPresence');
  if (!thread || !el) return;
  el.className = 'sb-msg-presence' + (thread.online ? ' online' : '');
  el.innerHTML = '<span class="sb-msg-presence-dot"></span>' + esc(chatPresenceLabel(thread));
}

async function chatMarkActiveRead() {
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  if (!thread || document.visibilityState !== 'visible') return;
  if (thread.readReceiptsDisabled) return;
  if (Number(thread.unread || 0) <= 0) return;
  try {
    await sbMarkRead(thread.id);
    thread.unread = 0;
    refreshMessagesBadge();
    renderChatThreads();
  } catch (err) {
    window.sbDebug('Mark read failed:', err && err.message);
  }
}

function chatOnType(el, roomId) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 132) + 'px';
  if (!window._chatEditId) state.chatDrafts[roomId] = el.value;
  clearTimeout(window._chatTypingTimeout);
  sbSendTyping(roomId, true).catch(function () {});
  window._chatTypingTimeout = setTimeout(function () {
    sbSendTyping(roomId, false).catch(function () {});
  }, 2000);
}

function chatComposerKey(event, roomId) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    sendChatMessage(event, roomId);
  } else if (event.key === 'Escape') {
    if (window._chatEditId) chatCancelEdit();
    else if (window._chatReplyTo) chatCancelReply();
  }
}

function chatFileSelected(input) {
  const file = input && input.files && input.files[0] ? input.files[0] : null;
  if (!file) return;
  const name = String(file.name || '').toLowerCase();
  const dot = name.lastIndexOf('.');
  const ext = dot >= 0 ? name.slice(dot) : '';
  if (CHAT_FILE_EXTS.indexOf(ext) === -1) {
    toast('That file type is not supported.');
    input.value = '';
    return;
  }
  if (file.size > CHAT_FILE_MAX_BYTES) {
    toast('Attachment must be 10 MB or smaller.');
    input.value = '';
    return;
  }
  if (state.chatUpload && state.chatUpload.previewUrl) URL.revokeObjectURL(state.chatUpload.previewUrl);
  const previewUrl = String(file.type || '').indexOf('image/') === 0 ? URL.createObjectURL(file) : '';
  state.chatUpload = { file: file, name: file.name || 'Attachment', size: file.size || 0, type: file.type || '', previewUrl: previewUrl };
  input.value = '';
  chatRenderUploadPreview();
}

function chatClearUpload() {
  if (state.chatUpload && state.chatUpload.previewUrl) URL.revokeObjectURL(state.chatUpload.previewUrl);
  state.chatUpload = null;
  const input = document.getElementById('sbMsgFileInput');
  if (input) input.value = '';
  chatRenderUploadPreview();
}

function chatUuid() {
  try {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
  } catch (err) {
    window.sbDebug('randomUUID unavailable');
  }
  return 'm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 12);
}

function chatReplyPreviewText(thread, replyTo) {
  if (!replyTo) return '';
  const message = (thread.messages || []).find(function (item) { return String(item.id) === String(replyTo); });
  return message ? String(message.text || message.attachmentName || '').slice(0, 140) : '';
}

async function chatSendPayload(roomId, text, file, replyTo) {
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  if (!thread || state.chatSending) return;
  const clientMessageId = chatUuid();
  const createdAt = new Date().toISOString();
  const localPreviewUrl = file && String(file.type || '').indexOf('image/') === 0 ? URL.createObjectURL(file) : '';
  const optimistic = {
    id: 'tmp-' + clientMessageId,
    tempId: clientMessageId,
    clientMessageId: clientMessageId,
    sender: state.user.name || 'You',
    senderId: state.user.id,
    mine: true,
    text: text || '',
    time: prettyTime(createdAt),
    createdAt: createdAt,
    status: 'sending',
    delivered: false,
    seen: false,
    edited: false,
    type: 'TEXT',
    replyTo: replyTo ? Number(replyTo) : null,
    replyPreview: chatReplyPreviewText(thread, replyTo),
    attachmentName: file ? file.name : '',
    attachmentType: file ? file.type : '',
    attachmentSize: file ? file.size : 0,
    attachmentUrl: '',
    localPreviewUrl: localPreviewUrl,
    uploadProgress: file ? 0 : null,
    pendingFile: file || null,
    reactions: [],
    pinned: false,
    saved: false
  };
  thread.messages = thread.messages || [];
  thread.messages.push(optimistic);
  state.chatSending = true;
  state.chatDrafts[roomId] = '';
  const input = document.getElementById('chatInput');
  if (input) input.value = '';
  const upload = state.chatUpload;
  if (upload && upload.previewUrl) URL.revokeObjectURL(upload.previewUrl);
  state.chatUpload = null;
  chatRenderUploadPreview();
  const fileInput = document.getElementById('sbMsgFileInput');
  if (fileInput) fileInput.value = '';
  chatSetSendingUI();
  renderMessages({ forceBottom: true });
  renderChatThreads();
  try {
    let data;
    if (file) {
      data = await sbSendMessageFile(roomId, file, { message: text, replyTo: replyTo || undefined, clientMessageId: clientMessageId }, function (percent) {
        chatUploadProgress(clientMessageId, percent);
      });
    } else {
      data = await sbSendMessage(roomId, text, { replyTo: replyTo || undefined, clientMessageId: clientMessageId });
    }
    const mapped = data && data.message ? mapMessage(data.message) : null;
    const index = thread.messages.findIndex(function (message) { return String(message.tempId) === String(clientMessageId); });
    if (mapped) {
      const duplicateIndex = thread.messages.findIndex(function (message) { return String(message.id) === String(mapped.id); });
      if (duplicateIndex >= 0) {
        if (index >= 0 && index !== duplicateIndex) thread.messages.splice(index, 1);
      } else if (index >= 0) {
        thread.messages[index] = mapped;
      } else {
        thread.messages.push(mapped);
      }
      thread.lastMsg = mapped.text || mapped.attachmentName || '';
      thread.lastMsgAt = mapped.createdAt;
      thread.lastMsgMine = true;
      thread.time = prettyTime(mapped.createdAt);
    } else if (index >= 0) {
      thread.messages[index].status = 'sent';
      thread.messages[index].uploadProgress = null;
    }
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
  } catch (err) {
    const index = thread.messages.findIndex(function (message) { return String(message.tempId) === String(clientMessageId); });
    if (index >= 0) {
      thread.messages[index].status = 'failed';
      thread.messages[index].uploadProgress = null;
      thread.messages[index].error = err.message || 'Could not send message';
    }
    toast('Failed to send: ' + (err.message || 'Please try again.'));
  } finally {
    state.chatSending = false;
    chatSetSendingUI();
    renderMessages({ forceBottom: true });
    renderChatThreads();
  }
}

async function sendChatMessage(event, roomId) {
  if (event && event.preventDefault) event.preventDefault();
  if (state.chatSending) return;
  const input = document.getElementById('chatInput');
  const text = String(input ? input.value : '').trim();
  if (window._chatEditId) {
    if (!text) {
      toast('Write a message before saving.');
      return;
    }
    const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
    if (!thread) return;
    const messageId = window._chatEditId;
    state.chatSending = true;
    chatSetSendingUI();
    try {
      const data = await sbEditMessage(roomId, messageId, text);
      const mapped = data && data.message ? mapMessage(data.message) : null;
      if (mapped) {
        const index = thread.messages.findIndex(function (message) { return String(message.id) === String(messageId); });
        if (index >= 0) thread.messages[index] = mapped;
        const last = thread.messages[thread.messages.length - 1];
        if (last && String(last.id) === String(messageId)) {
          thread.lastMsg = mapped.text || mapped.attachmentName || '';
          thread.lastMsgAt = mapped.createdAt;
          thread.lastMsgMine = true;
        }
      }
      window._chatEditId = null;
      state.chatDrafts[roomId] = '';
      if (input) input.value = '';
      chatRefreshComposer(thread);
      renderMessages();
      renderChatThreads();
    } catch (err) {
      toast('Could not edit message: ' + (err.message || 'Please try again.'));
    } finally {
      state.chatSending = false;
      chatSetSendingUI();
    }
    return;
  }
  const file = state.chatUpload ? state.chatUpload.file : null;
  if (!text && !file) {
    toast('Write a message or attach a file.');
    return;
  }
  const replyTo = window._chatReplyTo;
  window._chatReplyTo = null;
  await chatSendPayload(roomId, text, file, replyTo);
}

function chatRetryMessage(tempId) {
  if (state.chatSending) return;
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  if (!thread) return;
  const message = (thread.messages || []).find(function (item) { return String(item.tempId) === String(tempId); });
  if (!message) return;
  if (message.localPreviewUrl) URL.revokeObjectURL(message.localPreviewUrl);
  thread.messages = thread.messages.filter(function (item) { return String(item.tempId) !== String(tempId); });
  chatSendPayload(thread.id, message.text || '', message.pendingFile || null, message.replyTo ? String(message.replyTo) : null);
}

function chatUploadProgress(tempId, percent) {
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  if (!thread) return;
  const message = (thread.messages || []).find(function (item) { return String(item.tempId) === String(tempId); });
  if (!message) return;
  message.uploadProgress = Math.max(0, Math.min(100, Number(percent) || 0));
  const selector = window.CSS && typeof window.CSS.escape === 'function' ? window.CSS.escape(String(tempId)) : String(tempId);
  const row = document.querySelector('[data-temp-id="' + selector + '"]');
  if (!row) return;
  const fill = row.querySelector('.sb-msg-progress-fill');
  const label = row.querySelector('.sb-msg-progress-label');
  if (fill) fill.style.width = message.uploadProgress + '%';
  if (label) label.textContent = message.uploadProgress + '%';
}

function chatSetSendingUI() {
  const button = document.getElementById('sbMsgSendBtn');
  if (!button) return;
  button.disabled = state.chatSending;
  button.innerHTML = state.chatSending ? '<span class="sb-msg-spinner"></span>' : iconSvg('send');
}

function chatRefreshComposer(thread) {
  const active = thread || (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  if (!active) return;
  const notices = document.getElementById('sbMsgComposerNotices');
  if (notices) notices.innerHTML = chatComposerNoticesHtml(active);
  const input = document.getElementById('chatInput');
  if (input && window._chatEditId) {
    const message = (active.messages || []).find(function (item) { return String(item.id) === String(window._chatEditId); });
    if (message) input.value = message.text || '';
  }
}

function chatCtxReply(roomId, messageId) {
  chatHideCtx();
  window._chatReplyTo = messageId;
  window._chatEditId = null;
  chatRefreshComposer();
  setTimeout(function () { const input = document.getElementById('chatInput'); if (input) input.focus(); }, 20);
}

function chatCancelReply() {
  window._chatReplyTo = null;
  chatRefreshComposer();
}

function chatCtxEdit(roomId, messageId) {
  chatHideCtx();
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  const message = thread && (thread.messages || []).find(function (item) { return String(item.id) === String(messageId); });
  if (!message || !message.mine || message.deletedForEveryone) return;
  window._chatEditId = messageId;
  window._chatReplyTo = null;
  chatRefreshComposer(thread);
  setTimeout(function () {
    const input = document.getElementById('chatInput');
    if (!input) return;
    input.value = message.text || '';
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }, 20);
}

function chatCancelEdit() {
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  window._chatEditId = null;
  chatRefreshComposer(thread);
  const input = document.getElementById('chatInput');
  if (input && thread) input.value = state.chatDrafts[thread.id] || '';
}

function chatShowCtx(event, messageId, roomId, isMine) {
  if (event) event.stopPropagation();
  chatHideCtx();
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  const message = thread && (thread.messages || []).find(function (item) { return String(item.id) === String(messageId); });
  if (!message || String(message.id).indexOf('tmp-') === 0) return;
  const deleted = !!message.deletedForEveryone;
  const items = [];
  items.push('<button type="button" class="ctx-item" onclick="chatCtxReply(' + Number(roomId) + ',' + Number(message.id) + ')">' + iconSvg('reply') + '<span>Reply</span></button>');
  if (!deleted && (message.text || message.attachmentName)) items.push('<button type="button" class="ctx-item" onclick="chatCtxCopy(' + Number(roomId) + ',' + Number(message.id) + ')">' + iconSvg('copy') + '<span>Copy</span></button>');
  if (!deleted && (message.text || message.attachmentName)) items.push('<button type="button" class="ctx-item" onclick="chatCtxForward(' + Number(message.id) + ')">' + iconSvg('forward') + '<span>Forward</span></button>');
  if (!deleted) {
    if (message.saved) items.push('<button type="button" class="ctx-item" onclick="chatCtxUnsave(' + Number(roomId) + ',' + Number(message.id) + ')">' + iconSvg('saved') + '<span>Unsave</span></button>');
    else items.push('<button type="button" class="ctx-item" onclick="chatCtxSave(' + Number(roomId) + ',' + Number(message.id) + ')">' + iconSvg('saved') + '<span>Save</span></button>');
    if (message.pinned) items.push('<button type="button" class="ctx-item" onclick="chatCtxUnpin(' + Number(roomId) + ',' + Number(message.id) + ')">' + iconSvg('pin') + '<span>Unpin</span></button>');
    else items.push('<button type="button" class="ctx-item" onclick="chatCtxPin(' + Number(roomId) + ',' + Number(message.id) + ')">' + iconSvg('pin') + '<span>Pin</span></button>');
  }
  if (isMine && !deleted) items.push('<button type="button" class="ctx-item" onclick="chatCtxEdit(' + Number(roomId) + ',' + Number(message.id) + ')">' + iconSvg('edit') + '<span>Edit</span></button>');
  if (!isMine && !deleted) items.push('<button type="button" class="ctx-item" onclick="chatCtxReport(' + Number(roomId) + ',' + Number(message.id) + ')">' + iconSvg('flag') + '<span>Report</span></button>');
  items.push('<div class="sb-msg-ctx-divider"></div>');
  items.push('<button type="button" class="ctx-item" onclick="chatCtxDeleteMe(' + Number(roomId) + ',' + Number(message.id) + ')">' + iconSvg('trash') + '<span>Delete for me</span></button>');
  if (isMine && !deleted) items.push('<button type="button" class="ctx-item danger" onclick="chatCtxDeleteEveryone(' + Number(roomId) + ',' + Number(message.id) + ')">' + iconSvg('trash') + '<span>Delete for everyone</span></button>');
  const menu = document.createElement('div');
  menu.className = 'chat-ctx-menu sb-msg-ctx';
  menu.innerHTML = items.join('');
  menu.style.position = 'fixed';
  menu.style.left = '0px';
  menu.style.top = '0px';
  menu.style.zIndex = '10002';
  document.body.appendChild(menu);
  const rect = menu.getBoundingClientRect();
  const left = Math.max(8, Math.min((event ? event.clientX : 12), window.innerWidth - rect.width - 8));
  const top = Math.max(8, Math.min((event ? event.clientY : 12), window.innerHeight - rect.height - 8));
  menu.style.left = left + 'px';
  menu.style.top = top + 'px';
  _msgCtxMenu = menu;
}

async function chatCtxCopy(roomId, messageId) {
  chatHideCtx();
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  const message = thread && (thread.messages || []).find(function (item) { return String(item.id) === String(messageId); });
  if (!message) return;
  const text = message.text || message.attachmentName || '';
  try {
    await navigator.clipboard.writeText(text);
    toast('Message copied.');
  } catch (err) {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); toast('Message copied.'); } catch (_x) { toast('Could not copy message.'); }
    area.remove();
  }
}

function chatCtxDeleteMe(roomId, messageId) {
  chatHideCtx();
  chatDeleteMessage(roomId, messageId, 'me');
}

function chatCtxDeleteEveryone(roomId, messageId) {
  chatHideCtx();
  openModal('Delete message', '<p class="text-secondary" style="font-size:13.5px;line-height:1.65;margin-bottom:18px;">This message will be replaced with a deleted-message notice for everyone in this conversation. This cannot be undone.</p>' +
    '<div class="flex gap-2 justify-end"><button type="button" class="btn ghost" onclick="closeModal()">Cancel</button><button type="button" class="btn primary" onclick="chatDeleteMessage(' + Number(roomId) + ',' + Number(messageId) + ',\'everyone\')">Delete for everyone</button></div>');
}

async function chatDeleteMessage(roomId, messageId, scope) {
  closeModal();
  try {
    await sbDeleteMessage(roomId, messageId, scope);
    const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
    if (thread) {
      const index = (thread.messages || []).findIndex(function (message) { return String(message.id) === String(messageId); });
      if (scope === 'everyone') {
        if (index >= 0) {
          thread.messages[index].deletedForEveryone = true;
          thread.messages[index].text = 'Message deleted';
          thread.messages[index].attachmentName = '';
          thread.messages[index].attachmentUrl = '';
          thread.messages[index].attachmentType = '';
          thread.messages[index].localPreviewUrl = '';
        }
        if (index === thread.messages.length - 1) thread.lastMsg = 'Message deleted';
      } else {
        if (index >= 0) thread.messages.splice(index, 1);
        const last = thread.messages && thread.messages.length ? thread.messages[thread.messages.length - 1] : null;
        thread.lastMsg = last ? (last.text || last.attachmentName || '') : 'No messages yet';
        thread.lastMsgAt = last ? last.createdAt : null;
      }
    }
    if (scope === 'me') chatRefreshRoomsPreserveMessages();
    if (state.chatShowDetails) chatLoadDetails(true);
    renderMessages();
    renderChatThreads();
    toast(scope === 'everyone' ? 'Message deleted for everyone.' : 'Message deleted for you.');
  } catch (err) {
    toast('Could not delete message: ' + (err.message || 'Please try again.'));
  }
}

async function chatRefreshRoomsPreserveMessages() {
  const old = new Map((state.chatThreads || []).map(function (thread) { return [String(thread.id), thread]; }));
  try {
    const fresh = await sbLoadRooms();
    state.chatThreads = fresh.map(function (thread) {
      const previous = old.get(String(thread.id));
      if (previous) {
        thread.messages = previous.messages;
        thread.messagesLoaded = previous.messagesLoaded;
        thread.hasMore = previous.hasMore;
      }
      return thread;
    });
    renderChatThreads();
  } catch (err) {
    window.sbDebug('Room refresh failed:', err && err.message);
  }
}

function chatDeleteConversation(roomId) {
  openModal('Delete conversation', '<p class="text-secondary" style="font-size:13.5px;line-height:1.65;margin-bottom:18px;">This removes the conversation from your list. The other participant keeps their copy, and the conversation will return if a new message is sent.</p>' +
    '<div class="flex gap-2 justify-end"><button type="button" class="btn ghost" onclick="closeModal()">Cancel</button><button type="button" class="btn primary" onclick="chatDoDeleteConversation(' + Number(roomId) + ')">Delete conversation</button></div>');
}

async function chatDoDeleteConversation(roomId) {
  closeModal();
  const wasActive = String(state.activeChatRoom) === String(roomId);
  try {
    await sbDeleteConversation(roomId);
    if (wasActive) {
      state.activeChatRoom = null;
      state.chatSuppressAutoOpen = true;
      state.chatMobilePane = 'list';
      state.chatScrollOnRender = false;
      state.chatSearchOpen = false;
      state.chatSearchQuery = '';
      state.chatSearchResults = null;
      state.chatMessagesLoading = false;
      window._chatReplyTo = null;
      window._chatEditId = null;
    }
    if (state.chatDrafts) delete state.chatDrafts[roomId];
    state.chatShowDetails = false;
    state.chatDetails = null;
    state.chatDetailsLoading = false;
    try {
      await sbLoadRooms();
    } catch (refreshErr) {
      state.chatThreads = (state.chatThreads || []).filter(function (thread) { return String(thread.id) !== String(roomId); });
      window.sbDebug('Conversation list refresh failed after delete:', refreshErr && refreshErr.message);
    }
    render();
    toast('Conversation deleted for you.');
  } catch (err) {
    toast('Could not delete conversation: ' + (err.message || 'Please try again.'));
  }
}

function chatBlockToggle(roomId) {
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  if (!thread || !thread.otherUserId) return;
  const blocking = !thread.blockedByMe;
  openModal(blocking ? 'Block user' : 'Unblock user', '<p class="text-secondary" style="font-size:13.5px;line-height:1.65;margin-bottom:18px;">' +
    (blocking ? 'You will no longer be able to exchange messages in this conversation until you unblock this user.' : 'Messages can be exchanged again once this user is unblocked.') +
    '</p><div class="flex gap-2 justify-end"><button type="button" class="btn ghost" onclick="closeModal()">Cancel</button><button type="button" class="btn primary" onclick="chatDoBlockToggle(' + Number(roomId) + ',' + blocking + ')">' + (blocking ? 'Block user' : 'Unblock user') + '</button></div>');
}

async function chatDoBlockToggle(roomId, blocking) {
  closeModal();
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  if (!thread || !thread.otherUserId) return;
  try {
    if (blocking) await sbBlockUser(thread.otherUserId);
    else await sbUnblockUser(thread.otherUserId);
    thread.blockedByMe = !!blocking;
    if (state.chatDetails) state.chatDetails.blockedByMe = !!blocking;
    render();
    toast(blocking ? 'User blocked.' : 'User unblocked.');
  } catch (err) {
    toast('Could not update block status: ' + (err.message || 'Please try again.'));
  }
}

async function chatSetPref(key, value) {
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  if (!thread) return;
  try {
    const data = await sbUpdateRoomPrefs(thread.id, { [key]: !!value });
    const prefs = data.prefs || {};
    thread.muted = !!prefs.muted;
    thread.pinned = !!prefs.pinned;
    thread.archived = !!prefs.archived;
    render();
    toast(key === 'muted' ? (thread.muted ? 'Notifications muted.' : 'Notifications unmuted.') : key === 'pinned' ? (thread.pinned ? 'Conversation pinned.' : 'Conversation unpinned.') : (thread.archived ? 'Conversation archived.' : 'Conversation restored.'));
  } catch (err) {
    toast('Could not update preference: ' + (err.message || 'Please try again.'));
  }
}

function chatToggleMute(roomId) {
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  if (thread) chatSetPref('muted', !thread.muted);
}

async function chatToggleDetails() {
  if (state.chatShowDetails) {
    state.chatShowDetails = false;
    state.chatDetails = null;
    render();
    return;
  }
  state.chatShowDetails = true;
  state.chatDetailsTab = 'overview';
  render();
  await chatLoadDetails(true);
}

function chatDetailsTab(tab) {
  state.chatDetailsTab = tab === 'media' || tab === 'files' ? tab : 'overview';
  render();
}

async function chatLoadDetails(force) {
  const thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(state.activeChatRoom); });
  if (!thread) return;
  if (!force && state.chatDetails && String(state.chatDetails.roomId) === String(thread.id)) return;
  state.chatDetailsLoading = true;
  state.chatDetails = null;
  render();
  try {
    const data = await sbRoomDetails(thread.id);
    state.chatDetails = Object.assign({}, data, {
      roomId: thread.id,
      attachments: (data.attachments || []).map(mapMessage)
    });
    if (data.otherUser) {
      thread.online = !!data.otherUser.online;
      thread.lastSeen = data.otherUser.lastSeen || null;
    }
  } catch (err) {
    toast('Could not load conversation details: ' + (err.message || 'Please try again.'));
  } finally {
    state.chatDetailsLoading = false;
    if (state.view === 'messages' && state.chatShowDetails) render();
  }
}


function chatHandleIncoming(roomId, dto) {
  const room = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  if (!room) {
    sbLoadRooms().then(function () {
      if (state.view === 'messages') renderChatThreads();
    }).catch(function () {});
    return;
  }
  const message = mapMessage(dto);
  room.lastMsg = message.deletedForEveryone ? 'Message deleted' : (message.text || message.attachmentName || '');
  room.lastMsgAt = message.createdAt;
  room.lastMsgMine = !!message.mine;
  room.time = prettyTime(message.createdAt);
  const chatVisible = state.view === 'messages' && (window.innerWidth > 900 || state.chatMobilePane === 'chat');
  const active = chatVisible && String(state.activeChatRoom) === String(roomId);
  if (active && room.messagesLoaded) {
    if (!(room.messages || []).some(function (item) { return String(item.id) === String(message.id); })) room.messages.push(message);
    if (!message.mine) {
      if (document.visibilityState === 'visible') chatMarkActiveRead();
      else room.unread = Number(room.unread || 0) + 1;
    }
    renderMessages();
  } else if (!message.mine) {
    if (room.messagesLoaded && !(room.messages || []).some(function (item) { return String(item.id) === String(message.id); })) {
      room.messages.push(message);
    }
    room.unread = Number(room.unread || 0) + 1;
  }
  refreshMessagesBadge();
  if (state.view === 'messages') renderChatThreads();
}

function chatHandleUpdate(roomId, dto) {
  const room = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  if (!room) return;
  const message = mapMessage(dto);
  const index = (room.messages || []).findIndex(function (item) { return String(item.id) === String(message.id); });
  if (index >= 0) room.messages[index] = message;
  if (index === room.messages.length - 1) {
    room.lastMsg = message.text || message.attachmentName || '';
    room.lastMsgAt = message.createdAt;
    room.lastMsgMine = !!message.mine;
  }
  if (state.view === 'messages' && String(state.activeChatRoom) === String(roomId)) renderMessages();
  if (state.view === 'messages') renderChatThreads();
}

function chatHandleDelete(roomId, messageId, scope, deletedForEveryone) {
  const room = (state.chatThreads || []).find(function (item) { return String(item.id) === String(roomId); });
  if (!room) return;
  const index = (room.messages || []).findIndex(function (message) { return String(message.id) === String(messageId); });
  if (deletedForEveryone) {
    if (index >= 0) {
      room.messages[index].deletedForEveryone = true;
      room.messages[index].text = 'Message deleted';
      room.messages[index].attachmentName = '';
      room.messages[index].attachmentUrl = '';
      room.messages[index].attachmentType = '';
      room.messages[index].localPreviewUrl = '';
    }
    if (index === room.messages.length - 1) room.lastMsg = 'Message deleted';
  } else {
    if (index >= 0) room.messages.splice(index, 1);
    chatRefreshRoomsPreserveMessages();
  }
  if (state.view === 'messages' && String(state.activeChatRoom) === String(roomId)) {
    renderMessages();
    if (state.chatShowDetails) chatLoadDetails(true);
  }
  if (state.view === 'messages') renderChatThreads();
}

function chatHandlePresence(userId, online, lastSeen) {
  (state.chatThreads || []).forEach(function (thread) {
    if (String(thread.otherUserId) === String(userId)) {
      thread.online = !!online;
      thread.lastSeen = lastSeen || null;
      chatUpdateHeaderPresence(thread.id);
    }
  });
  if (state.view === 'messages') renderChatThreads();
}

function chatHandleTyping(roomId, userName, typing) {
  if (state.view !== 'messages' || String(state.activeChatRoom) !== String(roomId)) return;
  if (!typing) {
    state.chatTypingName = '';
  } else {
    state.chatTypingName = userName || 'Someone';
    clearTimeout(window._chatTypingHideTimer);
    window._chatTypingHideTimer = setTimeout(function () {
      state.chatTypingName = '';
      const indicator = document.getElementById('chatTypingIndicator');
      if (indicator) {
        indicator.classList.remove('show');
        indicator.textContent = '';
      }
    }, 3500);
  }
  const indicator = document.getElementById('chatTypingIndicator');
  if (indicator) {
    indicator.classList.toggle('show', !!state.chatTypingName);
    indicator.textContent = state.chatTypingName ? state.chatTypingName + ' is typing...' : '';
  }
}

function chatSetRealtimeConnected(connected) {
  state.chatRealtimeConnected = !!connected;
  const banner = document.getElementById('sbMsgRealtimeBanner');
  if (banner) banner.classList.toggle('show', !connected);
}



