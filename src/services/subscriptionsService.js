/**
 * Serviço de Assinaturas 2.0 (Semi-automático)
 * Wrapper enxuto de acesso à tabela 'public.assinaturas' no Supabase.
 */

import { supabaseClient } from './supabaseClient.js';
import { insertTransactions } from './transactionsService.js';
import { buildSubscriptionTxDate } from '../domain/subscriptions/subscriptionEngine.js';

function isMissingTableError(error) {
    if (!error) return false;
    const msg = String(error.message || '').toLowerCase();
    return error.code === '42P01' || error.code === 'PGRST204' || error.code === 'PGRST205' || msg.includes('does not exist') || msg.includes('could not find the table');
}

/**
 * Busca todas as assinaturas do usuário autenticado.
 * @param {string} userId
 * @returns {Promise<{ data: Array<object>, error: object | null }>}
 */
export async function fetchSubscriptions(userId) {
    if (!userId) {
        return { data: [], error: null };
    }

    try {
        const { data, error } = await supabaseClient
            .from('assinaturas')
            .select('*')
            .eq('user_id', userId)
            .order('dia_cobranca', { ascending: true });

        if (error) {
            if (isMissingTableError(error)) {
                console.warn('[subscriptionsService] Tabela public.assinaturas não encontrada. Execute a migration 20261130171000_assinaturas_v2.sql');
                return { data: [], error: { isTableMissing: true, message: 'Tabela public.assinaturas não encontrada no Supabase.' } };
            }
            return { data: [], error };
        }

        return { data: data || [], error: null };
    } catch (err) {
        console.error('[subscriptionsService] Erro ao buscar assinaturas:', err);
        return { data: [], error: err };
    }
}

/**
 * Cadastra uma nova assinatura.
 * @param {object} payload
 * @returns {Promise<{ data: object | null, error: object | null }>}
 */
export async function createSubscription(payload) {
    if (!payload || !payload.user_id) {
        return { data: null, error: new Error('Usuário não autenticado.') };
    }

    const clean = {
        user_id: payload.user_id,
        descricao: String(payload.descricao || '').trim(),
        valor: Math.round((Number(payload.valor) || 0) * 100) / 100,
        pagamento: payload.pagamento || 'Cartão de Crédito',
        cartao: (payload.pagamento === 'Cartão de Crédito') ? String(payload.cartao || '').trim() : '',
        categoria: String(payload.categoria || 'Assinaturas').trim() || 'Assinaturas',
        subcategoria: String(payload.subcategoria || '').trim(),
        dia_cobranca: Math.max(1, Math.min(31, parseInt(payload.dia_cobranca, 10) || 1)),
        ativa: payload.ativa !== false
    };

    if (clean.descricao.length < 2) {
        return { data: null, error: new Error('Informe um nome para a assinatura (mín. 2 caracteres).') };
    }
    if (clean.valor <= 0) {
        return { data: null, error: new Error('O valor da assinatura deve ser maior que zero.') };
    }
    if (clean.pagamento === 'Cartão de Crédito' && !clean.cartao) {
        return { data: null, error: new Error('Selecione o cartão da assinatura.') };
    }

    try {
        const { data, error } = await supabaseClient
            .from('assinaturas')
            .insert([clean])
            .select()
            .single();

        return { data: data || null, error: error || null };
    } catch (err) {
        return { data: null, error: err };
    }
}

/**
 * Atualiza uma assinatura existente.
 * @param {string} id
 * @param {string} userId
 * @param {object} updates
 * @returns {Promise<{ data: object | null, error: object | null }>}
 */
export async function updateSubscription(id, userId, updates) {
    if (!id || !userId) {
        return { data: null, error: new Error('Parâmetros inválidos para atualização.') };
    }

    try {
        const { data, error } = await supabaseClient
            .from('assinaturas')
            .update(updates)
            .eq('id', id)
            .eq('user_id', userId)
            .select()
            .single();

        return { data: data || null, error: error || null };
    } catch (err) {
        return { data: null, error: err };
    }
}

/**
 * Exclui uma assinatura permanentemente (não apaga lançamentos já feitos em transacoes).
 * @param {string} id
 * @param {string} userId
 * @returns {Promise<{ error: object | null }>}
 */
export async function deleteSubscription(id, userId) {
    if (!id || !userId) {
        return { error: new Error('Parâmetros inválidos para exclusão.') };
    }

    try {
        const { error } = await supabaseClient
            .from('assinaturas')
            .delete()
            .eq('id', id)
            .eq('user_id', userId);

        return { error: error || null };
    } catch (err) {
        return { error: err };
    }
}

/**
 * Confirma que a assinatura caiu na competência selecionada:
 * cria uma transação normal em 'transacoes' e grava 'ultimo_mes_lancado'.
 * @param {object} sub
 * @param {string} targetYm
 * @param {string} userId
 * @param {number|null} [customValor=null]
 * @returns {Promise<{ error: object | null }>}
 */
export async function confirmSubscriptionCharge(sub, targetYm, userId, customValor = null) {
    if (!sub || !sub.id || !targetYm || !userId) {
        return { error: new Error('Dados inválidos para confirmar cobrança.') };
    }

    const isCard = (sub.pagamento || 'Cartão de Crédito') === 'Cartão de Crédito';
    const valorFinal = customValor != null && Number(customValor) > 0
        ? Math.round(Number(customValor) * 100) / 100
        : Math.round((Number(sub.valor) || 0) * 100) / 100;

    const txPayload = {
        user_id: userId,
        grupo_parcela_id: null,
        tipo: 'Despesa',
        data: buildSubscriptionTxDate(targetYm, sub.dia_cobranca),
        descricao: sub.descricao,
        valor: valorFinal,
        pagamento: sub.pagamento || 'Cartão de Crédito',
        cartao: isCard ? (sub.cartao || '') : '',
        fatura_destino: 'ATUAL',
        parcela: '',
        categoria: sub.categoria || 'Assinaturas',
        subcategoria: sub.subcategoria || '',
        custo: 'Fixo'
    };

    const insertRes = await insertTransactions([txPayload]);
    if (insertRes?.error) {
        return { error: insertRes.error };
    }

    const updRes = await updateSubscription(sub.id, userId, { ultimo_mes_lancado: targetYm });
    return { error: updRes?.error || null };
}

/**
 * Pula a assinatura na competência selecionada sem gerar transação.
 * @param {string} id
 * @param {string} userId
 * @param {string} targetYm
 * @returns {Promise<{ data: object | null, error: object | null }>}
 */
export async function skipSubscriptionMonth(id, userId, targetYm) {
    return updateSubscription(id, userId, { ultimo_mes_lancado: targetYm });
}
