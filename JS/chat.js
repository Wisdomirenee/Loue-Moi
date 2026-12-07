import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = 'https://gbzjopvgsetqvzuevrrq.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_-B47J7IKoePXa-B-wHixQQ_G_XyMv9l';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentUser = {};
let allMessages = [];
let activeThread = null;
let showAllThreads = false;

window.addEventListener('DOMContentLoaded', async () => {
    ensureUserIdentity();
    await loadAllMessages();

    const params = new URLSearchParams(window.location.search);
    const venueId = params.get('venue_id');
    const clientName = params.get('client');
    const ownerName = params.get('owner');

    if (venueId && clientName && ownerName) {
        selectThread(String(venueId), clientName, ownerName);
    }

    subscribeToRealtimeMessages();
    setInterval(loadAllMessages, 3000);
});

function ensureUserIdentity() {
    currentUser = JSON.parse(localStorage.getItem('louemoi_user') || '{}');
    if (!currentUser.name || !currentUser.name.trim()) {
        const name = prompt('Entrez votre nom (ex: Cyrus) pour accéder à vos messages :');
        if (name && name.trim()) {
            currentUser.name = name.trim();
            localStorage.setItem('louemoi_user', JSON.stringify(currentUser));
        }
    }
    const badge = document.getElementById('chat-active-user');
    if (badge) {
        badge.innerText = currentUser.name ? `Connecté : ${currentUser.name}` : 'Invité';
    }
}

window.changeChatUser = async function() {
    const newName = prompt('Entrez votre nom complet :', currentUser.name || '');
    if (!newName || !newName.trim()) return;
    currentUser.name = newName.trim();
    localStorage.setItem('louemoi_user', JSON.stringify(currentUser));
    ensureUserIdentity();
    activeThread = null;
    await loadAllMessages();
};

function matchesUserName(targetName, myName) {
    const a = (targetName || '').trim().toLowerCase();
    const b = (myName || '').trim().toLowerCase();
    if (!a || !b) return false;
    return a === b || a.includes(b) || b.includes(a);
}

async function loadAllMessages() {
    const myName = (currentUser.name || '').trim();
    if (!myName) return;

    const { data, error } = await supabase
        .from('messages')
        .select('*')
        .order('id', { ascending: true });

    if (error) {
        console.error('Erreur chargement messages:', error);
        const listEl = document.getElementById('conversations-list');
        if (listEl) {
            listEl.innerHTML = `<p class="p-5 text-xs text-red-400">Table <code>messages</code> introuvable sur Supabase. Exécutez le script SQL de création.</p>`;
        }
        return;
    }

    const rawMessages = data || [];
    allMessages = showAllThreads
        ? rawMessages
        : rawMessages.filter(m =>
            matchesUserName(m.client_name, myName) ||
            matchesUserName(m.owner_name, myName)
        );

    renderConversationsList();

    if (activeThread) {
        renderActiveThreadMessages();
    }
}

function renderConversationsList() {
    const listEl = document.getElementById('conversations-list');
    if (!listEl) return;

    if (!allMessages.length) {
        listEl.innerHTML = `
            <div class="p-5 space-y-3">
                <p class="text-xs text-slate-500">Aucune discussion trouvée pour <strong>${currentUser.name}</strong>.</p>
                <button type="button" onclick="toggleShowAllThreads()" class="text-xs bg-slate-800 hover:bg-slate-700 text-amber-400 px-3 py-1.5 rounded-xl border border-slate-700 transition">
                    Afficher toutes les discussions
                </button>
            </div>
        `;
        return;
    }

    const map = new Map();
    allMessages.forEach(msg => {
        const key = `${String(msg.venue_id)}__${msg.client_name}__${msg.owner_name}`;
        map.set(key, msg);
    });

    const threads = Array.from(map.values()).reverse();
    const myName = (currentUser.name || '').trim();

    listEl.innerHTML = threads.map(t => {
        const isOwner = matchesUserName(t.owner_name, myName);
        const interlocutor = isOwner ? `${t.client_name} (Client)` : `${t.owner_name} (Propriétaire)`;
        const isActive = activeThread &&
            String(activeThread.venue_id) === String(t.venue_id) &&
            activeThread.client_name === t.client_name &&
            activeThread.owner_name === t.owner_name;

        return `
            <button type="button"
                onclick="selectThread('${escapeQuotes(t.venue_id)}', '${escapeQuotes(t.client_name)}', '${escapeQuotes(t.owner_name)}', '${escapeQuotes(t.venue_title)}')"
                class="conversation-item ${isActive ? 'active' : ''}">
                <div class="flex items-center justify-between gap-2 mb-1">
                    <strong class="text-xs font-bold text-white">${interlocutor}</strong>
                    <span class="text-[10px] text-amber-400 font-semibold">${t.venue_title}</span>
                </div>
                <p class="text-xs text-slate-400 line-clamp-1">${t.sender_name} : ${t.content}</p>
            </button>
        `;
    }).join('');
}

window.toggleShowAllThreads = async function() {
    showAllThreads = !showAllThreads;
    await loadAllMessages();
};

window.selectThread = function(venueId, clientName, ownerName, venueTitle = '') {
    const sample = allMessages.find(m =>
        String(m.venue_id) === String(venueId) &&
        m.client_name === clientName &&
        m.owner_name === ownerName
    );
    activeThread = {
        venue_id: String(venueId),
        client_name: clientName,
        owner_name: ownerName,
        venue_title: venueTitle || (sample ? sample.venue_title : `Salle #${venueId}`)
    };

    const isOwner = matchesUserName(ownerName, currentUser.name);

    document.getElementById('thread-title').innerText = isOwner
        ? `Discussion avec ${clientName} (Client)`
        : `Discussion avec ${ownerName} (Propriétaire)`;
    document.getElementById('thread-subtitle').innerText = `Salle concernée : ${activeThread.venue_title}`;

    const venueLink = document.getElementById('thread-venue-link');
    if (venueLink) {
        venueLink.href = `venue.html?id=${venueId}`;
        venueLink.classList.remove('hidden');
    }

    document.getElementById('chat-message-input').disabled = false;
    document.getElementById('chat-send-btn').disabled = false;

    renderConversationsList();
    renderActiveThreadMessages();
};

function renderActiveThreadMessages() {
    const container = document.getElementById('messages-container');
    if (!container || !activeThread) return;

    const threadMessages = allMessages.filter(m =>
        String(m.venue_id) === String(activeThread.venue_id) &&
        m.client_name === activeThread.client_name &&
        m.owner_name === activeThread.owner_name
    );

    if (!threadMessages.length) {
        container.innerHTML = `<p class="text-xs text-slate-500 text-center py-8">Démarrez la conversation ci-dessous.</p>`;
        return;
    }

    container.innerHTML = threadMessages.map(m => {
        const isMine = matchesUserName(m.sender_name, currentUser.name);
        const time = m.created_at
            ? new Date(m.created_at).toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })
            : '';

        return `
            <div class="flex flex-col ${isMine ? 'items-end' : 'items-start'}">
                <span class="text-[10px] text-slate-400 mb-1 px-1">${m.sender_name} • ${time}</span>
                <div class="${isMine ? 'msg-bubble-mine' : 'msg-bubble-other'}">
                    ${m.content}
                </div>
            </div>
        `;
    }).join('');

    container.scrollTop = container.scrollHeight;
}

window.sendChatMessage = async function(e) {
    e.preventDefault();
    if (!activeThread || !currentUser.name) return;

    const inputEl = document.getElementById('chat-message-input');
    const content = inputEl.value.trim();
    if (!content) return;

    const isOwner = matchesUserName(activeThread.owner_name, currentUser.name);

    const payload = {
        venue_id: String(activeThread.venue_id),
        venue_title: activeThread.venue_title,
        owner_name: activeThread.owner_name,
        client_name: activeThread.client_name,
        client_email: currentUser.email || '',
        sender_name: currentUser.name.trim(),
        sender_role: isOwner ? 'owner' : 'client',
        content
    };

    inputEl.value = '';
    const { error } = await supabase.from('messages').insert([payload]);

    if (error) {
        console.error('Erreur envoi message:', error);
        alert(`Impossible d'envoyer le message : ${error.message || 'Erreur base de données'}`);
        return;
    }

    await loadAllMessages();
};

function subscribeToRealtimeMessages() {
    supabase
        .channel('louemoi-messages-live')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async () => {
            await loadAllMessages();
        })
        .subscribe();
}

function escapeQuotes(str) {
    return String(str || '').replace(/'/g, "\\'");
}