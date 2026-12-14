/** Taxa da plataforma sobre cada ingresso, por casa (só o super admin muda). Ausente = 0%. */
export const MAX_TICKET_FEE = 30;

export const formatFee = (percent?: number) => `${(percent || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;

/** "8,5" ou "8.5%" → 8.5. null = não é um número entre 0 e o máximo. */
export function parseFee(text: string): number | null {
    const clean = text.trim().replace('%', '').replace(',', '.').trim();
    if (!/^\d{1,2}(\.\d{1,2})?$/.test(clean)) return null;
    const value = Number(clean);
    return value <= MAX_TICKET_FEE ? value : null;
}
