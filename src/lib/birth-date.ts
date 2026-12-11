/** Hoje no formato do <input type="date"> (AAAA-MM-DD), no horário local. */
export function todayIso(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Data de nascimento "AAAA-MM-DD" que existe, de 1920 até hoje. */
export function isValidBirthDate(value?: string | null): value is string {
    if (!value || !/^(19|20)\d{2}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return false;
    return value >= '1920-01-01' && value <= todayIso();
}
