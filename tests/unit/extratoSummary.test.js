import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
    calculateExtratoFilterSummary,
    calculateExtratoSideInsights
} from '../../src/domain/analytics/extratoSummary.js';

describe('extratoSummary — Resumo do Extrato e Painel Lateral', () => {
    it('1. calculateExtratoFilterSummary soma entradas, saídas e líquido da lista filtrada', () => {
        const events = [
            { type: 'RECEITA', value: 2500.00 },
            { type: 'DESPESA', value: 120.50 },
            { type: 'INVESTIMENTO', value: 300.00 }
        ];
        const res = calculateExtratoFilterSummary(events);
        assert.equal(res.count, 3);
        assert.equal(res.totalEntradas, 2500);
        assert.equal(res.totalSaidas, 420.5);
        assert.equal(res.netTotal, 2079.5);
    });

    it('2. calculateExtratoSideInsights agrupa Top 5 categorias e aplica status de metas quando informadas', () => {
        const expenses = [
            { id: '1', type: 'DESPESA', category: 'Alimentação', desc: 'Mercado', value: 450, rawDate: '2026-11-10' },
            { id: '2', type: 'DESPESA', category: 'Alimentação', desc: 'Padaria', value: 60, rawDate: '2026-11-12' },
            { id: '3', type: 'DESPESA', category: 'Presentes', desc: 'Buquê', value: 220, rawDate: '2026-11-14' },
            { id: '4', type: 'DESPESA', category: 'Lazer', desc: 'Cinema', value: 160, rawDate: '2026-11-15' },
            { id: '5', type: 'DESPESA', category: 'Transporte', desc: 'Uber', value: 90, rawDate: '2026-11-16' },
            { id: '6', type: 'DESPESA', category: 'Saúde', desc: 'Farmácia', value: 50, rawDate: '2026-11-17' },
            { id: '7', type: 'DESPESA', category: 'Barbearia', desc: 'Corte', value: 38, rawDate: '2026-11-18' },
            { id: '8', type: 'RECEITA', category: 'Salário', desc: 'Salário', value: 5000, rawDate: '2026-11-05' }
        ];

        const res = calculateExtratoSideInsights({
            selectedYm: '2026-10',
            expenses,
            budgets: {
                'Alimentação': 500, // 510 -> over
                'Presentes': 250    // 220 -> warn (88%)
            }
        });

        assert.equal(res.totalExpenses, 1068);
        assert.equal(res.topCategories.length, 5);
        assert.equal(res.topCategories[0].category, 'Alimentação');
        assert.equal(res.topCategories[0].total, 510);
        assert.equal(res.topCategories[0].budgetLimit, 500);
        assert.equal(res.topCategories[0].budgetStatus, 'over');

        assert.equal(res.topCategories[1].category, 'Presentes');
        assert.equal(res.topCategories[1].budgetStatus, 'warn');

        assert.equal(res.topCategories[2].category, 'Lazer');
        assert.equal(res.topCategories[2].budgetStatus, null);

        // Top 3 maiores gastos ordenados descrescentemente
        assert.deepEqual(res.topExpenses.map(e => e.id), ['1', '3', '4']);
    });

    it('3. calculateExtratoSideInsights contabiliza assinaturas pendentes apenas no mês atual/futuro', () => {
        const subs = [
            { id: 's1', descricao: 'Spotify', valor: 27.9, dia_cobranca: 5, pagamento: 'Cartão de Crédito', cartao: 'Nubank', ativa: true },
            { id: 's2', descricao: 'YouTube', valor: 16.9, dia_cobranca: 28, pagamento: 'Cartão de Crédito', cartao: 'Nubank', ativa: true }
        ];
        const today = new Date(2026, 10, 15, 12, 0, 0);

        const curr = calculateExtratoSideInsights({
            selectedYm: '2026-10',
            expenses: [],
            subscriptions: subs,
            monthItemsForSubs: [{ desc: 'Spotify', cartao: 'Nubank', pagamento: 'Cartão de Crédito' }],
            todayDate: today
        });
        assert.equal(curr.pendingSubscriptions.count, 1);
        assert.equal(curr.pendingSubscriptions.total, 16.9);

        const past = calculateExtratoSideInsights({
            selectedYm: '2026-9',
            expenses: [],
            subscriptions: subs,
            todayDate: today
        });
        assert.equal(past.pendingSubscriptions.count, 0);
        assert.equal(past.pendingSubscriptions.total, 0);
    });
});
