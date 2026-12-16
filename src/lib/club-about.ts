import { whatsappLink } from '@/lib/phone';
import type { ClubAbout, ClubAboutAction, NightclubProfile } from '@/types';

export const ABOUT_MAX_PHOTOS = 12;
export const ABOUT_MAX_ACTIONS = 6;
export const ABOUT_MAX_FACTS = 12;

/** Sugestões do admin (um toque adiciona o botão já com a mensagem). */
export const ABOUT_ACTION_SUGGESTIONS = [
    { label: 'Locação', message: 'Olá! Vim pela página e quero saber sobre locação do espaço.' },
    { label: 'Confraternização', message: 'Olá! Vim pela página e quero fazer uma confraternização aí.' },
    { label: 'Parcerias', message: 'Olá! Vim pela página e quero falar sobre parcerias.' },
    { label: 'Aniversário', message: 'Olá! Vim pela página e quero comemorar meu aniversário aí.' },
];

export const ABOUT_FACT_SUGGESTIONS = ['Capacidade', 'Fundada em', 'Ambientes', 'Área', 'Estacionamento', 'Estilo musical', 'Funcionamento'];

/** Para onde o botão leva: o link dele ou o WhatsApp da casa com a mensagem. Nada = o botão não aparece. */
export function aboutActionHref(action: ClubAboutAction, club: Pick<NightclubProfile, 'whatsapp' | 'name'>): string | null {
    const url = action.url?.trim();
    if (url) return /^https?:\/\//i.test(url) ? url : `https://${url}`;
    if (!club.whatsapp) return null;
    const text = action.message?.trim() || `Olá! Vim pela página ${club.name} e quero saber sobre ${action.label.toLowerCase()}.`;
    return `${whatsappLink(club.whatsapp)}?text=${encodeURIComponent(text)}`;
}

/** Só o que a casa preencheu (sem linhas vazias). */
export function cleanAbout(about: ClubAbout | undefined, club: Pick<NightclubProfile, 'whatsapp' | 'name'>) {
    const photos = (about?.photos || []).filter(Boolean);
    const actions = (about?.actions || [])
        .filter(a => a.label?.trim())
        .map(a => ({ ...a, href: aboutActionHref(a, club) }))
        .filter((a): a is ClubAboutAction & { href: string } => !!a.href);
    const facts = (about?.facts || []).filter(f => f.label?.trim() && f.value?.trim());
    return { photos, actions, facts, empty: !photos.length && !actions.length && !facts.length };
}
