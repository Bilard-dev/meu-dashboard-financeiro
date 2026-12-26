// Aba Previsão Financeira 2.0 e Simulador de Compras
/* ==========================================================
   🔮 PREVISÃO FINANCEIRA 2.0 — MOTOR & INTERFACE (MODERNIZADO)
   ========================================================== */
/* Estado reativo inicializado no bloco global principal (topo do script) */
let forecastSimulation = null;
let currentForecastMonthItems = [];

function getEstimatedMonthlyIncome() {
    const incomeTxs = (globalData || []).filter(d => d.type === 'RECEITA');
    if (incomeTxs.length === 0) return 0;
    const byMonth = {};
    incomeTxs.forEach(d => {
        const key = `${d.year}-${d.month}`;
        byMonth[key] = (byMonth[key] || 0) + (d.value || 0);
    });
    const values = Object.values(byMonth);
    if (values.length === 0) return 0;
    const recent = values.slice(-3);
    const sum = recent.reduce((a, b) => a + b, 0);
    return Math.round(sum / recent.length);
}

function toggleForecastSimulator() {
    const box = document.getElementById('forecastSimulatorBox');
    if (!box) return;
    const isHidden = box.style.display === 'none';
    box.style.display = isHidden ? 'block' : 'none';
    if (isHidden) {
        const descInput = document.getElementById('sim_desc');
        if (descInput) descInput.focus();
    }
}

function applyForecastSimulation() {
    const desc = (document.getElementById('sim_desc')?.value || 'Nova Compra').trim();
    const val = parseFloat(document.getElementById('sim_valor')?.value || 0);
    const parcelas = parseInt(document.getElementById('sim_parcelas')?.value || 1, 10);
    const feedback = document.getElementById('simFeedback');

    if (isNaN(val) || val <= 0) {
        if (feedback) {
            feedback.innerText = '⚠️ Digite um valor válido maior que zero.';
            feedback.style.display = 'block';
        }
        return;
    }

    const parcelaVal = Math.round((val / parcelas) * 100) / 100;
    forecastSimulation = { desc, val, parcelas, parcelaVal };

    if (feedback) {
        feedback.innerHTML = `Simulação ativa: <b>${parcelas}x de ${fmt(parcelaVal)}</b> adicionadas às projeções.`;
        feedback.style.display = 'block';
    }
    renderForecastTab();
}

function clearForecastSimulation() {
    forecastSimulation = null;
    const descEl = document.getElementById('sim_desc');
    const valEl = document.getElementById('sim_valor');
    const feedback = document.getElementById('simFeedback');
    if (descEl) descEl.value = '';
    if (valEl) valEl.value = '';
    if (feedback) { feedback.style.display = 'none'; feedback.innerText = ''; }
    renderForecastTab();
}

function getFinancialForecast(startYm, horizonMonths = 6) {
    return calculateFinancialForecast(startYm, horizonMonths, globalData, globalCreditSettlements, globalSubscriptions);
}

function setForecastHorizon(months) {
    currentForecastHorizon = months;
    [3, 6, 12].forEach(h => {
        const btn = document.getElementById(`btnHorizon${h}`);
        if (btn) {
            if (h === months) {
                btn.classList.add('active');
                btn.style.background = 'var(--primary)';
                btn.style.color = 'white';
            } else {
                btn.classList.remove('active');
                btn.style.background = 'transparent';
                btn.style.color = 'var(--text-main)';
            }
        }
    });
    renderForecastTab();
}

function filterForecastItemsList(term) {
    const tbody = document.getElementById('forecastItemsTableBody');
    if (!tbody || !currentForecastMonthItems) return;
    const clean = (term || '').trim().toLowerCase();
    const filtered = clean === ''
        ? currentForecastMonthItems
        : currentForecastMonthItems.filter(i =>
            (i.desc || '').toLowerCase().includes(clean) ||
            (i.category || '').toLowerCase().includes(clean) ||
            (i.cartao || '').toLowerCase().includes(clean) ||
            (i.parcela || '').toLowerCase().includes(clean)
        );
    renderForecastItemsRows(filtered);
}

function renderForecastItemsRows(items) {
    const tbody = document.getElementById('forecastItemsTableBody');
    const countEl = document.getElementById('forecastItemsCount');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (countEl) countEl.innerText = `${items.length} itens encontrados`;

    if (items.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:1rem;">Nenhum lançamento previsto para este mês.</td></tr>`;
        return;
    }

    items.sort((a,b) => b.date - a.date).forEach(item => {
        const tr = document.createElement('tr');
        const meioInfo = item.pagamento === 'Cartão de Crédito' ? (item.cartao || 'Cartão') : item.pagamento;
        const isQuitado = item.isLiquidado;
        const isParcial = item.isLiquidadoParcial;
        let statusBadge = `<span class="tag-status tag-open" style="font-size:0.75rem;">${escapeHtml(item.parcelaExibida || 'À vista')}</span>`;
        if (isQuitado) {
            statusBadge += ` <span class="tag-status tag-done" style="font-size:0.7rem; margin-left:4px;" title="Obrigação liquidada antecipadamente">Quitado</span>`;
        } else if (isParcial) {
            statusBadge += ` <span class="tag-status tag-warning" style="font-size:0.7rem; margin-left:4px;" title="Liquidação parcial de ${fmt(item.valorLiquidado)}">Parcial</span>`;
        }

        let valHtml = '';
        if (isQuitado) {
            valHtml = `<span style="font-weight:700; color:var(--text-muted); text-decoration:line-through; font-size:0.8rem; margin-right:4px;">${fmt(item.valorOriginal)}</span><span style="font-weight:700; color:var(--success);">${fmt(0)}</span>`;
        } else if (isParcial) {
            valHtml = `<span style="font-weight:700; color:var(--danger);">${fmt(item.obrigacaoRestante)}</span> <small style="font-size:0.7rem; color:var(--text-muted); display:block;">(${fmt(item.valorLiquidado)} quitado)</small>`;
        } else {
            valHtml = `<span style="font-weight:700; color:var(--danger);">${fmt(item.obrigacaoRestante ?? item.value)}</span>`;
        }

        tr.innerHTML = `
            <td class="cell-date">${item.date.toLocaleDateString('pt-BR')}</td>
            <td class="cell-desc" style="font-weight:600;">${escapeHtml(item.desc)}</td>
            <td class="cell-meio"><span style="font-size:0.75rem; background:var(--bg); padding:2px 8px; border-radius:4px; font-weight:600; border:1px solid var(--line);">${escapeHtml(meioInfo || 'Geral')}</span></td>
            <td class="cell-cat">${escapeHtml(item.category)}</td>
            <td class="cell-parcela">${statusBadge}</td>
            <td class="cell-val">${valHtml}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderForecastTab() {
    const startYm = document.getElementById('monthSelector')?.value || `${new Date().getFullYear()}-${new Date().getMonth()}`;
    const forecastData = getFinancialForecast(startYm, currentForecastHorizon);

    const gridEl = document.getElementById('forecastMonthGrid');
    const totalComprometidoHorizonte = forecastData.reduce((acc, m) => acc + m.totalComprometido, 0);

    // 0. KPIs Executivos do Topo
    const totalEl = document.getElementById('forecastTotalHorizonte');
    if (totalEl) totalEl.innerText = fmt(totalComprometidoHorizonte);

    const mediaEl = document.getElementById('forecastMediaMensal');
    const mediaMensal = forecastData.length > 0 ? (totalComprometidoHorizonte / forecastData.length) : 0;
    if (mediaEl) mediaEl.innerText = fmt(mediaMensal);

    const picoMonth = forecastData.reduce((prev, curr) => (!prev || curr.totalComprometido > prev.totalComprometido ? curr : prev), null);
    const picoMesEl = document.getElementById('forecastMesPico');
    const picoValEl = document.getElementById('forecastMesPicoVal');
    if (picoMesEl && picoMonth) picoMesEl.innerText = picoMonth.shortLabel;
    if (picoValEl && picoMonth) picoValEl.innerText = `${fmt(picoMonth.totalComprometido)} (maior impacto)`;

    const estIncome = getEstimatedMonthlyIncome();
    const sobraEl = document.getElementById('forecastSobraTotal');
    const sobraCard = document.getElementById('forecastSobraCard');
    if (sobraEl) {
        if (estIncome > 0) {
            const totalSobra = (estIncome * forecastData.length) - totalComprometidoHorizonte;
            sobraEl.innerText = (totalSobra >= 0 ? '+' : '') + fmt(totalSobra);
            sobraEl.style.color = totalSobra >= 0 ? 'var(--green)' : 'var(--danger)';
        } else {
            sobraEl.innerText = 'R$ 0,00';
            sobraEl.style.color = 'var(--muted)';
        }
    }

    // Se o mês selecionado não estiver na lista ou for nulo, seleciona o primeiro
    if (!selectedForecastYm || !forecastData.some(m => m.yearMonth === selectedForecastYm)) {
        selectedForecastYm = forecastData[0]?.yearMonth || null;
    }

    // 1. Renderiza Cards Mensais
    if (!gridEl) return;
    gridEl.innerHTML = '';

    if (forecastData.length === 0 || totalComprometidoHorizonte === 0) {
        gridEl.innerHTML = `
            <div class="empty-state-box" style="grid-column: 1 / -1;">
                <div class="empty-state-icon">🔮</div>
                <p>Nenhum compromisso financeiro futuro identificado para este período.</p>
                <p class="empty-hint">Novas compras em cartão e parcelamentos aparecerão aqui automaticamente.</p>
            </div>
        `;
    } else {
        forecastData.forEach((m, idx) => {
            const card = document.createElement('div');
            const isSelected = m.yearMonth === selectedForecastYm;
            card.className = `forecast-month-card ${isSelected ? 'selected' : ''}`;
            card.onclick = () => {
                selectedForecastYm = m.yearMonth;
                renderForecastTab();
                const detailsEl = document.getElementById('forecastDetailsSection');
                if (detailsEl) detailsEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            };

            let confirmadosHtml = '';
            if (m.receitasConfirmadas > 0) {
                confirmadosHtml += `<div style="font-size:0.75rem; color:var(--success); margin-top:0.3rem;">• Receitas confirmadas: <b>${fmt(m.receitasConfirmadas)}</b></div>`;
            }
            if (m.investimentosConfirmados > 0) {
                confirmadosHtml += `<div style="font-size:0.75rem; color:var(--invest); margin-top:0.2rem;">• Aportes confirmados: <b>${fmt(m.investimentosConfirmados)}</b></div>`;
            }

            // Sobra prevista para o mês
            let cashflowHtml = '';
            const baseIncome = m.receitasConfirmadas > 0 ? m.receitasConfirmadas : estIncome;
            if (baseIncome > 0) {
                const sobraMes = baseIncome - m.totalComprometido;
                cashflowHtml = `
                    <div style="margin-top:0.5rem; padding:4px 8px; border-radius:6px; background:${sobraMes >= 0 ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)'}; color:${sobraMes >= 0 ? 'var(--green)' : 'var(--danger)'}; font-size:0.75rem; font-weight:700; display:flex; justify-content:space-between; align-items:center;">
                        <span>Sobra Prevista:</span>
                        <b>${sobraMes >= 0 ? '+' : ''}${fmt(sobraMes)}</b>
                    </div>
                `;
            }

            // Simulação ativa (se aplicável ao mês)
            let simHtml = '';
            if (forecastSimulation && idx < forecastSimulation.parcelas) {
                simHtml = `
                    <div style="margin-top:4px; font-size:0.72rem; color:var(--yellow); font-weight:700;">
                        + ${fmt(forecastSimulation.parcelaVal)} (simulado: ${escapeHtml(forecastSimulation.desc)})
                    </div>
                `;
            }

            const badgeText = m.isCurrentMonth ? 'Mês Corrente' : 'Futuro';
            const badgeClass = m.isCurrentMonth ? 'tag-done' : 'tag-open';
            const selectedIndicator = isSelected
                ? '<div style="font-size:0.7rem; color:var(--blue); font-weight:700; text-align:center; margin-top:6px;">👇 Selecionado</div>'
                : '';

            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.4rem;">
                    <span style="font-weight:700; font-size:0.95rem; color:var(--text);">${escapeHtml(m.label)}</span>
                    <span class="tag-status ${badgeClass}" style="font-size:0.7rem;">${badgeText}</span>
                </div>
                <div style="font-size:1.35rem; font-weight:800; color:var(--danger); margin-bottom:0.4rem;">
                    ${fmt(m.totalComprometido)}
                </div>
                <div style="font-size:0.75rem; color:var(--muted); border-top:1px dashed var(--line); padding-top:0.4rem;">
                    <div>Cartão/Faturas: <b>${fmt(m.totalCartao)}</b></div>
                    ${m.totalParcelas > 0 ? `<div>Parcelas: <b>${fmt(m.totalParcelas)}</b></div>` : ''}
                </div>
                ${confirmadosHtml}
                ${cashflowHtml}
                ${simHtml}
                ${selectedIndicator}
            `;
            gridEl.appendChild(card);
        });
    }

    // 2. Renderiza Gráfico Chart.js
    const chartCanvas = document.getElementById('forecastChart');
    if (chartCanvas) {
        if (charts.forecast) {
            charts.forecast.destroy();
            charts.forecast = null;
        }

        const isLight = document.body.classList.contains('light-theme');
        const tickColor = isLight ? '#475569' : '#94a3b8';
        const gridColor = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.12)';
        const defaultBarColor = isLight ? '#cbd5e1' : '#475569';

        const labels = forecastData.map(m => m.shortLabel);
        const values = forecastData.map(m => m.totalComprometido);
        const bgColors = forecastData.map(m => m.yearMonth === selectedForecastYm ? '#3b82f6' : defaultBarColor);

        charts.forecast = new Chart(chartCanvas, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Total Comprometido (R$)',
                    data: values,
                    backgroundColor: bgColors,
                    borderRadius: 6,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return 'Comprometido: ' + fmt(context.parsed.y);
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: { color: tickColor },
                        grid: { display: false }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            color: tickColor,
                            callback: function(value) { return 'R$ ' + value; }
                        },
                        grid: { color: gridColor }
                    }
                },
                onClick: (e, active) => {
                    if (active.length > 0) {
                        const clickedIndex = active[0].index;
                        if (forecastData[clickedIndex]) {
                            selectedForecastYm = forecastData[clickedIndex].yearMonth;
                            renderForecastTab();
                        }
                    }
                }
            }
        });
    }

    // 3. Renderiza Drill-Down do Mês Selecionado
    const selectedMonthData = forecastData.find(m => m.yearMonth === selectedForecastYm) || forecastData[0];
    if (selectedMonthData) {
        renderForecastDetails(selectedMonthData);
    }
}

function renderForecastDetails(m) {
    const section = document.getElementById('forecastDetailsSection');
    if (!section) return;
    section.style.display = 'block';

    document.getElementById('forecastDetailTitle').innerText = `Detalhamento: ${m.label}`;
    const badgeEl = document.getElementById('forecastDetailBadge');
    if (badgeEl) {
        badgeEl.innerText = m.isCurrentMonth ? 'Mês Corrente' : 'Projeção Futura';
        badgeEl.className = `tag-status ${m.isCurrentMonth ? 'tag-done' : 'tag-open'}`;
    }

    document.getElementById('fdetail-total').innerText = fmt(m.totalComprometido);
    document.getElementById('fdetail-cartoes').innerText = fmt(m.totalCartao);
    document.getElementById('fdetail-parcelas').innerText = fmt(m.totalParcelas);

    // Alerta de Alívio (parcelas que terminam neste mês)
    const endingInstallments = (m.items || []).filter(item => {
        if (!item.parcela || !item.parcela.includes('/')) return false;
        const [cur, tot] = item.parcela.split('/').map(Number);
        return !isNaN(cur) && !isNaN(tot) && cur === tot && tot > 1;
    });
    const reliefBox = document.getElementById('forecastReliefNotice');
    const reliefText = document.getElementById('forecastReliefText');
    if (reliefBox && reliefText) {
        if (endingInstallments.length > 0) {
            const freedVal = endingInstallments.reduce((acc, it) => acc + (it.obrigacaoRestante || it.value || 0), 0);
            reliefText.innerHTML = `<b>Alívio orçamentário:</b> ${endingInstallments.length} parcelamento(s) encerram neste mês! Você terá <b>+${fmt(freedVal)}/mês</b> liberados no orçamento a partir do mês seguinte.`;
            reliefBox.style.display = 'flex';
        } else {
            reliefBox.style.display = 'none';
        }
    }

    // Confirmados
    const confContainer = document.getElementById('forecastConfirmadosContainer');
    if (confContainer) {
        if (m.receitasConfirmadas > 0 || m.investimentosConfirmados > 0) {
            confContainer.style.display = 'block';
            let confHtml = '<div style="background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:0.8rem 1rem; display:flex; gap:1.5rem; flex-wrap:wrap;">';
            if (m.receitasConfirmadas > 0) {
                confHtml += `<div><span style="font-size:0.8rem; color:var(--muted);">Receitas Confirmadas no Banco:</span> <b style="color:var(--success); font-size:1rem; margin-left:4px;">${fmt(m.receitasConfirmadas)}</b></div>`;
            }
            if (m.investimentosConfirmados > 0) {
                confHtml += `<div><span style="font-size:0.8rem; color:var(--muted);">Aportes Confirmados no Banco:</span> <b style="color:var(--invest); font-size:1rem; margin-left:4px;">${fmt(m.investimentosConfirmados)}</b></div>`;
            }
            confHtml += '</div>';
            confContainer.innerHTML = confHtml;
        } else {
            confContainer.style.display = 'none';
            confContainer.innerHTML = '';
        }
    }

    // Breakdown por Cartão com barras de progresso
    const byCardList = document.getElementById('forecastByCardList');
    if (byCardList) {
        const cardEntries = Object.entries(m.byCard);
        if (cardEntries.length === 0) {
            byCardList.innerHTML = '<p style="color:var(--muted); font-size:0.85rem; margin:0;">Nenhum gasto em cartão para este mês.</p>';
        } else {
            byCardList.innerHTML = cardEntries.map(([name, val]) => {
                const pct = m.totalCartao > 0 ? Math.min(100, Math.round((val / m.totalCartao) * 100)) : 0;
                return `
                    <div style="margin-bottom:0.6rem;">
                        <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.85rem; margin-bottom:2px;">
                            <span>💳 ${escapeHtml(name)}</span>
                            <span style="font-weight:700; color:var(--text); font-size:0.85rem;">${fmt(val)} <small style="color:var(--muted); font-weight:500;">(${pct}%)</small></span>
                        </div>
                        <div style="background:var(--line); height:5px; border-radius:3px; overflow:hidden;">
                            <div style="background:var(--blue); height:100%; width:${pct}%; border-radius:3px;"></div>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    // Breakdown por Categoria com barras de progresso
    const byCatList = document.getElementById('forecastByCategoryList');
    if (byCatList) {
        const catEntries = Object.entries(m.byCategory);
        if (catEntries.length === 0) {
            byCatList.innerHTML = '<p style="color:var(--muted); font-size:0.85rem; margin:0;">Nenhum gasto categorizado para este mês.</p>';
        } else {
            byCatList.innerHTML = catEntries.map(([name, val]) => {
                const pct = m.totalComprometido > 0 ? Math.min(100, Math.round((val / m.totalComprometido) * 100)) : 0;
                return `
                    <div style="margin-bottom:0.6rem;">
                        <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.85rem; margin-bottom:2px;">
                            <span>🏷️ ${escapeHtml(name)}</span>
                            <span style="font-weight:700; color:var(--text); font-size:0.85rem;">${fmt(val)} <small style="color:var(--muted); font-weight:500;">(${pct}%)</small></span>
                        </div>
                        <div style="background:var(--line); height:5px; border-radius:3px; overflow:hidden;">
                            <div style="background:var(--violet); height:100%; width:${pct}%; border-radius:3px;"></div>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    // Salva itens do mês e renderiza tabela
    currentForecastMonthItems = m.items || [];
    const searchInput = document.getElementById('forecastItemSearch');
    if (searchInput) searchInput.value = '';
    renderForecastItemsRows(currentForecastMonthItems);
}
