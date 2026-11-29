// Busca sem acento e sem maiúsculas: "pão" acha "Pao", e todos os termos digitados precisam aparecer.
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const casa = (texto: string, q: string) => { const t = norm(texto); return norm(q).split(/\s+/).filter(Boolean).every(x => t.includes(x)); };
