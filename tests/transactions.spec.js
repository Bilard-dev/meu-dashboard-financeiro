// @ts-check
const { test, expect } = require('@playwright/test');
const { setupAuthenticatedApp } = require('./helpers/setupApp');

test.describe('Transações - CRUD e Fluxo Real', () => {

    test('1. Cadastro de nova transação à vista (PIX)', async ({ page }) => {
        const state = await setupAuthenticatedApp(page);
        const today = new Date().toISOString().split('T')[0];

        // Navega para aba Novo Registro
        await page.getByRole('button', { name: '➕ Novo Registro' }).click();
        await expect(page.locator('#tab-novo')).toHaveClass(/active/);

        // Preenche o formulário
        await page.locator('#i_tipo').selectOption('Despesa');
        await page.locator('#i_data').fill(today);
        await page.locator('#i_descricao').fill('Livro de Finanças');
        await page.locator('#i_valor').fill('79.90');
        await page.locator('#i_pagamento').selectOption('PIX');
        await page.locator('#i_categoria').selectOption('Alimentação');

        // Submete o formulário
        await page.locator('#btnSalvar').click();

        // O sistema deve redirecionar para o Resumo e a transação deve estar no extrato
        await expect(page.locator('#tab-resumo')).toHaveClass(/active/);
        await expect(page.locator('#resumoExtratoTableBody')).toContainText('Livro de Finanças');
    });

    test('2. Cadastro de compra parcelada no Cartão de Crédito', async ({ page }) => {
        await setupAuthenticatedApp(page);
        const today = new Date().toISOString().split('T')[0];

        await page.getByRole('button', { name: '➕ Novo Registro' }).click();

        await page.locator('#i_tipo').selectOption('Despesa');
        await page.locator('#i_data').fill(today);
        await page.locator('#i_descricao').fill('Smartphone Parcelado');
        await page.locator('#i_valor').fill('250.00');
        await page.locator('#i_pagamento').selectOption('Cartão de Crédito');
        await page.locator('#i_cartao').selectOption('Nubank');
        await page.locator('#i_parcela_select').selectOption('CUSTOM');
        await page.locator('#i_parcela_custom').fill('1/10');
        await page.locator('#i_categoria').selectOption('Trabalho');

        await page.locator('#btnSalvar').click();

        await expect(page.locator('#tab-resumo')).toHaveClass(/active/);
        await expect(page.locator('#resumoExtratoTableBody')).toContainText('Smartphone Parcelado');
    });

    test('3. Edição de transação pelo fluxo real de interface', async ({ page }) => {
        await setupAuthenticatedApp(page);

        // Localiza a linha do Supermercado Mensal e clica no botão de edição
        const editBtn = page.locator('tr:has-text("Supermercado Mensal") button[title="Editar"]').first();
        await editBtn.click();

        // Verifica se a aba mudou para Novo/Editar e o título mudou
        await expect(page.locator('#tab-novo')).toHaveClass(/active/);
        await expect(page.locator('#formTitle')).toHaveText(/Editar Transação/i);
        await expect(page.locator('#i_descricao')).toHaveValue('Supermercado Mensal');

        // Altera o valor e a descrição
        await page.locator('#i_descricao').fill('Supermercado Mensal Editado');
        await page.locator('#i_valor').fill('500.00');

        // Salva a alteração
        await page.locator('#btnSalvar').click();

        // Confirma atualização na tabela
        await expect(page.locator('#tab-resumo')).toHaveClass(/active/);
        await expect(page.locator('#resumoExtratoTableBody')).toContainText('Supermercado Mensal Editado');
    });

    test('4. Exclusão de transação pelo fluxo real', async ({ page }) => {
        await setupAuthenticatedApp(page);

        await expect(page.locator('#resumoExtratoTableBody')).toContainText('Farmácia Remédios');

        // Clica no botão de exclusão
        const deleteBtn = page.locator('tr:has-text("Farmácia Remédios") button[title="Excluir"]').first();
        await deleteBtn.click();

        // Verifica que o item foi removido da listagem
        await expect(page.locator('#resumoExtratoTableBody')).not.toContainText('Farmácia Remédios');
    });

    test('5. [TESTE DE REGRESSÃO] Edição de transação com fatura antiga fora da faixa (2024-5)', async ({ page }) => {
        await setupAuthenticatedApp(page);

        // Localiza e clica para editar a transação que possui fatura 2024-5
        const editBtn = page.locator('tr:has-text("Compra Antiga com Fatura 2024") button[title="Editar"]').first();
        await editBtn.click();

        await expect(page.locator('#tab-novo')).toHaveClass(/active/);

        const selectFatura = page.locator('#i_fatura_destino');
        // Confirma que a opção antiga foi criada dinamicamente no DOM
        const optAntiga = selectFatura.locator('option[value="2024-5"]');
        await expect(optAntiga).toBeAttached();
        await expect(optAntiga).toHaveText(/Junho\/2024/);

        // Confirma que o valor selecionado permaneceu 2024-5 e NÃO virou ATUAL ou vazio
        await expect(selectFatura).toHaveValue('2024-5');
    });

    test('6. [AUTOCOMPLETE] Digitar descrição de compra passada em PIX NÃO muda Cartão selecionado para PIX', async ({ page }) => {
        const histPix = {
            id: 'tx-hist-estac-pix',
            user_id: 'test-user-uuid-1234',
            tipo: 'Despesa',
            data: '2026-11-10',
            descricao: 'Estacionamento Shopping',
            valor: 15.00,
            pagamento: 'PIX',
            cartao: '',
            parcela: '',
            fatura_destino: 'ATUAL',
            categoria: 'Transporte',
            subcategoria: 'Combustível',
            custo: 'Variável'
        };

        const { getTransactions } = await setupAuthenticatedApp(page, {
            transactions: [histPix]
        });

        await page.getByRole('button', { name: '➕ Novo Registro' }).click();
        await expect(page.locator('#tab-novo')).toHaveClass(/active/);

        // Usuário seleciona explicitamente Cartão
        await page.locator('#tipoSeg button[data-v="Cartão"]').click();
        await expect(page.locator('#tipoSeg button[data-v="Cartão"]')).toHaveClass(/on/);
        await expect(page.locator('#i_pagamento')).toHaveValue('Cartão de Crédito');

        await page.locator('#i_valor').fill('6');
        await page.locator('#i_descricao').fill('Estacionamento');

        // Meio de pagamento DEVE continuar Cartão de Crédito (nunca trocar para PIX!)
        await expect(page.locator('#tipoSeg button[data-v="Cartão"]')).toHaveClass(/on/);
        await expect(page.locator('#i_pagamento')).toHaveValue('Cartão de Crédito');
        await expect(page.locator('#parcWrap')).toBeVisible();

        // Categoria e subcategoria são sugeridas do histórico sem citar PIX
        await expect(page.locator('#i_categoria')).toHaveValue('Transporte');
        await expect(page.locator('#i_subcategoria')).toHaveValue('Combustível');
        await expect(page.locator('#nlHistoryHint')).toContainText('Transporte (Combustível)');
        await expect(page.locator('#nlHistoryHint')).not.toContainText('PIX');

        // Escolhe o cartão e salva -> salva no Cartão de Crédito!
        await page.locator('#i_cartao').selectOption('Nubank');
        await page.locator('#btnSalvar').click();
        await expect(page.locator('#tab-resumo')).toHaveClass(/active/);

        const saved = getTransactions().find(t => t.descricao === 'Estacionamento' && t.valor === 6);
        expect(saved).toBeTruthy();
        expect(saved.pagamento).toBe('Cartão de Crédito');
        expect(saved.cartao).toBe('Nubank');
        expect(saved.categoria).toBe('Transporte');
    });

    test('7. [AUTOCOMPLETE] Categoria escolhida manualmente não é sobrescrita e pode ser aplicada com 1 clique', async ({ page }) => {
        const histPix = {
            id: 'tx-hist-estac-2',
            user_id: 'test-user-uuid-1234',
            tipo: 'Despesa',
            data: '2026-11-12',
            descricao: 'Estacionamento',
            valor: 12.00,
            pagamento: 'PIX',
            cartao: '',
            parcela: '',
            fatura_destino: 'ATUAL',
            categoria: 'Transporte',
            subcategoria: 'Combustível',
            custo: 'Variável'
        };

        await setupAuthenticatedApp(page, { transactions: [histPix] });

        await page.getByRole('button', { name: '➕ Novo Registro' }).click();
        await page.locator('#tipoSeg button[data-v="Cartão"]').click();
        await page.locator('#i_categoria').selectOption('Lazer');
        await page.locator('#i_categoria').dispatchEvent('change');

        await page.locator('#i_descricao').fill('Estacionamento');

        // Não troca Cartão e preserva escolha manual "Lazer"
        await expect(page.locator('#i_pagamento')).toHaveValue('Cartão de Crédito');
        await expect(page.locator('#i_categoria')).toHaveValue('Lazer');
        await expect(page.locator('#nlHistoryHint')).toContainText('Histórico: Transporte');

        // Usuário pode aplicar se quiser com 1 clique (ainda sem sair do Cartão)
        await page.locator('#nlHistoryHint button:has-text("Usar categoria")').click();
        await expect(page.locator('#i_categoria')).toHaveValue('Transporte');
        await expect(page.locator('#i_pagamento')).toHaveValue('Cartão de Crédito');
    });

    test('8. [AUTOCOMPLETE] Botão Desfazer limpa apenas campos auto-preenchidos mantendo Cartão selecionado', async ({ page }) => {
        const histCard = {
            id: 'tx-hist-estac-card',
            user_id: 'test-user-uuid-1234',
            tipo: 'Despesa',
            data: '2026-11-15',
            descricao: 'Estacionamento',
            valor: 20.00,
            pagamento: 'Cartão de Crédito',
            cartao: 'Inter Black',
            parcela: 'À vista',
            fatura_destino: 'ATUAL',
            categoria: 'Transporte',
            subcategoria: 'Combustível',
            custo: 'Variável'
        };

        await setupAuthenticatedApp(page, { transactions: [histCard] });

        await page.getByRole('button', { name: '➕ Novo Registro' }).click();
        await page.locator('#tipoSeg button[data-v="Cartão"]').click();
        await page.locator('#i_descricao').fill('Estacionamento');

        await expect(page.locator('#i_categoria')).toHaveValue('Transporte');
        await expect(page.locator('#i_cartao')).toHaveValue('Inter Black');

        await page.locator('#nlHistoryHint button:has-text("Desfazer")').click();
        await expect(page.locator('#i_categoria')).toHaveValue('');
        await expect(page.locator('#i_cartao')).toHaveValue('');
        await expect(page.locator('#i_pagamento')).toHaveValue('Cartão de Crédito');
    });

});
