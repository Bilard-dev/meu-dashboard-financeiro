import { createSettlementMap, isInstallmentSettled } from '../creditSettlement/settlementEngine.js';
import { normalizeCatalogName } from '../../core/textUtils.js';
import { getProjectedSubscriptionsForMonth } from '../subscriptions/subscriptionEngine.js';

/**
 * Agrupa compras de cartão de crédito identificando sementes de parcelamentos
 * finitos e itens à vista.
 *
 * @param {Array<object>} transactions - Lista de transações brutas
 * @returns {Array<object>} Lista de itens-base agrupados prontos para projeção
 */
export function groupCreditCardPurchases(transactions) {
    if (!Array.isArray(transactions) || transactions.length === 0) {
        return [];
    }

    const despesasCartao = transactions.filter(d =>
        d &&
        d.type === 'DESPESA' &&
        (d.cartao || d.pagamento === 'Cartão de Crédito')
    );

    const purchasesMap = new Map();
    const avistaItems = [];

    despesasCartao.forEach(item => {
        const pDate = new Date(item.rawDate + 'T12:00:00');
        const pYear = pDate.getFullYear();
        const pMonth = pDate.getMonth();

        let initAtual = 1, total = 1;
        let isParcelado = false;

        if (item.parcela && item.parcela.includes('/')) {
            const parts = item.parcela.split('/');
            initAtual = parseInt(parts[0], 10) || 1;
            total = parseInt(parts[1], 10) || 1;
            isParcelado = true;
        }

        if (isParcelado) {
            const safeDesc = (item.desc || '').replace(/\[.*?\]/g, '').trim().toLowerCase().replace(/\s+/g, '');
            const safeCartao = (item.cartao || item.pagamento || '').trim().toLowerCase().replace(/\s+/g, '');
            const safeValue = Math.round(item.value);

            let key = '';
            if (item.grupo_parcela_id) {
                // Parcelamentos 2.0: Agrupamento exato por UUID
                key = `GROUP_${item.grupo_parcela_id}`;
            } else {
                // Legado: fallback para agrupamento heurístico por chave composta
                let faturaOffset = item.faturaDestino === 'PROXIMA' ? 1 : 0;
                if (item.faturaDestino && item.faturaDestino.includes('-')) {
                    const [absY, absM] = item.faturaDestino.split('-').map(Number);
                    faturaOffset = (absY * 12 + absM) - (pYear * 12 + pMonth);
                }

                let baseMonth = pMonth + faturaOffset;
                let baseYear = pYear;
                let originalMonth = baseMonth - (initAtual - 1);
                let originalYear = baseYear;
                while (originalMonth < 0) {
                    originalMonth += 12;
                    originalYear -= 1;
                }
                key = `${safeDesc}_${safeCartao}_${safeValue}_${total}_${originalYear}_${originalMonth}`;
            }

            if (!purchasesMap.has(key)) {
                purchasesMap.set(key, { ...item, initAtual, total, isParcelado, seedDate: pDate });
            } else {
                const existing = purchasesMap.get(key);
                const isEarlier = pDate < existing.seedDate;
                const isSameDateLowerInit = (pDate.getTime() === existing.seedDate.getTime()) && (initAtual < existing.initAtual);
                const isSameDateSameInitLowerId = (pDate.getTime() === existing.seedDate.getTime()) && (initAtual === existing.initAtual) && (String(item.id).localeCompare(String(existing.id)) < 0);

                if (isEarlier || isSameDateLowerInit || isSameDateSameInitLowerId) {
                    purchasesMap.set(key, { ...item, initAtual, total, isParcelado, seedDate: pDate });
                }
            }
        } else {
            avistaItems.push({ ...item, initAtual, total, isParcelado, seedDate: pDate });
        }
    });

    return [...Array.from(purchasesMap.values()), ...avistaItems];
}

/**
 * Projeta os lançamentos de cartão de crédito que pertencem a uma competência específica (targetYear, targetMonth).
 *
 * @param {number} targetYear - Ano da competência
 * @param {number} targetMonth - Mês da competência (base 0)
 * @param {Array<object>} baseItemsToProject - Itens agrupados por groupCreditCardPurchases
 * @returns {Array<object>} Lista de despesas pertencentes à competência alvo
 */
export function projectCardExpensesForCompetence(targetYear, targetMonth, baseItemsToProject) {
    if (!Array.isArray(baseItemsToProject) || baseItemsToProject.length === 0) {
        return [];
    }

    const cardExpensesInMonth = [];

    baseItemsToProject.forEach(item => {
        const pDate = new Date(item.rawDate + 'T12:00:00');
        const pYear = pDate.getFullYear();
        let pMonth = pDate.getMonth();

        let faturaOffset = item.faturaDestino === 'PROXIMA' ? 1 : 0;
        if (item.faturaDestino && item.faturaDestino.includes('-')) {
            const [absY, absM] = item.faturaDestino.split('-').map(Number);
            faturaOffset = (absY * 12 + absM) - (pYear * 12 + pMonth);
        }

        pMonth += faturaOffset;

        const deltaTarget = (targetYear * 12 + targetMonth) - (pYear * 12 + pMonth);
        const parcelaNoMesTarget = item.initAtual + deltaTarget;

        const pertenceNoMesTarget = item.isParcelado
            ? (parcelaNoMesTarget >= 1 && parcelaNoMesTarget <= item.total)
            : (deltaTarget === 0);

        if (pertenceNoMesTarget) {
            cardExpensesInMonth.push({
                ...item,
                parcelaExibida: item.isParcelado ? `${parcelaNoMesTarget}/${item.total}` : 'À vista',
                parcelaNoMes: parcelaNoMesTarget
            });
        }
    });

    return cardExpensesInMonth;
}

function matchesItemFilters(item, cartaoFilter, typeFilter, catFilter, searchFilter) {
    if (cartaoFilter !== 'all') {
        const itemCartao = item.cartao || item.pagamento || 'Cartão';
        if (itemCartao !== cartaoFilter) return false;
    }

    if (catFilter !== 'all') {
        const itemCat = item.category || item.categoria || '';
        if (normalizeCatalogName(itemCat) !== normalizeCatalogName(catFilter)) return false;
    }

    if (typeFilter !== 'all') {
        if (typeFilter === 'parcelado') {
            if (!item.isParcelado) return false;
        } else if (typeFilter === 'avista') {
            if (item.isParcelado) return false;
        }
    }

    if (searchFilter) {
        const matchDesc = (item.desc || item.descricao || '').toLowerCase().includes(searchFilter);
        const matchCartao = (item.cartao || item.pagamento || '').toLowerCase().includes(searchFilter);
        const matchCat = (item.category || item.categoria || '').toLowerCase().includes(searchFilter);
        const matchSub = (item.subCat || item.subcategory || item.subcategoria || '').toLowerCase().includes(searchFilter);
        const matchVal = (item.value != null ? String(item.value) : '').includes(searchFilter);
        const matchTags = Array.isArray(item.tags) ? item.tags.some(t => String(t).toLowerCase().includes(searchFilter)) : false;
        if (!matchDesc && !matchCartao && !matchCat && !matchSub && !matchVal && !matchTags) return false;
    }

    return true;
}

/**
 * Calcula o resumo consolidado da fatura de cartão de crédito para uma competência informada.
 * Calcula totais da fatura selecionada, fatura seguinte, saldo devedor restante futuro,
 * itens da fatura com metadados e participação por cartão, com suporte opcional a filtros.
 *
 * @param {string} selectedYm - Competência no formato 'YYYY-M' (base 0)
 * @param {Array<object>} transactions - Lista de transações brutas
 * @param {Array<object>|Map} [settlements=[]] - Lista ou mapa de liquidações antecipadas
 * @param {object|null} [filters=null] - Filtros opcionais { cartao, type, category, search }
 * @param {Array<object>} [subscriptions=[]] - Lista de assinaturas ativas para compor a previsão da próxima fatura
 * @returns {object} Resumo financeiro puro da fatura
 */
export function calculateInvoiceSummary(selectedYm, transactions, settlements = [], filters = null, subscriptions = []) {
    const emptySummary = {
        targetYear: 0,
        targetMonth: 0,
        nextYear: 0,
        nextMonth: 0,
        totalFaturaSelecionada: 0,
        totalFaturaBruta: 0,
        totalLiquidadoNaCompetencia: 0,
        totalFaturaSeguinte: 0,
        totalAssinaturasProximaFatura: 0,
        totalRestanteFuturo: 0,
        itemsNoMes: [],
        cartoesMap: {}
    };

    if (!selectedYm || typeof selectedYm !== 'string' || !selectedYm.includes('-')) {
        return emptySummary;
    }

    const [targetYear, targetMonth] = selectedYm.split('-').map(Number);
    if (isNaN(targetYear) || isNaN(targetMonth)) {
        return emptySummary;
    }

    const nextMonthDate = new Date(targetYear, targetMonth + 1, 1);
    const nextYear = nextMonthDate.getFullYear();
    const nextMonth = nextMonthDate.getMonth();

    const baseItemsToProject = groupCreditCardPurchases(transactions);
    const settleMap = settlements instanceof Map ? settlements : createSettlementMap(settlements);

    const hasFilters = filters && typeof filters === 'object';
    const cartaoFilter = hasFilters && filters.cartao ? filters.cartao : 'all';
    const typeFilter = hasFilters && filters.type ? filters.type : 'all';
    const catFilter = hasFilters && filters.category ? filters.category : 'all';
    const searchFilter = hasFilters && typeof filters.search === 'string' ? filters.search.trim().toLowerCase() : '';

    let totalFaturaSelecionada = 0;
    let totalFaturaBruta = 0;
    let totalLiquidadoNaCompetencia = 0;
    let totalFaturaSeguinte = 0;
    let totalRestanteFuturo = 0;
    const itemsNoMes = [];
    const itemsNoProximoMes = [];

    baseItemsToProject.forEach(item => {
        if (!matchesItemFilters(item, cartaoFilter, typeFilter, catFilter, searchFilter)) {
            return;
        }

        const pDate = new Date(item.rawDate + 'T12:00:00');
        const pYear = pDate.getFullYear();
        let pMonth = pDate.getMonth();

        let faturaOffset = item.faturaDestino === 'PROXIMA' ? 1 : 0;
        if (item.faturaDestino && item.faturaDestino.includes('-')) {
            const [absY, absM] = item.faturaDestino.split('-').map(Number);
            faturaOffset = (absY * 12 + absM) - (pYear * 12 + pMonth);
        }

        pMonth += faturaOffset;

        const deltaTarget = (targetYear * 12 + targetMonth) - (pYear * 12 + pMonth);
        const deltaNext = (nextYear * 12 + nextMonth) - (pYear * 12 + pMonth);

        const parcelaNoMesTarget = item.initAtual + deltaTarget;
        const parcelaNoMesNext = item.initAtual + deltaNext;

        const pertenceNoMesTarget = item.isParcelado
            ? (parcelaNoMesTarget >= 1 && parcelaNoMesTarget <= item.total)
            : (deltaTarget === 0);

        const pertenceNoMesNext = item.isParcelado
            ? (parcelaNoMesNext >= 1 && parcelaNoMesNext <= item.total)
            : (deltaNext === 0);

        if (pertenceNoMesTarget) {
            totalFaturaBruta += item.value;

            const settlementThisMonth = isInstallmentSettled(settleMap, item, parcelaNoMesTarget);
            const isLiquidadoThisMonth = Boolean(settlementThisMonth);

            if (isLiquidadoThisMonth) {
                totalLiquidadoNaCompetencia += item.value;
            } else {
                totalFaturaSelecionada += item.value;
            }

            let restanteAposEsteMes = 0;
            for (let p = parcelaNoMesTarget + 1; p <= item.total; p++) {
                if (!isInstallmentSettled(settleMap, item, p)) {
                    restanteAposEsteMes += item.value;
                }
            }

            itemsNoMes.push({
                ...item,
                parcelaExibida: item.isParcelado ? `${parcelaNoMesTarget}/${item.total}` : 'À vista',
                parcelaNoMes: parcelaNoMesTarget,
                restanteAposEsteMes,
                isLiquidado: isLiquidadoThisMonth,
                liquidacao: settlementThisMonth || null
            });
        }

        if (pertenceNoMesNext) {
            itemsNoProximoMes.push(item);
            const settlementNext = isInstallmentSettled(settleMap, item, parcelaNoMesNext);
            if (!settlementNext) {
                totalFaturaSeguinte += item.value;
            }
        }

        let startP = 1;
        if (deltaTarget < 0) {
            startP = 1;
        } else {
            startP = parcelaNoMesTarget + 1;
        }

        for (let p = Math.max(1, startP); p <= item.total; p++) {
            if (!isInstallmentSettled(settleMap, item, p)) {
                totalRestanteFuturo += item.value;
            }
        }
    });

    // Assinaturas ativas de cartão para compor a Próxima Fatura (sem inflar a fatura realizada atual)
    let totalAssinaturasProximaFatura = 0;
    if (Array.isArray(subscriptions) && subscriptions.length > 0 && typeFilter !== 'parcelado') {
        const nextYm = `${nextYear}-${nextMonth}`;
        const cardSubs = subscriptions.filter(sub => {
            if (!sub || (sub.pagamento || 'Cartão de Crédito') !== 'Cartão de Crédito') return false;
            if (cartaoFilter !== 'all' && (sub.cartao || 'Cartão') !== cartaoFilter) return false;
            if (catFilter !== 'all' && normalizeCatalogName(sub.categoria || 'Outros') !== normalizeCatalogName(catFilter)) return false;
            if (searchFilter) {
                const mDesc = (sub.descricao || '').toLowerCase().includes(searchFilter);
                const mCartao = (sub.cartao || '').toLowerCase().includes(searchFilter);
                const mCat = (sub.categoria || '').toLowerCase().includes(searchFilter);
                if (!mDesc && !mCartao && !mCat) return false;
            }
            return true;
        });
        const projectedNextSubs = getProjectedSubscriptionsForMonth(nextYm, cardSubs, itemsNoProximoMes);
        totalAssinaturasProximaFatura = Math.round(projectedNextSubs.reduce((acc, s) => acc + s.valor, 0) * 100) / 100;
        totalFaturaSeguinte += totalAssinaturasProximaFatura;
    }

    const cartoesMap = {};
    itemsNoMes.forEach(item => {
        if (!item.isLiquidado) {
            const nomeCartao = item.cartao || 'Cartão';
            cartoesMap[nomeCartao] = (cartoesMap[nomeCartao] || 0) + item.value;
        }
    });

    return {
        targetYear,
        targetMonth,
        nextYear,
        nextMonth,
        totalFaturaSelecionada,
        totalFaturaBruta,
        totalLiquidadoNaCompetencia,
        totalFaturaSeguinte,
        totalAssinaturasProximaFatura,
        totalRestanteFuturo,
        itemsNoMes,
        cartoesMap
    };
}
