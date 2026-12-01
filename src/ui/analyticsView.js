// Aba Análise Inteligente de Gastos, Comparativos e Tabela Filtrada
function initAnaliseTab() {
    const selMes = document.getElementById('an_mes');
    if (selMes) {
        const currentMes = selMes.value || 'all';
        selMes.innerHTML = `
            <option value="all">Todo o Histórico (Todos os Meses)</option>
            <option value="current_month">Mês Atual</option>
            <option value="last_month">Mês Anterior</option>
            <option value="last_3_months">Últimos 3 Meses</option>
            <option value="last_6_months">Últimos 6 Meses</option>
            <option value="current_year">Ano Atual</option>
            <option value="custom">📅 Intervalo Personalizado (De / Até)...</option>
        `;
        const activeMonths = [...new Set(globalData.map(d => `${d.year}-${d.month}`))].sort().reverse();
        activeMonths.forEach(ym => {
            const [y, m] = ym.split('-');
            const opt = document.createElement('option');
            opt.value = ym;
            opt.textContent = `Mês: ${monthNamesBR[parseInt(m)]} ${y}`;
            selMes.appendChild(opt);
        });
        if (currentMes) {
            selMes.value = currentMes;
        }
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
        selPay.innerHTML = '<option value="all">Todos os Meios (PIX, Cartão, Dinheiro...)</option>';
        const allPayNames = [...new Set(globalData.map(d => d.pagamento))].filter(Boolean).sort();
        allPayNames.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p;
            opt.textContent = p;
            selPay.appendChild(opt);
        });
        if (currentPay && (currentPay === 'all' || allPayNames.includes(currentPay))) {
            selPay.value = currentPay;
        }
    }

    const selCard = document.getElementById('an_cartao');
    if (selCard) {
        const currentCard = selCard.value || 'all';
        selCard.innerHTML = '<option value="all">Todos os Cartões</option>';
        const allCardNames = [...new Set([
            ...globalCartoes.map(c => c.nome),
            ...globalData.map(d => d.cartao)
        ])].filter(Boolean).sort();
        allCardNames.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c;
            opt.textContent = c;
            selCard.appendChild(opt);
        });
        if (currentCard && (currentCard === 'all' || allCardNames.includes(currentCard))) {
            selCard.value = currentCard;
        }
    }

    runAnaliseGastos();
}

function onAnalisePeriodChange() {
    const periodVal = document.getElementById('an_mes')?.value || 'all';
    const customContainer = document.getElementById('an_custom_date_container');
    if (customContainer) {
        if (periodVal === 'custom') {
            customContainer.style.display = 'flex';
            const inicioEl = document.getElementById('an_data_inicio');
            const fimEl = document.getElementById('an_data_fim');
            if (inicioEl && !inicioEl.value) {
                const now = new Date();
                const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
                inicioEl.value = formatLocalDateInput(firstDay);
            }
            if (fimEl && !fimEl.value) {
                const now = new Date();
                fimEl.value = formatLocalDateInput(now);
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
    if (catSelect) {
        if (catSelect.value === catName) {
            catSelect.value = 'all';
        } else {
            catSelect.value = catName;
        }
        onAnaliseCategoryChange();
    }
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

    if (currentSub && (currentSub === 'all' || subNames.includes(currentSub))) {
        selSub.value = currentSub;
    } else {
        selSub.value = 'all';
    }
}

function resetAnaliseFilters() {
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    setVal('an_mes', 'all');
    setVal('an_tipo', 'DESPESA');
    setVal('an_categoria', 'all');
    setVal('an_tag', 'all');
    setVal('an_pagamento', 'all');
    setVal('an_cartao', 'all');
    setVal('an_valor_min', '');
    setVal('an_valor_max', '');
    setVal('an_search', '');
    setVal('an_data_inicio', '');
    setVal('an_data_fim', '');
    setVal('an_modo_media', 'mes');

    const customContainer = document.getElementById('an_custom_date_container');
    if (customContainer) customContainer.style.display = 'none';

    updateAnaliseSubcategories();
    runAnaliseGastos();
}

function runAnaliseGastos() {
    const periodVal = document.getElementById('an_mes')?.value || 'all';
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

    // 1. Filtra primeiro por PERÍODO (para alimentar o painel de médias e a tabela)
    let baseFiltered = globalData;
    const now = new Date();
    const currYear = now.getFullYear();
    const currMonth = now.getMonth();

    let periodoDescTexto = 'Todo o Histórico';

    if (periodVal === 'current_month') {
        baseFiltered = baseFiltered.filter(d => d.year === currYear && d.month === currMonth);
        periodoDescTexto = `${monthNamesBR[currMonth]} ${currYear}`;
    } else if (periodVal === 'last_month') {
        const lastMDate = new Date(currYear, currMonth - 1, 1);
        const lmY = lastMDate.getFullYear();
        const lmM = lastMDate.getMonth();
        baseFiltered = baseFiltered.filter(d => d.year === lmY && d.month === lmM);
        periodoDescTexto = `${monthNamesBR[lmM]} ${lmY}`;
    } else if (periodVal === 'last_3_months') {
        const minDate = new Date(currYear, currMonth - 2, 1);
        baseFiltered = baseFiltered.filter(d => d.date >= minDate && d.date <= new Date(currYear, currMonth + 1, 0, 23, 59, 59));
        periodoDescTexto = 'Últimos 3 Meses';
    } else if (periodVal === 'last_6_months') {
        const minDate = new Date(currYear, currMonth - 5, 1);
        baseFiltered = baseFiltered.filter(d => d.date >= minDate && d.date <= new Date(currYear, currMonth + 1, 0, 23, 59, 59));
        periodoDescTexto = 'Últimos 6 Meses';
    } else if (periodVal === 'current_year') {
        baseFiltered = baseFiltered.filter(d => d.year === currYear);
        periodoDescTexto = `Ano de ${currYear}`;
    } else if (periodVal === 'custom') {
        if (dataInicioVal) {
            baseFiltered = baseFiltered.filter(d => d.rawDate >= dataInicioVal);
        }
        if (dataFimVal) {
            baseFiltered = baseFiltered.filter(d => d.rawDate <= dataFimVal);
        }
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
        baseFiltered = baseFiltered.filter(d => d.year === pY && d.month === pM);
        periodoDescTexto = `${monthNamesBR[pM]} ${pY}`;
    }

    const kpiPeriodoEl = document.getElementById('an-kpi-periodo');
    if (kpiPeriodoEl) kpiPeriodoEl.innerText = periodoDescTexto;

    // Cálculo da quantidade de meses e dias no período para cálculo de médias
    const periodDivisors = calculatePeriodDivisors(periodVal, {
        dataInicioVal,
        dataFimVal,
        now,
        transactions: baseFiltered
    });
    const numMesesPeriodo = periodDivisors.numMeses;
    const numDiasPeriodo = periodDivisors.numDias;

    // 2. CÁLCULO DAS MÉDIAS FINANCEIRAS NO PERÍODO
    const receitasPeriodo = baseFiltered.filter(d => d.type === 'RECEITA');
    const despesasPeriodo = baseFiltered.filter(d => d.type === 'DESPESA');
    const totalReceitas = receitasPeriodo.reduce((a, b) => a + b.value, 0);
    const totalDespesas = despesasPeriodo.reduce((a, b) => a + b.value, 0);

    // Saídas financeiras efetivas calculadas centralizadamente pelo settlementEngine (suporta liquidação parcial e múltiplos períodos)
    const outflows = calculateEffectivePaymentOutflows(despesasPeriodo, globalCreditSettlements);
    const totalPix = outflows.byPaymentMethod['PIX'] || 0;
    const totalCartao = outflows.obrigacaoCartaoTotal || 0;
    const totalDinheiro = Object.entries(outflows.byPaymentMethod)
        .filter(([k]) => k !== 'PIX' && k !== 'Cartão de Crédito')
        .reduce((a, [_, v]) => a + v, 0);

    const pixCount = outflows.paymentMethodCounts.pix;
    const cartaoCount = outflows.paymentMethodCounts.cartao;
    const dinheiroCount = outflows.paymentMethodCounts.dinheiro;

    // ==========================================================
    // ETAPA 2: ATUALIZAÇÃO DO NOVO PAINEL INTELIGENTE & COMPARATIVO
    // ==========================================================
    let targetY = currYear;
    let targetM = currMonth;
    if (periodVal === 'last_month') {
        const lDate = new Date(currYear, currMonth - 1, 1);
        targetY = lDate.getFullYear();
        targetM = lDate.getMonth();
    } else if (periodVal && periodVal.includes('-')) {
        const [pY, pM] = periodVal.split('-').map(Number);
        if (!isNaN(pY) && !isNaN(pM)) {
            targetY = pY;
            targetM = pM;
        }
    }

    const compPrevM = targetM === 0 ? 11 : targetM - 1;
    const compPrevY = targetM === 0 ? targetY - 1 : targetY;
    const prevExpenses = globalData.filter(d => d.type === 'DESPESA' && d.year === compPrevY && d.month === compPrevM);
    const totalPrevExpenses = prevExpenses.reduce((a, b) => a + b.value, 0);

    // 1. Card Total Gasto
    const totalGastoEl = document.getElementById('an-total-gasto');
    if (totalGastoEl) totalGastoEl.innerText = fmt(totalDespesas);

    // 2. Comparativo direto com o mês anterior
    const compBadge = document.getElementById('an-comparativo-badge');
    if (compBadge) {
        if (totalPrevExpenses > 0) {
            const diffPct = ((totalDespesas - totalPrevExpenses) / totalPrevExpenses) * 100;
            if (diffPct > 0) {
                compBadge.className = 'tag-status tag-danger';
                compBadge.innerHTML = '<span>↑</span> +' + diffPct.toFixed(1) + '% vs ' + monthNamesBR[compPrevM];
            } else if (diffPct < 0) {
                compBadge.className = 'tag-status tag-done';
                compBadge.innerHTML = '<span>↓</span> ' + Math.abs(diffPct).toFixed(1) + '% vs ' + monthNamesBR[compPrevM] + ' (economia)';
            } else {
                compBadge.className = 'tag-status';
                compBadge.innerHTML = '<span>≈</span> Gastos iguais a ' + monthNamesBR[compPrevM];
            }
        } else {
            compBadge.className = 'tag-status';
            compBadge.innerHTML = '<span>ℹ️</span> Sem base anterior em ' + monthNamesBR[compPrevM];
        }
    }

    // 3. Média Diária
    const isCurr = (now.getFullYear() === targetY && now.getMonth() === targetM);
    const daysCount = isCurr ? Math.max(1, now.getDate()) : new Date(targetY, targetM + 1, 0).getDate();
    const mediaDiariaCalc = daysCount > 0 ? totalDespesas / daysCount : 0;
    const mediaDiariaEl = document.getElementById('an-media-diaria');
    if (mediaDiariaEl) mediaDiariaEl.innerText = fmt(mediaDiariaCalc);
    const mediaDiariaDet = document.getElementById('an-media-diaria-detalhe');
    if (mediaDiariaDet) mediaDiariaDet.innerHTML = '<small style="color:var(--text-muted);">Sobre ' + daysCount + ' dias ' + (isCurr ? '(mês em andamento)' : '(mês fechado)') + '</small>';

    // 4. Categoria Mais Pesada & Ordenação
    const catMapObj = {};
    despesasPeriodo.forEach(d => {
        const c = d.category || 'Outros';
        catMapObj[c] = (catMapObj[c] || 0) + d.value;
    });
    const sortedCategories = Object.entries(catMapObj).sort((a, b) => b[1] - a[1]);
    const topCategory = sortedCategories[0] || ['Nenhuma', 0];
    const topCategoryPct = totalDespesas > 0 ? ((topCategory[1] / totalDespesas) * 100).toFixed(1) : 0;

    const topCatEl = document.getElementById('an-top-categoria');
    if (topCatEl) topCatEl.innerText = topCategory[0];
    const topCatDet = document.getElementById('an-top-categoria-detalhe');
    if (topCatDet) topCatDet.innerHTML = '<small style="color:var(--text-muted);">' + fmt(topCategory[1]) + ' (' + topCategoryPct + '% do período)</small>';

    // 5. Divisão PIX vs Cartão
    const pixEl = document.getElementById('an-total-pix');
    if (pixEl) {
        const pixPct = totalDespesas > 0 ? Math.round((totalPix / totalDespesas) * 100) : 0;
        pixEl.innerHTML = fmt(totalPix) + ' <small style="font-weight:500; color:var(--text-muted);">(' + pixPct + '%)</small>';
    }
    const cardEl = document.getElementById('an-total-cartao');
    if (cardEl) {
        const cardPct = totalDespesas > 0 ? Math.round((totalCartao / totalDespesas) * 100) : 0;
        cardEl.innerHTML = fmt(totalCartao) + ' <small style="font-weight:500; color:var(--text-muted);">(' + cardPct + '%)</small>';
    }

    // 6. Gráfico Donut de Categorias (Chart.js)
    const catCountBadge = document.getElementById('an-cat-count-badge');
    if (catCountBadge) catCountBadge.innerText = sortedCategories.length + ' categorias';

    const donutCanvas = document.getElementById('anDonutChart');
    const paletteColors = ['#4f8cff', '#3eb37c', '#f0b84a', '#ef6f6c', '#9d8cff', '#06b6d4', '#ec4899', '#7e8ba7', '#ff9800', '#10b981'];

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
                        borderColor: '#141b2e'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: function(ctx) {
                                    const val = ctx.raw || 0;
                                    const pct = totalDespesas > 0 ? ((val / totalDespesas) * 100).toFixed(1) : 0;
                                    return ' ' + ctx.label + ': ' + fmt(val) + ' (' + pct + '%)';
                                }
                            }
                        }
                    },
                    cutout: '70%'
                }
            });
        }
    }

    // 7. Barras de progresso das categorias
    const barsContainer = document.getElementById('anCategoryBarsList');
    if (barsContainer) {
        barsContainer.innerHTML = '';
        if (sortedCategories.length === 0) {
            barsContainer.innerHTML = '<div style="text-align:center; padding:1rem; color:var(--text-muted); font-size:0.85rem;">Nenhum gasto registrado neste período.</div>';
        } else {
            sortedCategories.forEach(([catName, catVal], idx) => {
                const color = paletteColors[idx % paletteColors.length];
                const pct = totalDespesas > 0 ? ((catVal / totalDespesas) * 100).toFixed(1) : 0;
                const row = document.createElement('div');
                row.style.display = 'flex';
                row.style.flexDirection = 'column';
                row.style.gap = '4px';
                row.innerHTML = 
                    '<div style="display:flex; justify-content:space-between; align-items:center; font-size:0.85rem;">' +
                        '<div style="display:flex; align-items:center; gap:6px;">' +
                            '<span style="width:10px; height:10px; border-radius:50%; background:' + color + '; flex-shrink:0;"></span>' +
                            '<span style="font-weight:600; color:var(--text-main);">' + escapeHtml(catName) + '</span>' +
                        '</div>' +
                        '<div style="font-weight:700; color:var(--text-main);">' + fmt(catVal) + ' <small style="color:var(--text-muted); font-weight:500;">(' + pct + '%)</small></div>' +
                    '</div>' +
                    '<div style="width:100%; height:6px; background:var(--panel2); border-radius:99px; overflow:hidden;">' +
                        '<div style="width:' + Math.min(100, pct) + '%; height:100%; background:' + color + '; border-radius:99px;"></div>' +
                    '</div>';
                barsContainer.appendChild(row);
            });
        }
    }

    // 8. Top 5 Maiores Despesas do Mês
    const topExpensesContainer = document.getElementById('anTopExpensesList');
    if (topExpensesContainer) {
        topExpensesContainer.innerHTML = '';
        const top5 = [...despesasPeriodo].sort((a, b) => b.value - a.value).slice(0, 5);

        if (top5.length === 0) {
            topExpensesContainer.innerHTML = 
                '<div style="text-align:center; padding: 2rem 1rem; color: var(--text-muted); font-size: 0.88rem;">' +
                    'Nenhuma despesa encontrada para o período.' +
                '</div>';
        } else {
            top5.forEach((item, index) => {
                const el = document.createElement('div');
                el.className = 'top-expense-item';
                const itemDate = item.date instanceof Date && !isNaN(item.date) ? item.date.toLocaleDateString('pt-BR') : (item.rawDate || '');
                const payBadge = item.pagamento === 'Cartão de Crédito' 
                    ? (item.cartao ? '💳 ' + item.cartao : '💳 Cartão') 
                    : (item.pagamento ? '⚡ ' + item.pagamento : '⚡ PIX');

                el.innerHTML = 
                    '<div class="top-expense-rank">#' + (index + 1) + '</div>' +
                    '<div class="top-expense-info">' +
                        '<div class="top-expense-desc">' + escapeHtml(item.desc || 'Sem descrição') + '</div>' +
                        '<div class="top-expense-sub">' +
                            '<span>📅 ' + itemDate + '</span>' +
                            '<span>•</span>' +
                            '<span style="color:var(--text); font-weight:600;">' + escapeHtml(item.category || 'Outros') + '</span>' +
                            '<span>•</span>' +
                            '<span style="font-size:0.75rem; background:var(--panel); border:1px solid var(--line); padding:1px 6px; border-radius:4px;">' + escapeHtml(payBadge) + '</span>' +
                        '</div>' +
                    '</div>' +
                    '<div class="top-expense-val">' + fmt(item.value) + '</div>';
                topExpensesContainer.appendChild(el);
            });
        }
    }

    function calcMedia(totalVal, count) {
        return calculateAverageValue(totalVal, count, modoMedia, numMesesPeriodo, numDiasPeriodo);
    }

    const mediaReceitas = calcMedia(totalReceitas, receitasPeriodo.length);
    const mediaPix = calcMedia(totalPix, pixCount);
    const mediaCartao = calcMedia(totalCartao, cartaoCount);
    const mediaDinheiro = calcMedia(totalDinheiro, dinheiroCount);

    const modoLabels = {
        mes: 'Média Mensal',
        operacao: 'Média por Lançamento',
        dia: 'Média Diária'
    };
    const modoSuffix = {
        mes: '/mês',
        operacao: '/op',
        dia: '/dia'
    };
    const currentModoLabel = modoLabels[modoMedia] || 'Média';
    const currentModoSuffix = modoSuffix[modoMedia] || '';

    const elTitleRec = document.getElementById('an-title-media-receita');
    if (elTitleRec) elTitleRec.innerText = `Receita Média (${currentModoLabel})`;
    const elValRec = document.getElementById('an-kpi-media-receita');
    if (elValRec) elValRec.innerText = `${fmt(mediaReceitas)} ${currentModoSuffix}`;
    const elDetRec = document.getElementById('an-detail-media-receita');
    if (elDetRec) elDetRec.innerHTML = `<small style="color:var(--text-muted);">Total: ${fmt(totalReceitas)} (${receitasPeriodo.length} ${receitasPeriodo.length === 1 ? 'receita' : 'receitas'})</small>`;

    const pctPix = totalDespesas > 0 ? ((totalPix / totalDespesas) * 100).toFixed(1) : 0;
    const elTitlePix = document.getElementById('an-title-media-pix');
    if (elTitlePix) elTitlePix.innerText = `Gasto PIX Médio (${currentModoLabel})`;
    const elValPix = document.getElementById('an-kpi-media-pix');
    if (elValPix) elValPix.innerText = `${fmt(mediaPix)} ${currentModoSuffix}`;
    const elDetPix = document.getElementById('an-detail-media-pix');
    if (elDetPix) elDetPix.innerHTML = `<small style="color:var(--text-muted);">Total: ${fmt(totalPix)} (${pctPix}% dos gastos)</small>`;

    const pctCartao = totalDespesas > 0 ? ((totalCartao / totalDespesas) * 100).toFixed(1) : 0;
    const elTitleCard = document.getElementById('an-title-media-cartao');
    if (elTitleCard) elTitleCard.innerText = `Gasto Cartão Médio (${currentModoLabel})`;
    const elValCard = document.getElementById('an-kpi-media-cartao');
    if (elValCard) elValCard.innerText = `${fmt(mediaCartao)} ${currentModoSuffix}`;
    const elDetCard = document.getElementById('an-detail-media-cartao');
    if (elDetCard) elDetCard.innerHTML = `<small style="color:var(--text-muted);">Total: ${fmt(totalCartao)} (${pctCartao}% dos gastos)</small>`;

    const pctDinheiro = totalDespesas > 0 ? ((totalDinheiro / totalDespesas) * 100).toFixed(1) : 0;
    const elTitleDin = document.getElementById('an-title-media-dinheiro');
    if (elTitleDin) elTitleDin.innerText = `Gasto Dinheiro/Outros Médio (${currentModoLabel})`;
    const elValDin = document.getElementById('an-kpi-media-dinheiro');
    if (elValDin) elValDin.innerText = `${fmt(mediaDinheiro)} ${currentModoSuffix}`;
    const elDetDin = document.getElementById('an-detail-media-dinheiro');
    if (elDetDin) elDetDin.innerHTML = `<small style="color:var(--text-muted);">Total: ${fmt(totalDinheiro)} (${pctDinheiro}% dos gastos)</small>`;

    // 3. MÉDIAS DE GASTOS POR CATEGORIA E COMPARATIVO COM O MÊS ATUAL
    const catAveragesContainer = document.getElementById('an-category-averages-cards');
    if (catAveragesContainer) {
        catAveragesContainer.innerHTML = '';

        // Gasto realizado no mês atual (até hoje) para comparativo
        const mesAtualDespesas = filterCurrentMonthRealized(globalData, {
            tipoVal: 'DESPESA',
            catVal: 'all',
            subVal,
            tagVal,
            payVal,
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
        despesasPeriodo.forEach(d => {
            const cat = d.category || 'Outros';
            if (!catMap[cat]) catMap[cat] = { total: 0, count: 0, items: [] };
            catMap[cat].total += d.value;
            catMap[cat].count += 1;
            catMap[cat].items.push(d);
        });

        // Adiciona também categorias com gastos no mês atual que não tiveram no período histórico
        Object.keys(mesAtualCatMap).forEach(cat => {
            if (!catMap[cat]) {
                catMap[cat] = { total: 0, count: 0, items: [] };
            }
        });

        const sortedCatKeys = Object.keys(catMap).sort((a, b) => {
            if (catMap[b].total !== catMap[a].total) {
                return catMap[b].total - catMap[a].total;
            }
            return (mesAtualCatMap[b] || 0) - (mesAtualCatMap[a] || 0);
        });

        if (sortedCatKeys.length === 0) {
            catAveragesContainer.innerHTML = '<div style="color:var(--text-muted); font-size:0.85rem; padding:0.5rem; grid-column: 1 / -1;">Nenhuma despesa registrada no período para calcular médias de categorias.</div>';
        } else {
            sortedCatKeys.forEach(catName => {
                const info = catMap[catName];
                const catMedia = calcMedia(info.total, info.count);
                const catMediaMensal = calculateAverageValue(info.total, info.count, 'mes', numMesesPeriodo, numDiasPeriodo);
                const catPct = totalDespesas > 0 ? ((info.total / totalDespesas) * 100).toFixed(1) : 0;
                const gastoMesAtual = mesAtualCatMap[catName] || 0;

                // Comparação entre a média mensal do período e o gasto realizado no mês atual até hoje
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

    // 4. FILTRA PARA A TABELA DE DETALHES
    let filtered = baseFiltered;

    if (tipoVal !== 'all') {
        filtered = filtered.filter(d => d.type === tipoVal);
    }
    if (catVal !== 'all') {
        filtered = filtered.filter(d => normalizeCatalogName(d.category) === normalizeCatalogName(catVal));
    }
    if (subVal !== 'all') {
        filtered = filtered.filter(d => normalizeCatalogName(d.subCat) === normalizeCatalogName(subVal));
    }
    if (tagVal !== 'all') {
        filtered = filtered.filter(d => (d.tags || []).some(t => normalizeCatalogName(t) === normalizeCatalogName(tagVal)));
    }
    if (payVal !== 'all') {
        filtered = filtered.filter(d => d.pagamento === payVal);
    }
    if (cardVal !== 'all') {
        filtered = filtered.filter(d => d.cartao === cardVal);
    }
    if (!isNaN(minVal)) {
        filtered = filtered.filter(d => d.value >= minVal);
    }
    if (!isNaN(maxVal)) {
        filtered = filtered.filter(d => d.value <= maxVal);
    }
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

    const kpiMediaEl = document.getElementById('an-kpi-media');
    if (kpiMediaEl) kpiMediaEl.innerText = fmt(media);

    const kpiQtdEl = document.getElementById('an-kpi-qtd');
    if (kpiQtdEl) kpiQtdEl.innerText = qtd;

    const tbody = document.getElementById('analiseTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:1rem;">Nenhum lançamento encontrado para a combinação de filtros.</td></tr>`;
        return;
    }

    filtered.sort((a,b) => b.date - a.date).forEach(item => {
        const tr = document.createElement('tr');
        let meioInfo = item.pagamento === 'Cartão de Crédito' ? (escapeHtml(item.cartao) || 'Cartão') : escapeHtml(item.pagamento);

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
            <td class="cell-cat">${escapeHtml(item.category)} ${item.subCat ? '<br><small style="color:var(--text-muted);">('+escapeHtml(item.subCat)+')</small>' : ''}</td>
            <td class="cell-meio"><span style="font-size:0.75rem; background:var(--bg-color); padding:2px 8px; border-radius:4px; font-weight:600;">${meioInfo}</span></td>
            <td class="cell-val" style="font-weight:700; color:${badge.color};">${fmt(item.value)}</td>
            <td class="cell-actions" style="text-align: center; white-space: nowrap;">
                <button class="action-icon-btn" title="Editar" onclick="editTransaction('${item.id}')">✏️</button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    const anMesVal = document.getElementById('an_mes')?.value || 'all';
    renderSmartInsights(anMesVal);
}
