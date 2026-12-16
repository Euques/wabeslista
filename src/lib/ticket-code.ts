/**
 * Código curto do ingresso ("/<casa>/i/<código>"): as 8 primeiras letras do ID do nome na lista.
 * O documento ticketCodes/{código} diz onde o nome está (casa, festa, lista e nome).
 */
export const ticketCodeOf = (guestId: string) => (/^[A-Za-z0-9]{8}/.test(guestId || '') ? guestId.slice(0, 8) : '');
export const isTicketCode = (code: string) => /^[A-Za-z0-9]{8}$/.test(code || '');
export type TicketCodeDoc = { clubId: string; eventId: string; listId: string; guestId: string };
