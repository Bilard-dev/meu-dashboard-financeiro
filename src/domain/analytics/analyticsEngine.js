/**
 * Motor Puro de Médias Financeiras e Análise Comparativa — Fase 4.7-A
 * Módulo ES6 desacoplado de DOM, Supabase e Estado Global.
 */

import { normalizeCatalogName } from '../../core/textUtils.js';
import { getExpensesByCompetence } from '../competence/competenceEngine.js';
import { createSettlementMap, isInstallmentSettled } from '../creditSettlement/settlementEngine.js';

/**
 * Determina o número de meses civis e dias de um período especificado.
 * O divisor mensal conta meses civis mesmo sem gastos (regra canônica).
 *
 * @param {string} periodVal - 'current_month', 'last_month', 'last_3_months', 'last_6_months', 'current_year', 'custom', 'all' ou 'YYYY-M'
 * @param {object} [options={}] - Parâmetros opcionais: dataInicioVal, dataFimVal, now, transactions
 * @returns {{ numMeses: number, numDias: number }}
 */
export function calculatePeriodDivisors(periodVal, options = {}) {
    const now = options.now instanceof Date ? options.now : new Date();
    const currYear = now.getFullYear();
    const currMonth = now.getMonth();
    const txs = Array.isArray(options.transactions) ? options.transactions : [];

    let numMeses = 1;
    let numDias = 30;

    if (periodVal === 'current_month') {
        numMeses = 1;
        numDias = Math.max(1, now.getDate());
    } else if (periodVal === 'last_month') {
        numMeses = 1;
        const lastMDate = new Date(currYear, currMonth, 0);
        numDias = Math.max(1, lastMDate.getDate());
    } else if (periodVal === 'last_3_months') {
        numMeses = 3;
        numDias = 90;
    } else if (periodVal === 'last_6_months') {
        numMeses = 6;
        numDias = 180;
    } else if (periodVal === 'current_year') {
        numMeses = currMonth + 1;
        const startOfYear = new Date(currYear, 0, 1);
        numDias = Math.max(1, Math.round((now - startOfYear) / (1000 * 60 * 60 * 24)) + 1);
    } else if (periodVal === 'custom') {
        const { dataInicioVal, dataFimVal } = options;
        if (dataInicioVal && dataFimVal) {
            const dStart = new Date(dataInicioVal + 'T12:00:00');
            const dEnd = new Date(dataFimVal + 'T12:00:00');
            if (!isNaN(dStart.getTime()) && !isNaN(dEnd.getTime()) && dEnd >= dStart) {
                const diffMonths = (dEnd.getFullYear() - dStart.getFullYear()) * 12 + (dEnd.getMonth() - dStart.getMonth()) + 1;
                numMeses = Math.max(1, diffMonths);
                const diffDays = Math.round((dEnd - dStart) / (1000 * 60 * 60 * 24)) + 1;
                numDias = Math.max(1, diffDays);
            }
        } else if (dataInicioVal) {
            const dStart = new Date(dataInicioVal + 'T12:00:00');
            if (!isNaN(dStart.getTime())) {
                const diffMonths = (currYear - dStart.getFullYear()) * 12 + (currMonth - dStart.getMonth()) + 1;
                numMeses = Math.max(1, diffMonths);
                const diffDays = Math.round((now - dStart) / (1000 * 60 * 60 * 24)) + 1;
                numDias = Math.max(1, diffDays);
            }
        } else {
            const uniqueYm = new Set(txs.map(d => `${d.year}-${d.month}`));
            numMeses = Math.max(1, uniqueYm.size);
        }
    } else if (periodVal === 'all') {
        if (txs.length > 0) {
            const uniqueYm = new Set(txs.map(d => `${d.year}-${d.month}`));
            numMeses = Math.max(1, uniqueYm.size);
            const validDates = txs.map(d => (d.date instanceof Date ? d.date.getTime() : new Date(d.rawDate + 'T12:00:00').getTime())).filter(t => !isNaN(t));
            if (validDates.length > 0) {
                const minTime = Math.min(...validDates);
                const maxTime = Math.max(...validDates);
                const diffDays = Math.round((maxTime - minTime) / (1000 * 60 * 60 * 24)) + 1;
                numDias = Math.max(1, diffDays);
            }
        }
    } else if (typeof periodVal === 'string' && periodVal.includes('-')) {
        numMeses = 1;
        const [y, m] = periodVal.split('-').map(Number);
        if (!isNaN(y) && !isNaN(m)) {
            numDias = new Date(y, m + 1, 0).getDate();
        }
    }

    return {
        numMeses: Math.max(1, numMeses),
        numDias: Math.max(1, numDias)
    };
}

/**
 * Calcula a média aritmética de um valor com base no modo ('mes', 'operacao', 'dia').
 */
export function calculateAverageValue(totalVal, count, modoMedia, numMeses = 1, numDias = 30) {
    const val = Number(totalVal) || 0;
    if (modoMedia === 'operacao') {
        return (count && count > 0) ? val / count : 0;
    } else if (modoMedia === 'dia') {
        return (numDias && numDias > 0) ? val / numDias : 0;
    }
    return (numMeses && numMeses > 0) ? val / numMeses : 0;
}

/**
 * Compara a média histórica do período com o gasto realizado no mês atual até hoje.
 */
export function compareWithCurrentMonth(mediaPeriodo, gastoMesAtual, tolerancePercent = 1) {
    const media = Number(mediaPeriodo) || 0;
    const atual = Number(gastoMesAtual) || 0;
    const diferenca = Math.round((atual - media) * 100) / 100;

    if (media === 0 && atual === 0) {
        return {
            diferenca: 0,
            percentual: 0,
            status: 'neutro',
            textoComparativo: '≈ na média',
            simbolo: '≈',
            badgeClass: 'tag-inactive'
        };
    }

    if (media === 0 && atual > 0) {
        return {
            diferenca: atual,
            percentual: null,
            status: 'sem_historico',
            textoComparativo: 'Sem média histórica para comparação',
            simbolo: '↑',
            badgeClass: 'tag-open'
        };
    }

    const rawPct = ((atual - media) / media) * 100;
    const absPct = Math.abs(rawPct);
    const roundedPct = Math.round(absPct * 10) / 10;

    if (absPct <= tolerancePercent) {
        return {
            diferenca,
            percentual: 0,
            status: 'na_media',
            textoComparativo: '≈ na média',
            simbolo: '≈',
            badgeClass: 'tag-inactive'
        };
    }

    if (diferenca > 0) {
        return {
            diferenca,
            percentual: roundedPct,
            status: 'acima',
            textoComparativo: `↑ ${roundedPct}% acima da média`,
            simbolo: '↑',
            badgeClass: 'tag-danger'
        };
    } else {
        return {
            diferenca,
            percentual: roundedPct,
            status: 'abaixo',
            textoComparativo: `↓ ${roundedPct}% abaixo da média`,
            simbolo: '↓',
            badgeClass: 'tag-done'
        };
    }
}

/**
 * Filtra transações correspondentes estritamente ao mês atual civil até hoje,
 * preservando todos os demais filtros compatíveis ativos.
 */
export function filterCurrentMonthRealized(transactions = [], activeFilters = {}, now = new Date()) {
    if (!Array.isArray(transactions)) return [];

    const currYear = now.getFullYear();
    const currMonth = now.getMonth();
    const currDay = now.getDate();

    const {
        tipoVal = 'all',
        catVal = 'all',
        subVal = 'all',
        tagVal = 'all',
        payVal = 'all',
        cardVal = 'all',
        custoVal = 'all',
        minVal,
        maxVal,
        searchTerm
    } = activeFilters;

    return transactions.filter(d => {
        if (!d) return false;

        // 1. Verificação estrita de Mês Civil Atual até hoje
        if (d.year !== currYear || d.month !== currMonth) return false;

        // PREVISTO != REALIZADO: Desconsidera previsões e agendamentos não realizados
        if (d.is_forecast || d.isForecast) return false;
        if (d.cancelled_at || d.deleted_at) return false;
        if (d.status) {
            const st = String(d.status).toUpperCase();
            if (st === 'PREVISTA' || st === 'PREVISTO' || st === 'CANCELADA' || st === 'PENDENTE') return false;
        }
        if (d.agendamento_id && d.status !== 'REALIZADA') return false;

        let dDay = null;
        if (d.date instanceof Date && !isNaN(d.date.getTime())) {
            dDay = d.date.getDate();
        } else if (d.rawDate && typeof d.rawDate === 'string') {
            const parts = d.rawDate.split('-');
            if (parts.length === 3) dDay = parseInt(parts[2], 10);
        }
        if (dDay !== null && dDay > currDay) return false;

        // 2. Filtros compatíveis
        if (tipoVal !== 'all' && d.type !== tipoVal) return false;
        if (catVal !== 'all' && normalizeCatalogName(d.category) !== normalizeCatalogName(catVal)) return false;
        if (subVal !== 'all' && normalizeCatalogName(d.subCat) !== normalizeCatalogName(subVal)) return false;
        if (tagVal !== 'all' && !(d.tags || []).some(t => normalizeCatalogName(t) === normalizeCatalogName(tagVal))) return false;
        if (payVal !== 'all' && d.pagamento !== payVal) return false;
        if (cardVal !== 'all' && d.cartao !== cardVal) return false;
        if (minVal !== undefined && !isNaN(minVal) && d.value < minVal) return false;
        if (maxVal !== undefined && !isNaN(maxVal) && d.value > maxVal) return false;

        if (searchTerm) {
            const matchDesc = (d.desc || '').toLowerCase().includes(searchTerm);
            const matchCat = (d.category || '').toLowerCase().includes(searchTerm);
            const matchSub = (d.subCat || '').toLowerCase().includes(searchTerm);
            const matchPay = (d.pagamento || '').toLowerCase().includes(searchTerm);
            const matchCard = (d.cartao || '').toLowerCase().includes(searchTerm);
            const matchTags = (d.tags || []).some(t => t.toLowerCase().includes(searchTerm));
            if (!matchDesc && !matchCat && !matchSub && !matchPay && !matchCard && !matchTags) return false;
        }

        return true;
    });
}

const SHORT_MONTHS_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function cleanExpenseKey(desc) {
    if (!desc || typeof desc !== 'string') return '';
    return desc
        .replace(/^\s*\[.*?\]\s*/, '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\u00a0\s]+/g, ' ')
        .trim()
        .toLowerCase();
}

/**
 * Separa despesas em gastos comprometidos (Fixo, Assinaturas ou Parcelamentos)
 * e gastos cortáveis do dia a dia (Variáveis).
 *
 * @param {Array<object>} [expenses=[]]
 * @returns {{ fixedTotal: number, fixedCount: number, variableTotal: number, variableCount: number, total: number, fixedPct: number, variablePct: number }}
 */
export function splitFixedVsVariableExpenses(expenses = []) {
    if (!Array.isArray(expenses) || expenses.length === 0) {
        return { fixedTotal: 0, fixedCount: 0, variableTotal: 0, variableCount: 0, total: 0, fixedPct: 0, variablePct: 0 };
    }

    let fixedTotal = 0;
    let fixedCount = 0;
    let variableTotal = 0;
    let variableCount = 0;

    expenses.forEach(d => {
        if (!d) return;
        const val = Number(d.value ?? d.valor) || 0;
        const custoNorm = normalizeCatalogName(d.custo);
        const catNorm = normalizeCatalogName(d.category ?? d.categoria);
        const parcela = String(d.parcela || '').trim();
        const isParcelado = Boolean(d.isParcelado) || /\d+\/\d+/.test(parcela) || parcela.toUpperCase() === 'RECORRENTE';
        const isCommitted = custoNorm === 'fixo' || isParcelado || catNorm === 'assinaturas';

        if (isCommitted) {
            fixedTotal += val;
            fixedCount += 1;
        } else {
            variableTotal += val;
            variableCount += 1;
        }
    });

    fixedTotal = Math.round(fixedTotal * 100) / 100;
    variableTotal = Math.round(variableTotal * 100) / 100;
    const total = Math.round((fixedTotal + variableTotal) * 100) / 100;
    const fixedPct = total > 0 ? Math.round((fixedTotal / total) * 1000) / 10 : 0;
    const variablePct = total > 0 ? Math.round((100 - fixedPct) * 10) / 10 : 0;

    return { fixedTotal, fixedCount, variableTotal, variableCount, total, fixedPct, variablePct };
}

/**
 * Agrupa despesas pela descrição normalizada (ignorando [Tags] e acentos) para revelar
 * gastos recorrentes ou pulverizados no período ("onde o dinheiro escorre").
 *
 * @param {Array<object>} [expenses=[]]
 * @param {number} [limit=6]
 * @returns {{ items: Array<object>, recurringCount: number }}
 */
export function aggregateRecurringExpenses(expenses = [], limit = 6) {
    if (!Array.isArray(expenses) || expenses.length === 0) {
        return { items: [], recurringCount: 0 };
    }

    const groups = new Map();

    expenses.forEach(d => {
        if (!d) return;
        const rawClean = String(d.desc ?? d.descricao ?? '').replace(/^\s*\[.*?\]\s*/, '').trim();
        const key = cleanExpenseKey(rawClean);
        if (!key) return;

        const val = Number(d.value ?? d.valor) || 0;
        const isCard = (d.pagamento === 'Cartão de Crédito') || Boolean(d.cartao);
        const payLabel = isCard ? (d.cartao || 'Cartão') : (d.pagamento || 'PIX');

        if (!groups.has(key)) {
            groups.set(key, {
                key,
                displayName: rawClean,
                category: d.category || d.categoria || 'Outros',
                subCat: d.subCat || d.subcategoria || '',
                count: 0,
                total: 0,
                payments: new Map(),
                lastDate: String(d.rawDate || d.data || '')
            });
        }

        const g = groups.get(key);
        g.count += 1;
        g.total += val;
        g.payments.set(payLabel, (g.payments.get(payLabel) || 0) + val);

        const dDate = String(d.rawDate || d.data || '');
        if (dDate > g.lastDate) {
            g.lastDate = dDate;
            g.displayName = rawClean;
            g.category = d.category || d.categoria || g.category;
            g.subCat = d.subCat || d.subcategoria || g.subCat;
        }
    });

    const allGroups = Array.from(groups.values()).map(g => {
        let mainPayment = 'PIX';
        let maxPayVal = -1;
        for (const [pLabel, pVal] of g.payments.entries()) {
            if (pVal > maxPayVal) {
                maxPayVal = pVal;
                mainPayment = pLabel;
            }
        }
        const total = Math.round(g.total * 100) / 100;
        return {
            key: g.key,
            displayName: g.displayName,
            category: g.category,
            subCat: g.subCat,
            count: g.count,
            total,
            avgValue: Math.round((total / g.count) * 100) / 100,
            mainPayment,
            lastDate: g.lastDate
        };
    });

    const recurringOnly = allGroups.filter(g => g.count >= 2);
    // Prioriza os itens repetidos ordenados por total acumulado; se houver poucos, completa pelos maiores
    const sorted = allGroups.sort((a, b) => {
        const aRep = a.count >= 2 ? 1 : 0;
        const bRep = b.count >= 2 ? 1 : 0;
        if (aRep !== bRep) return bRep - aRep;
        if (b.total !== a.total) return b.total - a.total;
        return b.count - a.count;
    });

    return {
        items: sorted.slice(0, Math.max(1, limit)),
        recurringCount: recurringOnly.length
    };
}

/**
 * Regra canônica para identificar despesas vinculadas a cartão/fatura.
 * Mantém paridade exata com Faturas & Parcelas e Resumo Geral.
 *
 * @param {object} d
 * @returns {boolean}
 */
export function isCardPaymentExpense(d) {
    return Boolean(
        d && (
            d.cartao ||
            d.pagamento === 'Cartão de Crédito' ||
            (d.pagamento && String(d.pagamento).includes('Cartão'))
        )
    );
}

/**
 * Obtém despesas alocadas na competência (mês da fatura para cartões, data para imediatas),
 * excluindo parcelas já liquidadas antecipadamente quando aplicável.
 *
 * @param {string} selectedYm
 * @param {Array<object>} [transactions=[]]
 * @param {Array<object>|Map<string, object>} [settlements=[]]
 * @returns {Array<object>}
 */
export function getRealizedCompetenceExpenses(selectedYm, transactions = [], settlements = []) {
    if (!Array.isArray(transactions) || transactions.length === 0) {
        return [];
    }

    const normalizedTxs = transactions.map(d => {
        if (!d || d.rawDate) return d;
        if (typeof d.year === 'number' && typeof d.month === 'number') {
            return {
                ...d,
                rawDate: `${d.year}-${String(d.month + 1).padStart(2, '0')}-01`
            };
        }
        return d;
    });

    const expenses = getExpensesByCompetence(selectedYm, normalizedTxs);
    if (!selectedYm || selectedYm === 'all') {
        return expenses;
    }

    const hasSettlements = settlements instanceof Map
        ? settlements.size > 0
        : (Array.isArray(settlements) && settlements.length > 0);
    if (!hasSettlements) {
        return expenses;
    }

    const settleMap = settlements instanceof Map ? settlements : createSettlementMap(settlements);
    return expenses.filter(item => {
        if (!isCardPaymentExpense(item)) return true;
        const pNum = item.parcelaNoMes || item.initAtual || 1;
        return !isInstallmentSettled(settleMap, item, pNum);
    });
}

/**
 * Gera série mensal empilhada (PIX, Cartão, Outros) dos últimos N meses para evolução visual,
 * com suporte à base por competência ('competence') ou data da compra ('purchase').
 *
 * @param {Array<object>} [transactions=[]]
 * @param {number} [monthsCount=6]
 * @param {Date} [now=new Date()]
 * @param {object} [filters={}]
 * @param {object} [options={}]
 * @returns {{ months: Array<object>, cardNames: Array<string>, peakMonth: object|null, avgTotal: number }}
 */
export function buildMonthlyPaymentTrend(transactions = [], monthsCount = 6, now = new Date(), filters = {}, options = {}) {
    const safeCount = Math.max(1, Math.min(24, Number(monthsCount) || 6));
    const endYear = now.getFullYear();
    const endMonth = now.getMonth();
    const basis = options && options.basis === 'competence' ? 'competence' : 'purchase';
    const settlements = (options && options.settlements) || [];

    const buckets = [];
    const bucketMap = new Map();

    for (let i = safeCount - 1; i >= 0; i--) {
        const d = new Date(endYear, endMonth - i, 1);
        const ym = `${d.getFullYear()}-${d.getMonth()}`;
        const label = `${SHORT_MONTHS_PT[d.getMonth()]}/${String(d.getFullYear()).slice(-2)}`;
        const entry = { ym, label, pix: 0, cartao: 0, outros: 0, total: 0, cards: {} };
        buckets.push(entry);
        bucketMap.set(ym, entry);
    }

    const { catVal = 'all', subVal = 'all', tagVal = 'all', payVal = 'all', cardVal = 'all' } = filters;
    const cardTotals6M = {};

    const processExpenseIntoBucket = (d, bucket) => {
        if (!d || (d.type && d.type !== 'DESPESA')) return;
        if (catVal !== 'all' && normalizeCatalogName(d.category) !== normalizeCatalogName(catVal)) return;
        if (subVal !== 'all' && normalizeCatalogName(d.subCat) !== normalizeCatalogName(subVal)) return;
        if (tagVal !== 'all' && !(d.tags || []).some(t => normalizeCatalogName(t) === normalizeCatalogName(tagVal))) return;

        const isCard = isCardPaymentExpense(d);
        const isPix = !isCard && normalizeCatalogName(d.pagamento) === 'pix';

        if (payVal !== 'all') {
            if (payVal === '__OUTROS__') {
                if (isPix || isCard) return;
            } else if (payVal === 'Cartão de Crédito') {
                if (!isCard) return;
            } else if (payVal === 'PIX') {
                if (!isPix) return;
            } else if (d.pagamento !== payVal) {
                return;
            }
        }
        if (cardVal !== 'all' && d.cartao !== cardVal) return;

        const val = Number(d.value) || 0;
        if (isPix) bucket.pix += val;
        else if (isCard) {
            bucket.cartao += val;
            const cName = d.cartao || 'Cartão';
            bucket.cards[cName] = Math.round(((bucket.cards[cName] || 0) + val) * 100) / 100;
            cardTotals6M[cName] = (cardTotals6M[cName] || 0) + val;
        }
        else bucket.outros += val;
    };

    if (Array.isArray(transactions)) {
        if (basis === 'competence') {
            buckets.forEach(bucket => {
                const compExpenses = getRealizedCompetenceExpenses(bucket.ym, transactions, settlements);
                compExpenses.forEach(d => processExpenseIntoBucket(d, bucket));
            });
        } else {
            transactions.forEach(d => {
                if (!d || d.type !== 'DESPESA') return;
                const ym = `${d.year}-${d.month}`;
                const bucket = bucketMap.get(ym);
                if (!bucket) return;
                processExpenseIntoBucket(d, bucket);
            });
        }
    }

    let sumTotals = 0;
    let peakMonth = null;
    buckets.forEach(b => {
        b.pix = Math.round(b.pix * 100) / 100;
        b.cartao = Math.round(b.cartao * 100) / 100;
        b.outros = Math.round(b.outros * 100) / 100;
        b.total = Math.round((b.pix + b.cartao + b.outros) * 100) / 100;
        sumTotals += b.total;
        if (b.total > 0 && (!peakMonth || b.total > peakMonth.total)) {
            peakMonth = { ym: b.ym, label: b.label, total: b.total };
        }
    });

    const activeMonthsWithSpend = buckets.filter(b => b.total > 0).length;
    const avgDivisor = activeMonthsWithSpend > 0 ? activeMonthsWithSpend : safeCount;
    const cardNames = Object.entries(cardTotals6M)
        .sort((a, b) => b[1] - a[1])
        .map(entry => entry[0]);

    return {
        months: buckets,
        cardNames,
        peakMonth,
        avgTotal: Math.round((sumTotals / avgDivisor) * 100) / 100
    };
}

/**
 * Explica por que o período selecionado gastou mais ou menos e detalha faturas por cartão.
 *
 * @param {Array<object>} currentExpenses
 * @param {Array<object>} [prevExpenses=[]]
 * @returns {{
 *   currentTotal: number,
 *   prevTotal: number,
 *   deltaTotal: number,
 *   deltaPct: number|null,
 *   topDrivers: Array<{ category: string, current: number, prev: number, diff: number }>,
 *   topDrops: Array<{ category: string, current: number, prev: number, diff: number }>,
 *   cardsBreakdown: Array<{ card: string, total: number, count: number, pct: number }>,
 *   biggestExpense: { desc: string, value: number, category: string, paymentLabel: string }|null
 * }}
 */
export function buildPeriodDiagnostic(currentExpenses = [], prevExpenses = []) {
    const currMap = new Map();
    const prevMap = new Map();
    const cardMap = new Map();

    let currentTotal = 0;
    let prevTotal = 0;
    let cardTotalAll = 0;
    let biggestExpense = null;

    if (Array.isArray(currentExpenses)) {
        currentExpenses.forEach(d => {
            if (!d) return;
            const val = Number(d.value ?? d.valor) || 0;
            const cat = d.category || d.categoria || 'Outros';
            currentTotal += val;
            currMap.set(cat, (currMap.get(cat) || 0) + val);

            const isCard = isCardPaymentExpense(d);
            const isPix = !isCard && normalizeCatalogName(d.pagamento) === 'pix';
            if (isCard) {
                const cName = d.cartao || 'Cartão';
                const prevCard = cardMap.get(cName) || { total: 0, count: 0 };
                cardMap.set(cName, { total: prevCard.total + val, count: prevCard.count + 1 });
                cardTotalAll += val;
            }

            const rawDesc = String(d.desc ?? d.descricao ?? '').replace(/^\s*\[.*?\]\s*/, '').trim() || cat;
            if (!biggestExpense || val > biggestExpense.value) {
                biggestExpense = {
                    desc: rawDesc,
                    value: Math.round(val * 100) / 100,
                    category: cat,
                    paymentLabel: isCard ? (d.cartao || 'Cartão') : (d.pagamento || 'PIX')
                };
            }
        });
    }

    if (Array.isArray(prevExpenses)) {
        prevExpenses.forEach(d => {
            if (!d) return;
            const val = Number(d.value ?? d.valor) || 0;
            const cat = d.category || d.categoria || 'Outros';
            prevTotal += val;
            prevMap.set(cat, (prevMap.get(cat) || 0) + val);
        });
    }

    const allCats = new Set([...currMap.keys(), ...prevMap.keys()]);
    const diffs = Array.from(allCats).map(category => {
        const current = Math.round((currMap.get(category) || 0) * 100) / 100;
        const prev = Math.round((prevMap.get(category) || 0) * 100) / 100;
        const diff = Math.round((current - prev) * 100) / 100;
        return { category, current, prev, diff };
    });

    const topDrivers = diffs.filter(x => x.diff > 0).sort((a, b) => b.diff - a.diff).slice(0, 3);
    const topDrops = diffs.filter(x => x.diff < 0).sort((a, b) => a.diff - b.diff).slice(0, 2);

    const cardsBreakdown = Array.from(cardMap.entries())
        .map(([card, info]) => ({
            card,
            total: Math.round(info.total * 100) / 100,
            count: info.count,
            pct: cardTotalAll > 0 ? Math.round((info.total / cardTotalAll) * 100) : 0
        }))
        .sort((a, b) => b.total - a.total);

    currentTotal = Math.round(currentTotal * 100) / 100;
    prevTotal = Math.round(prevTotal * 100) / 100;
    const deltaTotal = Math.round((currentTotal - prevTotal) * 100) / 100;
    const deltaPct = prevTotal > 0 ? Math.round(((currentTotal - prevTotal) / prevTotal) * 1000) / 10 : null;

    return {
        currentTotal,
        prevTotal,
        deltaTotal,
        deltaPct,
        topDrivers,
        topDrops,
        cardsBreakdown,
        biggestExpense
    };
}

/**
 * Calcula ritmo diário e projeção de fechamento para o mês atual em andamento.
 *
 * @param {number} totalSoFar
 * @param {Date} [now=new Date()]
 * @returns {{ daysElapsed: number, daysInMonth: number, dailyRate: number, projectedTotal: number }}
 */
export function projectEndOfMonthSpending(totalSoFar, now = new Date()) {
    const val = Number(totalSoFar) || 0;
    const daysElapsed = Math.max(1, now.getDate());
    const daysInMonth = Math.max(daysElapsed, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
    const dailyRate = Math.round((val / daysElapsed) * 100) / 100;
    const projectedTotal = Math.round(((val / daysElapsed) * daysInMonth) * 100) / 100;

    return { daysElapsed, daysInMonth, dailyRate, projectedTotal };
}

