import { normalizeCatalogName } from '../../core/textUtils.js';

const SHORT_MONTHS_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MAX_RETROACTIVE_MONTHS = 120;

/**
 * Converte competência 'YYYY-M' (mês base 0) em partes numéricas e índice linear.
 * @param {string} ymStr
 * @returns {{ year: number, month: number, numeric: number } | null}
 */
export function parseYm(ymStr) {
    if (!ymStr || typeof ymStr !== 'string' || !ymStr.includes('-')) {
        return null;
    }
    const [y, m] = ymStr.split('-').map(Number);
    if (!Number.isInteger(y) || !Number.isInteger(m) || m < 0 || m > 11) {
        return null;
    }
    return { year: y, month: m, numeric: y * 12 + m };
}

/**
 * Converte índice linear (`year * 12 + month`) de volta para competência 'YYYY-M' (base 0).
 * @param {number} numeric
 * @returns {string}
 */
function numericToYm(numeric) {
    const year = Math.floor(numeric / 12);
    const month = numeric - year * 12;
    return `${year}-${month}`;
}

/**
 * Converte competência interna 'YYYY-M' (base 0) para valor de <input type="month"> ('YYYY-MM').
 * @param {string} ymStr
 * @returns {string}
 */
export function ymToHtmlMonth(ymStr) {
    const parsed = parseYm(ymStr);
    if (!parsed) return '';
    return `${String(parsed.year).padStart(4, '0')}-${String(parsed.month + 1).padStart(2, '0')}`;
}

/**
 * Converte valor de <input type="month"> ('YYYY-MM') para competência interna 'YYYY-M' (base 0).
 * @param {string} htmlMonth
 * @returns {string}
 */
export function htmlMonthToYm(htmlMonth) {
    if (!htmlMonth || typeof htmlMonth !== 'string') return '';
    const match = htmlMonth.trim().match(/^(\d{4})-(\d{1,2})$/);
    if (!match) return '';
    const year = Number(match[1]);
    const monthOneBased = Number(match[2]);
    if (!Number.isInteger(year) || !Number.isInteger(monthOneBased) || monthOneBased < 1 || monthOneBased > 12) {
        return '';
    }
    return `${year}-${monthOneBased - 1}`;
}

/**
 * Formata uma competência 'YYYY-M' (base 0) como 'Jun/2026'.
 * @param {string} ymStr
 * @returns {string}
 */
export function formatYmLabel(ymStr) {
    const parsed = parseYm(ymStr);
    if (!parsed) return '';
    return `${SHORT_MONTHS_PT[parsed.month]}/${parsed.year}`;
}

/**
 * Compara duas competências 'YYYY-M' (base 0) numericamente.
 * Retorna < 0 se ymA < ymB, 0 se iguais, > 0 se ymA > ymB.
 * @param {string} ymA
 * @param {string} ymB
 * @returns {number}
 */
export function compareYm(ymA, ymB) {
    const a = parseYm(ymA);
    const b = parseYm(ymB);
    if (!a && !b) return 0;
    if (!a) return -1;
    if (!b) return 1;
    return a.numeric - b.numeric;
}

/**
 * Gera a data civil 'YYYY-MM-DD' para lançar uma assinatura na competência alvo,
 * ajustando dias como 29/30/31 para o último dia válido do mês.
 * @param {string} targetYm
 * @param {number} diaCobranca
 * @returns {string}
 */
export function buildSubscriptionTxDate(targetYm, diaCobranca) {
    const parsed = parseYm(targetYm);
    if (!parsed) {
        const now = new Date();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        return `${now.getFullYear()}-${mm}-${dd}`;
    }
    const daysInMonth = new Date(parsed.year, parsed.month + 1, 0).getDate();
    const rawDay = Math.max(1, Math.min(31, Number(diaCobranca) || 1));
    const clampedDay = Math.min(rawDay, daysInMonth);
    const mm = String(parsed.month + 1).padStart(2, '0');
    const dd = String(clampedDay).padStart(2, '0');
    return `${parsed.year}-${mm}-${dd}`;
}

/**
 * Verifica se uma assinatura já possui lançamento correspondente na lista de transações do mês,
 * evitando duplicidade caso o usuário tenha lançado manualmente antes de confirmar.
 * @param {object} sub
 * @param {Array<object>} monthItems
 * @returns {boolean}
 */
export function isSubscriptionAlreadyInMonth(sub, monthItems = []) {
    if (!sub || !Array.isArray(monthItems) || monthItems.length === 0) {
        return false;
    }
    const subDesc = normalizeCatalogName(sub.descricao);
    if (!subDesc) return false;

    const subIsCard = (sub.pagamento || 'Cartão de Crédito') === 'Cartão de Crédito';
    const subCard = normalizeCatalogName(sub.cartao);
    const subPay = normalizeCatalogName(sub.pagamento || 'Cartão de Crédito');

    return monthItems.some(item => {
        if (!item) return false;
        const itemDescRaw = (item.desc || item.descricao || '').replace(/^\s*\[.*?\]\s*/, '').trim();
        if (normalizeCatalogName(itemDescRaw) !== subDesc) return false;

        if (subIsCard) {
            const itemCard = normalizeCatalogName(item.cartao);
            if (subCard && itemCard) return itemCard === subCard;
            return (item.pagamento === 'Cartão de Crédito') || Boolean(item.cartao);
        }

        return normalizeCatalogName(item.pagamento) === subPay;
    });
}

/**
 * Retorna assinaturas ativas pendentes para a competência informada (mês atual ou futuro).
 * Para meses passados (< mês corrente), retorna lista vazia para não poluir histórico fechado.
 *
 * @param {string} targetYm - Competência visualizada 'YYYY-M' (base 0)
 * @param {Array<object>} subscriptions - Lista de assinaturas cadastradas
 * @param {Array<object>} [monthItems=[]] - Lançamentos já existentes na competência
 * @param {Date} [todayDate=new Date()] - Data atual de referência
 * @returns {{ pendingItems: Array<object>, dueItems: Array<object>, upcomingItems: Array<object>, totalPending: number, totalDue: number, totalUpcoming: number }}
 */
export function getPendingSubscriptionsForMonth(targetYm, subscriptions = [], monthItems = [], todayDate = new Date()) {
    const empty = { pendingItems: [], dueItems: [], upcomingItems: [], totalPending: 0, totalDue: 0, totalUpcoming: 0 };
    const parsedTarget = parseYm(targetYm);
    if (!parsedTarget || !Array.isArray(subscriptions) || subscriptions.length === 0) {
        return empty;
    }

    const currentYm = `${todayDate.getFullYear()}-${todayDate.getMonth()}`;
    const cmpCurrent = compareYm(targetYm, currentYm);
    // Não exibe lembretes pendentes em competências anteriores ao mês atual
    if (cmpCurrent < 0) {
        return empty;
    }

    const todayDay = todayDate.getDate();
    const pendingItems = [];

    subscriptions.forEach(sub => {
        if (!sub || sub.ativa === false) return;
        if (sub.inicio_mes && parseYm(sub.inicio_mes) && compareYm(targetYm, sub.inicio_mes) < 0) {
            return;
        }
        if (sub.ultimo_mes_lancado && compareYm(targetYm, sub.ultimo_mes_lancado) <= 0) {
            return;
        }
        if (isSubscriptionAlreadyInMonth(sub, monthItems)) {
            return;
        }

        const dia = Math.max(1, Math.min(31, Number(sub.dia_cobranca) || 1));
        const isDue = cmpCurrent === 0 && todayDay >= dia;
        const valor = Number(sub.valor) || 0;
        if (valor <= 0) return;

        pendingItems.push({
            ...sub,
            dia_cobranca: dia,
            valor,
            isDue,
            isUpcoming: !isDue
        });
    });

    pendingItems.sort((a, b) => {
        if (a.isDue !== b.isDue) return a.isDue ? -1 : 1;
        return a.dia_cobranca - b.dia_cobranca;
    });

    const dueItems = pendingItems.filter(s => s.isDue);
    const upcomingItems = pendingItems.filter(s => s.isUpcoming);
    const sum = (arr) => Math.round(arr.reduce((acc, s) => acc + s.valor, 0) * 100) / 100;

    return {
        pendingItems,
        dueItems,
        upcomingItems,
        totalPending: sum(pendingItems),
        totalDue: sum(dueItems),
        totalUpcoming: sum(upcomingItems)
    };
}

/**
 * Retorna assinaturas ativas aplicáveis a uma competência futura (para Próxima Fatura / Previsão),
 * ignorando assinaturas já lançadas ou já presentes manualmente naquele mês.
 *
 * @param {string} targetYm
 * @param {Array<object>} subscriptions
 * @param {Array<object>} [monthItems=[]]
 * @returns {Array<object>}
 */
export function getProjectedSubscriptionsForMonth(targetYm, subscriptions = [], monthItems = []) {
    if (!parseYm(targetYm) || !Array.isArray(subscriptions) || subscriptions.length === 0) {
        return [];
    }

    return subscriptions
        .filter(sub => {
            if (!sub || sub.ativa === false) return false;
            const valor = Number(sub.valor) || 0;
            if (valor <= 0) return false;
            if (sub.inicio_mes && parseYm(sub.inicio_mes) && compareYm(targetYm, sub.inicio_mes) < 0) {
                return false;
            }
            if (sub.ultimo_mes_lancado && compareYm(targetYm, sub.ultimo_mes_lancado) <= 0) {
                return false;
            }
            if (isSubscriptionAlreadyInMonth(sub, monthItems)) {
                return false;
            }
            return true;
        })
        .map(sub => ({
            ...sub,
            dia_cobranca: Math.max(1, Math.min(31, Number(sub.dia_cobranca) || 1)),
            valor: Number(sub.valor) || 0
        }));
}

/**
 * Calcula a lista ordenada de competências 'YYYY-M' (base 0) que devem ser lançadas
 * retroativamente quando uma assinatura informa mês de início anterior ao mês atual.
 * Inclui meses passados (< mês atual) e também o mês atual se o dia de cobrança já venceu
 * (`todayDate.getDate() >= dia_cobranca`), pulando meses em que a assinatura já exista.
 *
 * @param {object} sub - Regra da assinatura
 * @param {string} startYm - Mês inicial escolhido ('YYYY-M', base 0)
 * @param {(ym: string) => Array<object>} getMonthItemsFn - Função que retorna despesas existentes na competência
 * @param {Date} [todayDate=new Date()] - Data de referência atual
 * @returns {string[]} Lista de competências a inserir em transacoes
 */
export function buildRetroactiveSubscriptionMonths(sub, startYm, getMonthItemsFn, todayDate = new Date()) {
    if (!sub || sub.ativa === false) return [];
    const parsedStart = parseYm(startYm);
    if (!parsedStart || parsedStart.year < 2000) return [];

    const currentYm = `${todayDate.getFullYear()}-${todayDate.getMonth()}`;
    const parsedCurrent = parseYm(currentYm);
    if (!parsedCurrent || parsedStart.numeric >= parsedCurrent.numeric) {
        return [];
    }

    const dia = Math.max(1, Math.min(31, Number(sub.dia_cobranca) || 1));
    const includeCurrentMonth = todayDate.getDate() >= dia;
    const endNumeric = includeCurrentMonth ? parsedCurrent.numeric : parsedCurrent.numeric - 1;
    if (endNumeric < parsedStart.numeric) return [];

    // Limite de segurança para evitar geração excessiva por erro de digitação de ano
    const safeStartNumeric = Math.max(parsedStart.numeric, endNumeric - MAX_RETROACTIVE_MONTHS + 1);
    const monthsToInsert = [];

    for (let idx = safeStartNumeric; idx <= endNumeric; idx++) {
        const ym = numericToYm(idx);
        const existingItems = typeof getMonthItemsFn === 'function' ? (getMonthItemsFn(ym) || []) : [];
        if (!isSubscriptionAlreadyInMonth(sub, existingItems)) {
            monthsToInsert.push(ym);
        }
    }

    return monthsToInsert;
}
