import type { NightclubProfile } from '@/types';

/** Opções "Iniciar com ... aberto": só uma vale por vez. */
export const START_FIELDS = ['agendaAccordionOpen', 'menuAccordionOpen', 'linksAccordionOpen'] as const;
export type StartField = (typeof START_FIELDS)[number];

/**
 * Qual parte da página da casa começa aberta. A escolha da casa vale mais que o padrão:
 * a agenda só abre sozinha (opção nunca mexida) quando nem o cardápio nem os links foram escolhidos.
 */
export function startField(club: Pick<NightclubProfile, StartField>): StartField | null {
    const chosen = START_FIELDS.find(f => club[f] === true);
    if (chosen) return chosen;
    return club.agendaAccordionOpen === false ? null : 'agendaAccordionOpen';
}
