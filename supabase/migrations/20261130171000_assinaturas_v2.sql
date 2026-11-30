-- ============================================================================
-- ASSINATURAS 2.0 (SEMI-AUTOMÁTICO LEVE)
-- ============================================================================
-- Tabela única de assinaturas recorrentes sem pré-geração de ocorrências.
-- No mês atual, confirmações criam transações comuns em public.transacoes.
-- Segurança: RLS estrito por user_id = auth.uid() AND public.has_app_access().
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.assinaturas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    descricao TEXT NOT NULL CHECK (char_length(trim(descricao)) >= 2),
    valor NUMERIC(14, 2) NOT NULL CHECK (valor > 0),
    pagamento TEXT NOT NULL DEFAULT 'Cartão de Crédito' CHECK (pagamento IN ('Cartão de Crédito', 'PIX', 'Dinheiro')),
    cartao TEXT NOT NULL DEFAULT '',
    categoria TEXT NOT NULL DEFAULT 'Assinaturas',
    subcategoria TEXT NOT NULL DEFAULT '',
    dia_cobranca INTEGER NOT NULL DEFAULT 1 CHECK (dia_cobranca BETWEEN 1 AND 31),
    ativa BOOLEAN NOT NULL DEFAULT TRUE,
    ultimo_mes_lancado TEXT DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

COMMENT ON TABLE public.assinaturas IS
'Assinaturas recorrentes enxutas (semi-automático). Gera lançamento real em transacoes apenas quando confirmado.';

CREATE INDEX IF NOT EXISTS idx_assinaturas_user_ativa
    ON public.assinaturas(user_id, ativa);

ALTER TABLE public.assinaturas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "assinaturas_select_policy" ON public.assinaturas;
CREATE POLICY "assinaturas_select_policy" ON public.assinaturas
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() AND public.has_app_access());

DROP POLICY IF EXISTS "assinaturas_insert_policy" ON public.assinaturas;
CREATE POLICY "assinaturas_insert_policy" ON public.assinaturas
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid() AND public.has_app_access());

DROP POLICY IF EXISTS "assinaturas_update_policy" ON public.assinaturas;
CREATE POLICY "assinaturas_update_policy" ON public.assinaturas
    FOR UPDATE TO authenticated
    USING (user_id = auth.uid() AND public.has_app_access())
    WITH CHECK (user_id = auth.uid() AND public.has_app_access());

DROP POLICY IF EXISTS "assinaturas_delete_policy" ON public.assinaturas;
CREATE POLICY "assinaturas_delete_policy" ON public.assinaturas
    FOR DELETE TO authenticated
    USING (user_id = auth.uid() AND public.has_app_access());

CREATE OR REPLACE FUNCTION public.handle_assinaturas_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assinaturas_updated_at ON public.assinaturas;
CREATE TRIGGER trg_assinaturas_updated_at
    BEFORE UPDATE ON public.assinaturas
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_assinaturas_updated_at();

COMMIT;
