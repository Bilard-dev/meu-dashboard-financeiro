// @ts-check
const { test, expect } = require('@playwright/test');
const { setupAuthenticatedApp } = require('./helpers/setupApp');

test.describe('Smoke Tests - Abertura e Autenticação', () => {

    test('1. Aplicação carrega com título correto', async ({ page }) => {
        await setupAuthenticatedApp(page, { authenticated: false });
        await expect(page).toHaveTitle(/Dashboard Financeiro/i);
    });

    test('2. Tela de login é exibida para usuário não autenticado', async ({ page }) => {
        await setupAuthenticatedApp(page, { authenticated: false });
        const loginView = page.locator('#loginView');
        await expect(loginView).toBeVisible();
        await expect(page.locator('#email')).toBeVisible();
        await expect(page.locator('#senha')).toBeVisible();
        await expect(page.locator('#loginBtnText')).toBeVisible();
    });

    test('3. Dashboard principal e KPIs carregam com usuário autenticado', async ({ page }) => {
        await setupAuthenticatedApp(page);

        // Verifica visibilidade do app principal
        await expect(page.locator('#appView')).toBeVisible();
        await expect(page.locator('#loginView')).toBeHidden();

        // Verifica se os KPIs principais estão presentes
        await expect(page.locator('#kpi-receitas')).toBeVisible();
        await expect(page.locator('#kpi-despesas')).toBeVisible();
        await expect(page.locator('#kpi-investimentos')).toBeVisible();
        await expect(page.locator('#kpi-saldo')).toBeVisible();
    });

    test('4. Navegação entre abas funciona corretamente', async ({ page }) => {
        await setupAuthenticatedApp(page);

        const primaryTabs = [
            { btn: 'Resumo Geral', panel: '#tab-resumo' },
            { btn: 'Faturas & Parcelas', panel: '#tab-parcelas' },
            { btn: 'Investimentos', panel: '#tab-investimentos' },
            { btn: '➕ Novo Registro', panel: '#tab-novo' }
        ];

        for (const { btn, panel } of primaryTabs) {
            await page.getByRole('button', { name: btn }).click();
            await expect(page.locator(panel)).toHaveClass(/active/);
        }

        const menuTabs = [
            { text: 'Previsão Financeira', panel: '#tab-previsao' },
            { text: 'Análise de Gastos', panel: '#tab-analise' },
            { text: 'Gerenciar Categorias', panel: '#tab-gerenciar-listas' }
        ];

        for (const { text, panel } of menuTabs) {
            await page.click('#menuBtn');
            await page.click(`#headerMenuList button:has-text("${text}")`);
            await expect(page.locator(panel)).toHaveClass(/active/);
        }

        // Metas descontinuada: rota faz fallback suave para dashboard
        await expect(page.getByRole('button', { name: '🎯 Metas' })).toHaveCount(0);
        await page.goto('/#/metas');
        await expect(page.locator('#tab-resumo')).toHaveClass(/active/);
    });

});
