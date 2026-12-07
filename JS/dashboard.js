import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = 'https://gbzjopvgsetqvzuevrrq.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_-B47J7IKoePXa-B-wHixQQ_G_XyMv9l'; 
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentUser = null;

window.addEventListener('DOMContentLoaded', async () => {
    currentUser = JSON.parse(localStorage.getItem('louemoi_user'));

    if (!currentUser || !currentUser.email) {
        document.getElementById('no-profile-alert').classList.remove('hidden');
        return;
    }

    document.getElementById('user-greeting').innerText = `Bonjour, ${currentUser.name}`;

    if (currentUser.role === 'owner') {
        document.getElementById('role-badge').innerText = 'Espace Propriétaire';
        document.getElementById('owner-dashboard').classList.remove('hidden');
        await loadOwnerBookings();
    } else {
        document.getElementById('role-badge').innerText = 'Espace Client';
        document.getElementById('client-dashboard').classList.remove('hidden');
        await loadClientBookings();
    }
});

// ==========================================
// LOGIQUE ESPACE CLIENT
// ==========================================
async function loadClientBookings() {
    const container = document.getElementById('client-bookings-list');
    container.innerHTML = `<p class="text-xs text-slate-400">Chargement de vos demandes...</p>`;

    const { data, error } = await supabase
        .from('bookings')
        .select('*, venues(title, location, price_per_day, image_url)')
        .eq('client_email', currentUser.email)
        .order('created_at', { ascending: false });

    if (error || !data || data.length === 0) {
        container.innerHTML = `<div class="col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-400">Aucune demande de réservation enregistrée pour le moment.</div>`;
        return;
    }

    container.innerHTML = data.map(b => {
        const venue = b.venues || { title: 'Lieu réservé', location: 'Saguenay', price_per_day: '-' };
        const statusColor = b.status === 'Confirmé' ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
                          : b.status === 'Annulé' ? 'text-rose-400 border-rose-500/30 bg-rose-500/10'
                          : 'text-amber-400 border-amber-500/30 bg-amber-500/10';

        return `
            <div class="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between shadow-lg">
                <div>
                    <div class="flex justify-between items-start mb-3">
                        <span class="text-[11px] font-bold px-3 py-1 rounded-full border ${statusColor}">${b.status}</span>
                        <span class="text-xs font-bold text-slate-300">${venue.price_per_day}$ / jour</span>
                    </div>
                    <h3 class="text-lg font-bold text-white">${venue.title}</h3>
                    <p class="text-xs text-slate-400 mt-1"><i class="fa-solid fa-location-dot text-amber-400 mr-1"></i>${venue.location}</p>
                </div>
                ${b.status === 'En attente' ? `
                    <button onclick="updateBookingStatus(${b.id}, 'Annulé')" class="mt-4 w-full bg-slate-950 hover:bg-rose-950/50 text-rose-400 border border-slate-800 hover:border-rose-500/30 py-2 rounded-xl text-xs font-semibold transition">
                        Annuler ma demande
                    </button>
                ` : ''}
            </div>
        `;
    }).join('');
}

// ==========================================
// LOGIQUE ESPACE PROPRIÉTAIRE
// ==========================================
window.createVenue = async function(e) {
    e.preventDefault();

    const selectedAmenities = Array.from(document.querySelectorAll('.amenity-checkbox:checked')).map(cb => cb.value);

    const newVenue = {
        title: document.getElementById('venue-title').value,
        location: document.getElementById('venue-location').value,
        event_type: document.getElementById('venue-type').value,
        capacity: parseInt(document.getElementById('venue-capacity').value),
        price_per_day: parseFloat(document.getElementById('venue-price').value),
        image_url: document.getElementById('venue-image').value,
        amenities: selectedAmenities,
        description: document.getElementById('venue-description').value
    };

    const { error } = await supabase.from('venues').insert([newVenue]);

    if (error) {
        console.error('Erreur ajout salle:', error);
        alert("Impossible d'ajouter le lieu. Vérifiez les politiques RLS sur Supabase.");
        return;
    }

    alert('Votre lieu a été publié avec succès dans le catalogue !');
    document.getElementById('add-venue-form').reset();
};

async function loadOwnerBookings() {
    const container = document.getElementById('owner-bookings-list');
    container.innerHTML = `<p class="text-xs text-slate-400">Chargement des demandes clients...</p>`;

    const { data, error } = await supabase
        .from('bookings')
        .select('*, venues(title)')
        .order('created_at', { ascending: false });

    if (error || !data || data.length === 0) {
        container.innerHTML = `<div class="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-400">Aucune demande de réservation reçue pour le moment.</div>`;
        return;
    }

    container.innerHTML = data.map(b => {
        const venueTitle = b.venues ? b.venues.title : `Lieu #${b.venue_id}`;
        const statusColor = b.status === 'Confirmé' ? 'text-emerald-400'
                          : b.status === 'Annulé' ? 'text-rose-400'
                          : 'text-amber-400';

        return `
            <div class="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
                <div>
                    <span class="text-xs font-bold text-amber-400 uppercase tracking-wider">${venueTitle}</span>
                    <h3 class="text-base font-bold text-white mt-1">${b.client_name}</h3>
                    <p class="text-xs text-slate-400 mt-0.5"><i class="fa-solid fa-envelope mr-1"></i>${b.client_email} • <i class="fa-solid fa-phone mr-1"></i>${b.client_phone}</p>
                    <p class="text-xs mt-2 font-semibold">Statut : <span class="${statusColor}">${b.status}</span></p>
                </div>
                ${b.status === 'En attente' ? `
                    <div class="flex space-x-2">
                        <button onclick="updateBookingStatus(${b.id}, 'Confirmé')" class="bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/40 px-4 py-2 rounded-xl text-xs font-bold transition">
                            Valider
                        </button>
                        <button onclick="updateBookingStatus(${b.id}, 'Annulé')" class="bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/40 px-4 py-2 rounded-xl text-xs font-bold transition">
                            Refuser
                        </button>
                    </div>
                ` : ''}
            </div>
        `;
    }).join('');
}

window.updateBookingStatus = async function(bookingId, newStatus) {
    const { error } = await supabase
        .from('bookings')
        .update({ status: newStatus })
        .eq('id', bookingId);

    if (error) {
        console.error('Erreur mise à jour statut:', error);
        alert('Erreur lors de la mise à jour du statut.');
        return;
    }

    if (currentUser.role === 'owner') {
        await loadOwnerBookings();
    } else {
        await loadClientBookings();
    }
};