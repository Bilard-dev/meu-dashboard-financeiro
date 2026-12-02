import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    parseYm,
    compareYm,
    ymToHtmlMonth,
    htmlMonthToYm,
    formatYmLabel,
    buildSubscriptionTxDate,
    isSubscriptionAlreadyInMonth,
    getPendingSubscriptionsForMonth,
    getProjectedSubscriptionsForMonth,
    buildRetroactiveSubscriptionMonths
} from '../../src/domain/subscriptions/subscriptionEngine.js';
import { calculateInvoiceSummary } from '../../src/domain/creditCard/invoiceCalculator.js';
import { calculateFinancialForecast } from '../../src/domain/forecast/forecastEngine.js';

describe('subscriptionEngine — Assinaturas 2.0 (Semi-automático)', () => {

    it('1. compareYm compara competências numericamente ignorando ordem alfabética', () => {
        assert.ok(compareYm('2026-9', '2026-10') < 0, 'Outubro (9) deve ser menor que Novembro (10)');
        assert.ok(compareYm('2026-11', '2027-0') < 0, 'Dezembro/2026 deve ser menor que Janeiro/2027');
        assert.equal(compareYm('2026-10', '2026-10'), 0);
        assert.ok(compareYm('2026-10', '2026-9') > 0);
        assert.deepEqual(parseYm('2026-11'), { year: 2026, month: 11, numeric: 2026 * 12 + 11 });
        assert.equal(parseYm('invalid'), null);
    });

    it('2. buildSubscriptionTxDate ajusta dia 31 em fevereiro para dia 28 ou 29', () => {
        assert.equal(buildSubscriptionTxDate('2026-1', 31), '2026-02-28');
        assert.equal(buildSubscriptionTxDate('2024-1', 31), '2024-02-29'); // ano bissexto
        assert.equal(buildSubscriptionTxDate('2026-11', 5), '2026-12-05');
    });

    it('3. getPendingSubscriptionsForMonth separa vencidas (isDue) e a vencer (isUpcoming) sem poluir meses passados', () => {
        const subs = [
            { id: 's1', descricao: 'Netflix', valor: 55.90, pagamento: 'Cartão de Crédito', cartao: 'Nubank', dia_cobranca: 5, ativa: true, ultimo_mes_lancado: null },
            { id: 's2', descricao: 'Youtube Premium', valor: 16.90, pagamento: 'Cartão de Crédito', cartao: 'ML Crédito', dia_cobranca: 27, ativa: true, ultimo_mes_lancado: null },
            { id: 's3', descricao: 'Meli+', valor: 10.00, pagamento: 'Cartão de Crédito', cartao: 'ML Crédito', dia_cobranca: 2, ativa: true, ultimo_mes_lancado: '2026-11' }, // já lançada
            { id: 's4', descricao: 'Pausada', valor: 30.00, pagamento: 'PIX', cartao: '', dia_cobranca: 10, ativa: false, ultimo_mes_lancado: null }
        ];
        const today = new Date('2026-12-10T12:00:00');

        // Mês atual (Dezembro 2026-11), dia 10: Netflix (dia 5) isDue, Youtube (dia 27) isUpcoming, Meli+ e Pausada fora
        const resAtual = getPendingSubscriptionsForMonth('2026-11', subs, [], today);
        assert.equal(resAtual.pendingItems.length, 2);
        assert.equal(resAtual.dueItems.length, 1);
        assert.equal(resAtual.dueItems[0].descricao, 'Netflix');
        assert.equal(resAtual.upcomingItems.length, 1);
        assert.equal(resAtual.upcomingItems[0].descricao, 'Youtube Premium');
        assert.equal(resAtual.totalDue, 55.90);
        assert.equal(resAtual.totalUpcoming, 16.90);
        assert.equal(resAtual.totalPending, 72.80);

        // Mês passado (Novembro 2026-10): vazio
        const resPassado = getPendingSubscriptionsForMonth('2026-10', subs, [], today);
        assert.equal(resPassado.pendingItems.length, 0);

        // Mês futuro (Janeiro 2027-0): todas ativas aparecem como upcoming (inclusive Meli+ que só foi lançada até 2026-11)
        const resFuturo = getPendingSubscriptionsForMonth('2027-0', subs, [], today);
        assert.equal(resFuturo.pendingItems.length, 3);
        assert.equal(resFuturo.dueItems.length, 0);
    });

    it('4. deduplica se a assinatura já foi lançada manualmente em transacoes naquele mês', () => {
        const subs = [
            { id: 's1', descricao: 'Meli+', valor: 10.00, pagamento: 'Cartão de Crédito', cartao: 'ML Crédito', dia_cobranca: 28, ativa: true, ultimo_mes_lancado: null }
        ];
        const monthItems = [
            { id: 'tx-1', desc: '[Assinatura] Meli+', pagamento: 'Cartão de Crédito', cartao: 'ML Crédito', value: 10.00 }
        ];
        assert.equal(isSubscriptionAlreadyInMonth(subs[0], monthItems), true);
        const pending = getPendingSubscriptionsForMonth('2026-11', subs, monthItems, new Date('2026-12-29T12:00:00'));
        assert.equal(pending.pendingItems.length, 0);
    });

    it('5. calculateInvoiceSummary NÃO infla a fatura atual com assinaturas pendentes, mas projeta na Próxima Fatura', () => {
        const txs = [
            { id: '1', type: 'DESPESA', value: 100, pagamento: 'Cartão de Crédito', cartao: 'ML Crédito', rawDate: '2026-12-02', year: 2026, month: 11, parcela: '1/3', faturaDestino: 'ATUAL', category: 'Eletrônicos', desc: 'Fone' }
        ];
        const subs = [
            { id: 's1', descricao: 'Youtube Premium', valor: 16.90, pagamento: 'Cartão de Crédito', cartao: 'ML Crédito', categoria: 'Assinaturas', dia_cobranca: 27, ativa: true, ultimo_mes_lancado: null },
            { id: 's2', descricao: 'Internet PIX', valor: 99.00, pagamento: 'PIX', cartao: '', categoria: 'Casa', dia_cobranca: 10, ativa: true, ultimo_mes_lancado: null }
        ];

        const summary = calculateInvoiceSummary('2026-11', txs, [], null, subs);
        // Fatura atual permanece fiel ao banco (somente os 100,00 lançados em transacoes)
        assert.equal(summary.totalFaturaSelecionada, 100);
        // Próxima fatura (Jan/2027) soma parcela 2/3 (100,00) + assinatura de cartão (16,90), ignorando PIX (99,00)
        assert.equal(summary.totalAssinaturasProximaFatura, 16.90);
        assert.equal(summary.totalFaturaSeguinte, 116.90);
    });

    it('6. calculateFinancialForecast inclui assinaturas ativas futuras sem duplicar as já confirmadas', () => {
        const txs = [
            { id: 'tx-net', type: 'DESPESA', value: 55.90, pagamento: 'Cartão de Crédito', cartao: 'Nubank', rawDate: '2026-12-05', year: 2026, month: 11, parcela: 'À vista', faturaDestino: 'ATUAL', category: 'Assinaturas', desc: 'Netflix' }
        ];
        const subs = [
            { id: 's1', descricao: 'Netflix', valor: 55.90, pagamento: 'Cartão de Crédito', cartao: 'Nubank', categoria: 'Assinaturas', dia_cobranca: 5, ativa: true, ultimo_mes_lancado: '2026-11' },
            { id: 's2', descricao: 'Internet', valor: 100.00, pagamento: 'PIX', cartao: '', categoria: 'Casa', dia_cobranca: 10, ativa: true, ultimo_mes_lancado: null }
        ];

        const forecast = calculateFinancialForecast('2026-11', 2, txs, [], subs);
        // Mês 0 (Dezembro 2026-11): Netflix já confirmada (55.90 de tx-net) + Internet prevista (100.00) = 155.90 (sem duplicar Netflix!)
        assert.equal(forecast[0].totalComprometido, 155.90);
        assert.equal(forecast[0].totalCartao, 55.90);
        assert.equal(forecast[0].totalOutros, 100.00);

        // Mês 1 (Janeiro 2027-0): Netflix prevista (55.90) + Internet prevista (100.00) = 155.90
        assert.equal(forecast[1].totalComprometido, 155.90);
        assert.equal(forecast[1].totalCartao, 55.90);
        assert.equal(forecast[1].totalOutros, 100.00);
        assert.equal(getProjectedSubscriptionsForMonth('2026-11', subs, txs).length, 1);
    });

    it('7. helpers ymToHtmlMonth, htmlMonthToYm e formatYmLabel convertem competências corretamente', () => {
        assert.equal(ymToHtmlMonth('2026-5'), '2026-06');
        assert.equal(ymToHtmlMonth('2026-11'), '2026-12');
        assert.equal(htmlMonthToYm('2026-06'), '2026-5');
        assert.equal(htmlMonthToYm('2026-12'), '2026-11');
        assert.equal(formatYmLabel('2026-5'), 'Jun/2026');
        assert.equal(formatYmLabel('2026-11'), 'Dez/2026');
        assert.equal(htmlMonthToYm('invalido'), '');
    });

    it('8. buildRetroactiveSubscriptionMonths gera meses anteriores desde junho em dezembro (Cartão e PIX) sem duplicar existentes', () => {
        const todayDec02 = new Date('2026-12-02T12:00:00');
        const subCardDueFuture = {
            id: 'sub-net',
            descricao: 'Netflix',
            valor: 55.90,
            pagamento: 'Cartão de Crédito',
            cartao: 'Nubank',
            dia_cobranca: 15,
            ativa: true
        };

        // Em 02/Dez com dia_cobranca = 15 (> 2): gera Jun..Nov (6 meses) e deixa Dez como "A vencer dia 15"
        const byMonth = {
            '2026-7': [{ id: 'tx-aug', desc: 'Netflix', pagamento: 'Cartão de Crédito', cartao: 'Nubank' }]
        };
        const monthsCard = buildRetroactiveSubscriptionMonths(subCardDueFuture, '2026-5', (ym) => byMonth[ym] || [], todayDec02);
        // Pula Agosto ('2026-7') porque já existe
        assert.deepEqual(monthsCard, ['2026-5', '2026-6', '2026-8', '2026-9', '2026-10']);

        // Em 02/Dez com dia_cobranca = 1 (<= 2) no PIX: inclui Jun..Dez (7 meses)
        const subPixDueToday = {
            id: 'sub-spot',
            descricao: 'Spotify',
            valor: 21.90,
            pagamento: 'PIX',
            cartao: '',
            dia_cobranca: 1,
            ativa: true
        };
        const monthsPix = buildRetroactiveSubscriptionMonths(subPixDueToday, '2026-5', () => [], todayDec02);
        assert.deepEqual(monthsPix, ['2026-5', '2026-6', '2026-7', '2026-8', '2026-9', '2026-10', '2026-11']);

        // Quando inicio_mes é o mês atual ou futuro, não gera retroativo
        assert.deepEqual(buildRetroactiveSubscriptionMonths(subPixDueToday, '2026-11', () => [], todayDec02), []);
        assert.deepEqual(buildRetroactiveSubscriptionMonths(subPixDueToday, '2027-0', () => [], todayDec02), []);
    });

    it('9. inicio_mes futuro oculta lembretes e projeções em meses anteriores ao início', () => {
        const today = new Date('2026-12-02T12:00:00');
        const subs = [
            { id: 's-future', descricao: 'Prime Video', valor: 19.90, pagamento: 'PIX', cartao: '', dia_cobranca: 10, ativa: true, inicio_mes: '2027-1' }
        ];

        assert.equal(getPendingSubscriptionsForMonth('2026-11', subs, [], today).pendingItems.length, 0);
        assert.equal(getProjectedSubscriptionsForMonth('2027-0', subs, []).length, 0);
        assert.equal(getPendingSubscriptionsForMonth('2027-1', subs, [], today).pendingItems.length, 1);
        assert.equal(getProjectedSubscriptionsForMonth('2027-1', subs, []).length, 1);
    });
});
