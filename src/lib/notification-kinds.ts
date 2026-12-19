/**
 * Tipos de notificação do clube. Cada aparelho liga e desliga cada tipo na página Notificações.
 * Sem dependências: usado no navegador e no servidor.
 */
export type NotificationKind = 'evento' | 'promocao' | 'aviso' | 'aniversario' | 'lista' | 'venda' | 'cadastro';

export type KindInfo = { kind: NotificationKind; label: string; hint: string; staff?: boolean; account?: boolean };

/** Para todos (inclusive quem não tem conta). */
export const PUBLIC_KINDS: KindInfo[] = [
    { kind: 'evento', label: 'Festas e eventos', hint: 'Festa nova na agenda' },
    { kind: 'promocao', label: 'Promoções e cardápio', hint: 'Promoções e novidades do bar' },
    { kind: 'aviso', label: 'Avisos da casa', hint: 'Recados gerais' },
];

/** Para quem tem conta. */
export const ACCOUNT_KINDS: KindInfo[] = [
    { kind: 'aniversario', label: 'Minha lista de aniversário', hint: 'Cada convidado que entra na sua lista', account: true },
];

/** Só para o dono e o gerente da casa. */
export const STAFF_KINDS: KindInfo[] = [
    { kind: 'venda', label: 'Vendas', hint: 'Cada ingresso vendido', staff: true },
    { kind: 'lista', label: 'Listas', hint: 'Cada lista de aniversário nova e os nomes, agrupados', staff: true },
    { kind: 'cadastro', label: 'Cadastros', hint: 'Conta nova criada pela casa', staff: true },
];

export const ALL_KINDS: NotificationKind[] = ['evento', 'promocao', 'aviso', 'aniversario', 'lista', 'venda', 'cadastro'];
