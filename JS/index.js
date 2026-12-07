import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = 'https://gbzjopvgsetqvzuevrrq.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_-B47J7IKoePXa-B-wHixQQ_G_XyMv9l';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let allVenues = [];
let activeAmenityFilter = null;
let worldMap = null;
let markersLayer = null;

window.addEventListener('DOMContentLoaded', async () => {
    initWorldMap();
    await loadVenues();
    checkUserSession();
});

window.switchDashboardMode = function(targetMode) {
    const saved = JSON.parse(localStorage.getItem('louemoi_user') || '{}');
    saved.role = targetMode === 'owner' ? 'owner' : 'client';
    localStorage.setItem('louemoi_user', JSON.stringify(saved));
    checkUserSession();

    if (targetMode === 'owner') {
        window.location.href = 'proprietaire.html';
    } else {
        window.location.href = 'index.html#catalogue';
    }
};

function initWorldMap() {
    const mapEl = document.getElementById('world-map');
    if (!mapEl || typeof L === 'undefined') return;

    if (worldMap) {
        worldMap.remove();
    }

    worldMap = L.map('world-map', {
        center: [25, 10],
        zoom: 2,
        minZoom: 2,
        zoomControl: false
    });

    const tileLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18
    });

    tileLayer.on('tileerror', () => {
        mapEl.style.backgroundImage = "radial-gradient(circle at 30% 40%, rgba(245, 158, 11, 0.14), transparent 45%), radial-gradient(circle at 70% 50%, rgba(56, 189, 248, 0.12), transparent 50%)";
    });

    tileLayer.addTo(worldMap);
    markersLayer = L.layerGroup().addTo(worldMap);

    setTimeout(() => {
        worldMap.invalidateSize();
    }, 250);
}

function updateMapMarkers(venuesList) {
    if (!worldMap || !markersLayer) return;
    markersLayer.clearLayers();

    const bounds = [];

    venuesList.forEach((venue, index) => {
        const lat = venue.latitude ?? (48.4284 + (index - 1) * 0.03);
        const lng = venue.longitude ?? (-71.0685 + (index - 1) * 0.04);

        const marker = L.marker([lat, lng]).addTo(markersLayer);
        marker.bindPopup(`
            <div class="p-1 min-w-[180px]">
                <span class="text-[10px] uppercase font-bold text-amber-400">${venue.event_type || 'Lieu'}</span>
                <h4 class="font-bold text-sm text-white mt-0.5">${venue.title}</h4>
                <p class="text-xs text-slate-300 mb-2">${venue.location} • <strong>${venue.price_per_day}$/j</strong></p>
                <a href="venue.html?id=${venue.id}" class="block text-center bg-amber-500 text-slate-950 font-bold py-1.5 px-3 rounded-lg text-xs">
                    Lire la description
                </a>
            </div>
        `);
        bounds.push([lat, lng]);
    });

    const locInput = document.getElementById('search-location');
    const searchLoc = locInput ? locInput.value.trim() : '';
    if (searchLoc && bounds.length > 0) {
        worldMap.fitBounds(bounds, { padding: [50, 50], maxZoom: 10 });
    }

    setTimeout(() => {
        worldMap.invalidateSize();
    }, 200);
}

async function centerMapOnQuery(query) {
    if (!worldMap || !query) return;
    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`);
        const places = await res.json();
        if (places && places.length > 0) {
            worldMap.setView([parseFloat(places[0].lat), parseFloat(places[0].lon)], 6);
            setTimeout(() => worldMap.invalidateSize(), 150);
        }
    } catch (err) {
        console.warn('Centrage carte indisponible :', err);
    }
}

window.resetWorldMap = function() {
    const locInput = document.getElementById('search-location');
    if (locInput) locInput.value = '';
    filterVenues();
    if (worldMap) {
        worldMap.setView([25, 10], 2);
        worldMap.invalidateSize();
    }
};

function formatPublicationDate(dateString) {
    if (!dateString) return 'Récemment';
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric' });
}

async function loadVenues() {
    try {
        const { data, error } = await supabase
            .from('venues')
            .select('*')
            .order('created_at', { ascending: false });

        if (error || !data || data.length === 0) {
            allVenues = [
                { id: 1, title: "L'Espace du Fjord", description: "Magnifique salle de réception panoramique avec vue imprenable.", location: "Chicoutimi, QC", event_type: "Mariage", capacity: 250, price_per_day: 1500, amenities: ['wifi', 'terrasse', 'pmr', 'son'], latitude: 48.4284, longitude: -71.0685, owner_name: "Équipe LOUE-MOI", created_at: "2026-10-15T12:00:00Z", image_url: "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=800&q=80" },
                { id: 2, title: "Le Loft Urbain", description: "Espace lumineux et moderne idéal pour des événements branchés.", location: "Jonquière, QC", event_type: "Anniversaire", capacity: 80, price_per_day: 850, amenities: ['wifi', 'son'], latitude: 48.4167, longitude: -71.2500, owner_name: "Équipe LOUE-MOI", created_at: "2026-10-20T12:00:00Z", image_url: "https://images.unsplash.com/photo-1527529482837-4698179dc6ce?auto=format&fit=crop&w=800&q=80" },
                { id: 3, title: "Centre d'Affaires Saguenay", description: "Salles de conférence exécutives équipées pour séminaires.", location: "La Baie, QC", event_type: "Séminaire", capacity: 150, price_per_day: 1200, amenities: ['wifi', 'projecteur', 'pmr'], latitude: 48.3333, longitude: -70.8833, owner_name: "Équipe LOUE-MOI", created_at: "2026-10-25T12:00:00Z", image_url: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80" }
            ];
        } else {
            allVenues = data;
        }
        renderVenues(allVenues);
    } catch (err) {
        console.error("Erreur de chargement:", err);
    }
}

window.renderVenues = function(data) {
    const grid = document.getElementById('venues-grid');
    document.getElementById('results-count').innerText = `${data.length} lieu(x) trouvé(s)`;

    if (data.length === 0) {
        grid.innerHTML = `<p class="col-span-3 text-center text-slate-500 py-12">Aucun lieu ne correspond à vos critères.</p>`;
        updateMapMarkers([]);
        return;
    }

    grid.innerHTML = data.map(venue => `
        <div class="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden hover:border-slate-700 transition flex flex-col justify-between shadow-xl">
            <div>
                <a href="venue.html?id=${venue.id}" class="relative h-52 block overflow-hidden group cursor-pointer">
                    <img src="${venue.image_url}" alt="${venue.title}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300">
                    <span class="absolute top-4 right-4 bg-slate-950/80 backdrop-blur px-3.5 py-1.5 rounded-full text-xs font-bold text-amber-400 border border-slate-700 shadow">${venue.price_per_day}$ / jour</span>
                    <span class="absolute bottom-3 left-3 bg-slate-950/80 backdrop-blur px-3 py-1 rounded-full text-[11px] font-semibold text-white border border-slate-700 opacity-90 group-hover:opacity-100 transition">
                        <i class="fa-solid fa-up-right-from-square mr-1 text-amber-400"></i>Voir la fiche
                    </span>
                </a>
                <div class="p-6">
                    <div class="flex items-center justify-between mb-3">
                        <span class="text-xs bg-slate-800 text-slate-300 px-3 py-1 rounded-md font-semibold border border-slate-700">${venue.event_type}</span>
                        <span class="text-xs text-slate-400"><i class="fa-solid fa-location-dot mr-1 text-amber-400"></i>${venue.location}</span>
                    </div>
                    <h3 class="font-bold text-lg text-white mb-2">
                        <a href="venue.html?id=${venue.id}" class="hover:text-amber-400 transition">${venue.title}</a>
                    </h3>
                    <p class="text-slate-400 text-xs line-clamp-2 mb-4 leading-relaxed">${venue.description}</p>
                    <div class="flex items-center space-x-2 text-xs text-slate-400 mb-3">
                        <span><i class="fa-solid fa-users mr-1 text-slate-500"></i> Max ${venue.capacity} pers.</span>
                    </div>
                    <div class="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800 pt-3 mb-3">
                        <span><i class="fa-solid fa-user-tie text-amber-400 mr-1"></i>Par <strong>${venue.owner_name || 'Partenaire LOUE-MOI'}</strong></span>
                        <span><i class="fa-regular fa-calendar mr-1"></i>${formatPublicationDate(venue.created_at)}</span>
                    </div>
                    <div class="flex flex-wrap gap-1.5 mb-2">
                        ${(venue.amenities || []).map(a => `<span class="bg-slate-950 text-slate-400 text-[10px] px-2.5 py-1 rounded-md border border-slate-800 uppercase font-semibold">${a}</span>`).join('')}
                    </div>
                </div>
            </div>
            <div class="p-6 pt-0">
                <a href="venue.html?id=${venue.id}" class="block text-center w-full bg-slate-800 hover:bg-amber-500 text-slate-200 hover:text-slate-950 font-semibold py-3 rounded-2xl text-xs transition border border-slate-700 hover:border-amber-500">
                    Lire la description & Réserver
                </a>
            </div>
        </div>
    `).join('');

    updateMapMarkers(data);
};

window.filterVenues = async function() {
    const loc = document.getElementById('search-location').value.trim().toLowerCase();
    const type = document.getElementById('search-type').value;
    const cap = parseInt(document.getElementById('search-capacity').value) || 0;

    const filtered = allVenues.filter(v => {
        const matchLoc = !loc || (v.location || '').toLowerCase().includes(loc);
        const matchType = type === "" || v.event_type === type;
        const matchCap = cap === 0 || v.capacity >= cap;
        const matchAmenity = !activeAmenityFilter || (v.amenities || []).includes(activeAmenityFilter);
        return matchLoc && matchType && matchCap && matchAmenity;
    });

    renderVenues(filtered);

    if (loc && filtered.length === 0) {
        await centerMapOnQuery(loc);
    }
};

window.toggleAmenityFilter = function(amenity, ev) {
    const chips = document.querySelectorAll('.amenity-chip');
    const target = ev?.currentTarget || window.event?.target;

    if (activeAmenityFilter === amenity) {
        activeAmenityFilter = null;
        if (target) {
            target.classList.remove('bg-amber-500', 'text-slate-950', 'border-amber-500');
            target.classList.add('bg-slate-900', 'text-slate-300');
        }
    } else {
        activeAmenityFilter = amenity;
        chips.forEach(c => {
            c.classList.remove('bg-amber-500', 'text-slate-950', 'border-amber-500');
            c.classList.add('bg-slate-900', 'text-slate-300');
        });
        if (target) {
            target.classList.remove('bg-slate-900', 'text-slate-300');
            target.classList.add('bg-amber-500', 'text-slate-950', 'border-amber-500');
        }
    }
    filterVenues();
};

window.openUserModal = function() {
    document.getElementById('user-modal').classList.remove('hidden');
    const saved = JSON.parse(localStorage.getItem('louemoi_user'));
    if (saved) {
        document.getElementById('modal-name').value = saved.name || '';
        document.getElementById('modal-email').value = saved.email || '';
        document.getElementById('modal-phone').value = saved.phone || '';
        document.getElementById('modal-role').value = saved.role || 'client';
    }
};

window.closeUserModal = function() {
    document.getElementById('user-modal').classList.add('hidden');
};

window.saveUserInfo = function(e) {
    e.preventDefault();
    const userData = {
        name: document.getElementById('modal-name').value,
        email: document.getElementById('modal-email').value,
        phone: document.getElementById('modal-phone').value,
        role: document.getElementById('modal-role').value
    };
    localStorage.setItem('louemoi_user', JSON.stringify(userData));
    checkUserSession();
    closeUserModal();
    alert('Fiche de renseignement enregistrée avec succès !');
};

window.checkUserSession = function() {
    const saved = JSON.parse(localStorage.getItem('louemoi_user'));
    const displayEl = document.getElementById('user-display-name');
    if (saved && saved.name && displayEl) {
        const modeLabel = saved.role === 'owner' ? 'Location / Proprio' : 'Recherche / Client';
        displayEl.innerText = `${saved.name.split(' ')[0]} (${modeLabel})`;
    }
};


// ==========================================
// INSTALLATION RACCOURCI ÉCRAN D'ACCUEIL (PWA)
// ==========================================
let deferredInstallPrompt = null;

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch((err) => {
            console.warn('Service Worker non enregistré :', err);
        });
    });
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
});

window.installLoueMoiApp = async function() {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const { outcome } = await deferredInstallPrompt.userChoice;
        if (outcome === 'accepted') {
            deferredInstallPrompt = null;
        }
        return;
    }

    // Guide rapide pour Safari (iPhone/iPad) ou navigateurs sans invite automatique
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS) {
        alert("Sur iPhone / iPad (Safari) :\n1. Appuyez sur l'icône Partager (carré avec flèche vers le haut) en bas de l'écran.\n2. Sélectionnez « Sur l'écran d'accueil ».\n3. Appuyez sur « Ajouter ».");
    } else {
        alert("Pour ajouter LOUE-MOI à votre écran d'accueil :\nOuvrez le menu de votre navigateur (⋮) et sélectionnez « Ajouter à l'écran d'accueil » ou « Installer l'application ».");
    }
};