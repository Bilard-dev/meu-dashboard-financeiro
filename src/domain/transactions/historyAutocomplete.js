import { normalizeCatalogName } from '../../core/textUtils.js';

function cleanForMatch(str) {
    if (!str || typeof str !== 'string') return '';
    return str
        .replace(/^\s*\[.*?\]\s*/, '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .trim()
        .toLowerCase();
}

/**
 * Seleciona a melhor transação histórica para sugerir categoria, subcategoria e cartão
 * sem jamais alterar o tipo nem o meio de pagamento escolhido pelo usuário.
 *
 * Prioridade:
 * 1. Mesmo tipo (Despesa vs Receita) e exclui Investimento
 * 2. Correspondência exata > prefixo > substring (ignorando [Tags] iniciais e acentos)
 * 3. Mesmo meio de pagamento atualmente selecionado no formulário
 * 4. Data civil mais recente
 *
 * @param {string} query - Texto digitado em Descrição
 * @param {Array<object>} transactions - Lista normalizada (globalData)
 * @param {object} [options={}]
 * @param {string} [options.targetTipo='Despesa'] - Tipo selecionado no formulário ('Despesa' ou 'Receita')
 * @param {string} [options.preferredPagamento=''] - Meio de pagamento atual ('PIX', 'Cartão de Crédito', etc.)
 * @returns {object|null} Melhor correspondência ou null
 */
export function findBestHistoryMatch(query, transactions = [], { targetTipo = 'Despesa', preferredPagamento = '' } = {}) {
    const cleanQuery = cleanForMatch(query);
    if (cleanQuery.length < 3 || !Array.isArray(transactions) || transactions.length === 0) {
        return null;
    }

    const normTargetType = String(targetTipo || 'Despesa').trim().toUpperCase();
    const normPreferredPay = normalizeCatalogName(preferredPagamento);

    let bestMatch = null;
    let bestScore = -1;
    let bestDate = '';

    for (const item of transactions) {
        if (!item) continue;
        const itemType = String(item.type || item.rawTipo || 'DESPESA').trim().toUpperCase();
        if (itemType === 'INVESTIMENTO' || itemType !== normTargetType) continue;

        const cleanDesc = cleanForMatch(item.desc || item.descricao || '');
        if (!cleanDesc) continue;

        const isExact = cleanDesc === cleanQuery;
        const isPrefix = !isExact && cleanDesc.startsWith(cleanQuery);
        const isSubstr = !isExact && !isPrefix && cleanDesc.includes(cleanQuery);
        if (!isExact && !isPrefix && !isSubstr) continue;

        const samePayment = normPreferredPay && normalizeCatalogName(item.pagamento) === normPreferredPay;
        const hasSubcat = Boolean(item.subCat && String(item.subCat).trim());
        const hasCard = Boolean(item.cartao && String(item.cartao).trim());

        let score = 0;
        if (isExact) score += 100;
        else if (isPrefix) score += 60;
        else score += 20;

        if (samePayment) score += 15;
        if (hasSubcat) score += 4;
        if (samePayment && hasCard) score += 2;

        const rawDate = String(item.rawDate || item.data || '');
        if (score > bestScore || (score === bestScore && rawDate > bestDate)) {
            bestScore = score;
            bestDate = rawDate;
            bestMatch = item;
        }
    }

    return bestMatch;
}
