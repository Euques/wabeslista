/**
 * WhatsApp do Brasil: a pessoa digita só DDD + número (com ou sem traço, parênteses, 0 ou 55 na frente)
 * e guardamos só os números, já com o 55: "5511912345678".
 */

/** Só o DDD + número (10 ou 11 dígitos), sem 55 nem 0 na frente. */
export function phoneLocalDigits(input: string): string {
    let d = (input || '').replace(/\D/g, '');
    if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
    if (d.startsWith('0')) d = d.replace(/^0+/, '');
    return d.slice(0, 11);
}

/** Número válido: DDD (11 a 99) + 8 ou 9 dígitos (celular começa com 9). */
export function isValidBrPhone(input: string): boolean {
    const d = phoneLocalDigits(input);
    if (!/^[1-9][1-9]\d{8,9}$/.test(d)) return false;
    return d.length === 10 || d[2] === '9';
}

/** Para guardar: "55" + DDD + número. Vazio se não for válido. */
export function toWhatsappE164(input: string): string {
    return isValidBrPhone(input) ? `55${phoneLocalDigits(input)}` : '';
}

/** Para mostrar enquanto digita: "(11) 91234-5678". */
export function formatBrPhone(input: string): string {
    const d = phoneLocalDigits(input);
    if (d.length <= 2) return d ? `(${d}` : '';
    const ddd = d.slice(0, 2), rest = d.slice(2);
    if (rest.length <= 4) return `(${ddd}) ${rest}`;
    const split = rest.length === 9 ? 5 : 4;
    return `(${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`;
}

/** Link do WhatsApp para um número guardado (ou digitado). */
export const whatsappLink = (phone: string) => `https://wa.me/${toWhatsappE164(phone) || phone.replace(/\D/g, '')}`;
