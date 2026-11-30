import { normalizeCatalogName } from '../../core/textUtils.js';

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
