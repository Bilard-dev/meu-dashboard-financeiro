import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findBestHistoryMatch } from '../../src/domain/transactions/historyAutocomplete.js';

describe('historyAutocomplete — Sugestão Inteligente sem Trocar Meio de Pagamento', () => {
    const sampleTxs = [
        {
            id: 'tx-1',
            type: 'DESPESA',
            rawDate: '2026-10-01',
            desc: 'Estacionamento Shopping',
            category: 'Transporte',
            subCat: 'Combustível',
            pagamento: 'PIX',
            cartao: ''
        },
        {
            id: 'tx-2',
            type: 'DESPESA',
            rawDate: '2026-11-15',
            desc: '[Viagem] Estacionamento Centro',
            category: 'Transporte',
            subCat: 'Estacionamento',
            pagamento: 'Cartão de Crédito',
            cartao: 'Nubank'
        },
        {
            id: 'tx-3',
            type: 'RECEITA',
            rawDate: '2026-12-01',
            desc: 'Estacionamento Aluguel Vaga',
            category: 'Salário',
            subCat: '',
            pagamento: 'PIX',
            cartao: ''
        },
        {
            id: 'tx-4',
            type: 'INVESTIMENTO',
            rawDate: '2026-12-05',
            desc: 'Estacionamento FII',
            category: 'Investimentos',
            subCat: '',
            pagamento: 'PIX',
            cartao: ''
        }
    ];

    it('1. ignora queries menores que 3 caracteres e filtra pelo tipo selecionado', () => {
        assert.equal(findBestHistoryMatch('Es', sampleTxs), null);
        const despesaMatch = findBestHistoryMatch('Estacionamento', sampleTxs, { targetTipo: 'Despesa' });
        assert.ok(despesaMatch);
        assert.equal(despesaMatch.type, 'DESPESA');

        const receitaMatch = findBestHistoryMatch('Estacionamento', sampleTxs, { targetTipo: 'Receita' });
        assert.ok(receitaMatch);
        assert.equal(receitaMatch.id, 'tx-3');
    });

    it('2. ignora [Tags] iniciais e acentos, priorizando o mesmo meio de pagamento selecionado', () => {
        const matchCard = findBestHistoryMatch('estacionamento', sampleTxs, {
            targetTipo: 'Despesa',
            preferredPagamento: 'Cartão de Crédito'
        });
        assert.equal(matchCard.id, 'tx-2');
        assert.equal(matchCard.cartao, 'Nubank');

        const matchPix = findBestHistoryMatch('estacionamento', sampleTxs, {
            targetTipo: 'Despesa',
            preferredPagamento: 'PIX'
        });
        assert.equal(matchPix.id, 'tx-1');
    });

    it('3. quando o usuário quer Cartão mas o único histórico é PIX, ainda encontra a categoria sem alterar preferência', () => {
        const onlyPix = [sampleTxs[0]];
        const match = findBestHistoryMatch('estacionamento', onlyPix, {
            targetTipo: 'Despesa',
            preferredPagamento: 'Cartão de Crédito'
        });
        assert.equal(match.id, 'tx-1');
        assert.equal(match.category, 'Transporte');
    });

    it('4. prioriza correspondência exata / prefixo e registro mais recente em empates', () => {
        const txs = [
            { id: 'old', type: 'DESPESA', rawDate: '2026-01-10', desc: 'Estacionamento Antigo', category: 'Outros', pagamento: 'PIX' },
            { id: 'new', type: 'DESPESA', rawDate: '2026-12-10', desc: 'Estacionamento Novo', category: 'Transporte', pagamento: 'PIX' },
            { id: 'sub', type: 'DESPESA', rawDate: '2026-12-20', desc: 'Pagamento Estacionamento', category: 'Lazer', pagamento: 'PIX' }
        ];
        const match = findBestHistoryMatch('estacionamento', txs, { targetTipo: 'Despesa', preferredPagamento: 'PIX' });
        assert.equal(match.id, 'new');
    });
});
