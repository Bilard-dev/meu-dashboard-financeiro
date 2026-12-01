/**
 * Motor Puro de Resumo e Painel Lateral do Extrato (Lançamentos)
 * Módulo ES6 desacoplado de DOM e Supabase.
 */

import { normalizeCatalogName } from '../../core/textUtils.js';
import { getPendingSubscriptionsForMonth } from '../subscriptions/subscriptionEngine.js';

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Calcula o resumo numérico da lista atualmente filtrada em Lançamentos.
 *
 * @param {Array<object>} [events=[]] - Eventos já filtrados exibidos no extrato
 * @returns {{ count: number, totalEntradas: number, totalSaidas: number, netTotal: number }}
 */
export function calculateExtratoFilterSummary(events = []) {
    if (!Array.isArray(events) || events.length === 0) {
        return { count: 0, totalEntradas: 0, totalSaidas: 0, netTotal: 0 };
    }

    let totalEntradas = 0;
    let totalSaidas = 0;

    for (let i = 0; i < events.length; i++) {
        const item = events[i];
        if (!item) continue;
        const val = Number(item.value != null ? item.value : (item.valor || 0)) || 0;
        const type = String(item.type || item.tipo || '').toUpperCase();
        if (type === 'RECEITA') {
            totalEntradas += val;
        } else {
            totalSaidas += val;
        }
    }

    return {
        count: events.length,
        totalEntradas: round2(totalEntradas),
        totalSaidas: round2(totalSaidas),
        netTotal: round2(totalEntradas - totalSaidas)
    };
}

function getBudgetStatus(total, limit) {
    if (!(limit > 0)) return null;
    const pct = (total / limit) * 100;
    if (pct >= 100) return 'over';
    if (pct >= 80) return 'warn';
    return 'ok';
}

/**
 * Calcula Top Categorias, Maiores Gastos (Top 3) e Assinaturas Pendentes
 * para o painel lateral de Lançamentos da aba Resumo Geral.
 *
 * @param {object} [params={}]
 * @param {string} [params.selectedYm='all']
 * @param {Array<object>} [params.expenses=[]] - Despesas do período analisado
 * @param {Array<object>} [params.subscriptions=[]]
 * @param {Array<object>} [params.monthItemsForSubs=[]]
 * @param {object} [params.budgets={}] - Mapa normalizado ou por nome de categoria -> limite numérico
 * @param {Date} [params.todayDate=new Date()]
 * @returns {{ totalExpenses: number, topCategories: Array<object>, topExpenses: Array<object>, pendingSubscriptions: { count: number, dueCount: number, total: number } }}
 */
export function calculateExtratoSideInsights({
    selectedYm = 'all',
    expenses = [],
    subscriptions = [],
    monthItemsForSubs = [],
    budgets = {},
    todayDate = new Date()
} = {}) {
    const validExpenses = (Array.isArray(expenses) ? expenses : []).filter(e => {
        if (!e) return false;
        const type = String(e.type || e.tipo || 'DESPESA').toUpperCase();
        const val = Number(e.value != null ? e.value : (e.valor || 0)) || 0;
        return type === 'DESPESA' && val > 0;
    });

    const normalizedBudgets = {};
    if (budgets && typeof budgets === 'object') {
        Object.entries(budgets).forEach(([k, v]) => {
            const normKey = normalizeCatalogName(k);
            const numVal = Number(v) || 0;
            if (normKey && numVal > 0) {
                normalizedBudgets[normKey] = numVal;
            }
        });
    }

    const catMap = new Map();
    let totalExpenses = 0;

    validExpenses.forEach(item => {
        const val = Number(item.value != null ? item.value : (item.valor || 0)) || 0;
        const catName = String(item.category || item.categoria || 'Geral').trim() || 'Geral';
        const norm = normalizeCatalogName(catName) || 'geral';
        totalExpenses += val;

        if (!catMap.has(norm)) {
            catMap.set(norm, { category: catName, normCategory: norm, total: 0, count: 0 });
        }
        const entry = catMap.get(norm);
        entry.total += val;
        entry.count += 1;
    });

    totalExpenses = round2(totalExpenses);

    const sortedCats = Array.from(catMap.values()).sort((a, b) => b.total - a.total);
    const maxCatTotal = sortedCats.length > 0 ? sortedCats[0].total : 0;

    const topCategories = sortedCats.slice(0, 5).map(c => {
        const total = round2(c.total);
        const budgetLimit = normalizedBudgets[c.normCategory] || null;
        const pctOfBudget = budgetLimit ? Math.round((total / budgetLimit) * 1000) / 10 : null;
        return {
            category: c.category,
            normCategory: c.normCategory,
            total,
            count: c.count,
            pctOfTotal: totalExpenses > 0 ? Math.round((total / totalExpenses) * 1000) / 10 : 0,
            pctOfMax: maxCatTotal > 0 ? Math.round((total / maxCatTotal) * 1000) / 10 : 0,
            budgetLimit,
            pctOfBudget,
            budgetStatus: getBudgetStatus(total, budgetLimit)
        };
    });

    const topExpenses = [...validExpenses]
        .sort((a, b) => {
            const va = Number(a.value != null ? a.value : (a.valor || 0)) || 0;
            const vb = Number(b.value != null ? b.value : (b.valor || 0)) || 0;
            return vb - va;
        })
        .slice(0, 3)
        .map(item => ({
            id: item.id,
            desc: item.desc || item.descricao || 'Sem descrição',
            category: item.category || item.categoria || 'Geral',
            value: round2(item.value != null ? item.value : (item.valor || 0)),
            rawDate: item.rawDate || '',
            pagamento: item.pagamento || '',
            cartao: item.cartao || '',
            parcela: item.parcela || '',
            faturaDestino: item.faturaDestino || item.fatura_destino || 'ATUAL'
        }));

    let pendingSubscriptions = { count: 0, dueCount: 0, total: 0 };
    if (selectedYm && selectedYm !== 'all' && Array.isArray(subscriptions) && subscriptions.length > 0) {
        const { pendingItems, dueItems, totalPending } = getPendingSubscriptionsForMonth(
            selectedYm,
            subscriptions,
            monthItemsForSubs,
            todayDate
        );
        pendingSubscriptions = {
            count: pendingItems.length,
            dueCount: dueItems.length,
            total: totalPending
        };
    }

    return {
        totalExpenses,
        topCategories,
        topExpenses,
        pendingSubscriptions
    };
}
