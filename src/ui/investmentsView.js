// Aba Carteira de Investimentos: KPIs, Gráficos e Consolidado
function renderInvestmentsTab() {
    const periodVal = document.getElementById('investPeriodSelector')?.value || 'all';
    const catVal = document.getElementById('investCatSelector')?.value || 'todos';
    const subcatVal = document.getElementById('investTypeSelector')?.value || 'todos';
    const searchVal = normalizeText(document.getElementById('investSearchInput')?.value || '');

    const allInvest = globalData.filter(d => d.type === 'INVESTIMENTO');
    const totalHistorico = allInvest.reduce((a, b) => a + b.value, 0);

    // Filtragem
    let filtered = allInvest;
    if (periodVal !== 'all') {
        filtered = filtered.filter(d => `${d.year}-${d.month}` === periodVal);
    }
    if (catVal !== 'todos') {
        filtered = filtered.filter(d => d.category === catVal);
    }
    if (subcatVal !== 'todos') {
        filtered = filtered.filter(d => d.subCat === subcatVal);
    }
    if (searchVal) {
        filtered = filtered.filter(d => {
            const descNorm = normalizeText(d.desc);
            const catNorm = normalizeText(d.category);
            const subNorm = normalizeText(d.subCat);
            return descNorm.includes(searchVal) || catNorm.includes(searchVal) || subNorm.includes(searchVal);
        });
    }

    // Cálculos de KPIs
    const totalInvestido = filtered.reduce((a, b) => a + b.value, 0);
    const qtdAportes = filtered.length;
    const maiorAporte = qtdAportes > 0 ? Math.max(...filtered.map(d => d.value)) : 0;
    const mediaAporte = qtdAportes > 0 ? totalInvestido / qtdAportes : 0;

    const categoriasDistintas = [...new Set(filtered.map(d => d.category))].filter(Boolean);
    const qtdCategorias = categoriasDistintas.length;

    // Atualiza KPIs
    const kpiPatrimonio = document.getElementById('kpi-patrimonio-total');
    if (kpiPatrimonio) kpiPatrimonio.innerText = fmt(totalInvestido);

    const kpiMaior = document.getElementById('kpi-maior-aporte');
    if (kpiMaior) kpiMaior.innerText = fmt(maiorAporte);

    const kpiMedia = document.getElementById('kpi-media-aporte');
    if (kpiMedia) kpiMedia.innerText = fmt(mediaAporte);

    const kpiQtd = document.getElementById('kpi-qtd-aportes');
    if (kpiQtd) kpiQtd.innerText = qtdAportes;

    const kpiQtdCat = document.getElementById('kpi-qtd-categorias-invest');
    if (kpiQtdCat) kpiQtdCat.innerText = qtdCategorias;

    const kpiPatrimonioDet = document.getElementById('kpi-patrimonio-detalhe');
    if (kpiPatrimonioDet) {
        if (totalHistorico > 0 && periodVal !== 'all') {
            const pctHist = ((totalInvestido / totalHistorico) * 100).toFixed(1);
            kpiPatrimonioDet.innerHTML = `<small style="color:var(--text-muted);">${pctHist}% do total histórico (${fmt(totalHistorico)})</small>`;
        } else {
            kpiPatrimonioDet.innerHTML = `<small style="color:var(--text-muted);">100% do total histórico acumulado</small>`;
        }
    }

    const kpiMaiorDet = document.getElementById('kpi-maior-aporte-detalhe');
    if (kpiMaiorDet) {
        const itemMaior = filtered.find(d => d.value === maiorAporte);
        kpiMaiorDet.innerHTML = itemMaior ? `<small style="color:var(--text-muted);">${escapeHtml(itemMaior.desc || itemMaior.category)}</small>` : `<small style="color:var(--text-muted);">-</small>`;
    }

    const kpiMediaDet = document.getElementById('kpi-media-aporte-detalhe');
    if (kpiMediaDet) {
        kpiMediaDet.innerHTML = `<small style="color:var(--text-muted);">por operação realizada</small>`;
    }

    // Agrupamento por Categoria para Gráfico e Cards
    const baseForCategoryBreakdown = periodVal !== 'all' ? allInvest.filter(d => `${d.year}-${d.month}` === periodVal) : allInvest;
    const totalBaseCat = baseForCategoryBreakdown.reduce((a, b) => a + b.value, 0) || 1;

    const categoryStats = {};
    baseForCategoryBreakdown.forEach(item => {
        const cat = item.category || 'Outros';
        if (!categoryStats[cat]) {
            categoryStats[cat] = {
                total: 0,
                count: 0,
                subcats: new Set(),
                latestDate: item.date
            };
        }
        categoryStats[cat].total += item.value;
        categoryStats[cat].count += 1;
        if (item.subCat) categoryStats[cat].subcats.add(item.subCat);
        if (item.date > categoryStats[cat].latestDate) {
            categoryStats[cat].latestDate = item.date;
        }
    });

    const sortedCategories = Object.entries(categoryStats).sort((a, b) => b[1].total - a[1].total);

    // Renderiza Cards de Categoria
    const catCardsContainer = document.getElementById('investCategoryCards');
    const catCountEl = document.getElementById('investCatCount');
    if (catCountEl) catCountEl.innerText = `${sortedCategories.length} categoria${sortedCategories.length !== 1 ? 's' : ''}`;

    if (catCardsContainer) {
        catCardsContainer.innerHTML = '';
        if (sortedCategories.length === 0) {
            catCardsContainer.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:1rem; font-size:0.85rem;">Nenhuma categoria encontrada.</div>`;
        } else {
            sortedCategories.forEach(([catName, stats], index) => {
                const pct = ((stats.total / totalBaseCat) * 100).toFixed(1);
                const color = INVEST_PALETTE[index % INVEST_PALETTE.length];
                const isActive = catVal === catName;
                const subcatsList = Array.from(stats.subcats).slice(0, 3).join(', ');
                const extraSubcats = stats.subcats.size > 3 ? ` +${stats.subcats.size - 3}` : '';

                const card = document.createElement('div');
                card.className = `invest-category-card ${isActive ? 'active' : ''}`;
                card.onclick = () => filterInvestCategory(catName);
                card.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.35rem;">
                        <div style="display:flex; align-items:center; gap:0.5rem;">
                            <span style="display:inline-block; width:10px; height:10px; border-radius:50%; background-color:${color};"></span>
                            <strong style="font-size:0.9rem; color:var(--text-main);">${escapeHtml(catName)}</strong>
                            ${isActive ? '<span style="font-size:0.7rem; background:var(--invest); color:white; padding:1px 6px; border-radius:10px;">Filtro Ativo</span>' : ''}
                        </div>
                        <div style="text-align:right;">
                            <span style="font-weight:700; color:var(--invest); font-size:0.95rem;">${fmt(stats.total)}</span>
                            <small style="color:var(--text-muted); margin-left:0.35rem; font-weight:600;">(${pct}%)</small>
                        </div>
                    </div>
                    <div class="progress-bar-bg">
                        <div class="progress-bar-fill" style="width:${pct}%; background-color:${color};"></div>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:0.4rem; font-size:0.75rem; color:var(--text-muted);">
                        <span>${stats.count} aporte${stats.count > 1 ? 's' : ''}${subcatsList ? ` • ${escapeHtml(subcatsList)}${extraSubcats}` : ''}</span>
                        <span style="font-size:0.7rem;">Último: ${stats.latestDate.toLocaleDateString('pt-BR')}</span>
                    </div>
                `;
                catCardsContainer.appendChild(card);
            });
        }
    }

    // Renderiza Gráfico Donut de Categoria com Chart.js
    const chartCanvas = document.getElementById('investCategoryChart');
    if (chartCanvas) {
        if (charts.investCategory) {
            charts.investCategory.destroy();
            charts.investCategory = null;
        }

        if (sortedCategories.length > 0) {
            const isDark = !document.body.classList.contains('light-theme');
            const textColor = isDark ? '#cbd5e1' : '#334155';

            charts.investCategory = new Chart(chartCanvas, {
                type: 'doughnut',
                data: {
                    labels: sortedCategories.map(c => c[0]),
                    datasets: [{
                        data: sortedCategories.map(c => c[1].total),
                        backgroundColor: sortedCategories.map((c, i) => INVEST_PALETTE[i % INVEST_PALETTE.length]),
                        borderWidth: 2,
                        borderColor: isDark ? '#1e293b' : '#ffffff'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: {
                                color: textColor,
                                boxWidth: 12,
                                padding: 10,
                                font: { size: 11 }
                            }
                        },
                        tooltip: {
                            callbacks: {
                                label: function(ctx) {
                                    const val = ctx.raw || 0;
                                    const p = ((val / totalBaseCat) * 100).toFixed(1);
                                    return ` ${ctx.label}: ${fmt(val)} (${p}%)`;
                                }
                            }
                        }
                    },
                    onClick: (e, active) => {
                        if (active.length > 0 && charts.investCategory) {
                            const clickedCat = charts.investCategory.data.labels[active[0].index];
                            filterInvestCategory(clickedCat);
                        }
                    }
                }
            });
        }
    }

    // Renderiza Gráfico de Evolução Mensal com Chart.js
    const evolCanvas = document.getElementById('investEvolutionChart');
    if (evolCanvas) {
        if (charts.investEvolution) {
            charts.investEvolution.destroy();
            charts.investEvolution = null;
        }

        const monthlyStats = {};
        allInvest.forEach(item => {
            const key = `${item.year}-${String(item.month + 1).padStart(2, '0')}`;
            monthlyStats[key] = (monthlyStats[key] || 0) + item.value;
        });

        const sortedMonths = Object.keys(monthlyStats).sort();
        const displayMonths = sortedMonths.slice(-12);

        if (displayMonths.length > 0) {
            const isDark = !document.body.classList.contains('light-theme');
            const textColor = isDark ? '#94a3b8' : '#64748b';
            const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';

            const labels = displayMonths.map(ym => {
                const [y, m] = ym.split('-');
                return `${monthNamesBR[parseInt(m) - 1].substring(0, 3)}/${y.substring(2)}`;
            });
            const values = displayMonths.map(ym => monthlyStats[ym]);

            charts.investEvolution = new Chart(evolCanvas, {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Aporte Mensal (R$)',
                        data: values,
                        backgroundColor: 'rgba(16, 185, 129, 0.75)',
                        borderColor: '#10b981',
                        borderWidth: 1,
                        borderRadius: 4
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
                                    return ` Aporte: ${fmt(ctx.raw || 0)}`;
                                }
                            }
                        }
                    },
                    scales: {
                        x: {
                            grid: { display: false },
                            ticks: { color: textColor, font: { size: 11 } }
                        },
                        y: {
                            grid: { color: gridColor },
                            ticks: {
                                color: textColor,
                                font: { size: 10 },
                                callback: function(v) { return 'R$ ' + v.toLocaleString('pt-BR'); }
                            }
                        }
                    }
                }
            });
        }
    }

    // Renderiza Tabela Consolidada por Subcategoria / Ativo
    const summaryTbody = document.getElementById('investSummaryTableBody');
    const subcatCountEl = document.getElementById('investSubcatCount');

    const subcatStats = {};
    filtered.forEach(item => {
        const sub = item.subCat || 'Geral';
        const cat = item.category || 'Outros';
        const key = `${cat}___${sub}`;
        if (!subcatStats[key]) {
            subcatStats[key] = {
                subcat: sub,
                cat: cat,
                total: 0,
                count: 0,
                latestDate: item.date
            };
        }
        subcatStats[key].total += item.value;
        subcatStats[key].count += 1;
        if (item.date > subcatStats[key].latestDate) {
            subcatStats[key].latestDate = item.date;
        }
    });

    const sortedSubcats = Object.values(subcatStats).sort((a, b) => b.total - a.total);
    if (subcatCountEl) subcatCountEl.innerText = `${sortedSubcats.length} ativo${sortedSubcats.length !== 1 ? 's' : ''}`;

    if (summaryTbody) {
        summaryTbody.innerHTML = '';
        if (sortedSubcats.length === 0) {
            summaryTbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:1rem;">Nenhum ativo para o filtro atual.</td></tr>`;
        } else {
            sortedSubcats.forEach(s => {
                const pct = ((s.total / (totalInvestido || 1)) * 100).toFixed(1);
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td class="cell-asset" style="font-weight:600;"><span style="background:var(--bg-color); padding:3px 8px; border-radius:4px; border:1px solid var(--border);">${escapeHtml(s.subcat)}</span></td>
                    <td class="cell-cat">${escapeHtml(s.cat)}</td>
                    <td class="cell-val" style="color:var(--invest); font-weight:700;">${fmt(s.total)}</td>
                    <td class="cell-progress">
                        <div style="display:flex; align-items:center; gap:0.5rem;">
                            <div class="progress-bar-bg" style="width:70px; height:6px; margin:0;">
                                <div class="progress-bar-fill" style="width:${pct}%; background-color:var(--invest);"></div>
                            </div>
                            <span style="font-size:0.8rem; font-weight:600; color:var(--text-muted);">${pct}%</span>
                        </div>
                    </td>
                    <td class="cell-count" style="text-align:center; font-weight:600;">${s.count}</td>
                    <td class="cell-date" style="font-size:0.85rem; color:var(--text-muted);">${s.latestDate.toLocaleDateString('pt-BR')}</td>
                `;
                summaryTbody.appendChild(tr);
            });
        }
    }

    // Renderiza Tabela Detalhada de Lançamentos
    const tbody = document.getElementById('investTableBody');
    const rowCountEl = document.getElementById('investRowCount');
    if (rowCountEl) rowCountEl.innerText = `${filtered.length} registro${filtered.length !== 1 ? 's' : ''}`;

    if (tbody) {
        tbody.innerHTML = '';
        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:1.5rem;">Nenhum investimento registrado para os filtros selecionados.</td></tr>`;
            return;
        }

        filtered.sort((a, b) => b.date - a.date).forEach(item => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td class="cell-date">${item.date.toLocaleDateString('pt-BR')}</td>
                <td class="cell-desc" style="font-weight:600;">${escapeHtml(item.desc)}</td>
                <td class="cell-subcat"><span style="background:var(--bg-color); padding:2px 8px; border-radius:4px; border:1px solid var(--border); font-size:0.8rem;">${escapeHtml(item.subCat || 'Geral')}</span></td>
                <td class="cell-cat">${escapeHtml(item.category)}</td>
                <td class="cell-val" style="color:var(--invest); font-weight:700;">${fmt(item.value)}</td>
                <td class="cell-actions" style="text-align: center; white-space:nowrap;">
                    <button class="action-icon-btn" title="Editar" onclick="editTransaction('${item.id}')">✏️</button>
                    <button class="action-icon-btn" title="Excluir" onclick="deleteTransaction('${item.id}')">🗑️</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }
}
