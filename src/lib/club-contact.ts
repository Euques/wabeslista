import type { NightclubProfile } from '@/types';
import { toWhatsappE164, whatsappLink } from '@/lib/phone';

type ContactClub = Pick<NightclubProfile, 'name' | 'slug' | 'customDomain' | 'address' | 'location' | 'geo' | 'phone' | 'whatsapp' | 'contactEmail' | 'shareMessage'>;

/** Telefone para ligar: o próprio ou, sem ele, o WhatsApp. 0800/0300 e números curtos (4004...) vão sem o 55. */
export function clubTelLink(club: ContactClub): string | null {
    const digits = (club.phone || club.whatsapp || '').replace(/\D/g, '');
    if (digits.length < 8) return null;
    if (/^0[3589]00/.test(digits) || digits.length === 8) return `tel:${digits}`;
    const full = toWhatsappE164(digits);
    return full ? `tel:+${full}` : `tel:${digits}`;
}

/** E-mail de contato preenchido no painel. O do cadastro não serve: é o login da conta e pode nem receber mensagem. */
export function clubContactEmail(club: ContactClub): string | null {
    return (club.contactEmail || '').trim() || null;
}

export function clubWhatsappLink(club: ContactClub): string | null {
    if (!club.whatsapp) return null;
    return `${whatsappLink(club.whatsapp)}?text=${encodeURIComponent(`Olá! Vim pela página ${club.name}.`)}`;
}

/** Endereço com a cidade (muita casa cadastra só rua e número). */
function fullAddress(club: ContactClub): string {
    const address = (club.address || '').trim();
    const city = (club.location || '').trim();
    if (!address) return city;
    const cityName = city.split(/[,/-]/)[0].trim().toLowerCase();
    return !cityName || address.toLowerCase().includes(cityName) ? address : `${address}, ${city}`;
}

/** Links de "Como chegar". Maps e Waze acham pelo endereço; o Uber só marca o destino com o ponto (geo) da casa. */
export function clubDirections(club: ContactClub): { maps: string; uber: string; waze: string; address: string } | null {
    const address = fullAddress(club);
    if (!address) return null;
    const { geo } = club;
    const uber = new URLSearchParams({ action: 'setPickup', pickup: 'my_location' });
    if (geo) {
        uber.set('dropoff[latitude]', String(geo.lat));
        uber.set('dropoff[longitude]', String(geo.lng));
    }
    uber.set('dropoff[nickname]', club.name);
    uber.set('dropoff[formatted_address]', address);
    return {
        address,
        maps: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
        // Espaço como %20: o app do Uber mostraria o "+"
        uber: `https://m.uber.com/ul/?${uber.toString().replace(/\+/g, '%20')}`,
        waze: geo
            ? `https://waze.com/ul?ll=${geo.lat}%2C${geo.lng}&navigate=yes`
            : `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`,
    };
}

export const defaultShareMessage = (name: string) => `Olha esse lugar! 👀 Agenda, cardápio e promoções de ${name}:`;

/** "Envie para um amigo": abre o WhatsApp com o texto e o link da casa, para a pessoa escolher o contato. */
export function clubShareLink(club: ContactClub): string {
    const url = club.customDomain ? `https://${club.customDomain}` : `https://club.wabes.com.br/${club.slug}`;
    return `https://wa.me/?text=${encodeURIComponent(`${club.shareMessage?.trim() || defaultShareMessage(club.name)}\n${url}`)}`;
}

/** Lê "-23.53605, -46.30863" (o que o Google Maps copia). */
export function parseGeo(text: string): { lat: number; lng: number } | null {
    const m = text.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
    if (!m) return null;
    const lat = Number(m[1]), lng = Number(m[2]);
    return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
