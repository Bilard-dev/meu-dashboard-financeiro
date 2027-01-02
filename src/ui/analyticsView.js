// Aba Análise Objetiva de Gastos: PIX vs Cartão, Repetidos, Drill-down e Evolução 6M
let analiseRightMode = 'recurring'; // 'recurring' | 'top'
let analiseShowAllCategories = false;
let analiseDateBasis = 'competence'; // 'competence' (Mês da fatura) | 'purchase' (Data da compra)

function initAnaliseTab() {
    const selMes = document.getElementById('an_mes');
    if (selMes) {
        const hadInitialized = selMes.dataset.initialized === '1';
        const currentMes = hadInitialized ? (selMes.value || 'current_month') : 'current_month';
        selMes.innerHTML = `
            <option value="current_month">Mês Atual</option>
            <option value="last_month">Mês Anterior</option>
            <option value="last_3_months">Últimos 3 Meses</option>
            <option value="last_6_months">Últimos 6 Meses</option>
            <option value="current_year">Ano Atual</option>
            <option value="all">Todo o Histórico (Todos os Meses)</option>
            <option value="custom">📅 Intervalo Personalizado (De / Até)...</option>
        `;
        const activeMonths = [...new Set(globalData.map(d => `${d.year}-${d.month}`))].sort((a, b) => {
            const [y1, m1] = a.split('-').map(Number);
            const [y2, m2] = b.split('-').map(Number);
            return (y2 * 12 + m2) - (y1 * 12 + m1);
        });
        activeMonths.forEach(ym => {
            const [y, m] = ym.split('-');
            const opt = document.createElement('option');
            opt.value = ym;
            opt.textContent = `Mês: ${monthNamesBR[parseInt(m, 10)]} ${y}`;
            selMes.appendChild(opt);
        });
        selMes.value = currentMes;
        selMes.dataset.initialized = '1';
    }

    const selCat = document.getElementById('an_categoria');
    if (selCat) {
        const currentCat = selCat.value || 'all';
        selCat.innerHTML = '<option value="all">Todas as Categorias</option>';
        const allCatNames = [...new Set([
            ...globalCategorias.map(c => c.nome),
            ...globalData.map(d => d.category)
        ])].filter(Boolean).sort();
        allCatNames.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c;
            opt.textContent = c;
            selCat.appendChild(opt);
        });
        if (currentCat && (currentCat === 'all' || allCatNames.includes(currentCat))) {
            selCat.value = currentCat;
        }
    }

    updateAnaliseSubcategories();

    const selTag = document.getElementById('an_tag');
    if (selTag) {
        const currentTag = selTag.value || 'all';
        selTag.innerHTML = '<option value="all">Todas as TAGs</option>';
        const allTagNames = [...new Set([
            ...globalTags.map(t => t.nome),
            ...globalData.flatMap(d => d.tags || [])
        ])].filter(Boolean).sort();
        allTagNames.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t;
            opt.textContent = t;
            selTag.appendChild(opt);
        });
        if (currentTag && (currentTag === 'all' || allTagNames.includes(currentTag))) {
            selTag.value = currentTag;
        }
    }

    const selPay = document.getElementById('an_pagamento');
    if (selPay) {
        const currentPay = selPay.value || 'all';
        selPay.innerHTML = `
            <option value="all">Todos os Meios (PIX, Cartão, Dinheiro...)</option>
            <option value="__OUTROS__">Dinheiro / Boleto / Outros</option>
        `;
        const allPayNames = [...new Set(globalData.map(d => d.pagamento))].filter(Boolean).sort();
        allPayNames.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p;
            opt.textContent = p;
            selPay.appendChild(opt);
        });
        if (currentPay && (currentPay === 'all' || currentPay === '__OUTROS__' || allPayNames.includes(currentPay))) {
            selPay.value = currentPay;
        }
    }

    const allCardNames = [...new Set([
        ...globalCartoes.map(c => c.nome),
        ...globalData.map(d => d.cartao)
    ])].filter(Boolean).sort();

    ['an_cartao', 'an_top_cartao'].forEach(selId => {
        const selCard = document.getElementById(selId);
        if (!selCard) return;
        const currentCard = selCard.value || 'all';
        selCard.innerHTML = '<option value="all">Todos os Cartões</option>';
        allCardNames.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c;
            opt.textContent = c;
            selCard.appendChild(opt);
        });
        if (currentCard && (currentCard === 'all' || allCardNames.includes(currentCard))) {
            selCard.value = currentCard;
        }
    });

    syncAnalisePayControls();
    runAnaliseGastos();
}

function syncAnalisePayControls() {
    const payVal = document.getElementById('an_pagamento')?.value || 'all';
    const cardVal = document.getElementById('an_cartao')?.value || 'all';

    document.querySelectorAll('#anPaySeg button').forEach(btn => {
        btn.classList.toggle('on', btn.dataset.pay === payVal);
    });

    const topCardWrap = document.getElementById('an_top_cartao_wrap');
    const topCardSel = document.getElementById('an_top_cartao');
    if (topCardWrap) {
        topCardWrap.style.display = payVal === 'Cartão de Crédito' ? 'block' : 'none';
    }
    if (topCardSel) {
        topCardSel.value = cardVal;
    }

    document.querySelectorAll('#anDateBasisSeg button').forEach(btn => {
        btn.classList.toggle('on', btn.dataset.basis === analiseDateBasis);
    });
}

function setAnaliseDateBasis(basis) {
    analiseDateBasis = basis === 'purchase' ? 'purchase' : 'competence';
    syncAnalisePayControls();
    runAnaliseGastos();
}

function setAnalisePayFilter(payVal) {
    const selPay = document.getElementById('an_pagamento');
    const selCard = document.getElementById('an_cartao');
    if (selPay) selPay.value = payVal;
    if (payVal !== 'Cartão de Crédito' && selCard) {
        selCard.value = 'all';
    }
    syncAnalisePayControls();
    runAnaliseGastos();
}

function setAnaliseTopCardFilter(cardVal) {
    const selCard = document.getElementById('an_cartao');
    if (selCard) selCard.value = cardVal;
    runAnaliseGastos();
}

function onAnalisePaySelectChange() {
    const payVal = document.getElementById('an_pagamento')?.value || 'all';
    const selCard = document.getElementById('an_cartao');
    if (payVal !== 'Cartão de Crédito' && payVal !== 'all' && selCard) {
        selCard.value = 'all';
    }
    syncAnalisePayControls();
    runAnaliseGastos();
}

function onAnaliseCardSelectChange() {
    syncAnalisePayControls();
    runAnaliseGastos();
}

function quickSwitchAnalisePeriod(periodVal) {
    const selMes = document.getElementById('an_mes');
    if (selMes) {
        selMes.value = periodVal;
        onAnalisePeriodChange();
    }
}

function onAnalisePeriodChange() {
    const periodVal = document.getElementById('an_mes')?.value || 'current_month';
    const customContainer = document.getElementById('an_custom_date_container');
    if (customContainer) {
        if (periodVal === 'custom') {
            customContainer.style.display = 'flex';
            const advDetails = document.getElementById('anFiltrosAvancadosSection');
            if (advDetails) advDetails.open = true;
            const inicioEl = document.getElementById('an_data_inicio');
            const fimEl = document.getElementById('an_data_fim');
            if (inicioEl && !inicioEl.value) {
                const now = new Date();
                inicioEl.value = formatLocalDateInput(new Date(now.getFullYear(), now.getMonth(), 1));
            }
            if (fimEl && !fimEl.value) {
                fimEl.value = formatLocalDateInput(new Date());
            }
        } else {
            customContainer.style.display = 'none';
        }
    }
    runAnaliseGastos();
}

function onAnaliseCategoryChange() {
    updateAnaliseSubcategories();
    runAnaliseGastos();
}

function filterAnaliseCategory(catName) {
    const catSelect = document.getElementById('an_categoria');
    if (!catSelect) return;
    catSelect.value = (catSelect.value === catName) ? 'all' : catName;
    onAnaliseCategoryChange();
}

function filterAnaliseSubcategory(catName, subName) {
    const catSelect = document.getElementById('an_categoria');
    const subSelect = document.getElementById('an_subcategoria');
    if (!catSelect || !subSelect) return;
    if (catSelect.value !== catName) {
        catSelect.value = catName;
        updateAnaliseSubcategories();
    }
    subSelect.value = (subSelect.value === subName) ? 'all' : subName;
    runAnaliseGastos();
}

function clearAnaliseFocusFilters() {
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    setVal('an_categoria', 'all');
    setVal('an_subcategoria', 'all');
    setVal('an_search', '');
    updateAnaliseSubcategories();
    runAnaliseGastos();
}

function setAnaliseRightMode(mode) {
    analiseRightMode = mode === 'top' ? 'top' : 'recurring';
    document.querySelectorAll('#anRightModeSeg button').forEach(btn => {
        btn.classList.toggle('on', btn.dataset.mode === analiseRightMode);
    });
    const titleEl = document.getElementById('anRightCardTitle');
    const subEl = document.getElementById('anRightCardSub');
    const recEl = document.getElementById('anRecurringList');
    const topEl = document.getElementById('anTopExpensesList');

    if (analiseRightMode === 'recurring') {
        if (titleEl) titleEl.textContent = '🔄 Onde mais se repete';
        if (subEl) subEl.textContent = 'Gastos frequentes no PIX/Cartão — clique para detalhar';
        if (recEl) recEl.style.display = 'flex';
        if (topEl) topEl.style.display = 'none';
    } else {
        if (titleEl) titleEl.textContent = '🎯 Top 5 Maiores Gastos';
        if (subEl) subEl.textContent = 'Lançamentos individuais de maior valor no filtro';
        if (recEl) recEl.style.display = 'none';
        if (topEl) topEl.style.display = 'flex';
    }
}

function inspectAnaliseExpenseText(descText) {
    const searchEl = document.getElementById('an_search');
    const advEl = document.getElementById('anFiltrosAvancadosSection');
    if (searchEl) searchEl.value = descText || '';
    if (advEl) advEl.open = true;
    runAnaliseGastos();
    if (advEl) advEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function toggleAnaliseShowAllCategories() {
    analiseShowAllCategories = !analiseShowAllCategories;
    runAnaliseGastos();
}

function focusAnaliseCardFromDiagnostic(cardName) {
    const selPay = document.getElementById('an_pagamento');
    const selCard = document.getElementById('an_cartao');
    if (!selPay || !selCard) return;

    const alreadySame = selPay.value === 'Cartão de Crédito' && selCard.value === cardName;
    if (alreadySame) {
        selCard.value = 'all';
    } else {
        selPay.value = 'Cartão de Crédito';
        selCard.value = cardName;
    }
    syncAnalisePayControls();
    runAnaliseGastos();
}

function updateAnaliseSubcategories() {
    const catVal = document.getElementById('an_categoria')?.value || 'all';
    const selSub = document.getElementById('an_subcategoria');
    if (!selSub) return;

    const currentSub = selSub.value || 'all';
    selSub.innerHTML = '<option value="all">Todas as Subcategorias</option>';

    let subNames = [];
    if (catVal === 'all') {
        subNames = [...new Set([
            ...globalSubcategorias.map(s => s.nome),
            ...globalData.map(d => d.subCat)
        ])].filter(Boolean).sort();
    } else {
        const parentCat = globalCategorias.find(c => normalizeCatalogName(c.nome) === normalizeCatalogName(catVal));
        const catalogSubs = parentCat ? globalSubcategorias.filter(s => s.categoria_id === parentCat.id).map(s => s.nome) : [];
        const dataSubs = globalData.filter(d => normalizeCatalogName(d.category) === normalizeCatalogName(catVal)).map(d => d.subCat);
        subNames = [...new Set([...catalogSubs, ...dataSubs])].filter(Boolean).sort();
    }

    subNames.forEach(s => {
        const opt = document.createElement('option');
        opt.value = s;
        opt.textContent = s;
        selSub.appendChild(opt);
    });

    selSub.value = (currentSub && (currentSub === 'all' || subNames.includes(currentSub))) ? currentSub : 'all';
}

function resetAnaliseAdvancedFilters() {
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    setVal('an_tipo', 'DESPESA');
    setVal('an_categoria', 'all');
    setVal('an_tag', 'all');
    setVal('an_pagamento', 'all');
    setVal('an_cartao', 'all');
    setVal('an_valor_min', '');
    setVal('an_valor_max', '');
    setVal('an_search', '');
    setVal('an_modo_media', 'mes');

    updateAnaliseSubcategories();
    syncAnalisePayControls();
    runAnaliseGastos();
}

function resetAnaliseFilters() {
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    analiseDateBasis = 'competence';
    setVal('an_mes', 'current_month');
    setVal('an_data_inicio', '');
    setVal('an_data_fim', '');

    const customContainer = document.getElementById('an_custom_date_container');
    if (customContainer) customContainer.style.display = 'none';

    resetAnaliseAdvancedFilters();
}

function matchesAnalisePayFilter(d, payVal, cardVal) {
    if (!d) return false;
    if (payVal && payVal !== 'all') {
        const isCard = typeof window.isCardPaymentExpense === 'function'
            ? window.isCardPaymentExpense(d)
            : Boolean(d.cartao || d.pagamento === 'Cartão de Crédito' || (d.pagamento && String(d.pagamento).includes('Cartão')));
        const isPix = !isCard && normalizeCatalogName(d.pagamento) === 'pix';

        if (payVal === '__OUTROS__') {
            if (isPix || isCard) return false;
        } else if (payVal === 'Cartão de Crédito') {
            if (!isCard) return false;
        } else if (payVal === 'PIX') {
            if (!isPix) return false;
        } else if (d.pagamento !== payVal) {
            return false;
        }
    }
    if (cardVal && cardVal !== 'all' && d.cartao !== cardVal) {
        return false;
    }
    return true;
}

function matchesAnaliseDimensionFilters(d, { catVal = 'all', subVal = 'all', tagVal = 'all', payVal = 'all', cardVal = 'all' } = {}) {
    if (!matchesAnalisePayFilter(d, payVal, cardVal)) return false;
    if (catVal !== 'all' && normalizeCatalogName(d.category) !== normalizeCatalogName(catVal)) return false;
    if (subVal !== 'all' && normalizeCatalogName(d.subCat) !== normalizeCatalogName(subVal)) return false;
    if (tagVal !== 'all' && !(d.tags || []).some(t => normalizeCatalogName(t) === normalizeCatalogName(tagVal))) return false;
    return true;
}

function renderAnaliseTrendChart(transactions, now, filters) {
    const canvas = document.getElementById('anTrendChart');
    if (!canvas || typeof Chart === 'undefined' || typeof window.buildMonthlyPaymentTrend !== 'function') return null;

    const trend = window.buildMonthlyPaymentTrend(transactions, 6, now, filters, {
        basis: analiseDateBasis,
        settlements: typeof globalCreditSettlements !== 'undefined' ? globalCreditSettlements : []
    });
    const avgBadge = document.getElementById('anTrendAvgBadge');
    const subEl = document.getElementById('anTrendSubtitle');
    if (avgBadge) avgBadge.textContent = `Média 6M: ${fmt(trend.avgTotal)}/mês`;

    const isCardBreakdownMode = filters.payVal === 'Cartão de Crédito' && filters.cardVal === 'all' && Array.isArray(trend.cardNames) && trend.cardNames.length > 0;

    if (subEl) {
        const activeParts = [];
        if (filters.payVal === 'PIX') activeParts.push('somente PIX');
        else if (filters.payVal === 'Cartão de Crédito') activeParts.push(filters.cardVal !== 'all' ? filters.cardVal : 'faturas por Cartão');
        else if (filters.payVal === '__OUTROS__') activeParts.push('Outros meios');
        if (filters.catVal !== 'all') activeParts.push(filters.catVal);
        subEl.textContent = activeParts.length > 0
            ? `Últimos 6 meses (${activeParts.join(' • ')}) — clique em uma barra para abrir o mês.`
            : 'Clique em qualquer barra de mês para abrir e investigar por que os gastos subiram.';
    }

    if (charts.analiseTrend) {
        charts.analiseTrend.destroy();
        charts.analiseTrend = null;
    }

    const isLight = document.body.classList.contains('light-theme');
    const tickColor = isLight ? '#475569' : '#94a3b8';
    const gridColor = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.12)';
    const avgLine = trend.months.map(() => trend.avgTotal);
    const cardColors = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#06b6d4'];

    const datasets = isCardBreakdownMode
        ? trend.cardNames.map((cName, idx) => ({
            label: cName,
            data: trend.months.map(m => (m.cards && m.cards[cName]) || 0),
            backgroundColor: cardColors[idx % cardColors.length],
            borderRadius: 4,
            stack: 'gastos'
        }))
        : [
            {
                label: 'PIX',
                data: trend.months.map(m => m.pix),
                backgroundColor: '#8b5cf6',
                borderRadius: 4,
                stack: 'gastos'
            },
            {
                label: 'Cartão',
                data: trend.months.map(m => m.cartao),
                backgroundColor: '#3b82f6',
                borderRadius: 4,
                stack: 'gastos'
            },
            {
                label: 'Outros',
                data: trend.months.map(m => m.outros),
                backgroundColor: '#f59e0b',
                borderRadius: 4,
                stack: 'gastos'
            }
        ];

    datasets.push({
        type: 'line',
        label: 'Média 6M',
        data: avgLine,
        borderColor: isLight ? '#64748b' : '#cbd5e1',
        borderWidth: 1.5,
        borderDash: [5, 5],
        pointRadius: 0,
        fill: false
    });

    const ctx = canvas.getContext('2d');
    canvas.style.cursor = 'pointer';
    charts.analiseTrend = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: trend.months.map(m => m.label),
            datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            onClick: (_evt, activeEls) => {
                if (!activeEls || activeEls.length === 0) return;
                const barEl = activeEls.find(el => trend.months[el.index]) || activeEls[0];
                const chosen = trend.months[barEl.index];
                if (!chosen) return;
                const selMes = document.getElementById('an_mes');
                if (!selMes) return;
                if (![...selMes.options].some(o => o.value === chosen.ym)) {
                    const [yStr, mStr] = chosen.ym.split('-');
                    const opt = document.createElement('option');
                    opt.value = chosen.ym;
                    opt.textContent = `Mês: ${monthNamesBR[parseInt(mStr, 10)]} ${yStr}`;
                    selMes.appendChild(opt);
                }
                selMes.value = chosen.ym;
                onAnalisePeriodChange();
            },
            plugins: {
                legend: {
                    position: 'top',
                    labels: { color: tickColor, boxWidth: 10, font: { size: 11 } }
                },
                tooltip: {
                    callbacks: {
                        label: (ctxItem) => ` ${ctxItem.dataset.label}: ${fmt(ctxItem.raw || 0)}`
                    }
                }
            },
            scales: {
                x: {
                    stacked: true,
                    ticks: { color: tickColor, font: { size: 11 } },
                    grid: { display: false }
                },
                y: {
                    stacked: true,
                    beginAtZero: true,
                    ticks: {
                        color: tickColor,
                        font: { size: 11 },
                        callback: (v) => fmt(v).replace(',00', '')
                    },
                    grid: { color: gridColor }
                }
            }
        }
    });

    return trend;
}

function runAnaliseGastos() {
    const periodVal = document.getElementById('an_mes')?.value || 'current_month';
    const dataInicioVal = document.getElementById('an_data_inicio')?.value;
    const dataFimVal = document.getElementById('an_data_fim')?.value;
    const modoMedia = document.getElementById('an_modo_media')?.value || 'mes';

    const tipoVal = document.getElementById('an_tipo')?.value || 'DESPESA';
    const catVal = document.getElementById('an_categoria')?.value || 'all';
    const subVal = document.getElementById('an_subcategoria')?.value || 'all';
    const tagVal = document.getElementById('an_tag')?.value || 'all';
    const payVal = document.getElementById('an_pagamento')?.value || 'all';
    const cardVal = document.getElementById('an_cartao')?.value || 'all';
    const minVal = parseFloat(document.getElementById('an_valor_min')?.value);
    const maxVal = parseFloat(document.getElementById('an_valor_max')?.value);
    const searchTerm = (document.getElementById('an_search')?.value || '').trim().toLowerCase();

    syncAnalisePayControls();

    // 1. Filtra por PERÍODO (respeitando Mês da Fatura vs Data da Compra)
    let baseFiltered = globalData;
    const now = new Date();
    const currYear = now.getFullYear();
    const currMonth = now.getMonth();

    let periodoDescTexto = 'Todo o Histórico';
    let targetY = currYear;
    let targetM = currMonth;
    let isSingleMonthPeriod = false;
    const competenceYms = [];

    if (periodVal === 'current_month') {
        baseFiltered = baseFiltered.filter(d => d.year === currYear && d.month === currMonth);
        periodoDescTexto = `${monthNamesBR[currMonth]} ${currYear}`;
        isSingleMonthPeriod = true;
        competenceYms.push(`${currYear}-${currMonth}`);
    } else if (periodVal === 'last_month') {
        const lastMDate = new Date(currYear, currMonth - 1, 1);
        targetY = lastMDate.getFullYear();
        targetM = lastMDate.getMonth();
        baseFiltered = baseFiltered.filter(d => d.year === targetY && d.month === targetM);
        periodoDescTexto = `${monthNamesBR[targetM]} ${targetY}`;
        isSingleMonthPeriod = true;
        competenceYms.push(`${targetY}-${targetM}`);
    } else if (periodVal === 'last_3_months') {
        const minDate = new Date(currYear, currMonth - 2, 1);
        baseFiltered = baseFiltered.filter(d => d.date >= minDate && d.date <= new Date(currYear, currMonth + 1, 0, 23, 59, 59));
        periodoDescTexto = 'Últimos 3 Meses';
        for (let i = 2; i >= 0; i--) {
            const mDate = new Date(currYear, currMonth - i, 1);
            competenceYms.push(`${mDate.getFullYear()}-${mDate.getMonth()}`);
        }
    } else if (periodVal === 'last_6_months') {
        const minDate = new Date(currYear, currMonth - 5, 1);
        baseFiltered = baseFiltered.filter(d => d.date >= minDate && d.date <= new Date(currYear, currMonth + 1, 0, 23, 59, 59));
        periodoDescTexto = 'Últimos 6 Meses';
        for (let i = 5; i >= 0; i--) {
            const mDate = new Date(currYear, currMonth - i, 1);
            competenceYms.push(`${mDate.getFullYear()}-${mDate.getMonth()}`);
        }
    } else if (periodVal === 'current_year') {
        baseFiltered = baseFiltered.filter(d => d.year === currYear);
        periodoDescTexto = `Ano de ${currYear}`;
        for (let m = 0; m < 12; m++) {
            competenceYms.push(`${currYear}-${m}`);
        }
    } else if (periodVal === 'custom') {
        if (dataInicioVal) baseFiltered = baseFiltered.filter(d => d.rawDate >= dataInicioVal);
        if (dataFimVal) baseFiltered = baseFiltered.filter(d => d.rawDate <= dataFimVal);
        if (dataInicioVal && dataFimVal) {
            const [y1, m1, d1] = dataInicioVal.split('-');
            const [y2, m2, d2] = dataFimVal.split('-');
            periodoDescTexto = `${d1}/${m1}/${y1} a ${d2}/${m2}/${y2}`;
        } else if (dataInicioVal) {
            const [y1, m1, d1] = dataInicioVal.split('-');
            periodoDescTexto = `A partir de ${d1}/${m1}/${y1}`;
        } else if (dataFimVal) {
            const [y2, m2, d2] = dataFimVal.split('-');
            periodoDescTexto = `Até ${d2}/${m2}/${y2}`;
        } else {
            periodoDescTexto = 'Personalizado';
        }
    } else if (periodVal !== 'all' && periodVal.includes('-')) {
        const [pY, pM] = periodVal.split('-').map(Number);
        targetY = pY;
        targetM = pM;
        baseFiltered = baseFiltered.filter(d => d.year === pY && d.month === pM);
        periodoDescTexto = `${monthNamesBR[pM]} ${pY}`;
        isSingleMonthPeriod = true;
        competenceYms.push(`${pY}-${pM}`);
    }

    const useCompetenceForExpenses = analiseDateBasis === 'competence' && periodVal !== 'custom';
    const setts = typeof globalCreditSettlements !== 'undefined' ? globalCreditSettlements : [];

    // Receitas e Investimentos sempre seguem a data civil do período;
    // Despesas seguem Mês da Fatura (Competência) ou Data da Compra conforme toggle.
    let despesasPeriodo = baseFiltered.filter(d => d.type === 'DESPESA');
    if (useCompetenceForExpenses && typeof window.getRealizedCompetenceExpenses === 'function') {
        if (periodVal === 'all') {
            despesasPeriodo = window.getRealizedCompetenceExpenses('all', globalData, setts);
        } else {
            despesasPeriodo = competenceYms.flatMap(ymKey =>
                window.getRealizedCompetenceExpenses(ymKey, globalData, setts)
            );
        }
    }

    const baseFilteredWithBasis = [
        ...baseFiltered.filter(d => d.type !== 'DESPESA'),
        ...despesasPeriodo
    ];

    const kpiPeriodoEl = document.getElementById('an-kpi-periodo');
    if (kpiPeriodoEl) kpiPeriodoEl.innerText = periodoDescTexto;

    const periodDivisors = calculatePeriodDivisors(periodVal, {
        dataInicioVal,
        dataFimVal,
        now,
        transactions: baseFilteredWithBasis
    });
    const numMesesPeriodo = periodDivisors.numMeses;
    const numDiasPeriodo = periodDivisors.numDias;

    // Conjuntos base de análise
    const receitasPeriodo = baseFiltered.filter(d => d.type === 'RECEITA');

    // Despesas filtradas por PIX/Cartão + Tag (para Donut/Categorias continuarem clicáveis)
    const despesasByPay = despesasPeriodo.filter(d =>
        matchesAnaliseDimensionFilters(d, { catVal: 'all', subVal: 'all', tagVal, payVal, cardVal })
    );
    // Despesas filtradas pelo foco completo (Período + Meio + Cartão + Categoria + Subcategoria + Tag)
    const despesasFocus = despesasPeriodo.filter(d =>
        matchesAnaliseDimensionFilters(d, { catVal, subVal, tagVal, payVal, cardVal })
    );
    // Despesas apenas filtradas por categoria/tag (para o card Comparativo PIX vs Cartão manter visibilidade dos dois lados)
    const despesasForSplitCard = despesasPeriodo.filter(d =>
        matchesAnaliseDimensionFilters(d, { catVal, subVal, tagVal, payVal: 'all', cardVal: 'all' })
    );

    const totalDespesasFocus = despesasFocus.reduce((a, b) => a + b.value, 0);
    const totalDespesasPay = despesasByPay.reduce((a, b) => a + b.value, 0);

    // Chip de filtro ativo no topo (Categoria / Subcategoria / Busca)
    const activeChipEl = document.getElementById('anActiveFilterBadge');
    const activeChipText = document.getElementById('anActiveFilterText');
    const focusParts = [];
    if (catVal !== 'all') focusParts.push(subVal !== 'all' ? `${catVal} › ${subVal}` : catVal);
    else if (subVal !== 'all') focusParts.push(subVal);
    if (searchTerm) focusParts.push(`"${searchTerm}"`);
    if (activeChipEl && activeChipText) {
        if (focusParts.length > 0) {
            activeChipText.textContent = focusParts.join(' • ');
            activeChipEl.style.display = 'inline-flex';
        } else {
            activeChipEl.style.display = 'none';
        }
    }

    // Banner amigo se Mês Atual estiver vazio mas houver histórico em outros meses
    const emptyBanner = document.getElementById('anEmptyMonthBanner');
    if (emptyBanner) {
        const hasAnyExpenses = globalData.some(d => d.type === 'DESPESA');
        emptyBanner.style.display = (periodVal === 'current_month' && despesasPeriodo.length === 0 && hasAnyExpenses) ? 'flex' : 'none';
    }

    // KPI 1: Gasto no Período + Comparativo justo (mês único vs mês anterior com mesmos filtros!)
    const totalTitleEl = document.getElementById('an-total-gasto-title');
    if (totalTitleEl) {
        let paySuffix = '';
        if (payVal === 'PIX') paySuffix = ' (PIX)';
        else if (payVal === 'Cartão de Crédito') paySuffix = cardVal !== 'all' ? ` (${cardVal})` : ' (Cartão)';
        else if (payVal === '__OUTROS__') paySuffix = ' (Outros)';
        totalTitleEl.textContent = `Gasto em ${periodoDescTexto}${paySuffix}`;
    }

    const totalGastoEl = document.getElementById('an-total-gasto');
    if (totalGastoEl) totalGastoEl.innerText = fmt(totalDespesasFocus);

    const compBadge = document.getElementById('an-comparativo-badge');
    let prevExpensesForDiag = [];
    let compPrevM = 0;
    if (isSingleMonthPeriod) {
        compPrevM = targetM === 0 ? 11 : targetM - 1;
        const compPrevY = targetM === 0 ? targetY - 1 : targetY;
        const prevSource = (useCompetenceForExpenses && typeof window.getRealizedCompetenceExpenses === 'function')
            ? window.getRealizedCompetenceExpenses(`${compPrevY}-${compPrevM}`, globalData, setts)
            : globalData.filter(d => d.type === 'DESPESA' && d.year === compPrevY && d.month === compPrevM);
        prevExpensesForDiag = prevSource.filter(d =>
            matchesAnaliseDimensionFilters(d, { catVal, subVal, tagVal, payVal, cardVal })
        );
    }

    if (compBadge) {
        if (isSingleMonthPeriod) {
            const totalPrevExpenses = prevExpensesForDiag.reduce((a, b) => a + b.value, 0);

            if (totalPrevExpenses > 0) {
                const diffPct = ((totalDespesasFocus - totalPrevExpenses) / totalPrevExpenses) * 100;
                if (diffPct > 1) {
                    compBadge.className = 'tag-status tag-danger';
                    compBadge.innerHTML = '<span>↑</span> +' + diffPct.toFixed(1) + '% vs ' + monthNamesBR[compPrevM];
                } else if (diffPct < -1) {
                    compBadge.className = 'tag-status tag-done';
                    compBadge.innerHTML = '<span>↓</span> ' + Math.abs(diffPct).toFixed(1) + '% menor que ' + monthNamesBR[compPrevM];
                } else {
                    compBadge.className = 'tag-status';
                    compBadge.innerHTML = '<span>≈</span> No mesmo nível de ' + monthNamesBR[compPrevM];
                }
            } else {
                compBadge.className = 'tag-status';
                compBadge.innerHTML = '<span>ℹ️</span> Sem base em ' + monthNamesBR[compPrevM];
            }
        } else {
            const avgMonthFocus = numMesesPeriodo > 0 ? totalDespesasFocus / numMesesPeriodo : totalDespesasFocus;
            compBadge.className = 'tag-status';
            compBadge.innerHTML = `<span>📊</span> ${numMesesPeriodo} meses • Média ${fmt(avgMonthFocus)}/mês`;
        }
    }

    // KPI 2: Ritmo Diário & Projeção
    const isCurrMonthTarget = isSingleMonthPeriod && (now.getFullYear() === targetY && now.getMonth() === targetM);
    const mediaDiariaTitle = document.getElementById('an-media-diaria-title');
    const mediaDiariaEl = document.getElementById('an-media-diaria');
    const mediaDiariaDet = document.getElementById('an-media-diaria-detalhe');

    if (isCurrMonthTarget && typeof window.projectEndOfMonthSpending === 'function') {
        const proj = window.projectEndOfMonthSpending(totalDespesasFocus, now);
        if (mediaDiariaTitle) mediaDiariaTitle.textContent = 'Ritmo Diário (Mês Atual)';
        if (mediaDiariaEl) mediaDiariaEl.innerText = `${fmt(proj.dailyRate)}/dia`;
        if (mediaDiariaDet) {
            mediaDiariaDet.innerHTML = `<small style="color:var(--text-muted);">Dia ${proj.daysElapsed}/${proj.daysInMonth} • Ritmo fecha em <b>${fmt(proj.projectedTotal)}</b></small>`;
        }
    } else {
        const avgPerDay = numDiasPeriodo > 0 ? totalDespesasFocus / numDiasPeriodo : 0;
        const avgPerMonth = numMesesPeriodo > 0 ? totalDespesasFocus / numMesesPeriodo : 0;
        if (mediaDiariaTitle) mediaDiariaTitle.textContent = 'Média Diária no Período';
        if (mediaDiariaEl) mediaDiariaEl.innerText = `${fmt(avgPerDay)}/dia`;
        if (mediaDiariaDet) {
            mediaDiariaDet.innerHTML = isSingleMonthPeriod
                ? `<small style="color:var(--text-muted);">Mês fechado (${numDiasPeriodo} dias • ${despesasFocus.length} compras)</small>`
                : `<small style="color:var(--text-muted);">Média mensal de ${fmt(avgPerMonth)} em ${numMesesPeriodo} meses</small>`;
        }
    }

    // KPI 3: Cortável (Variável) vs Comprometido (Fixo/Parcelado)
    if (typeof window.splitFixedVsVariableExpenses === 'function') {
        const split = window.splitFixedVsVariableExpenses(despesasFocus);
        const elVar = document.getElementById('an-total-variavel');
        const elFix = document.getElementById('an-total-fixo');
        const elVarDet = document.getElementById('an-variavel-detalhe');
        if (elVar) elVar.innerHTML = `${fmt(split.variableTotal)} <small style="font-weight:500; color:var(--text-muted);">(${split.variablePct}%)</small>`;
        if (elFix) elFix.innerHTML = `${fmt(split.fixedTotal)} <small style="font-weight:500; color:var(--text-muted);">(${split.fixedPct}%)</small>`;
        if (elVarDet) {
            elVarDet.innerHTML = split.variableTotal > 0
                ? `<small style="color:var(--text-muted);">${split.variableCount} compras livres vs ${split.fixedCount} fixas/parc.</small>`
                : `<small style="color:var(--text-muted);">Sem gastos livres no filtro</small>`;
        }
    }

    // KPI 4: Divisão PIX vs Cartão (sobre despesasForSplitCard)
    const splitOutflows = calculateEffectivePaymentOutflows(despesasForSplitCard, globalCreditSettlements);
    const splitTotalAll = despesasForSplitCard.reduce((a, b) => a + b.value, 0);
    const splitPix = splitOutflows.byPaymentMethod['PIX'] || 0;
    const splitCartao = splitOutflows.obrigacaoCartaoTotal || 0;
    const splitPixPct = splitTotalAll > 0 ? Math.round((splitPix / splitTotalAll) * 100) : 0;
    const splitCardPct = splitTotalAll > 0 ? Math.round((splitCartao / splitTotalAll) * 100) : 0;

    const pixEl = document.getElementById('an-total-pix');
    const cardEl = document.getElementById('an-total-cartao');
    const pixBarEl = document.getElementById('an-split-pix-bar');
    const cardBarEl = document.getElementById('an-split-card-bar');
    if (pixEl) pixEl.innerHTML = `${fmt(splitPix)} <small style="font-weight:500; color:var(--text-muted);">(${splitPixPct}%)</small>`;
    if (cardEl) cardEl.innerHTML = `${fmt(splitCartao)} <small style="font-weight:500; color:var(--text-muted);">(${splitCardPct}%)</small>`;
    if (pixBarEl) pixBarEl.style.width = `${Math.min(100, splitPixPct)}%`;
    if (cardBarEl) cardBarEl.style.width = `${Math.min(100, splitCardPct)}%`;

    // BLOCO 3A: Donut + Lista de Categorias com Drill-down Inline de Subcategorias
    const catMapObj = {};
    const subMapByCat = {};
    despesasByPay.forEach(d => {
        const c = d.category || 'Outros';
        catMapObj[c] = (catMapObj[c] || 0) + d.value;
        if (!subMapByCat[c]) subMapByCat[c] = {};
        const sc = (d.subCat && d.subCat.trim()) ? d.subCat.trim() : 'Sem subcategoria';
        subMapByCat[c][sc] = (subMapByCat[c][sc] || 0) + d.value;
    });
    const sortedCategories = Object.entries(catMapObj).sort((a, b) => b[1] - a[1]);

    const catCountBadge = document.getElementById('an-cat-count-badge');
    if (catCountBadge) catCountBadge.innerText = `${sortedCategories.length} ${sortedCategories.length === 1 ? 'categoria' : 'categorias'}`;

    const donutCanvas = document.getElementById('anDonutChart');
    const paletteColors = ['#4f8cff', '#3eb37c', '#f0b84a', '#ef6f6c', '#9d8cff', '#06b6d4', '#ec4899', '#7e8ba7', '#ff9800', '#10b981'];
    const isLight = document.body.classList.contains('light-theme');

    if (donutCanvas && typeof Chart !== 'undefined') {
        if (charts.analiseDonut) {
            charts.analiseDonut.destroy();
            charts.analiseDonut = null;
        }
        if (sortedCategories.length > 0) {
            const ctx = donutCanvas.getContext('2d');
            charts.analiseDonut = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: sortedCategories.map(c => c[0]),
                    datasets: [{
                        data: sortedCategories.map(c => c[1]),
                        backgroundColor: sortedCategories.map((_, i) => paletteColors[i % paletteColors.length]),
                        borderWidth: 2,
                        borderColor: isLight ? '#ffffff' : '#141b2e'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: (ctxItem) => {
                                    const val = ctxItem.raw || 0;
                                    const pct = totalDespesasPay > 0 ? ((val / totalDespesasPay) * 100).toFixed(1) : 0;
                                    return ` ${ctxItem.label}: ${fmt(val)} (${pct}%)`;
                                }
                            }
                        }
                    },
                    cutout: '70%'
                }
            });
        }
    }

    const barsContainer = document.getElementById('anCategoryBarsList');
    if (barsContainer) {
        barsContainer.innerHTML = '';
        if (sortedCategories.length === 0) {
            barsContainer.innerHTML = '<div style="text-align:center; padding:1rem; color:var(--text-muted); font-size:0.85rem;">Nenhum gasto registrado para este filtro.</div>';
        } else {
            const TOP_CAT_LIMIT = 7;
            const selectedIdx = catVal !== 'all'
                ? sortedCategories.findIndex(([cName]) => normalizeCatalogName(cName) === normalizeCatalogName(catVal))
                : -1;
            const shouldShowAll = analiseShowAllCategories || sortedCategories.length <= TOP_CAT_LIMIT || selectedIdx >= TOP_CAT_LIMIT;
            const visibleCategories = shouldShowAll ? sortedCategories : sortedCategories.slice(0, TOP_CAT_LIMIT);

            visibleCategories.forEach(([catName, catTotal], idx) => {
                const color = paletteColors[idx % paletteColors.length];
                const pct = totalDespesasPay > 0 ? ((catTotal / totalDespesasPay) * 100).toFixed(1) : 0;
                const isSelected = catVal !== 'all' && normalizeCatalogName(catName) === normalizeCatalogName(catVal);

                const row = document.createElement('div');
                row.className = `an-cat-row${isSelected ? ' is-selected' : ''}`;
                row.onclick = () => filterAnaliseCategory(catName);

                let subDrawerHtml = '';
                if (isSelected && subMapByCat[catName]) {
                    const subsSorted = Object.entries(subMapByCat[catName]).sort((a, b) => b[1] - a[1]);
                    if (subsSorted.length > 0) {
                        subDrawerHtml = `<div class="an-subcats-drawer">` +
                            subsSorted.map(([subName, subTotal]) => {
                                const subPct = catTotal > 0 ? Math.round((subTotal / catTotal) * 100) : 0;
                                const isSubSelected = subVal !== 'all' && normalizeCatalogName(subName) === normalizeCatalogName(subVal);
                                const safeSub = escapeHtml(subName);
                                const clickable = subName !== 'Sem subcategoria';
                                return `
                                    <div class="an-subcat-item" ${clickable ? `data-cat="${escapeHtml(catName)}" data-sub="${safeSub}" style="cursor:pointer;${isSubSelected ? 'font-weight:800; color:var(--blue);' : ''}"` : ''}>
                                        <span>↳ ${safeSub} <small style="color:var(--text-muted);">(${subPct}%)</small></span>
                                        <b>${fmt(subTotal)}</b>
                                    </div>
                                `;
                            }).join('') +
                            `</div>`;
                    }
                }

                row.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.85rem;">
                        <div style="display:flex; align-items:center; gap:6px;">
                            <span style="width:10px; height:10px; border-radius:50%; background:${color}; flex-shrink:0;"></span>
                            <span style="font-weight:600; color:var(--text-main);">${escapeHtml(catName)}</span>
                        </div>
                        <div style="font-weight:700; color:var(--text-main);">${fmt(catTotal)} <small style="color:var(--text-muted); font-weight:500;">(${pct}%)</small></div>
                    </div>
                    <div style="width:100%; height:6px; background:var(--panel2); border-radius:99px; overflow:hidden;">
                        <div style="width:${Math.min(100, pct)}%; height:100%; background:${color}; border-radius:99px;"></div>
                    </div>
                    ${subDrawerHtml}
                `;

                row.querySelectorAll('.an-subcat-item[data-sub]').forEach(subEl => {
                    subEl.addEventListener('click', (ev) => {
                        ev.stopPropagation();
                        filterAnaliseSubcategory(subEl.dataset.cat, subEl.dataset.sub);
                    });
                });

                barsContainer.appendChild(row);
            });

            if (sortedCategories.length > TOP_CAT_LIMIT) {
                const restCount = sortedCategories.length - TOP_CAT_LIMIT;
                const restTotal = sortedCategories.slice(TOP_CAT_LIMIT).reduce((s, [, v]) => s + v, 0);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'an-show-more-btn';
                btn.textContent = shouldShowAll
                    ? 'Mostrar menos (Top 7)'
                    : `Ver todas as ${sortedCategories.length} categorias (+${restCount} • ${fmt(restTotal)})`;
                btn.onclick = toggleAnaliseShowAllCategories;
                barsContainer.appendChild(btn);
            }
        }
    }

    // BLOCO 3B: Onde Cortar — Mais Repetidos + Maiores Gastos (filtrados pelo foco atual!)
    const recurringContainer = document.getElementById('anRecurringList');
    if (recurringContainer && typeof window.aggregateRecurringExpenses === 'function') {
        const recResult = window.aggregateRecurringExpenses(despesasFocus, 6);
        recurringContainer.innerHTML = '';
        if (recResult.items.length === 0) {
            recurringContainer.innerHTML = '<div style="text-align:center; padding: 2rem 1rem; color: var(--text-muted); font-size: 0.88rem;">Nenhum gasto encontrado para o filtro atual.</div>';
        } else {
            recResult.items.forEach((g, idx) => {
                const el = document.createElement('div');
                el.className = 'top-expense-item';
                el.style.cursor = 'pointer';
                el.onclick = () => inspectAnaliseExpenseText(g.displayName);
                el.innerHTML = `
                    <div class="top-expense-rank">#${idx + 1}</div>
                    <div class="top-expense-info">
                        <div class="top-expense-desc" style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                            <span>${escapeHtml(g.displayName)}</span>
                            <span class="an-repeat-badge">${g.count}x</span>
                        </div>
                        <div class="top-expense-sub">
                            <span style="color:var(--text); font-weight:600;">${escapeHtml(g.category)}${g.subCat ? ` (${escapeHtml(g.subCat)})` : ''}</span>
                            <span>•</span>
                            <span>Média ${fmt(g.avgValue)}</span>
                            <span>•</span>
                            <span>${escapeHtml(g.mainPayment)}</span>
                        </div>
                    </div>
                    <div class="top-expense-val">${fmt(g.total)}</div>
                `;
                recurringContainer.appendChild(el);
            });
        }
    }

    const topExpensesContainer = document.getElementById('anTopExpensesList');
    if (topExpensesContainer) {
        topExpensesContainer.innerHTML = '';
        const top5 = [...despesasFocus].sort((a, b) => b.value - a.value).slice(0, 5);

        if (top5.length === 0) {
            topExpensesContainer.innerHTML = '<div style="text-align:center; padding: 2rem 1rem; color: var(--text-muted); font-size: 0.88rem;">Nenhuma despesa encontrada para o filtro.</div>';
        } else {
            top5.forEach((item, index) => {
                const el = document.createElement('div');
                el.className = 'top-expense-item';
                el.style.cursor = 'pointer';
                const cleanTitle = String(item.desc || '').replace(/^\s*\[.*?\]\s*/, '').trim();
                el.onclick = () => inspectAnaliseExpenseText(cleanTitle);
                const itemDate = item.date instanceof Date && !isNaN(item.date) ? item.date.toLocaleDateString('pt-BR') : (item.rawDate || '');
                const payBadge = item.pagamento === 'Cartão de Crédito'
                    ? (item.cartao ? '💳 ' + item.cartao : '💳 Cartão')
                    : (item.pagamento ? '⚡ ' + item.pagamento : '⚡ PIX');

                el.innerHTML = `
                    <div class="top-expense-rank">#${index + 1}</div>
                    <div class="top-expense-info">
                        <div class="top-expense-desc">${escapeHtml(item.desc || 'Sem descrição')}</div>
                        <div class="top-expense-sub">
                            <span>📅 ${itemDate}</span>
                            <span>•</span>
                            <span style="color:var(--text); font-weight:600;">${escapeHtml(item.category || 'Outros')}</span>
                            <span>•</span>
                            <span style="font-size:0.75rem; background:var(--panel); border:1px solid var(--line); padding:1px 6px; border-radius:4px;">${escapeHtml(payBadge)}</span>
                        </div>
                    </div>
                    <div class="top-expense-val">${fmt(item.value)}</div>
                `;
                topExpensesContainer.appendChild(el);
            });
        }
    }

    // BLOCO 4: Evolução dos Últimos 6 Meses + Diagnóstico ("Por que variou?" e Faturas por Cartão)
    const trendData = renderAnaliseTrendChart(globalData, now, { catVal, subVal, tagVal, payVal, cardVal });

    const diagBox = document.getElementById('anDiagnosticBox');
    const diagMain = document.getElementById('anDiagnosticMain');
    const diagCards = document.getElementById('anCardsBreakdown');
    if (diagBox && diagMain && typeof window.buildPeriodDiagnostic === 'function') {
        const diag = window.buildPeriodDiagnostic(despesasFocus, prevExpensesForDiag);
        const payFocusLabel = payVal === 'PIX'
            ? 'no PIX'
            : (payVal === 'Cartão de Crédito' ? (cardVal !== 'all' ? `no ${cardVal}` : 'no Cartão') : (payVal === '__OUTROS__' ? 'em Outros' : 'no período'));

        const parts = [];
        if (isSingleMonthPeriod && diag.prevTotal > 0) {
            if (diag.deltaTotal > 0 && diag.topDrivers.length > 0) {
                const pctStr = diag.deltaPct !== null ? ` (+${diag.deltaPct.toFixed(1)}%)` : '';
                parts.push(`<span>🔍 <b>Por que subiu ${payFocusLabel}:</b> +${fmt(diag.deltaTotal)}${pctStr} vs ${monthNamesBR[compPrevM]} — puxado por</span>`);
                diag.topDrivers.forEach(dr => {
                    const safeCat = escapeHtml(dr.category);
                    parts.push(`<button type="button" class="an-diag-driver-chip" data-diag-cat="${safeCat}">${safeCat} +${fmt(dr.diff)}</button>`);
                });
            } else if (diag.deltaTotal < 0 && diag.topDrops.length > 0) {
                const pctStr = diag.deltaPct !== null ? ` (${diag.deltaPct.toFixed(1)}%)` : '';
                parts.push(`<span>📉 <b>Por que caiu ${payFocusLabel}:</b> −${fmt(Math.abs(diag.deltaTotal))}${pctStr} vs ${monthNamesBR[compPrevM]} — redução em</span>`);
                diag.topDrops.forEach(dr => {
                    const safeCat = escapeHtml(dr.category);
                    parts.push(`<button type="button" class="an-diag-driver-chip is-drop" data-diag-cat="${safeCat}">${safeCat} −${fmt(Math.abs(dr.diff))}</button>`);
                });
            } else if (diag.biggestExpense) {
                parts.push(`<span>🔍 <b>Em linha com ${monthNamesBR[compPrevM]}:</b> maior gasto ${payFocusLabel} foi <b>${escapeHtml(diag.biggestExpense.desc)}</b> (${fmt(diag.biggestExpense.value)}).</span>`);
            }
        } else if (!isSingleMonthPeriod && trendData && trendData.peakMonth) {
            parts.push(`<span>🔍 <b>Mês de pico (6M) ${payFocusLabel}:</b> <b>${escapeHtml(trendData.peakMonth.label)}</b> (${fmt(trendData.peakMonth.total)}) — clique nessa barra no gráfico abaixo para investigar</span>`);
        } else if (diag.biggestExpense) {
            parts.push(`<span>🔍 <b>Maior gasto ${payFocusLabel}:</b> <b>${escapeHtml(diag.biggestExpense.desc)}</b> (${fmt(diag.biggestExpense.value)} em ${escapeHtml(diag.biggestExpense.category)}).</span>`);
        }

        diagMain.innerHTML = parts.join('');
        diagMain.style.display = parts.length > 0 ? 'flex' : 'none';
        diagMain.querySelectorAll('[data-diag-cat]').forEach(btn => {
            btn.addEventListener('click', () => filterAnaliseCategory(btn.dataset.diagCat));
        });

        const showCardBreakdown = diagCards && diag.cardsBreakdown.length > 0 && payVal !== 'PIX' && payVal !== '__OUTROS__';
        if (showCardBreakdown) {
            diagCards.innerHTML = `<span style="font-size:0.75rem; font-weight:700; color:var(--text-muted); margin-right:2px;">💳 Faturas no período:</span>` +
                diag.cardsBreakdown.map(cb => {
                    const isAct = payVal === 'Cartão de Crédito' && cardVal === cb.card;
                    const safeCard = escapeHtml(cb.card);
                    return `<button type="button" class="an-card-pill${isAct ? ' is-active' : ''}" data-diag-card="${safeCard}">${safeCard}: <b>${fmt(cb.total)}</b> <small>(${cb.pct}%)</small></button>`;
                }).join('');
            diagCards.style.display = 'flex';
            diagCards.querySelectorAll('[data-diag-card]').forEach(btn => {
                btn.addEventListener('click', () => focusAnaliseCardFromDiagnostic(btn.dataset.diagCard));
            });
        } else if (diagCards) {
            diagCards.innerHTML = '';
            diagCards.style.display = 'none';
        }

        diagBox.style.display = (parts.length > 0 || showCardBreakdown) ? 'flex' : 'none';
    }

    // BLOCO 5 (Sob demanda): Médias por meio + Médias por categoria + Tabela detalhada
    const outflowsPeriod = calculateEffectivePaymentOutflows(despesasPeriodo, globalCreditSettlements);
    const totalReceitas = receitasPeriodo.reduce((a, b) => a + b.value, 0);
    const totalDespesasRaw = despesasPeriodo.reduce((a, b) => a + b.value, 0);
    const totalPixPeriod = outflowsPeriod.byPaymentMethod['PIX'] || 0;
    const totalCartaoPeriod = outflowsPeriod.obrigacaoCartaoTotal || 0;
    const totalDinheiroPeriod = Object.entries(outflowsPeriod.byPaymentMethod)
        .filter(([k]) => k !== 'PIX' && k !== 'Cartão de Crédito')
        .reduce((a, [_, v]) => a + v, 0);

    function calcMedia(totalVal, count) {
        return calculateAverageValue(totalVal, count, modoMedia, numMesesPeriodo, numDiasPeriodo);
    }

    const mediaReceitas = calcMedia(totalReceitas, receitasPeriodo.length);
    const mediaPix = calcMedia(totalPixPeriod, outflowsPeriod.paymentMethodCounts.pix);
    const mediaCartao = calcMedia(totalCartaoPeriod, outflowsPeriod.paymentMethodCounts.cartao);
    const mediaDinheiro = calcMedia(totalDinheiroPeriod, outflowsPeriod.paymentMethodCounts.dinheiro);

    const modoLabels = { mes: 'Média Mensal', operacao: 'Média por Lançamento', dia: 'Média Diária' };
    const modoSuffix = { mes: '/mês', operacao: '/op', dia: '/dia' };
    const currentModoLabel = modoLabels[modoMedia] || 'Média';
    const currentModoSuffix = modoSuffix[modoMedia] || '';

    const setElText = (id, text) => { const el = document.getElementById(id); if (el) el.innerText = text; };
    const setElHtml = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };

    setElText('an-title-media-receita', `Receita Média (${currentModoLabel})`);
    setElText('an-kpi-media-receita', `${fmt(mediaReceitas)} ${currentModoSuffix}`);
    setElHtml('an-detail-media-receita', `<small style="color:var(--text-muted);">Total: ${fmt(totalReceitas)} (${receitasPeriodo.length} ${receitasPeriodo.length === 1 ? 'receita' : 'receitas'})</small>`);

    const pctPix = totalDespesasRaw > 0 ? ((totalPixPeriod / totalDespesasRaw) * 100).toFixed(1) : 0;
    setElText('an-title-media-pix', `Gasto PIX Médio (${currentModoLabel})`);
    setElText('an-kpi-media-pix', `${fmt(mediaPix)} ${currentModoSuffix}`);
    setElHtml('an-detail-media-pix', `<small style="color:var(--text-muted);">Total: ${fmt(totalPixPeriod)} (${pctPix}% dos gastos)</small>`);

    const pctCartao = totalDespesasRaw > 0 ? ((totalCartaoPeriod / totalDespesasRaw) * 100).toFixed(1) : 0;
    setElText('an-title-media-cartao', `Gasto Cartão Médio (${currentModoLabel})`);
    setElText('an-kpi-media-cartao', `${fmt(mediaCartao)} ${currentModoSuffix}`);
    setElHtml('an-detail-media-cartao', `<small style="color:var(--text-muted);">Total: ${fmt(totalCartaoPeriod)} (${pctCartao}% dos gastos)</small>`);

    const pctDinheiro = totalDespesasRaw > 0 ? ((totalDinheiroPeriod / totalDespesasRaw) * 100).toFixed(1) : 0;
    setElText('an-title-media-dinheiro', `Gasto Dinheiro/Outros Médio (${currentModoLabel})`);
    setElText('an-kpi-media-dinheiro', `${fmt(mediaDinheiro)} ${currentModoSuffix}`);
    setElHtml('an-detail-media-dinheiro', `<small style="color:var(--text-muted);">Total: ${fmt(totalDinheiroPeriod)} (${pctDinheiro}% dos gastos)</small>`);

    const catAveragesContainer = document.getElementById('an-category-averages-cards');
    if (catAveragesContainer) {
        catAveragesContainer.innerHTML = '';

        const mesAtualDespesas = filterCurrentMonthRealized(globalData, {
            tipoVal: 'DESPESA',
            catVal: 'all',
            subVal,
            tagVal,
            payVal: payVal === '__OUTROS__' ? 'all' : payVal,
            cardVal,
            minVal,
            maxVal,
            searchTerm
        }, now);

        const mesAtualCatMap = {};
        mesAtualDespesas.forEach(d => {
            const cat = d.category || 'Outros';
            mesAtualCatMap[cat] = (mesAtualCatMap[cat] || 0) + (Number(d.value) || 0);
        });

        const catMap = {};
        despesasByPay.forEach(d => {
            const cat = d.category || 'Outros';
            if (!catMap[cat]) catMap[cat] = { total: 0, count: 0 };
            catMap[cat].total += d.value;
            catMap[cat].count += 1;
        });

        Object.keys(mesAtualCatMap).forEach(cat => {
            if (!catMap[cat]) catMap[cat] = { total: 0, count: 0 };
        });

        const sortedCatKeys = Object.keys(catMap).sort((a, b) => {
            if (catMap[b].total !== catMap[a].total) return catMap[b].total - catMap[a].total;
            return (mesAtualCatMap[b] || 0) - (mesAtualCatMap[a] || 0);
        });

        if (sortedCatKeys.length === 0) {
            catAveragesContainer.innerHTML = '<div style="color:var(--text-muted); font-size:0.85rem; padding:0.5rem; grid-column: 1 / -1;">Nenhuma despesa registrada no período para calcular médias de categorias.</div>';
        } else {
            sortedCatKeys.forEach(catName => {
                const info = catMap[catName];
                const catMedia = calcMedia(info.total, info.count);
                const catMediaMensal = calculateAverageValue(info.total, info.count, 'mes', numMesesPeriodo, numDiasPeriodo);
                const catPct = totalDespesasPay > 0 ? ((info.total / totalDespesasPay) * 100).toFixed(1) : 0;
                const gastoMesAtual = mesAtualCatMap[catName] || 0;
                const comp = compareWithCurrentMonth(catMediaMensal, gastoMesAtual);
                const isSelectedCat = catVal !== 'all' && normalizeCatalogName(catName) === normalizeCatalogName(catVal);

                const card = document.createElement('div');
                card.className = 'kpi-card invest-category-card';
                if (isSelectedCat) {
                    card.style.border = '2px solid var(--primary)';
                    card.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.2)';
                }
                card.style.cursor = 'pointer';
                card.onclick = () => filterAnaliseCategory(catName);
                card.title = `Clique para filtrar a categoria "${catName}"`;

                let badgeColor = 'var(--text-muted, #64748b)';
                let badgeBg = 'rgba(148, 163, 184, 0.15)';
                if (comp.status === 'acima') {
                    badgeColor = 'var(--danger, #ef4444)';
                    badgeBg = 'rgba(239, 68, 68, 0.12)';
                } else if (comp.status === 'abaixo') {
                    badgeColor = 'var(--success, #10b981)';
                    badgeBg = 'rgba(16, 185, 129, 0.12)';
                } else if (comp.status === 'sem_historico') {
                    badgeColor = '#2563eb';
                    badgeBg = 'rgba(37, 99, 235, 0.12)';
                }

                const diffFormatted = comp.diferenca !== 0
                    ? `${comp.diferenca > 0 ? '+' : ''}${fmt(comp.diferenca)}`
                    : '';

                card.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.35rem;">
                        <div style="font-weight:700; font-size:0.95rem; color:var(--text-main);">${escapeHtml(catName)}</div>
                        <span style="font-size:0.75rem; background:rgba(239, 68, 68, 0.1); color:var(--danger); padding:2px 6px; border-radius:4px; font-weight:700;">${catPct}%</span>
                    </div>
                    <div style="font-size:1.2rem; font-weight:700; color:var(--danger); margin-bottom:0.25rem;">
                        ${fmt(catMedia)} <small style="font-size:0.75rem; color:var(--text-muted); font-weight:500;">${currentModoSuffix}</small>
                    </div>
                    <div class="progress-bar-bg" style="margin-bottom:0.45rem;">
                        <div class="progress-bar-fill" style="width: ${Math.min(100, catPct)}%; background: var(--danger);"></div>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:var(--text-muted); margin-bottom:0.45rem;">
                        <span>Total: <b>${fmt(info.total)}</b></span>
                        <span><b>${info.count}</b> ${info.count === 1 ? 'gasto' : 'gastos'}</span>
                    </div>
                    <div style="padding-top:0.4rem; border-top:1px dashed var(--border-color, rgba(148,163,184,0.3)); font-size:0.75rem;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.2rem;">
                            <span style="color:var(--text-muted);">Mês atual (até hoje):</span>
                            <span style="font-weight:700; color:var(--text-main);">${fmt(gastoMesAtual)}</span>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:4px;">
                            <span style="font-size:0.72rem; font-weight:700; padding:2px 6px; border-radius:4px; color:${badgeColor}; background:${badgeBg};">
                                ${comp.textoComparativo}
                            </span>
                            ${diffFormatted ? `<span style="color:var(--text-muted); font-size:0.7rem;">(${diffFormatted})</span>` : ''}
                        </div>
                    </div>
                `;
                catAveragesContainer.appendChild(card);
            });
        }
    }

    // Tabela Detalhada
    let filtered = baseFilteredWithBasis.filter(d => matchesAnaliseDimensionFilters(d, { catVal, subVal, tagVal, payVal, cardVal }));
    if (tipoVal !== 'all') filtered = filtered.filter(d => d.type === tipoVal);
    if (!isNaN(minVal)) filtered = filtered.filter(d => d.value >= minVal);
    if (!isNaN(maxVal)) filtered = filtered.filter(d => d.value <= maxVal);
    if (searchTerm) {
        filtered = filtered.filter(d => {
            const matchDesc = (d.desc || '').toLowerCase().includes(searchTerm);
            const matchCat = (d.category || '').toLowerCase().includes(searchTerm);
            const matchSub = (d.subCat || '').toLowerCase().includes(searchTerm);
            const matchPay = (d.pagamento || '').toLowerCase().includes(searchTerm);
            const matchCard = (d.cartao || '').toLowerCase().includes(searchTerm);
            const matchTags = (d.tags || []).some(t => t.toLowerCase().includes(searchTerm));
            return matchDesc || matchCat || matchSub || matchPay || matchCard || matchTags;
        });
    }

    const total = filtered.reduce((a, b) => a + b.value, 0);
    const qtd = filtered.length;
    const media = qtd > 0 ? total / qtd : 0;

    const kpiTotalEl = document.getElementById('an-kpi-total');
    if (kpiTotalEl) {
        kpiTotalEl.innerText = fmt(total);
        if (tipoVal === 'RECEITA') kpiTotalEl.style.color = 'var(--success)';
        else if (tipoVal === 'INVESTIMENTO') kpiTotalEl.style.color = 'var(--invest)';
        else kpiTotalEl.style.color = 'var(--danger)';
    }

    setElText('an-kpi-media', fmt(media));
    setElText('an-kpi-qtd', qtd);

    const advBadge = document.getElementById('anAdvCountBadge');
    if (advBadge) {
        advBadge.textContent = `${qtd} ${qtd === 1 ? 'lançamento' : 'lançamentos'} • Ver detalhes ▾`;
    }

    const tbody = document.getElementById('analiseTableBody');
    if (tbody) {
        tbody.innerHTML = '';
        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:1rem;">Nenhum lançamento encontrado para a combinação de filtros.</td></tr>`;
        } else {
            [...filtered].sort((a, b) => b.date - a.date).forEach(item => {
                const tr = document.createElement('tr');
                const isCardItem = typeof window.isCardPaymentExpense === 'function' ? window.isCardPaymentExpense(item) : (item.pagamento === 'Cartão de Crédito' || Boolean(item.cartao));
                const meioInfo = isCardItem ? (escapeHtml(item.cartao) || 'Cartão') : escapeHtml(item.pagamento);
                const parcelaTag = item.parcelaExibida && item.parcelaExibida !== 'À vista' ? ` <small style="color:var(--text-muted);">(${escapeHtml(item.parcelaExibida)})</small>` : '';
                const typeBadgeColors = {
                    DESPESA: { bg: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', label: 'Despesa' },
                    RECEITA: { bg: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', label: 'Receita' },
                    INVESTIMENTO: { bg: 'rgba(59, 130, 246, 0.1)', color: 'var(--invest)', label: 'Investimento' }
                };
                const badge = typeBadgeColors[item.type] || typeBadgeColors.DESPESA;

                tr.innerHTML = `
                    <td class="cell-date">${item.date.toLocaleDateString('pt-BR')}</td>
                    <td class="cell-type"><span style="font-size:0.75rem; background:${badge.bg}; color:${badge.color}; padding:2px 8px; border-radius:4px; font-weight:600;">${badge.label}</span></td>
                    <td class="cell-desc" style="font-weight:600;">${escapeHtml(item.desc)}</td>
                    <td class="cell-cat">${escapeHtml(item.category)} ${item.subCat ? '<br><small style="color:var(--text-muted);">(' + escapeHtml(item.subCat) + ')</small>' : ''}</td>
                    <td class="cell-meio"><span style="font-size:0.75rem; background:var(--bg-color); padding:2px 8px; border-radius:4px; font-weight:600;">${meioInfo}${parcelaTag}</span></td>
                    <td class="cell-val" style="font-weight:700; color:${badge.color};">${fmt(item.value)}</td>
                    <td class="cell-actions" style="text-align: center; white-space: nowrap;">
                        <button class="action-icon-btn" title="Editar" onclick="editTransaction('${item.id}')">✏️</button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        }
    }

    const insightYm = isSingleMonthPeriod ? `${targetY}-${targetM}` : 'all';
    renderSmartInsights(insightYm);
}
