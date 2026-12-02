-- Assinaturas 2.1: Mês de início para lançamento retroativo desde meses anteriores
ALTER TABLE public.assinaturas
    ADD COLUMN IF NOT EXISTS inicio_mes text;

COMMENT ON COLUMN public.assinaturas.inicio_mes IS 'Competência inicial (YYYY-M base 0) a partir da qual a assinatura passa a valer.';
