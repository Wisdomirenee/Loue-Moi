import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = 'https://gbzjopvgsetqvzuevrrq.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_-B47J7IKoePXa-B-wHixQQ_G_XyMv9l';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const FAVORITES_KEY = 'louemoi_favorites';
const REVIEWS_KEY = 'louemoi_reviews';

let currentVenue = null;

window.addEventListener('DOMContentLoaded', async () => {
    prefillAuthorFromProfile();

    const params = new URLSearchParams(window.location.search);
    const venueId = params.get('id');

    if (!venueId) {
        document.getElementById('venue-title').innerText = 'Lieu introuvable';
        document.getElementById('reviews-list').innerHTML = `<p class="text-xs text-slate-500">Aucun lieu sélectionné.</p>`;
        return;
    }

    await loadVenueDetails(venueId);
    await loadReviews(venueId);
});

window.switchDashboardMode = function(targetMode) {
    const saved = JSON.parse(localStorage.getItem('louemoi_user') || '{}');
    saved.role = targetMode === 'owner' ? 'owner' : 'client';
    localStorage.setItem('louemoi_user', JSON.stringify(saved));

    if (targetMode === 'owner') {
        window.location.href = 'proprietaire.html';
    } else {
        window.location.href = 'index.html#catalogue';
    }
};

function prefillAuthorFromProfile() {
    const savedUser = JSON.parse(localStorage.getItem('louemoi_user') || '{}');
    const authorInput = document.getElementById('review-author');
    if (savedUser.name && authorInput && !authorInput.value) {
        authorInput.value = savedUser.name;
    }
}

async function loadVenueDetails(venueId) {
    const { data, error } = await supabase
        .from('venues')
        .select('*')
        .eq('id', venueId)
        .single();

    if (error || !data) {
        document.getElementById('venue-title').innerText = 'Impossible de charger ce lieu';
        document.getElementById('venue-description').innerText = 'Vérifiez que l’identifiant du lieu existe bien dans la base.';
        return;
    }

    currentVenue = data;
    renderVenueDetails(data);
    updateFavoriteButtonState();
}

window.selectGalleryPhoto = function(url) {
    const mainImg = document.getElementById('venue-image');
    if (mainImg && url) {
        mainImg.src = url;
    }
};

function renderVenueDetails(venue) {
    const fallbackImg = 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=800&q=80';
    document.title = `${venue.title} | LOUE-MOI`;
    document.getElementById('venue-image').src = venue.image_url || fallbackImg;
    document.getElementById('venue-image').alt = venue.title;
    document.getElementById('venue-type').innerText = venue.event_type || 'Lieu événementiel';
    document.getElementById('venue-price').innerText = `${venue.price_per_day}$ / jour`;
    document.getElementById('venue-title').innerText = venue.title;
    document.getElementById('venue-location').innerText = venue.location || 'Non précisée';
    document.getElementById('venue-capacity').innerText = `Max ${venue.capacity || 0} pers.`;
    document.getElementById('venue-description').innerText = venue.description || 'Aucune description fournie pour ce lieu.';

    const galleryEl = document.getElementById('venue-gallery');
    const photos = Array.isArray(venue.gallery) && venue.gallery.length
        ? venue.gallery
        : [venue.image_url || fallbackImg];

    if (galleryEl && photos.length > 1) {
        galleryEl.innerHTML = photos.map((url, idx) => `
            <button type="button" onclick="selectGalleryPhoto('${url.replace(/'/g, "\\'")}')" class="w-20 h-16 rounded-xl overflow-hidden border border-slate-700 hover:border-amber-400 transition">
                <img src="${url}" alt="Photo ${idx + 1}" class="w-full h-full object-cover">
            </button>
        `).join('');
    } else if (galleryEl) {
        galleryEl.innerHTML = '';
    }

    const extWrap = document.getElementById('venue-external-wrap');
    const extLink = document.getElementById('venue-external-link');
    if (extWrap && extLink && venue.external_url) {
        extLink.href = venue.external_url;
        extWrap.classList.remove('hidden');
    } else if (extWrap) {
        extWrap.classList.add('hidden');
    }

    const pubDate = venue.created_at
        ? new Date(venue.created_at).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' })
        : 'Date récente';

    document.getElementById('venue-meta').innerHTML = `
        <span><i class="fa-solid fa-user-tie text-amber-400 mr-1.5"></i>Publié par <strong class="text-slate-200">${venue.owner_name || 'Partenaire LOUE-MOI'}</strong></span>
        <span>•</span>
        <span><i class="fa-regular fa-clock text-amber-400 mr-1.5"></i>Le ${pubDate}</span>
    `;

    const amenitiesEl = document.getElementById('venue-amenities');
    const amenities = venue.amenities || [];
    amenitiesEl.innerHTML = amenities.length
        ? amenities.map(item => `<span class="venue-amenity-badge">${item}</span>`).join('')
        : `<span class="text-xs text-slate-400">Aucun équipement spécifié</span>`;

    initVenueMap(venue.latitude ?? 48.4284, venue.longitude ?? -71.0685, venue.title);

    const chatSubtitle = document.getElementById('chat-owner-subtitle');
if (chatSubtitle) {
    chatSubtitle.innerText = `Écrire à ${venue.owner_name || 'Propriétaire LOUE-MOI'}`;
} 

}

function initVenueMap(lat, lng, title) {
    const mapEl = document.getElementById('venue-map');
    if (!mapEl || typeof L === 'undefined') return;

    const map = L.map('venue-map').setView([lat, lng], 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18
    }).addTo(map);

    L.marker([lat, lng]).addTo(map).bindPopup(`<strong>${title}</strong>`).openPopup();
    setTimeout(() => map.invalidateSize(), 200);
}

function getFavorites() {
    return JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
}

function updateFavoriteButtonState() {
    if (!currentVenue) return;
    const favs = getFavorites();
    const isFav = favs.includes(String(currentVenue.id));

    const btn = document.getElementById('favorite-btn');
    const icon = document.getElementById('favorite-icon');
    const label = document.getElementById('favorite-label');

    if (btn && icon && label) {
        btn.classList.toggle('is-favorite', isFav);
        icon.className = isFav ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
        label.innerText = isFav ? 'Dans vos favoris' : 'Ajouter aux favoris';
    }
}

window.toggleFavoriteVenue = function() {
    if (!currentVenue) return;
    const idStr = String(currentVenue.id);
    const favs = getFavorites();
    const index = favs.indexOf(idStr);

    if (index === -1) {
        favs.push(idStr);
    } else {
        favs.splice(index, 1);
    }

    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs));
    updateFavoriteButtonState();
};

function getLocalReviews(venueId) {
    const store = JSON.parse(localStorage.getItem(REVIEWS_KEY) || '{}');
    return Array.isArray(store[String(venueId)]) ? store[String(venueId)] : [];
}

function saveLocalReview(venueId, review) {
    const store = JSON.parse(localStorage.getItem(REVIEWS_KEY) || '{}');
    const key = String(venueId);
    const existing = Array.isArray(store[key]) ? store[key] : [];
    existing.unshift(review);
    store[key] = existing;
    localStorage.setItem(REVIEWS_KEY, JSON.stringify(store));
}

window.startMarketplaceChat = async function(e) {
    e.preventDefault();
    if (!currentVenue) return;

    let user = JSON.parse(localStorage.getItem('louemoi_user') || '{}');
    if (!user.name || !user.name.trim()) {
        const enteredName = prompt('Entrez votre nom pour démarrer la discussion :');
        if (!enteredName || !enteredName.trim()) return;
        user.name = enteredName.trim();
        user.role = 'client';
        localStorage.setItem('louemoi_user', JSON.stringify(user));
    }

    const inputEl = document.getElementById('quick-chat-input');
    const content = inputEl ? inputEl.value.trim() : '';
    if (!content) return;

    const ownerName = currentVenue.owner_name || 'Propriétaire LOUE-MOI';
    const messagePayload = {
        venue_id: currentVenue.id,
        venue_title: currentVenue.title,
        owner_name: ownerName,
        client_name: user.name.trim(),
        client_email: user.email || '',
        sender_name: user.name.trim(),
        sender_role: 'client',
        content
    };

    const { error } = await supabase.from('messages').insert([messagePayload]);
    if (error) {
        console.error('Erreur envoi message:', error);
        alert("Impossible d'envoyer le message. Vérifiez que la table 'messages' est bien créée dans Supabase.");
        return;
    }

    const chatUrl = `chat.html?venue_id=${currentVenue.id}&client=${encodeURIComponent(user.name.trim())}&owner=${encodeURIComponent(ownerName)}`;
    window.location.href = chatUrl;
};
async function loadReviews(venueId) {
    let reviews = [];

    try {
        const { data, error } = await supabase
            .from('reviews')
            .select('*')
            .eq('venue_id', String(venueId));

        if (!error && Array.isArray(data)) {
            reviews = [...data].sort((a, b) =>
                new Date(b.created_at || 0) - new Date(a.created_at || 0)
            );
        } else {
            reviews = getLocalReviews(venueId);
        }
    } catch (_) {
        reviews = getLocalReviews(venueId);
    }

    renderReviews(reviews);
}

async function insertBookingAdaptive(initialPayload) {
    const payload = { ...initialPayload };

    for (let attempt = 0; attempt < 10; attempt++) {
        const { data, error } = await supabase
            .from('bookings')
            .insert([payload])
            .select();

        if (!error) {
            return { data, error: null };
        }

        const errMsg = error.message || '';
        const colMatch = errMsg.match(/Could not find the '([^']+)' column/) ||
                         errMsg.match(/column "([^"]+)" of relation "bookings" does not exist/);

        if (colMatch && colMatch[1] && Object.prototype.hasOwnProperty.call(payload, colMatch[1])) {
            delete payload[colMatch[1]];
            continue;
        }

        // Si venue_id attend un entier alors que l'ID est numérique
        if (errMsg.includes('invalid input syntax for type integer') && payload.venue_id !== undefined) {
            const parsedInt = parseInt(payload.venue_id, 10);
            if (!Number.isNaN(parsedInt)) {
                payload.venue_id = parsedInt;
                continue;
            }
        }

        return { data: null, error };
    }

    return { data: null, error: new Error('Trop de tentatives d’insertion.') };
}

window.submitBooking = async function(e) {
    e.preventDefault();

    const user = JSON.parse(localStorage.getItem('louemoi_user') || '{}');
    if (!user || !user.email || !user.name) {
        alert('Veuillez d’abord remplir votre fiche de renseignement sur la page d’accueil.');
        return;
    }

    if (!currentVenue) return;

    const bookingPayload = {
        venue_id: currentVenue.id,
        client_name: user.name.trim(),
        client_email: user.email.trim(),
        client_phone: user.phone || '',
        event_date: document.getElementById('booking-date').value,
        guests_count: parseInt(document.getElementById('booking-guests').value, 10) || 1,
        message: document.getElementById('booking-message').value.trim(),
        status: 'En attente'
    };

    const { error } = await insertBookingAdaptive(bookingPayload);

    if (error) {
        console.error('Erreur réservation:', error);
        alert(`Impossible d'envoyer la demande de réservation : ${error.message || 'Vérifiez la table bookings dans Supabase.'}`);
        return;
    }

    alert(`Votre demande pour "${currentVenue.title}" a bien été envoyée !`);
    document.getElementById('booking-form').reset();
};