-- Migration: 20261209103000_cleanup_legacy_metas_settlements_agendamentos.sql
-- Descrição: Remove tabelas/funções legadas não utilizadas (metas, liquidacoes_credito, agendamentos_financeiros, agendamento_ocorrencias)
-- e atualiza as RPCs administrativas e de mesclagem para refletir apenas os módulos ativos do app (incluindo Assinaturas).

BEGIN;

-- ============================================================================
-- 1. ASSINATURAS: Garante coluna inicio_mes para lançamentos retroativos
-- ============================================================================
ALTER TABLE IF EXISTS public.assinaturas
    ADD COLUMN IF NOT EXISTS inicio_mes text;

-- ============================================================================
-- 2. CENTRAL ADMIN: Atualiza admin_get_activity_metrics e admin_get_activity_summary
--    Substitui uses_settlements / uses_metas por uses_subscriptions (public.assinaturas).
--    DROP prévio necessário pois altera as colunas do RETURNS TABLE.
-- ============================================================================
DROP FUNCTION IF EXISTS public.admin_get_activity_metrics();

CREATE FUNCTION public.admin_get_activity_metrics()
RETURNS TABLE (
    user_id UUID,
    last_activity_at TIMESTAMPTZ,
    operations_30d_band TEXT,
    activity_level TEXT,
    uses_transactions BOOLEAN,
    uses_cards BOOLEAN,
    uses_investments BOOLEAN,
    uses_subscriptions BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
STABLE
AS $$
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Acesso negado. Apenas administradores podem executar esta operação.'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    WITH user_candidates AS (
        SELECT
            u.id AS uid,
            u.last_sign_in_at,
            p.access_status
        FROM auth.users u
        LEFT JOIN public.user_profiles p ON u.id = p.user_id
    ),
    raw_metrics AS (
        SELECT
            uc.uid,
            uc.access_status,
            GREATEST(
                uc.last_sign_in_at,
                (SELECT MAX(t.created_at) FROM public.transacoes t WHERE t.user_id = uc.uid),
                (SELECT GREATEST(MAX(a.created_at), MAX(a.updated_at)) FROM public.assinaturas a WHERE a.user_id = uc.uid),
                (SELECT GREATEST(MAX(c.created_at), MAX(c.updated_at)) FROM public.app_cartoes c WHERE c.user_id = uc.uid)
            ) AS calc_last_activity_at,
            (
                SELECT COUNT(*)::INTEGER
                FROM public.transacoes t
                WHERE t.user_id = uc.uid
                  AND t.created_at >= (now() - interval '30 days')
            ) AS calc_ops_30d,
            EXISTS (
                SELECT 1
                FROM public.transacoes t
                WHERE t.user_id = uc.uid
                  AND (t.tipo IS NULL OR t.tipo <> 'Investimento')
            ) AS calc_uses_transactions,
            (
                EXISTS (
                    SELECT 1
                    FROM public.transacoes t
                    WHERE t.user_id = uc.uid
                      AND (t.pagamento = 'Cartão de Crédito' OR (t.cartao IS NOT NULL AND t.cartao <> ''))
                )
                OR
                EXISTS (
                    SELECT 1
                    FROM public.app_cartoes c
                    WHERE c.user_id = uc.uid
                )
            ) AS calc_uses_cards,
            EXISTS (
                SELECT 1
                FROM public.transacoes t
                WHERE t.user_id = uc.uid
                  AND t.tipo = 'Investimento'
            ) AS calc_uses_investments,
            EXISTS (
                SELECT 1
                FROM public.assinaturas a
                WHERE a.user_id = uc.uid
            ) AS calc_uses_subscriptions
        FROM user_candidates uc
    )
    SELECT
        rm.uid AS user_id,
        rm.calc_last_activity_at AS last_activity_at,
        CASE
            WHEN rm.calc_ops_30d = 0 THEN '0'
            WHEN rm.calc_ops_30d BETWEEN 1 AND 5 THEN '1-5'
            WHEN rm.calc_ops_30d BETWEEN 6 AND 20 THEN '6-20'
            ELSE '20+'
        END AS operations_30d_band,
        CASE
            WHEN rm.calc_last_activity_at IS NULL THEN 'NEVER'
            WHEN rm.calc_last_activity_at >= (now() - interval '7 days') THEN 'ACTIVE'
            WHEN rm.calc_last_activity_at >= (now() - interval '30 days') THEN 'LOW_ACTIVITY'
            ELSE 'INACTIVE'
        END AS activity_level,
        rm.calc_uses_transactions AS uses_transactions,
        rm.calc_uses_cards AS uses_cards,
        rm.calc_uses_investments AS uses_investments,
        rm.calc_uses_subscriptions AS uses_subscriptions
    FROM raw_metrics rm
    ORDER BY rm.uid ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_activity_metrics() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_activity_metrics() TO authenticated;

DROP FUNCTION IF EXISTS public.admin_get_activity_summary();

CREATE FUNCTION public.admin_get_activity_summary()
RETURNS TABLE (
    total_users BIGINT,
    active_7d BIGINT,
    active_30d BIGINT,
    inactive_30d BIGINT,
    pending_users BIGINT,
    approved_users BIGINT,
    suspended_users BIGINT,
    rejected_users BIGINT,
    users_using_transactions BIGINT,
    users_using_cards BIGINT,
    users_using_investments BIGINT,
    users_using_subscriptions BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
STABLE
AS $$
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Acesso negado. Apenas administradores podem executar esta operação.'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    WITH user_status AS (
        SELECT
            u.id AS uid,
            u.last_sign_in_at,
            COALESCE(p.access_status, 'needs_profile') AS access_status
        FROM auth.users u
        LEFT JOIN public.user_profiles p ON u.id = p.user_id
    ),
    user_activity AS (
        SELECT
            us.uid,
            us.access_status,
            GREATEST(
                us.last_sign_in_at,
                (SELECT MAX(t.created_at) FROM public.transacoes t WHERE t.user_id = us.uid),
                (SELECT GREATEST(MAX(a.created_at), MAX(a.updated_at)) FROM public.assinaturas a WHERE a.user_id = us.uid),
                (SELECT GREATEST(MAX(c.created_at), MAX(c.updated_at)) FROM public.app_cartoes c WHERE c.user_id = us.uid)
            ) AS user_last_act,
            EXISTS (
                SELECT 1
                FROM public.transacoes t
                WHERE t.user_id = us.uid
                  AND (t.tipo IS NULL OR t.tipo <> 'Investimento')
            ) AS has_trans,
            (
                EXISTS (
                    SELECT 1
                    FROM public.transacoes t
                    WHERE t.user_id = us.uid
                      AND (t.pagamento = 'Cartão de Crédito' OR (t.cartao IS NOT NULL AND t.cartao <> ''))
                )
                OR
                EXISTS (
                    SELECT 1
                    FROM public.app_cartoes c
                    WHERE c.user_id = us.uid
                )
            ) AS has_cards,
            EXISTS (
                SELECT 1
                FROM public.transacoes t
                WHERE t.user_id = us.uid
                  AND t.tipo = 'Investimento'
            ) AS has_invest,
            EXISTS (
                SELECT 1
                FROM public.assinaturas a
                WHERE a.user_id = us.uid
            ) AS has_subscriptions
        FROM user_status us
    )
    SELECT
        COUNT(*)::BIGINT AS total_users,
        COUNT(*) FILTER (WHERE ua.user_last_act >= (now() - interval '7 days'))::BIGINT AS active_7d,
        COUNT(*) FILTER (WHERE ua.user_last_act >= (now() - interval '30 days'))::BIGINT AS active_30d,
        COUNT(*) FILTER (WHERE ua.user_last_act < (now() - interval '30 days'))::BIGINT AS inactive_30d,
        COUNT(*) FILTER (WHERE ua.access_status = 'pending')::BIGINT AS pending_users,
        COUNT(*) FILTER (WHERE ua.access_status = 'approved')::BIGINT AS approved_users,
        COUNT(*) FILTER (WHERE ua.access_status = 'suspended')::BIGINT AS suspended_users,
        COUNT(*) FILTER (WHERE ua.access_status = 'rejected')::BIGINT AS rejected_users,
        COUNT(*) FILTER (WHERE ua.has_trans)::BIGINT AS users_using_transactions,
        COUNT(*) FILTER (WHERE ua.has_cards)::BIGINT AS users_using_cards,
        COUNT(*) FILTER (WHERE ua.has_invest)::BIGINT AS users_using_investments,
        COUNT(*) FILTER (WHERE ua.has_subscriptions)::BIGINT AS users_using_subscriptions
    FROM user_activity ua;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_activity_summary() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_activity_summary() TO authenticated;

-- ============================================================================
-- 3. RESET / RESTAURAÇÃO DE DADOS: Remove metas e liquidacoes_credito, inclui assinaturas
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_reset_user_data(p_target_user_id uuid)
RETURNS TABLE(reset_id uuid, created_at timestamp with time zone, expires_at timestamp with time zone)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth'
AS $$
DECLARE
    v_admin_id UUID;
    v_target_email TEXT;
    v_snapshot JSONB;
    v_item_count INTEGER;
    v_reset_id UUID;
    v_created_at TIMESTAMPTZ;
    v_expires_at TIMESTAMPTZ;
BEGIN
    v_admin_id := auth.uid();

    IF v_admin_id IS NULL OR NOT public.is_admin() THEN
        RAISE EXCEPTION 'Acesso negado. Apenas administradores podem executar esta operação.'
            USING ERRCODE = '42501';
    END IF;

    IF p_target_user_id IS NULL THEN
        RAISE EXCEPTION 'O identificador do usuário (p_target_user_id) é obrigatório.'
            USING ERRCODE = '23502';
    END IF;

    IF p_target_user_id = v_admin_id THEN
        RAISE EXCEPTION 'Operação não permitida sobre a própria conta de administrador.'
            USING ERRCODE = '42501';
    END IF;

    IF EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = p_target_user_id) THEN
        RAISE EXCEPTION 'Operação não permitida sobre contas de administração.'
            USING ERRCODE = '42501';
    END IF;

    PERFORM public.admin_purge_expired_user_resets();

    SELECT u.email::TEXT
    INTO v_target_email
    FROM auth.users u
    WHERE u.id = p_target_user_id;

    IF v_target_email IS NULL THEN
        RAISE EXCEPTION 'Usuário não encontrado.'
            USING ERRCODE = 'P0002';
    END IF;

    PERFORM 1
    FROM public.user_profiles
    WHERE user_id = p_target_user_id
    FOR UPDATE;

    IF EXISTS (
        SELECT 1
        FROM public.user_data_resets
        WHERE user_id = p_target_user_id
          AND status = 'active'
    ) THEN
        RAISE EXCEPTION 'Já existe um reset ativo para este usuário. Aguarde a expiração ou desfaça o reset anterior.'
            USING ERRCODE = '23505';
    END IF;

    v_snapshot := jsonb_build_object(
        'transacoes',          COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM public.transacoes r WHERE r.user_id = p_target_user_id), '[]'::jsonb),
        'assinaturas',         COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM public.assinaturas r WHERE r.user_id = p_target_user_id), '[]'::jsonb),
        'app_subcategorias',   COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM public.app_subcategorias r WHERE r.user_id = p_target_user_id), '[]'::jsonb),
        'app_categorias',      COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM public.app_categorias r WHERE r.user_id = p_target_user_id), '[]'::jsonb),
        'app_cartoes',         COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM public.app_cartoes r WHERE r.user_id = p_target_user_id), '[]'::jsonb),
        'app_tags',            COALESCE((SELECT jsonb_agg(to_jsonb(r)) FROM public.app_tags r WHERE r.user_id = p_target_user_id), '[]'::jsonb)
    );

    v_item_count := jsonb_array_length(v_snapshot->'transacoes')
                  + jsonb_array_length(v_snapshot->'assinaturas')
                  + jsonb_array_length(v_snapshot->'app_subcategorias')
                  + jsonb_array_length(v_snapshot->'app_categorias')
                  + jsonb_array_length(v_snapshot->'app_cartoes')
                  + jsonb_array_length(v_snapshot->'app_tags');

    INSERT INTO public.user_data_resets AS udr (
        user_id,
        snapshot,
        status,
        created_at,
        expires_at,
        created_by
    ) VALUES (
        p_target_user_id,
        v_snapshot,
        'active',
        now(),
        now() + interval '48 hours',
        v_admin_id
    )
    RETURNING udr.id, udr.created_at, udr.expires_at
    INTO v_reset_id, v_created_at, v_expires_at;

    DELETE FROM public.transacoes WHERE user_id = p_target_user_id;
    DELETE FROM public.assinaturas WHERE user_id = p_target_user_id;
    DELETE FROM public.app_subcategorias WHERE user_id = p_target_user_id;
    DELETE FROM public.app_categorias WHERE user_id = p_target_user_id;
    DELETE FROM public.app_cartoes WHERE user_id = p_target_user_id;
    DELETE FROM public.app_tags WHERE user_id = p_target_user_id;

    INSERT INTO public.admin_audit_logs (
        admin_user_id,
        target_user_id,
        target_email,
        action,
        metadata
    ) VALUES (
        v_admin_id,
        p_target_user_id,
        v_target_email,
        'USER_DATA_RESET',
        jsonb_build_object(
            'reset_id', v_reset_id,
            'expires_at', v_expires_at,
            'records_snapshotted', v_item_count
        )
    );

    RETURN QUERY SELECT v_reset_id, v_created_at, v_expires_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_restore_user_data(p_target_user_id uuid, p_reset_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth'
AS $$
DECLARE
    v_admin_id UUID;
    v_target_email TEXT;
    v_snapshot JSONB;
    v_status TEXT;
    v_expires_at TIMESTAMPTZ;
BEGIN
    v_admin_id := auth.uid();

    IF v_admin_id IS NULL OR NOT public.is_admin() THEN
        RAISE EXCEPTION 'Acesso negado. Apenas administradores podem executar esta operação.'
            USING ERRCODE = '42501';
    END IF;

    IF p_target_user_id IS NULL OR p_reset_id IS NULL THEN
        RAISE EXCEPTION 'Os parâmetros p_target_user_id e p_reset_id são obrigatórios.'
            USING ERRCODE = '23502';
    END IF;

    IF EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = p_target_user_id) THEN
        RAISE EXCEPTION 'Operação não permitida sobre contas de administração.'
            USING ERRCODE = '42501';
    END IF;

    PERFORM 1
    FROM public.user_profiles
    WHERE user_id = p_target_user_id
    FOR UPDATE;

    SELECT
        r.snapshot,
        r.status,
        r.expires_at,
        u.email::TEXT
    INTO
        v_snapshot,
        v_status,
        v_expires_at,
        v_target_email
    FROM public.user_data_resets r
    JOIN auth.users u ON u.id = r.user_id
    WHERE r.id = p_reset_id
      AND r.user_id = p_target_user_id
    FOR UPDATE;

    IF v_status IS NULL THEN
        RAISE EXCEPTION 'Registro de reset não encontrado para o usuário informado.'
            USING ERRCODE = 'P0002';
    END IF;

    IF v_status <> 'active' THEN
        RAISE EXCEPTION 'O reset informado não está ativo (status atual: %).', v_status
            USING ERRCODE = '22023';
    END IF;

    IF v_expires_at <= clock_timestamp() THEN
        RAISE EXCEPTION 'Prazo de 48 horas para restauração expirado.'
            USING ERRCODE = '22023';
    END IF;

    IF EXISTS (SELECT 1 FROM public.transacoes WHERE user_id = p_target_user_id) OR
       EXISTS (SELECT 1 FROM public.assinaturas WHERE user_id = p_target_user_id) OR
       EXISTS (SELECT 1 FROM public.app_subcategorias WHERE user_id = p_target_user_id) OR
       EXISTS (SELECT 1 FROM public.app_categorias WHERE user_id = p_target_user_id) OR
       EXISTS (SELECT 1 FROM public.app_cartoes WHERE user_id = p_target_user_id) OR
       EXISTS (SELECT 1 FROM public.app_tags WHERE user_id = p_target_user_id) THEN
        RAISE EXCEPTION 'Usuário possui novos dados após o reset.'
            USING ERRCODE = '22000';
    END IF;

    IF v_snapshot ? 'app_tags' AND jsonb_typeof(v_snapshot->'app_tags') = 'array' AND jsonb_array_length(v_snapshot->'app_tags') > 0 THEN
        INSERT INTO public.app_tags (id, user_id, nome, cor, ativo, ordem, created_at, updated_at)
        SELECT id, user_id, nome, cor, ativo, ordem, created_at, updated_at
        FROM jsonb_populate_recordset(null::public.app_tags, v_snapshot->'app_tags');
    END IF;

    IF v_snapshot ? 'app_cartoes' AND jsonb_typeof(v_snapshot->'app_cartoes') = 'array' AND jsonb_array_length(v_snapshot->'app_cartoes') > 0 THEN
        INSERT INTO public.app_cartoes (id, user_id, nome, ativo, dia_fechamento, dia_vencimento, cor, ordem, created_at, updated_at)
        SELECT id, user_id, nome, ativo, dia_fechamento, dia_vencimento, cor, ordem, created_at, updated_at
        FROM jsonb_populate_recordset(null::public.app_cartoes, v_snapshot->'app_cartoes');
    END IF;

    IF v_snapshot ? 'app_categorias' AND jsonb_typeof(v_snapshot->'app_categorias') = 'array' AND jsonb_array_length(v_snapshot->'app_categorias') > 0 THEN
        INSERT INTO public.app_categorias (id, user_id, nome, ativo, ordem, created_at, updated_at)
        SELECT id, user_id, nome, ativo, ordem, created_at, updated_at
        FROM jsonb_populate_recordset(null::public.app_categorias, v_snapshot->'app_categorias');
    END IF;

    IF v_snapshot ? 'app_subcategorias' AND jsonb_typeof(v_snapshot->'app_subcategorias') = 'array' AND jsonb_array_length(v_snapshot->'app_subcategorias') > 0 THEN
        INSERT INTO public.app_subcategorias (id, user_id, categoria_id, nome, ativo, ordem, created_at, updated_at)
        SELECT id, user_id, categoria_id, nome, ativo, ordem, created_at, updated_at
        FROM jsonb_populate_recordset(null::public.app_subcategorias, v_snapshot->'app_subcategorias');
    END IF;

    IF v_snapshot ? 'transacoes' AND jsonb_typeof(v_snapshot->'transacoes') = 'array' AND jsonb_array_length(v_snapshot->'transacoes') > 0 THEN
        INSERT INTO public.transacoes (id, user_id, tipo, data, descricao, custo, categoria, subcategoria, valor, pagamento, cartao, parcela, created_at, fatura_destino, grupo_parcela_id)
        SELECT id, user_id, tipo, data, descricao, custo, categoria, subcategoria, valor, pagamento, cartao, parcela, created_at, fatura_destino, grupo_parcela_id
        FROM jsonb_populate_recordset(null::public.transacoes, v_snapshot->'transacoes');
    END IF;

    IF v_snapshot ? 'assinaturas' AND jsonb_typeof(v_snapshot->'assinaturas') = 'array' AND jsonb_array_length(v_snapshot->'assinaturas') > 0 THEN
        INSERT INTO public.assinaturas (id, user_id, descricao, valor, pagamento, cartao, categoria, subcategoria, dia_cobranca, ativa, ultimo_mes_lancado, inicio_mes, created_at, updated_at)
        SELECT id, user_id, descricao, valor, pagamento, cartao, categoria, subcategoria, dia_cobranca, ativa, ultimo_mes_lancado, inicio_mes, created_at, updated_at
        FROM jsonb_populate_recordset(null::public.assinaturas, v_snapshot->'assinaturas');
    END IF;

    UPDATE public.user_data_resets
    SET status = 'restored',
        restored_at = clock_timestamp()
    WHERE id = p_reset_id
      AND status = 'active';

    INSERT INTO public.admin_audit_logs (
        admin_user_id,
        target_user_id,
        target_email,
        action,
        metadata
    ) VALUES (
        v_admin_id,
        p_target_user_id,
        v_target_email,
        'USER_DATA_RESTORED',
        jsonb_build_object(
            'reset_id', p_reset_id,
            'restored_at', clock_timestamp()
        )
    );

    RETURN TRUE;
END;
$$;

-- ============================================================================
-- 4. MERGE CATEGORIES: Remove referência à tabela legada public.metas
-- ============================================================================
CREATE OR REPLACE FUNCTION public.merge_categories(p_source_id uuid, p_target_id uuid, p_meta_resolution text DEFAULT NULL::text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
    v_user_id UUID;
    v_source RECORD;
    v_target RECORD;
    v_sub RECORD;
    v_existing_sub RECORD;
    v_tx_updated INTEGER := 0;
    v_sub_moved INTEGER := 0;
    v_sub_merged INTEGER := 0;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: usuário não autenticado.';
    END IF;

    IF p_source_id IS NULL OR p_target_id IS NULL THEN
        RAISE EXCEPTION 'Categoria de origem e destino são obrigatórias.';
    END IF;

    IF p_source_id = p_target_id THEN
        RAISE EXCEPTION 'A categoria de origem e destino não podem ser iguais.';
    END IF;

    SELECT * INTO v_source
    FROM public.app_categorias
    WHERE id = p_source_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Categoria de origem não encontrada.';
    END IF;

    SELECT * INTO v_target
    FROM public.app_categorias
    WHERE id = p_target_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Categoria de destino não encontrada.';
    END IF;

    UPDATE public.transacoes
    SET categoria = v_target.nome
    WHERE user_id = v_user_id
      AND lower(trim(regexp_replace(categoria, E'[\\u00a0\\s]+', ' ', 'g'))) = v_source.nome_normalizado;

    GET DIAGNOSTICS v_tx_updated = ROW_COUNT;

    FOR v_sub IN
        SELECT *
        FROM public.app_subcategorias
        WHERE categoria_id = v_source.id
          AND user_id = v_user_id
        FOR UPDATE
    LOOP
        SELECT * INTO v_existing_sub
        FROM public.app_subcategorias
        WHERE categoria_id = v_target.id
          AND user_id = v_user_id
          AND nome_normalizado = v_sub.nome_normalizado
        LIMIT 1;

        IF FOUND THEN
            UPDATE public.transacoes
            SET subcategoria = v_existing_sub.nome
            WHERE user_id = v_user_id
              AND lower(trim(regexp_replace(categoria, E'[\\u00a0\\s]+', ' ', 'g'))) = v_target.nome_normalizado
              AND lower(trim(regexp_replace(subcategoria, E'[\\u00a0\\s]+', ' ', 'g'))) = v_sub.nome_normalizado;

            UPDATE public.app_subcategorias
            SET ativo = false, updated_at = now()
            WHERE id = v_sub.id AND user_id = v_user_id;

            v_sub_merged := v_sub_merged + 1;
        ELSE
            UPDATE public.app_subcategorias
            SET categoria_id = v_target.id, updated_at = now()
            WHERE id = v_sub.id AND user_id = v_user_id;

            v_sub_moved := v_sub_moved + 1;
        END IF;
    END LOOP;

    UPDATE public.app_categorias
    SET ativo = false, updated_at = now()
    WHERE id = v_source.id AND user_id = v_user_id;

    UPDATE public.app_categorias
    SET ativo = true, updated_at = now()
    WHERE id = v_target.id AND user_id = v_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'source_name', v_source.nome,
        'target_name', v_target.nome,
        'transactions_updated', v_tx_updated,
        'subcategories_moved', v_sub_moved,
        'subcategories_merged', v_sub_merged
    );
END;
$$;

-- ============================================================================
-- 5. REMOÇÃO DEFINITIVA DE FUNÇÕES E TABELAS LEGADAS NÃO UTILIZADAS
-- ============================================================================
DROP FUNCTION IF EXISTS public.cancelar_agendamento_ocorrencia(uuid);
DROP FUNCTION IF EXISTS public.confirmar_agendamento_ocorrencia(uuid, numeric, date);
DROP FUNCTION IF EXISTS public.handle_liquidacoes_credito_updated_at() CASCADE;
DROP FUNCTION IF EXISTS public.handle_liquidacoes_credito_validate_coherence() CASCADE;

DROP TABLE IF EXISTS public.agendamento_ocorrencias CASCADE;
DROP TABLE IF EXISTS public.agendamentos_financeiros CASCADE;
DROP TABLE IF EXISTS public.liquidacoes_credito CASCADE;
DROP TABLE IF EXISTS public.metas CASCADE;

COMMIT;
