// Importation du client Supabase via CDN
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = 'https://TON-PROJET-ID.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_-B47J7IKoePXa-B-wHixQQ_G_XyMv9l';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 1. Charger toutes les salles depuis la base de données
export async function fetchVenues() {
    const { data, error } = await supabase
        .from('venues')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Erreur chargement des salles:', error);
        return [];
    }
    return data;
}

// 2. Envoyer une demande de réservation
export async function createBooking(bookingData) {
    const { data, error } = await supabase
        .from('bookings')
        .insert([bookingData]);

    if (error) {
        console.error('Erreur lors de la réservation:', error);
        return { success: false, error };
    }
    return { success: true, data };
}

// 3. Ajouter / Retirer un favori
export async function toggleFavorite(userEmail, venueId) {
    // Vérifier si déjà en favori
    const { data: existing } = await supabase
        .from('favorites')
        .select('id')
        .eq('user_email', userEmail)
        .eq('venue_id', venueId)
        .single();

    if (existing) {
        await supabase.from('favorites').delete().eq('id', existing.id);
        return false; // Retiré
    } else {
        await supabase.from('favorites').insert([{ user_email: userEmail, venue_id: venueId }]);
        return true; // Ajouté
    }
}