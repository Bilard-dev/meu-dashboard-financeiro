// @ts-check
const { test, expect } = require('@playwright/test');
const { setupAuthenticatedApp } = require('./helpers/setupApp');
const {
    mockTransactions,
    mockCategorias,
    mockSubcategorias,
    mockCartoes
} = require('./fixtures/mockData');

test.describe('Fase 4.0 — M4.0-B: Navegação Mobile e Bottom Navigation', () => {

    test('1. Bottom Navigation é visível em viewports mobile (<= 768px)', async ({ page }) => {
        const mobileViewports = [
            { width: 320, height: 568 },
            { width: 360, height: 800 },
            { width: 375, height: 667 },
            { width: 390, height: 844 },
            { width: 412, height: 915 },
            { width: 768, height: 1024 }
        ];

        for (const vp of mobileViewports) {
            await page.setViewportSize(vp);
            await setupAuthenticatedApp(page, {
                transactions: mockTransactions,
                categorias: mockCategorias,
                subcategorias: mockSubcategorias,
                cartoes: mockCartoes
            });

            const bottomNav = page.locator('#mobileBottomNav');
            await expect(bottomNav, `Bottom nav deve ser visível em ${vp.width}x${vp.height}`).toBeVisible();
        }
    });

    test('2. Bottom Navigation é oculta em viewports desktop (> 768px)', async ({ page }) => {
        const desktopViewports = [
            { width: 820, height: 1180 },
            { width: 1366, height: 768 },
            { width: 1920, height: 1080 }
        ];

        for (const vp of desktopViewports) {
            await page.setViewportSize(vp);
            await setupAuthenticatedApp(page, {
                transactions: mockTransactions,
                categorias: mockCategorias,
                subcategorias: mockSubcategorias,
                cartoes: mockCartoes
            });

            const bottomNav = page.locator('#mobileBottomNav');
            await expect(bottomNav, `Bottom nav deve ser oculta em ${vp.width}x${vp.height}`).toBeHidden();
        }
    });

    test('3. Bottom Navigation exibe exatamente as 5 posições canônicas estruturadas', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        await expect(page.locator('#bnav-resumo')).toBeVisible();
        await expect(page.locator('#bnav-resumo')).toContainText('Início');

        await expect(page.locator('#bnav-parcelas')).toBeVisible();
        await expect(page.locator('#bnav-parcelas')).toContainText('Faturas');

        await expect(page.locator('#bnav-fab')).toBeVisible();
        await expect(page.locator('#bnav-fab')).toHaveAttribute('aria-label', 'Novo registro');

        await expect(page.locator('#bnav-investimentos')).toBeVisible();
        await expect(page.locator('#bnav-investimentos')).toContainText('Investimentos');

        await expect(page.locator('#bnav-mais')).toBeVisible();
        await expect(page.locator('#bnav-mais')).toContainText('Mais');
    });

    test('4. Sincronização de estado ativo com carregamento inicial por Hash SPA', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });

        // Carrega direto em #/dashboard
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });
        await page.goto('#/dashboard');
        await expect(page.locator('#bnav-resumo')).toHaveClass(/active/);
        await expect(page.locator('#bnav-resumo')).toHaveAttribute('aria-current', 'page');
        await expect(page.locator('#bnav-parcelas')).not.toHaveClass(/active/);

        // Carrega direto em #/faturas
        await page.goto('#/faturas');
        await expect(page.locator('#bnav-parcelas')).toHaveClass(/active/);
        await expect(page.locator('#bnav-parcelas')).toHaveAttribute('aria-current', 'page');
        await expect(page.locator('#bnav-resumo')).not.toHaveClass(/active/);

        // Carrega direto em #/investimentos
        await page.goto('#/investimentos');
        await expect(page.locator('#bnav-investimentos')).toHaveClass(/active/);
        await expect(page.locator('#bnav-investimentos')).toHaveAttribute('aria-current', 'page');
    });

    test('5. Navegação direta via itens do Bottom Nav altera abas e atualiza Hash URL', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        // Clica em Faturas
        await page.locator('#bnav-parcelas').click();
        await expect(page.locator('#tab-parcelas')).toBeVisible();
        await expect(page).toHaveURL(/#\/(parcelas|faturas)/);
        await expect(page.locator('#bnav-parcelas')).toHaveClass(/active/);

        // Clica em Investimentos
        await page.locator('#bnav-investimentos').click();
        await expect(page.locator('#tab-investimentos')).toBeVisible();
        await expect(page).toHaveURL(/#\/investimentos/);
        await expect(page.locator('#bnav-investimentos')).toHaveClass(/active/);

        // Retorna para Início
        await page.locator('#bnav-resumo').click();
        await expect(page.locator('#tab-resumo')).toBeVisible();
        await expect(page).toHaveURL(/#\/dashboard/);
        await expect(page.locator('#bnav-resumo')).toHaveClass(/active/);
    });

    test('6. FAB Central (+) abre o formulário de Novo Registro sem marcar outro item ativo', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        await page.goto('#/dashboard');
        await page.locator('#bnav-fab').click();

        await expect(page.locator('#tab-novo')).toBeVisible();
        await expect(page).toHaveURL(/#\/novo/);
        await expect(page.locator('#bnav-fab')).not.toHaveClass(/active/);
    });

    test('7. Retornar do formulário Novo Registro via Bottom Nav restaura a aba desejada', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        await page.goto('#/faturas');
        await expect(page.locator('#bnav-parcelas')).toHaveClass(/active/);

        await page.locator('#bnav-fab').click();
        await expect(page.locator('#tab-novo')).toBeVisible();

        await page.locator('#bnav-parcelas').click();
        await expect(page.locator('#tab-parcelas')).toBeVisible();
        await expect(page.locator('#bnav-parcelas')).toHaveClass(/active/);
        await expect(page).toHaveURL(/#\/(parcelas|faturas)/);
    });

    test('8. Botão Mais abre Bottom Sheet (#sbg) com atalhos secundários', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        const maisBtn = page.locator('#bnav-mais');
        const sbg = page.locator('#sbg');

        await expect(sbg).not.toHaveClass(/open/);
        await maisBtn.click();

        await expect(sbg).toHaveClass(/open/);
        await expect(page.locator('#mobileMoreSheet')).toBeVisible();
    });

    test('9. Rotas secundárias no menu Mais navegam para abas corretas e ativam o item Mais', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        // 9.1 Análise de Gastos
        await page.locator('#bnav-mais').click();
        await page.locator('#mobileMoreSheet').getByRole('button', { name: /Análise de Gastos/i }).click();
        await expect(page.locator('#tab-analise')).toBeVisible();
        await expect(page).toHaveURL(/#\/(analise|extrato)/);
        await expect(page.locator('#bnav-mais')).toHaveClass(/active/);
        await expect(page.locator('#sbg')).not.toHaveClass(/open/);

        // 9.2 Previsão
        await page.locator('#bnav-mais').click();
        await page.locator('#mobileMoreSheet').getByRole('button', { name: /Previsão/i }).click();
        await expect(page.locator('#tab-previsao')).toBeVisible();
        await expect(page).toHaveURL(/#\/previsao/);
        await expect(page.locator('#bnav-mais')).toHaveClass(/active/);
        await expect(page.locator('#sbg')).not.toHaveClass(/open/);

        // 9.3 Categorias
        await page.locator('#bnav-mais').click();
        await page.locator('#mobileMoreSheet').getByRole('button', { name: /Categorias/i }).click();
        await expect(page.locator('#tab-gerenciar-listas')).toBeVisible();
        await expect(page).toHaveURL(/#\/configuracoes/);
        await expect(page.locator('#bnav-mais')).toHaveClass(/active/);
        await expect(page.locator('#sbg')).not.toHaveClass(/open/);

        // 9.4 Minha Conta
        await page.locator('#bnav-mais').click();
        await page.locator('#mobileMoreSheet').getByRole('button', { name: /Minha Conta/i }).click();
        await expect(page.locator('#tab-conta')).toBeVisible();
        await expect(page).toHaveURL(/#\/conta/);
        await expect(page.locator('#bnav-mais')).toHaveClass(/active/);
        await expect(page.locator('#sbg')).not.toHaveClass(/open/);
    });

    test('10. Fechamento do Bottom Sheet por clique no backdrop (#sbg) e tecla ESC', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        const sbg = page.locator('#sbg');

        // 10.1 Fechamento por clique no backdrop
        await page.locator('#bnav-mais').click();
        await expect(sbg).toHaveClass(/open/);
        await sbg.click({ position: { x: 10, y: 10 } });
        await expect(sbg).not.toHaveClass(/open/);

        // 10.2 Fechamento por tecla Escape
        await page.locator('#bnav-mais').click();
        await expect(sbg).toHaveClass(/open/);
        await page.keyboard.press('Escape');
        await expect(sbg).not.toHaveClass(/open/);
    });

    test('11. Ações Rápidas no menu do Header Mobile (#menuBtn): Tema e Sincronização funcionam e fecham o sheet', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        await page.locator('#menuBtn').click();
        await expect(page.locator('#sbg')).toHaveClass(/open/);
        await page.locator('#sheet').getByRole('button', { name: /Sincronizar/i }).click();
        await expect(page.locator('#sbg')).not.toHaveClass(/open/);
    });

    test('12. Acessibilidade e Atributos ARIA estruturados', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        // Bottom nav
        const bottomNav = page.locator('#mobileBottomNav');
        await expect(bottomNav).toHaveAttribute('aria-label', /Navegação/i);

        // Item ativo possui aria-current="page"
        await page.goto('#/dashboard');
        await expect(page.locator('#bnav-resumo')).toHaveAttribute('aria-current', 'page');

        // Botão Mais possui aria-haspopup="dialog"
        await expect(page.locator('#bnav-mais')).toHaveAttribute('aria-haspopup', 'dialog');

        // Sheet possui role="dialog" e aria-modal="true"
        await page.locator('#bnav-mais').click();
        const sheet = page.locator('#mobileMoreSheet');
        await expect(sheet).toHaveAttribute('role', 'dialog');
        await expect(sheet).toHaveAttribute('aria-modal', 'true');
        await page.keyboard.press('Escape');
    });

    test('13. Touch Targets atendem às dimensões mínimas recomendadas (>= 44x44px)', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        const targets = ['#bnav-resumo', '#bnav-parcelas', '#bnav-fab', '#bnav-investimentos', '#bnav-mais'];
        for (const selector of targets) {
            const box = await page.locator(selector).boundingBox();
            expect(box, `Elemento ${selector} deve ter boundingBox`).not.toBeNull();
            if (box) {
                expect(box.height, `Altura de ${selector} (${box.height}px) deve ser >= 44px`).toBeGreaterThanOrEqual(44);
                expect(box.width, `Largura de ${selector} (${box.width}px) deve ser >= 44px`).toBeGreaterThanOrEqual(44);
            }
        }
    });

    test('14. Simplificação do Header Mobile em telas <= 768px', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        // Botões de header redundantes estão ocultos no mobile
        await expect(page.locator('#tabNovoBtn')).toBeHidden();

        // Barra de abas tradicional oculta no mobile
        await expect(page.locator('.nav-tabs')).toBeHidden();

        // Controles essenciais permanecem visíveis
        await expect(page.locator('#privacyToggleBtn')).toBeVisible();
        await expect(page.locator('#monthSelector')).toBeVisible();
        await expect(page.locator('#menuBtn')).toBeVisible();
    });

    test('15. Preservação integral da experiência desktop (> 768px)', async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 768 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        // Bottom nav oculta no desktop
        await expect(page.locator('#mobileBottomNav')).toBeHidden();

        // Barra de abas tradicional visível
        await expect(page.locator('.nav-tabs')).toBeVisible();
        await expect(page.locator('#tabNovoBtn')).toBeVisible();

        // Navegação por menu 3 linhas funciona normalmente
        await page.click('#menuBtn');
        await page.click('#headerMenuList button:has-text("Análise de Gastos")');
        await expect(page.locator('#tab-analise')).toBeVisible();
        await expect(page).toHaveURL(/#\/extrato/);

        await page.getByRole('button', { name: 'Resumo Geral' }).click();
        await expect(page.locator('#tab-resumo')).toBeVisible();
        await expect(page).toHaveURL(/#\/dashboard/);
    });

    test('16. Safe-Area e espaçamento inferior do container garantem que conteúdo não fique coberto', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        // Verifica que o body possui padding-bottom aplicado para a barra fixa
        const bodyPaddingBottom = await page.evaluate(() => {
            const style = window.getComputedStyle(document.body);
            return parseFloat(style.paddingBottom) || 0;
        });

        expect(bodyPaddingBottom, 'Body deve ter padding-bottom >= 60px para acomodar bottom nav').toBeGreaterThanOrEqual(60);
    });

    test('17. Histórico de navegação do navegador (Back / Forward) sincroniza estado ativo da Bottom Nav', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await setupAuthenticatedApp(page, {
            transactions: mockTransactions,
            categorias: mockCategorias,
            subcategorias: mockSubcategorias,
            cartoes: mockCartoes
        });

        // Navega para Faturas
        await page.locator('#bnav-parcelas').click();
        await expect(page.locator('#bnav-parcelas')).toHaveClass(/active/);

        // Navega para Investimentos
        await page.locator('#bnav-investimentos').click();
        await expect(page.locator('#bnav-investimentos')).toHaveClass(/active/);

        // Volta (Back)
        await page.goBack();
        await expect(page).toHaveURL(/#\/(parcelas|faturas)/);
        await expect(page.locator('#bnav-parcelas')).toHaveClass(/active/);
        await expect(page.locator('#bnav-investimentos')).not.toHaveClass(/active/);

        // Avança (Forward)
        await page.goForward();
        await expect(page).toHaveURL(/#\/investimentos/);
        await expect(page.locator('#bnav-investimentos')).toHaveClass(/active/);
        await expect(page.locator('#bnav-parcelas')).not.toHaveClass(/active/);
    });

});
