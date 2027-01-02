// @ts-check
const { test, expect } = require('@playwright/test');
const { setupAuthenticatedApp } = require('./helpers/setupApp');

test.describe('Filtros Avançados - Parcelas/Cartões e Análise de Gastos', () => {

    test('1. Aba Parcelas: Filtra por Cartão específico', async ({ page }) => {
        await setupAuthenticatedApp(page, {
            transactions: [
                {
                    id: 'tx-card-1',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-01',
                    descricao: 'Monitor Dell 4K',
                    valor: 500.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Nubank Ultravioleta',
                    parcela: '1/3',
                    categoria: 'Eletrônicos'
                },
                {
                    id: 'tx-card-2',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-05',
                    descricao: 'Passagem Aérea',
                    valor: 800.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'XP Visa Infinite',
                    parcela: '1/5',
                    categoria: 'Viagem'
                }
            ]
        });

        await page.getByRole('button', { name: /Parcelas/i }).click();
        await expect(page.locator('#tab-parcelas')).toHaveClass(/active/);

        // Ambas aparecem inicialmente
        await expect(page.locator('#parcelasTableBody')).toContainText('Monitor Dell 4K');
        await expect(page.locator('#parcelasTableBody')).toContainText('Passagem Aérea');

        // Filtra por 'Nubank Ultravioleta'
        await page.locator('#parcelasCartaoFilter').selectOption('Nubank Ultravioleta');
        await expect(page.locator('#parcelasTableBody')).toContainText('Monitor Dell 4K');
        await expect(page.locator('#parcelasTableBody')).not.toContainText('Passagem Aérea');

        // Filtra por 'XP Visa Infinite'
        await page.locator('#parcelasCartaoFilter').selectOption('XP Visa Infinite');
        await expect(page.locator('#parcelasTableBody')).toContainText('Passagem Aérea');
        await expect(page.locator('#parcelasTableBody')).not.toContainText('Monitor Dell 4K');
    });

    test('2. Aba Parcelas: Filtra por Tipo de Compra (Parceladas vs À vista)', async ({ page }) => {
        await setupAuthenticatedApp(page, {
            transactions: [
                {
                    id: 'tx-parc',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-01',
                    descricao: 'Smartphone Galaxy',
                    valor: 400.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Nubank',
                    parcela: '2/10',
                    categoria: 'Tecnologia'
                },
                {
                    id: 'tx-av',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-03',
                    descricao: 'Jantar Restaurante',
                    valor: 150.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Nubank',
                    parcela: '',
                    categoria: 'Alimentação'
                }
            ]
        });

        await page.getByRole('button', { name: /Parcelas/i }).click();
        await page.locator('#faturaMonthSelector').selectOption('2026-7');

        // Filtra apenas parceladas
        await page.locator('#parcelasTypeFilter').selectOption('parcelado');
        await expect(page.locator('#parcelasTableBody')).toContainText('Smartphone Galaxy');
        await expect(page.locator('#parcelasTableBody')).not.toContainText('Jantar Restaurante');

        // Filtra apenas à vista
        await page.locator('#parcelasTypeFilter').selectOption('avista');
        await expect(page.locator('#parcelasTableBody')).toContainText('Jantar Restaurante');
        await expect(page.locator('#parcelasTableBody')).not.toContainText('Smartphone Galaxy');
    });

    test('3. Aba Parcelas: Busca textual e botão limpar filtros', async ({ page }) => {
        await setupAuthenticatedApp(page, {
            transactions: [
                {
                    id: 'tx-1',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-01',
                    descricao: 'Cadeira Gamer Ergonômica',
                    valor: 350.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Nubank',
                    parcela: '1/4',
                    categoria: 'Conforto'
                },
                {
                    id: 'tx-2',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-02',
                    descricao: 'Teclado Mecânico RGB',
                    valor: 200.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Nubank',
                    parcela: '1/2',
                    categoria: 'Periféricos'
                }
            ]
        });

        await page.getByRole('button', { name: /Parcelas/i }).click();

        // Busca por 'Teclado'
        await page.locator('#parcelasSearchInput').fill('Teclado');
        await expect(page.locator('#parcelasTableBody')).toContainText('Teclado Mecânico RGB');
        await expect(page.locator('#parcelasTableBody')).not.toContainText('Cadeira Gamer');

        // Limpa filtros
        await page.locator('#tab-parcelas button:has-text("Limpar")').click();
        await expect(page.locator('#parcelasSearchInput')).toHaveValue('');
        await expect(page.locator('#parcelasTableBody')).toContainText('Cadeira Gamer Ergonômica');
        await expect(page.locator('#parcelasTableBody')).toContainText('Teclado Mecânico RGB');
    });

    test('4. Aba Análise de Gastos: Filtra por Tipo de Transação (Receitas, Investimentos, Despesas)', async ({ page }) => {
        await setupAuthenticatedApp(page, {
            transactions: [
                {
                    id: 'tx-d',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-10',
                    descricao: 'Supermercado Mensal',
                    valor: 650.00,
                    pagamento: 'PIX',
                    categoria: 'Alimentação'
                },
                {
                    id: 'tx-r',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Receita',
                    data: '2026-08-05',
                    descricao: 'Salário Empresa',
                    valor: 8500.00,
                    pagamento: 'PIX',
                    categoria: 'Salário'
                },
                {
                    id: 'tx-i',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Investimento',
                    data: '2026-08-15',
                    descricao: 'Aporte Tesouro IPCA',
                    valor: 2000.00,
                    pagamento: 'PIX',
                    categoria: 'Renda Fixa'
                }
            ]
        });

        await page.click('#menuBtn');
        await page.click('#headerMenuList button:has-text("Análise de Gastos")');
        await expect(page.locator('#tab-analise')).toHaveClass(/active/);

        // Seleciona Todo o Histórico (dados de 2026-08) e abre Filtros Avançados e Detalhamento
        await page.locator('#an_mes').selectOption('all');
        await page.locator('#anFiltrosAvancadosSection summary').click();

        // Por padrão mostra Despesas (Supermercado)
        await expect(page.locator('#analiseTableBody')).toContainText('Supermercado Mensal');
        await expect(page.locator('#analiseTableBody')).not.toContainText('Salário Empresa');
        await expect(page.locator('#an-kpi-total')).toContainText('650,00');

        // Filtra por 'Receitas'
        await page.locator('#an_tipo').selectOption('RECEITA');
        await expect(page.locator('#analiseTableBody')).toContainText('Salário Empresa');
        await expect(page.locator('#analiseTableBody')).not.toContainText('Supermercado Mensal');
        await expect(page.locator('#an-kpi-total')).toContainText('8.500,00');

        // Filtra por 'Investimentos'
        await page.locator('#an_tipo').selectOption('INVESTIMENTO');
        await expect(page.locator('#analiseTableBody')).toContainText('Aporte Tesouro IPCA');
        await expect(page.locator('#an-kpi-total')).toContainText('2.000,00');

        // Filtra por 'Todos os Tipos'
        await page.locator('#an_tipo').selectOption('all');
        await expect(page.locator('#analiseTableBody')).toContainText('Supermercado Mensal');
        await expect(page.locator('#analiseTableBody')).toContainText('Salário Empresa');
        await expect(page.locator('#analiseTableBody')).toContainText('Aporte Tesouro IPCA');
        await expect(page.locator('#an-kpi-qtd')).toHaveText('3');
    });

    test('5. Aba Análise de Gastos: Filtro por faixa de valores (Min/Max), busca rápida e reset', async ({ page }) => {
        await setupAuthenticatedApp(page, {
            transactions: [
                {
                    id: 'tx-1',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-01',
                    descricao: 'Café Expresso Especial',
                    valor: 15.00,
                    pagamento: 'PIX',
                    categoria: 'Alimentação'
                },
                {
                    id: 'tx-2',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-02',
                    descricao: 'Aluguel Apartamento',
                    valor: 2500.00,
                    pagamento: 'PIX',
                    categoria: 'Moradia'
                },
                {
                    id: 'tx-3',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-03',
                    descricao: 'Conta de Energia Elétrica',
                    valor: 220.00,
                    pagamento: 'PIX',
                    categoria: 'Moradia'
                }
            ]
        });

        await page.click('#menuBtn'); await page.click('#headerMenuList button:has-text("Análise de Gastos")');
        await page.locator('#an_mes').selectOption('all');
        await page.locator('#anFiltrosAvancadosSection summary').click();

        // Filtra valores entre R$ 50 e R$ 500
        await page.locator('#an_valor_min').fill('50');
        await page.locator('#an_valor_max').fill('500');

        await expect(page.locator('#analiseTableBody')).toContainText('Conta de Energia Elétrica');
        await expect(page.locator('#analiseTableBody')).not.toContainText('Café Expresso Especial');
        await expect(page.locator('#analiseTableBody')).not.toContainText('Aluguel Apartamento');
        await expect(page.locator('#an-kpi-total')).toContainText('220,00');

        // Busca rápida por 'Energia'
        await page.locator('#an_search').fill('Energia');
        await expect(page.locator('#analiseTableBody')).toContainText('Conta de Energia Elétrica');

        // Limpar Filtros avançados
        await page.locator('#anFiltrosAvancadosSection button:has-text("Limpar Filtros")').click();
        await expect(page.locator('#an_valor_min')).toHaveValue('');
        await expect(page.locator('#an_valor_max')).toHaveValue('');
        await expect(page.locator('#an_search')).toHaveValue('');
        await expect(page.locator('#analiseTableBody')).toContainText('Café Expresso Especial');
        await expect(page.locator('#analiseTableBody')).toContainText('Aluguel Apartamento');
        await expect(page.locator('#analiseTableBody')).toContainText('Conta de Energia Elétrica');
        await expect(page.locator('#an-kpi-qtd')).toHaveText('3');
    });

    test('6. Aba Análise de Gastos: Intervalo de datas personalizado (Data Inicial e Final)', async ({ page }) => {
        await setupAuthenticatedApp(page, {
            transactions: [
                {
                    id: 'tx-jul',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-07-15',
                    descricao: 'Compra Antiga Julho',
                    valor: 150.00,
                    pagamento: 'PIX',
                    categoria: 'Lazer'
                },
                {
                    id: 'tx-ago-1',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-05',
                    descricao: 'Compra Início Agosto',
                    valor: 300.00,
                    pagamento: 'PIX',
                    categoria: 'Alimentação'
                },
                {
                    id: 'tx-ago-2',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-25',
                    descricao: 'Compra Fim Agosto',
                    valor: 450.00,
                    pagamento: 'PIX',
                    categoria: 'Transporte'
                }
            ]
        });

        await page.click('#menuBtn'); await page.click('#headerMenuList button:has-text("Análise de Gastos")');

        // Seleciona Intervalo Personalizado
        await page.locator('#an_mes').selectOption('custom');
        await expect(page.locator('#an_custom_date_container')).toBeVisible();

        // Define intervalo: 2026-08-01 a 2026-08-10
        await page.locator('#an_data_inicio').fill('2026-08-01');
        await page.locator('#an_data_fim').fill('2026-08-10');
        await page.locator('#an_data_fim').dispatchEvent('change');

        // Apenas 'Compra Início Agosto' deve aparecer
        await expect(page.locator('#analiseTableBody')).toContainText('Compra Início Agosto');
        await expect(page.locator('#analiseTableBody')).not.toContainText('Compra Antiga Julho');
        await expect(page.locator('#analiseTableBody')).not.toContainText('Compra Fim Agosto');
        await expect(page.locator('#an-kpi-total')).toContainText('300,00');
    });

    test('7. Aba Análise de Gastos: Painel de Médias Financeiras (Receitas, PIX, Cartão e Dinheiro)', async ({ page }) => {
        await setupAuthenticatedApp(page, {
            transactions: [
                {
                    id: 'tx-rec-1',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Receita',
                    data: '2026-08-01',
                    descricao: 'Salário Mensal',
                    valor: 6000.00,
                    pagamento: 'PIX',
                    categoria: 'Salário'
                },
                {
                    id: 'tx-rec-2',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Receita',
                    data: '2026-08-15',
                    descricao: 'Freelance Design',
                    valor: 2000.00,
                    pagamento: 'PIX',
                    categoria: 'Extra'
                },
                {
                    id: 'tx-pix-1',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-05',
                    descricao: 'Aluguel Apartamento',
                    valor: 2000.00,
                    pagamento: 'PIX',
                    categoria: 'Moradia'
                },
                {
                    id: 'tx-pix-2',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-10',
                    descricao: 'Feira Orgânica',
                    valor: 200.00,
                    pagamento: 'PIX',
                    categoria: 'Alimentação'
                },
                {
                    id: 'tx-card-1',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-08',
                    descricao: 'Supermercado Mensal',
                    valor: 800.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Nubank',
                    categoria: 'Alimentação'
                },
                {
                    id: 'tx-card-2',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-12',
                    descricao: 'Restaurante Jantar',
                    valor: 300.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Nubank',
                    categoria: 'Alimentação'
                },
                {
                    id: 'tx-din-1',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-18',
                    descricao: 'Padaria Café da Manhã',
                    valor: 50.00,
                    pagamento: 'Dinheiro',
                    categoria: 'Alimentação'
                }
            ]
        });

        await page.click('#menuBtn'); await page.click('#headerMenuList button:has-text("Análise de Gastos")');
        await page.locator('#an_mes').selectOption('all');
        await page.locator('#anFiltrosAvancadosSection summary').click();

        // 1 mês ativo: Médias Mensais (modo padrão)
        // Receitas totais: 6000 + 2000 = 8000
        // PIX total: 2000 + 200 = 2200
        // Cartão total: 800 + 300 = 1100
        // Dinheiro total: 50
        await expect(page.locator('#an-kpi-media-receita')).toContainText('8.000,00');
        await expect(page.locator('#an-kpi-media-pix')).toContainText('2.200,00');
        await expect(page.locator('#an-kpi-media-cartao')).toContainText('1.100,00');
        await expect(page.locator('#an-kpi-media-dinheiro')).toContainText('50,00');

        // Alterna para Médias por Operação (Lançamento)
        // Receitas: 8000 / 2 = 4000
        // PIX: 2200 / 2 = 1100
        // Cartão: 1100 / 2 = 550
        // Dinheiro: 50 / 1 = 50
        await page.locator('#an_modo_media').selectOption('operacao');
        await expect(page.locator('#an-kpi-media-receita')).toContainText('4.000,00');
        await expect(page.locator('#an-kpi-media-pix')).toContainText('1.100,00');
        await expect(page.locator('#an-kpi-media-cartao')).toContainText('550,00');
        await expect(page.locator('#an-kpi-media-dinheiro')).toContainText('50,00');
    });

    test('8. Aba Análise de Gastos: Médias por categoria e filtro interativo ao clicar no card', async ({ page }) => {
        await setupAuthenticatedApp(page, {
            transactions: [
                {
                    id: 'tx-moradia',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-01',
                    descricao: 'Aluguel Casa',
                    valor: 2400.00,
                    pagamento: 'PIX',
                    categoria: 'Moradia'
                },
                {
                    id: 'tx-alim-1',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-05',
                    descricao: 'Compras Supermercado',
                    valor: 600.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Nubank',
                    categoria: 'Alimentação'
                },
                {
                    id: 'tx-alim-2',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-08-15',
                    descricao: 'Almoço Restaurante',
                    valor: 200.00,
                    pagamento: 'PIX',
                    categoria: 'Alimentação'
                }
            ]
        });

        await page.click('#menuBtn'); await page.click('#headerMenuList button:has-text("Análise de Gastos")');
        await page.locator('#an_mes').selectOption('all');
        await page.locator('#anFiltrosAvancadosSection summary').click();

        // Cards de categoria aparecem com seus valores
        const catCards = page.locator('#an-category-averages-cards');
        await expect(catCards).toContainText('Moradia');
        await expect(catCards).toContainText('2.400,00');
        await expect(catCards).toContainText('Alimentação');
        await expect(catCards).toContainText('800,00');

        // Clica no card de 'Moradia' para filtrar apenas Moradia
        await catCards.locator('.kpi-card:has-text("Moradia")').click();
        await expect(page.locator('#an_categoria')).toHaveValue('Moradia');
        await expect(page.locator('#analiseTableBody')).toContainText('Aluguel Casa');
        await expect(page.locator('#analiseTableBody')).not.toContainText('Supermercado');
        await expect(page.locator('#an-kpi-total')).toContainText('2.400,00');
    });

    test('9. Aba Análise de Gastos: Comparativo de categoria com gasto do mês atual', async ({ page }) => {
        const today = new Date();
        const y = today.getFullYear();
        const m = String(today.getMonth() + 1).padStart(2, '0');
        const d = String(today.getDate()).padStart(2, '0');
        const todayStr = `${y}-${m}-${d}`;

        await setupAuthenticatedApp(page, {
            transactions: [
                {
                    id: 'tx-hist',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: '2026-01-10',
                    descricao: 'Compras Passadas',
                    valor: 500.00,
                    pagamento: 'PIX',
                    categoria: 'Mercado'
                },
                {
                    id: 'tx-now',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: todayStr,
                    descricao: 'Compras Mês Atual',
                    valor: 600.00,
                    pagamento: 'PIX',
                    categoria: 'Mercado'
                }
            ]
        });

        await page.click('#menuBtn'); await page.click('#headerMenuList button:has-text("Análise de Gastos")');
        await page.locator('#an_mes').selectOption('all');
        await page.locator('#anFiltrosAvancadosSection summary').click();

        const catCards = page.locator('#an-category-averages-cards');
        await expect(catCards).toContainText('Mercado');
        await expect(catCards).toContainText('Mês atual (até hoje):');
        await expect(catCards).toContainText('600,00');
    });

    test('10. Aba Análise de Gastos: Padrão Mês Atual, filtro rápido PIX/Cartão + filtro de cartão', async ({ page }) => {
        const now = new Date();
        const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 10);
        const prevYm = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

        await setupAuthenticatedApp(page, {
            cartoes: [
                { id: 'c1', nome: 'Nubank', limite: 5000, vencimento: 10 },
                { id: 'c2', nome: 'Itau', limite: 3000, vencimento: 15 }
            ],
            transactions: [
                {
                    id: 'tx-prev-1',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${prevYm}-05`,
                    descricao: 'Mercado Mês Passado',
                    valor: 400.00,
                    pagamento: 'PIX',
                    categoria: 'Alimentação',
                    custo: 'Variável'
                },
                {
                    id: 'tx-pix-now',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${ym}-04`,
                    descricao: 'Padaria do Bairro',
                    valor: 150.00,
                    pagamento: 'PIX',
                    categoria: 'Alimentação',
                    custo: 'Variável'
                },
                {
                    id: 'tx-card-nu',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${ym}-06`,
                    descricao: 'iFood Jantar',
                    valor: 250.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Nubank',
                    categoria: 'Alimentação',
                    custo: 'Variável'
                },
                {
                    id: 'tx-card-itau',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${ym}-08`,
                    descricao: 'Netflix Assinatura',
                    valor: 55.90,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Itau',
                    categoria: 'Assinaturas',
                    custo: 'Fixo'
                }
            ]
        });

        await page.click('#menuBtn');
        await page.click('#headerMenuList button:has-text("Análise de Gastos")');
        await expect(page.locator('#tab-analise')).toHaveClass(/active/);

        // Padrão deve ser Mês Atual e somar apenas o mês atual (150 + 250 + 55,90 = 455,90)
        await expect(page.locator('#an_mes')).toHaveValue('current_month');
        await expect(page.locator('#an-total-gasto')).toContainText('455,90');
        await expect(page.locator('#an-total-pix')).toContainText('150,00');
        await expect(page.locator('#an-total-cartao')).toContainText('305,90');
        await expect(page.locator('#anFiltrosAvancadosSection')).not.toHaveAttribute('open', '');

        // Filtra pelo segmento PIX
        await page.locator('#anPaySeg button[data-pay="PIX"]').click();
        await expect(page.locator('#an-total-gasto')).toContainText('150,00');
        await expect(page.locator('#an-total-variavel')).toContainText('150,00');

        // Filtra por Cartão de Crédito -> revela seletor #an_top_cartao
        await page.locator('#anPaySeg button[data-pay="Cartão de Crédito"]').click();
        await expect(page.locator('#an_top_cartao_wrap')).toBeVisible();
        await expect(page.locator('#an-total-gasto')).toContainText('305,90');

        // Seleciona cartão específico 'Itau'
        await page.locator('#an_top_cartao').selectOption('Itau');
        await expect(page.locator('#an-total-gasto')).toContainText('55,90');
        await expect(page.locator('#anCategoryBarsList')).toContainText('Assinaturas');
        await expect(page.locator('#anCategoryBarsList')).not.toContainText('Alimentação');
    });

    test('11. Aba Análise de Gastos: Drill-down de subcategorias ao clicar na categoria', async ({ page }) => {
        const now = new Date();
        const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

        await setupAuthenticatedApp(page, {
            transactions: [
                {
                    id: 'tx-sub-1',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${ym}-03`,
                    descricao: 'Supermercado Extra',
                    valor: 500.00,
                    pagamento: 'PIX',
                    categoria: 'Alimentação',
                    subcategoria: 'Supermercado'
                },
                {
                    id: 'tx-sub-2',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${ym}-07`,
                    descricao: 'iFood Almoço',
                    valor: 180.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Nubank',
                    categoria: 'Alimentação',
                    subcategoria: 'Delivery'
                },
                {
                    id: 'tx-sub-3',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${ym}-09`,
                    descricao: 'Uber Centro',
                    valor: 60.00,
                    pagamento: 'PIX',
                    categoria: 'Transporte',
                    subcategoria: 'App'
                }
            ]
        });

        await page.click('#menuBtn');
        await page.click('#headerMenuList button:has-text("Análise de Gastos")');

        // Clica na categoria Alimentação para abrir drill-down de subcategorias
        await page.locator('#anCategoryBarsList .an-cat-row:has-text("Alimentação")').click();
        await expect(page.locator('.an-subcats-drawer')).toBeVisible();
        await expect(page.locator('.an-subcats-drawer')).toContainText('Supermercado');
        await expect(page.locator('.an-subcats-drawer')).toContainText('Delivery');
        await expect(page.locator('#an-total-gasto')).toContainText('680,00');

        // Clica na subcategoria Delivery para focar apenas nela
        await page.locator('.an-subcats-drawer .an-subcat-item:has-text("Delivery")').click();
        await expect(page.locator('#an-total-gasto')).toContainText('180,00');
        await expect(page.locator('#anActiveFilterBadge')).toBeVisible();
        await expect(page.locator('#anActiveFilterBadge')).toContainText('Delivery');
    });

    test('12. Aba Análise de Gastos: Alternância Repetidos vs Maiores e banner de mês vazio', async ({ page }) => {
        const now = new Date();
        const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 10);
        const prevYm = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

        await setupAuthenticatedApp(page, {
            transactions: [
                {
                    id: 'tx-rep-1',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${prevYm}-02`,
                    descricao: '[Centro] Uber Corrida',
                    valor: 25.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Nubank',
                    categoria: 'Transporte'
                },
                {
                    id: 'tx-rep-2',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${prevYm}-05`,
                    descricao: 'Uber Corrida',
                    valor: 35.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'Nubank',
                    categoria: 'Transporte'
                },
                {
                    id: 'tx-big-prev',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${prevYm}-12`,
                    descricao: 'Aluguel Apartamento',
                    valor: 2200.00,
                    pagamento: 'PIX',
                    categoria: 'Moradia'
                }
            ]
        });

        await page.click('#menuBtn');
        await page.click('#headerMenuList button:has-text("Análise de Gastos")');

        // Como não há gastos no mês atual, exibe banner e permite ir direto para Mês Anterior
        await expect(page.locator('#anEmptyMonthBanner')).toBeVisible();
        await page.locator('#anEmptyMonthBanner button:has-text("Ver mês anterior")').click();
        await expect(page.locator('#anEmptyMonthBanner')).toBeHidden();
        await expect(page.locator('#an-total-gasto')).toContainText('2.260,00');

        // Modo Repetidos mostra Uber Corrida agrupado (2x = R$ 60,00)
        await expect(page.locator('#anRecurringList')).toContainText('Uber Corrida');
        await expect(page.locator('#anRecurringList')).toContainText('2x');
        await expect(page.locator('#anRecurringList')).toContainText('60,00');

        // Alterna para Maiores gastos
        await page.locator('#anRightModeSeg button[data-mode="top"]').click();
        await expect(page.locator('#anTopExpensesList')).toContainText('Aluguel Apartamento');
        await expect(page.locator('#anTopExpensesList')).toContainText('2.200,00');

        // Volta para Repetidos e clica em Uber Corrida para abrir detalhamento filtrado
        await page.locator('#anRightModeSeg button[data-mode="recurring"]').click();
        await page.locator('#anRecurringList .top-expense-item:has-text("Uber Corrida")').click();
        await expect(page.locator('#anFiltrosAvancadosSection')).toHaveAttribute('open', '');
        await expect(page.locator('#an_search')).toHaveValue('Uber Corrida');
        await expect(page.locator('#analiseTableBody')).toContainText('Uber Corrida');
    });

    test('13. Aba Análise de Gastos: Diagnóstico "Por que subiu", Faturas por Cartão clicáveis e colapso Top 7 categorias', async ({ page }) => {
        const now = new Date();
        const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 10);
        const prevYm = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

        // Cria 9 categorias no mês atual + base menor no mês passado para disparar diagnóstico + Top 7 collapse
        const cats = ['Cat A', 'Cat B', 'Cat C', 'Cat D', 'Cat E', 'Cat F', 'Cat G', 'Cat H', 'Cat I'];
        const txs = cats.map((cat, idx) => ({
            id: `tx-c-${idx}`,
            user_id: 'test-user-uuid-1234',
            tipo: 'Despesa',
            data: `${ym}-0${idx + 1}`,
            descricao: `Compra ${cat}`,
            valor: (9 - idx) * 100,
            pagamento: idx < 2 ? 'Cartão de Crédito' : 'PIX',
            cartao: idx === 0 ? 'Nubank' : (idx === 1 ? 'Banco do Brasil' : undefined),
            categoria: cat
        }));
        txs.push({
            id: 'tx-prev-base',
            user_id: 'test-user-uuid-1234',
            tipo: 'Despesa',
            data: `${prevYm}-05`,
            descricao: 'Base Mês Passado',
            valor: 200,
            pagamento: 'PIX',
            categoria: 'Cat I'
        });

        await setupAuthenticatedApp(page, { transactions: txs });
        await page.click('#menuBtn');
        await page.click('#headerMenuList button:has-text("Análise de Gastos")');

        // Diagnóstico mostra por que subiu e faturas por cartão clicáveis
        await expect(page.locator('#anDiagnosticBox')).toBeVisible();
        await expect(page.locator('#anDiagnosticMain')).toContainText('Por que subiu');
        await expect(page.locator('#anDiagnosticMain')).toContainText('Cat A');
        await expect(page.locator('#anCardsBreakdown')).toContainText('Nubank');
        await expect(page.locator('#anCardsBreakdown')).toContainText('Banco do Brasil');

        // Top 7 categorias colapsadas com botão "Ver todas as 9 categorias"
        await expect(page.locator('#anCategoryBarsList .an-cat-row')).toHaveCount(7);
        await page.locator('#anCategoryBarsList .an-show-more-btn').click();
        await expect(page.locator('#anCategoryBarsList .an-cat-row')).toHaveCount(9);

        // Clica no pill de fatura 'Nubank' no diagnóstico -> filtra Cartão = Nubank
        await page.locator('#anCardsBreakdown .an-card-pill:has-text("Nubank")').click();
        await expect(page.locator('#an-total-gasto')).toContainText('900,00');
        await expect(page.locator('#an_top_cartao')).toHaveValue('Nubank');
    });

    test('14. Aba Análise de Gastos: Paridade exata com Faturas (Mês da fatura) e alternância para Data da compra', async ({ page }) => {
        const now = new Date();
        const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const prev1 = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const prev1Ym = `${prev1.getFullYear()}-${String(prev1.getMonth() + 1).padStart(2, '0')}`;
        const prev2 = new Date(now.getFullYear(), now.getMonth() - 2, 1);
        const prev2Ym = `${prev2.getFullYear()}-${String(prev2.getMonth() + 1).padStart(2, '0')}`;

        await setupAuthenticatedApp(page, {
            transactions: [
                {
                    id: 'tx-prox-fat',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${prev1Ym}-27`,
                    descricao: 'Presente Fim de Mês',
                    valor: 200.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'ML CRÉDITO',
                    fatura_destino: 'PROXIMA',
                    categoria: 'Presentes'
                },
                {
                    id: 'tx-parc-3x',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${prev2Ym}-10`,
                    descricao: 'Fone Bluetooth',
                    valor: 90.00,
                    pagamento: 'Cartão de Crédito',
                    cartao: 'NUBANK',
                    parcela: '1/3',
                    categoria: 'Eletrônicos'
                },
                {
                    id: 'tx-pix-parc',
                    user_id: 'test-user-uuid-1234',
                    tipo: 'Despesa',
                    data: `${ym}-05`,
                    descricao: 'Parcela PIX Loja',
                    valor: 15.00,
                    pagamento: 'PIX',
                    cartao: 'PIX PARCELADO',
                    categoria: 'Outros'
                }
            ]
        });

        // 1. Confirma o valor total da Fatura do Mês Atual em Faturas & Parcelas (200 + 90 + 15 = 305,00)
        await page.goto('#/faturas');
        await expect(page.locator('#kpi-fatura-atual')).toContainText('305,00');

        // 2. Na Análise de Gastos (padrão Mês da fatura + filtro Cartão), o valor bate centavo por centavo!
        await page.click('#menuBtn');
        await page.click('#headerMenuList button:has-text("Análise de Gastos")');
        await expect(page.locator('#anDateBasisSeg button[data-basis="competence"]')).toHaveClass(/on/);

        await page.locator('#anPaySeg button[data-pay="Cartão de Crédito"]').click();
        await expect(page.locator('#an-total-gasto')).toContainText('305,00');
        await expect(page.locator('#anCardsBreakdown')).toContainText('ML CRÉDITO');
        await expect(page.locator('#anCardsBreakdown')).toContainText('NUBANK');
        await expect(page.locator('#anCardsBreakdown')).toContainText('PIX PARCELADO');

        // 3. Alternando para 'Data da compra', considera apenas o que foi passado neste mês (15,00)
        await page.locator('#anDateBasisSeg button[data-basis="purchase"]').click();
        await expect(page.locator('#anDateBasisSeg button[data-basis="purchase"]')).toHaveClass(/on/);
        await expect(page.locator('#an-total-gasto')).toContainText('15,00');
    });

});
