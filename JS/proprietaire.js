import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = 'https://gbzjopvgsetqvzuevrrq.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_-B47J7IKoePXa-B-wHixQQ_G_XyMv9l';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let selectedGalleryDataUrls = [];

window.addEventListener('DOMContentLoaded', async () => {
    syncPublisherIdentity();
    await loadOwnerVenues();
    await loadOwnerBookings();
});

function getCurrentUserProfile() {
    return JSON.parse(localStorage.getItem('louemoi_user') || '{}');
}

function syncPublisherIdentity() {
    const user = getCurrentUserProfile();
    const displayEl = document.getElementById('publisher-name-display');
    const ownerInput = document.getElementById('venue-owner-name');

    if (user.name && user.name.trim()) {
        if (displayEl) displayEl.innerText = user.name.trim();
        if (ownerInput && !ownerInput.value) ownerInput.value = user.name.trim();
    } else {
        if (displayEl) displayEl.innerText = 'Veuillez saisir votre nom ci-dessous';
    }
}

window.openQuickProfilePrompt = async function() {
    const current = getCurrentUserProfile();
    const newName = prompt('Entrez votre nom complet :', current.name || '');
    if (!newName || !newName.trim()) return;

    current.name = newName.trim();
    current.role = 'owner';
    localStorage.setItem('louemoi_user', JSON.stringify(current));

    const ownerInput = document.getElementById('venue-owner-name');
    if (ownerInput) ownerInput.value = current.name;

    syncPublisherIdentity();
    await loadOwnerVenues();
};

window.switchDashboardMode = function(targetMode) {
    const saved = getCurrentUserProfile();
    saved.role = targetMode === 'owner' ? 'owner' : 'client';
    localStorage.setItem('louemoi_user', JSON.stringify(saved));

    if (targetMode === 'owner') {
        window.location.href = 'proprietaire.html';
    } else {
        window.location.href = 'index.html#catalogue';
    }
};

function compressImageFile(file, maxWidth = 900, quality = 0.72) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                const scale = img.width > maxWidth ? maxWidth / img.width : 1;
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);

                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.onerror = reject;
            img.src = event.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

window.handleGalleryFilesChange = async function(event) {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    const imageFiles = files.filter(file => file.type.startsWith('image/'));
    selectedGalleryDataUrls = await Promise.all(imageFiles.map(file => compressImageFile(file)));
    renderGalleryPreviews();
};

function renderGalleryPreviews() {
    const previewEl = document.getElementById('gallery-preview-list');
    if (!previewEl) return;

    if (!selectedGalleryDataUrls.length) {
        previewEl.innerHTML = '';
        return;
    }

    previewEl.innerHTML = selectedGalleryDataUrls.map((src, idx) => `
        <img src="${src}" alt="Photo galerie ${idx + 1}" class="gallery-thumb-preview">
    `).join('');
}

async function geocodeLocation(locationQuery) {
    try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(locationQuery)}&limit=1`;
        const res = await fetch(url, {
            headers: { 'Accept': 'application/json' }
        });
        const results = await res.json();
        if (Array.isArray(results) && results.length > 0) {
            return {
                latitude: parseFloat(results[0].lat),
                longitude: parseFloat(results[0].lon)
            };
        }
    } catch (err) {
        console.warn('Géocodage automatique indisponible, coordonnées par défaut utilisées :', err);
    }
    return { latitude: 48.4284, longitude: -71.0685 };
}

async function insertVenueAdaptive(initialPayload) {
    const payload = { ...initialPayload };

    for (let attempt = 0; attempt < 12; attempt++) {
        const { data, error } = await supabase
            .from('venues')
            .insert([payload])
            .select();

        if (!error) {
            return { data, error: null };
        }

        const errMsg = error.message || '';
        const match = errMsg.match(/Could not find the '([^']+)' column/) ||
                      errMsg.match(/column "([^"]+)" of relation "venues" does not exist/);

        if (match && match[1] && Object.prototype.hasOwnProperty.call(payload, match[1])) {
            delete payload[match[1]];
            continue;
        }

        return { data: null, error };
    }

    return { data: null, error: new Error('Trop de tentatives d’insertion.') };
}

window.handleCreateVenue = async function(e) {
    e.preventDefault();

    const submitBtn = document.getElementById('publish-venue-btn');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerText = 'Publication en cours...';
    }

    try {
        const savedUser = getCurrentUserProfile();
        const typedOwnerName = document.getElementById('venue-owner-name')?.value.trim() || '';
        const finalOwnerName = typedOwnerName || (savedUser.name && savedUser.name.trim());

        if (!finalOwnerName) {
            alert('Veuillez renseigner votre nom avant de publier une salle.');
            return;
        }

        savedUser.name = finalOwnerName;
        savedUser.role = 'owner';
        localStorage.setItem('louemoi_user', JSON.stringify(savedUser));
        syncPublisherIdentity();

        const locationValue = document.getElementById('venue-location').value.trim();
        const coords = await geocodeLocation(locationValue);

        const selectedAmenities = Array.from(document.querySelectorAll('.amenity-checkbox:checked'))
            .map(cb => cb.value);

        const defaultImage = 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=800&q=80';
        const urlInput = document.getElementById('venue-image')?.value.trim() || '';
        const allPhotos = [
            ...selectedGalleryDataUrls,
            ...(urlInput ? [urlInput] : [])
        ];

        const mainImage = allPhotos[0] || defaultImage;
        const galleryUrls = allPhotos.length ? allPhotos : [defaultImage];
        const externalUrl = document.getElementById('venue-external-url')?.value.trim() || '';

        const seatedInput = document.getElementById('venue-seated');
        const standingInput = document.getElementById('venue-standing');
        const legacyCapacityInput = document.getElementById('venue-capacity');

        const seatedCap = seatedInput ? parseInt(seatedInput.value, 10) : (parseInt(legacyCapacityInput?.value, 10) || 50);
        const standingCap = standingInput ? parseInt(standingInput.value, 10) : seatedCap;
        const establishmentName = document.getElementById('venue-establishment')?.value.trim() || '';

        const fullPayload = {
            title: document.getElementById('venue-title').value.trim(),
            location: locationValue,
            event_type: document.getElementById('venue-type').value,
            capacity: Math.max(seatedCap, standingCap),
            seated_capacity: seatedCap,
            standing_capacity: standingCap,
            establishment: establishmentName,
            price_per_day: parseFloat(document.getElementById('venue-price').value),
            image_url: mainImage,
            gallery: galleryUrls,
            external_url: externalUrl,
            description: document.getElementById('venue-description').value.trim(),
            amenities: selectedAmenities,
            latitude: coords.latitude,
            longitude: coords.longitude,
            owner_name: finalOwnerName,
            owner_email: savedUser.email || ''
        };

        const { error } = await insertVenueAdaptive(fullPayload);

        if (error) {
            console.error('Erreur insertion Supabase:', error);
            alert(`La publication a échoué : ${error.message || 'Erreur base de données'}`);
            return;
        }

        alert(`La salle "${fullPayload.title}" a bien été publiée au nom de ${finalOwnerName} !`);
        document.getElementById('create-venue-form').reset();
        selectedGalleryDataUrls = [];
        renderGalleryPreviews();
        syncPublisherIdentity();
        await loadOwnerVenues();
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerText = 'Publier le lieu dans la base';
        }
    }
};

async function loadOwnerVenues() {
    const listEl = document.getElementById('owner-venues-list');
    if (!listEl) return;

    const currentUser = getCurrentUserProfile();

    // Récupère les lignes sans déclencher de 400 si owner_name ou created_at manque
    let { data, error } = await supabase
        .from('venues')
        .select('*')
        .order('id', { ascending: false });

    if (error) {
        const fallback = await supabase.from('venues').select('*');
        data = fallback.data;
        error = fallback.error;
    }

    if (error || !data || data.length === 0) {
        listEl.innerHTML = `<p class="text-xs text-slate-500">Aucun lieu publié pour le moment.</p>`;
        return;
    }

    const myName = (currentUser.name || '').trim().toLowerCase();
    const myVenues = myName
        ? data.filter(v => (v.owner_name || '').trim().toLowerCase() === myName)
        : data;

    const displayed = myVenues.length > 0 ? myVenues : data;

    listEl.innerHTML = displayed.map(v => `
        <div class="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-4">
            <div class="flex items-center gap-3">
                <img src="${v.image_url}" alt="${v.title}" class="w-14 h-12 rounded-xl object-cover border border-slate-800">
                <div>
                    <h4 class="text-sm font-bold text-white">${v.title}</h4>
                    <p class="text-xs text-slate-400">${v.location} • ${v.price_per_day}$/j • Max ${v.capacity} pers.</p>
                    <p class="text-[11px] text-amber-400 mt-0.5">Propriétaire : ${v.owner_name || 'Non spécifié'}</p>
                </div>
            </div>
            <button onclick="deleteVenue(${v.id})" class="text-xs bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 px-3 py-1.5 rounded-xl transition">
                Supprimer
            </button>
        </div>
    `).join('');
}

window.deleteVenue = async function(venueId) {
    const { error } = await supabase
        .from('venues')
        .delete()
        .eq('id', venueId);

    if (error) {
        console.error('Erreur suppression:', error);
        alert("Impossible de supprimer ce lieu.");
        return;
    }

    await loadOwnerVenues();
};

async function loadOwnerBookings() {
    const bookingsEl = document.getElementById('owner-bookings-list');
    if (!bookingsEl) return;

    const { data, error } = await supabase
        .from('bookings')
        .select('*');

    if (error || !data || data.length === 0) {
        bookingsEl.innerHTML = `<p class="text-xs text-slate-500">Aucune demande de réservation reçue.</p>`;
        return;
    }

    bookingsEl.innerHTML = data.map(b => `
        <div class="bg-slate-950 border border-slate-800 rounded-2xl p-4 text-xs space-y-1">
            <div class="flex justify-between items-center">
                <strong class="text-white">${b.client_name}</strong>
                <span class="text-amber-400 font-semibold">${b.status || 'En attente'}</span>
            </div>
            <p class="text-slate-400">Date : ${b.event_date} • ${b.guests_count} pers.</p>
            <p class="text-slate-400">Contact : ${b.client_email} ${b.client_phone ? `• ${b.client_phone}` : ''}</p>
            ${b.message ? `<p class="text-slate-300 pt-1 italic">"${b.message}"</p>` : ''}
        </div>
    `).join('');
}