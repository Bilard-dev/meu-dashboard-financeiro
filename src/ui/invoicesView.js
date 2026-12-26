// Aba Faturas & Parcelas 2.0, Quitação Antecipada e Assinaturas Recorrentes
/* ==========================================================
   LÓGICA DE FATURAS 2.0 (MODERNIZADA & EXECUTIVA)
   ========================================================== */
function changeFaturaMonthOffset(delta) {
    const select = document.getElementById('faturaMonthSelector');
    if (!select || !select.options || select.options.length === 0) return;
    const currentIndex = select.selectedIndex;
    const nextIndex = currentIndex + delta;
    if (nextIndex >= 0 && nextIndex < select.options.length) {
        select.selectedIndex = nextIndex;
        renderParcelasTab();
    }
}

function setParcelasTypeFilter(type) {
    const select = document.getElementById('parcelasTypeFilter');
    if (select) {
        if (select.value === type && type !== 'all') {
            select.value = 'all';
        } else {
            select.value = type;
        }
        updateParcelasTypeChips();
        renderParcelasTab();
    }
}

function updateParcelasTypeChips() {
    const currentVal = document.getElementById('parcelasTypeFilter')?.value || 'all';
    document.querySelectorAll('#parcelasTypeChipsGroup .fatura-chip').forEach(chip => {
        chip.classList.toggle('active', chip.dataset.type === currentVal);
    });
    document.querySelectorAll('#parcelasTypeButtons .fatura-filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.type === currentVal);
    });
    const cardParc = document.getElementById('faturaMiniKpiParcelados');
    if (cardParc) cardParc.classList.toggle('active', currentVal === 'parcelado');
    const cardAvista = document.getElementById('faturaMiniKpiAvista');
    if (cardAvista) cardAvista.classList.toggle('active', currentVal === 'avista');
}

function getCardDotColor(cardName) {
    if (!cardName) return '#94a3b8';
    const norm = cardName.trim().toLowerCase();
    if (norm.includes('ml') || norm.includes('mercado')) return '#38bdf8';
    if (norm.includes('nu') || norm.includes('nubank')) return '#a78bfa';
    if (norm.includes('pix')) return '#34d399';
    return '#94a3b8';
}

function getCategoryIconSvg(cat) {
    const norm = (cat || '').trim().toLowerCase();
    if (norm.includes('present')) {
        return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13"/><path d="M3 12h18"/><path d="M12 8c-2-3-5-2-5 0s5 3 5 3 5-1 5-3-3-3-5 0z"/></svg>';
    }
    if (norm.includes('esport') || norm.includes('academia') || norm.includes('fitness')) {
        return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>';
    }
    if (norm.includes('vestu') || norm.includes('roupa') || norm.includes('calcado') || norm.includes('calçado')) {
        return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12l-8 8-9-9V3h8l9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>';
    }
    if (norm.includes('saud') || norm.includes('saúde') || norm.includes('farm') || norm.includes('medic') || norm.includes('dent')) {
        return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
    }
    if (norm.includes('assin') || norm.includes('stream') || norm.includes('recorr')) {
        return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/></svg>';
    }
    if (norm.includes('lazer') || norm.includes('casal') || norm.includes('rest') || norm.includes('viag')) {
        return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15 8.5 22 9.3 17 14 18.5 21 12 17.5 5.5 21 7 14 2 9.3 9 8.5 12 2"/></svg>';
    }
    if (norm.includes('alim') || norm.includes('mercado') || norm.includes('super')) {
        return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>';
    }
    if (norm.includes('transp') || norm.includes('combust') || norm.includes('uber') || norm.includes('carro')) {
        return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="13" rx="2"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>';
    }
    if (norm.includes('educ') || norm.includes('curso') || norm.includes('livr')) {
        return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>';
}

function filterByCard(cardName) {
    const select = document.getElementById('parcelasCartaoFilter');
    if (!select) return;
    if (select.value === cardName || cardName === 'all') {
        select.value = 'all';
    } else {
        select.value = cardName;
    }
    renderParcelasTab();
}

function renderParcelasTab() {
    setupFaturaMonthSelector();
    setupParcelasFilterDropdowns();
    updateParcelasTypeChips();

    const monthSelector = document.getElementById('faturaMonthSelector');
    if (!monthSelector || !monthSelector.value) return;

    const selectedYm = monthSelector.value;

    // Filtros avançados da aba de parcelas
    const cartaoFilter = document.getElementById('parcelasCartaoFilter')?.value || 'all';
    const typeFilter = document.getElementById('parcelasTypeFilter')?.value || 'all';
    const catFilter = document.getElementById('parcelasCategoryFilter')?.value || 'all';
    const searchTerm = (document.getElementById('parcelasSearchInput')?.value || '').trim();

    const {
        targetYear,
        targetMonth,
        nextYear,
        nextMonth,
        totalFaturaSelecionada,
        totalFaturaBruta,
        totalLiquidadoNaCompetencia,
        totalFaturaSeguinte,
        totalAssinaturasProximaFatura = 0,
        totalRestanteFuturo,
        itemsNoMes,
        cartoesMap
    } = calculateInvoiceSummary(
        selectedYm,
        globalData,
        globalCreditSettlements,
        { cartao: cartaoFilter, type: typeFilter, category: catFilter, search: searchTerm },
        globalSubscriptions
    );

    // 1. TÍTULOS E VALORES DOS KPIS
    const selectedMonthName = (monthNamesBR && monthNamesBR[targetMonth]) || '';
    const nextMonthName = (monthNamesBR && monthNamesBR[nextMonth]) || '';

    const titleSelEl = document.getElementById('kpi-title-fatura-selecionada');
    if (titleSelEl) titleSelEl.innerText = `Fatura (${selectedMonthName}/${targetYear})`;

    const titleProxEl = document.getElementById('kpi-title-fatura-proxima');
    if (titleProxEl) titleProxEl.innerText = `Fatura (${nextMonthName}/${nextYear})`;

    const kpiFaturaAtualEl = document.getElementById('kpi-fatura-atual');
    if (kpiFaturaAtualEl) kpiFaturaAtualEl.innerText = fmt(totalFaturaSelecionada);

    const kpiFaturaProxEl = document.getElementById('kpi-fatura-proxima');
    if (kpiFaturaProxEl) kpiFaturaProxEl.innerText = fmt(totalFaturaSeguinte);

    const kpiRestanteEl = document.getElementById('kpi-parcela-total-restante');
    if (kpiRestanteEl) kpiRestanteEl.innerText = fmt(totalRestanteFuturo);

    // 2. METADADOS VISUAIS DOS KPIS
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    const statusBadgeEl = document.getElementById('faturaStatusBadge');
    if (statusBadgeEl) {
        if (totalFaturaSelecionada === 0 && totalLiquidadoNaCompetencia > 0) {
            statusBadgeEl.innerText = 'Paga';
            statusBadgeEl.className = 'fatura-status-badge settled';
        } else if (targetYear < currentYear || (targetYear === currentYear && targetMonth < currentMonth)) {
            statusBadgeEl.innerText = 'Fechada';
            statusBadgeEl.className = 'fatura-status-badge closed';
        } else {
            statusBadgeEl.innerText = 'Aberta';
            statusBadgeEl.className = 'fatura-status-badge';
        }
    }

    const totalAvista = itemsNoMes.filter(i => !i.isParcelado).reduce((a, b) => a + b.value, 0);
    const totalParcelado = itemsNoMes.filter(i => i.isParcelado).reduce((a, b) => a + b.value, 0);

    const subsPendingSummary = renderFaturaSubscriptionsUI({
        selectedYm,
        targetYear,
        targetMonth,
        cartaoFilter,
        typeFilter,
        catFilter,
        searchTerm,
        itemsNoMes,
        totalAssinaturasProximaFatura
    });

    const faturaBreakdownEl = document.getElementById('faturaAtualBreakdown');
    if (faturaBreakdownEl) {
        const pendingCardNote = subsPendingSummary.pendingCardTotal > 0
            ? ` • + ${fmt(subsPendingSummary.pendingCardTotal)} a cair`
            : '';
        faturaBreakdownEl.innerText = `${itemsNoMes.length} compra${itemsNoMes.length === 1 ? '' : 's'} • ${fmt(totalAvista)} à vista • ${fmt(totalParcelado)} parcelado${pendingCardNote}`;
    }

    const nextMonthSubEl = document.getElementById('faturaNextMonthSub');
    if (nextMonthSubEl) {
        nextMonthSubEl.innerText = totalAssinaturasProximaFatura > 0
            ? `Parcelas + ${fmt(totalAssinaturasProximaFatura)} assinaturas`
            : 'Parcelas já contratadas';
    }

    const nextTrendPill = document.getElementById('faturaNextTrendPill');
    if (nextTrendPill) {
        if (totalFaturaSelecionada > 0 && totalFaturaSeguinte > 0) {
            const diffSeg = ((totalFaturaSeguinte - totalFaturaSelecionada) / totalFaturaSelecionada) * 100;
            if (diffSeg < 0) {
                nextTrendPill.innerText = `${Math.abs(diffSeg).toFixed(0)}% mais leve`;
                nextTrendPill.style.color = 'var(--green)';
                nextTrendPill.style.background = 'rgba(76, 195, 138, 0.15)';
            } else if (diffSeg > 0) {
                nextTrendPill.innerText = `+${diffSeg.toFixed(0)}% vs atual`;
                nextTrendPill.style.color = 'var(--amber)';
                nextTrendPill.style.background = 'rgba(240, 184, 74, 0.15)';
            } else {
                nextTrendPill.innerText = 'Mesmo valor';
            }
        } else {
            nextTrendPill.innerText = 'Próximo Mês';
            nextTrendPill.style.color = 'var(--amber)';
            nextTrendPill.style.background = 'rgba(240, 184, 74, 0.15)';
        }
    }

    const totalPendenteSub = document.getElementById('faturaTotalPendenteSub');
    if (totalPendenteSub) {
        const numParcelados = itemsNoMes.filter(i => i.isParcelado).length;
        totalPendenteSub.innerText = `${numParcelados} parcelamento${numParcelados === 1 ? '' : 's'} ativo${numParcelados === 1 ? '' : 's'}`;
    }

    // Indicador de Filtro Ativo por Cartão
    const filterIndicatorEl = document.getElementById('cartoesFilterIndicator');
    const filterActiveTextEl = document.getElementById('cartoesFilterActiveText');
    if (filterIndicatorEl && filterActiveTextEl) {
        if (cartaoFilter !== 'all') {
            filterIndicatorEl.style.display = 'inline-flex';
            filterActiveTextEl.innerText = `Filtrando por: ${cartaoFilter}`;
        } else {
            filterIndicatorEl.style.display = 'none';
        }
    }

    // 3. SEÇÃO GASTOS POR CARTÃO (FAIXA ÚNICA ENXUTA)
    const cartoesContainer = document.getElementById('cartoesSummaryContainer');
    if (cartoesContainer) {
        cartoesContainer.innerHTML = '';

        if (Object.keys(cartoesMap).length === 0) {
            cartoesContainer.innerHTML = '<div style="color:var(--muted); font-size:0.82rem; padding:2px 6px;">Nenhum gasto registrado nesta fatura.</div>';
        } else {
            Object.keys(cartoesMap).sort((a,b) => cartoesMap[b] - cartoesMap[a]).forEach(nome => {
                const val = cartoesMap[nome];
                const pct = totalFaturaSelecionada > 0 ? ((val / totalFaturaSelecionada) * 100).toFixed(1) : 0;
                const dotColor = getCardDotColor(nome);
                const cardCount = itemsNoMes.filter(i => (i.cartao || '').toLowerCase() === nome.toLowerCase()).length;
                const isSelected = cartaoFilter === nome;

                const card = document.createElement('button');
                card.type = 'button';
                card.className = `fatura-cc-card ${isSelected ? 'selected' : ''}`;
                card.title = `${nome}: ${fmt(val)} (${pct}%) — Clique para filtrar`;
                card.onclick = () => filterByCard(nome);

                card.innerHTML = `
                    <div class="fatura-cc-top">
                        <div class="fatura-cc-name-wrap">
                            <span class="fatura-card-dot" style="background: ${dotColor};"></span>
                            <span class="fatura-cc-name">${escapeHtml(nome)}</span>
                            <span class="fatura-cc-count">${cardCount}</span>
                        </div>
                        <div class="fatura-cc-right">
                            <span class="fatura-cc-value money">${fmt(val)}</span>
                            <span class="fatura-cc-pct">${pct}%</span>
                        </div>
                    </div>
                    <div class="fatura-cc-progress-bg">
                        <div class="fatura-cc-progress-fill" style="width: ${Math.min(100, Math.max(0, pct))}%; background: ${dotColor};"></div>
                    </div>
                `;
                cartoesContainer.appendChild(card);
            });
        }
    }

    // 4. TABELA DE COMPRAS DA FATURA (REDESIGN 2026)
    const getItemTime = (it) => {
        if (it.date instanceof Date && !isNaN(it.date)) return it.date.getTime();
        const raw = it.rawDate || it.date;
        return raw ? new Date(String(raw).slice(0, 10) + 'T12:00:00').getTime() : 0;
    };
    const filteredItemsNoMes = [...itemsNoMes];
    filteredItemsNoMes.sort((a, b) => getItemTime(b) - getItemTime(a));

    const countEl = document.getElementById('parcelasTableCount');
    if (countEl) countEl.innerText = `${filteredItemsNoMes.length} lançamento${filteredItemsNoMes.length === 1 ? '' : 's'}`;

    const fullMonthName = (MONTH_NAMES_FULL_BR && MONTH_NAMES_FULL_BR[targetMonth]) || (monthNamesBR && monthNamesBR[targetMonth]) || '';
    const capMonth = fullMonthName ? fullMonthName.charAt(0).toUpperCase() + fullMonthName.slice(1) : '';

    const faturaBadgeText = document.getElementById('parcelasFaturaBadgeText');
    if (faturaBadgeText) {
        faturaBadgeText.textContent = `Fatura ${capMonth}/${targetYear}`;
    }

    const miniValParc = document.getElementById('faturaMiniValParcelado');
    if (miniValParc) miniValParc.innerText = fmt(totalParcelado);

    const miniValAvista = document.getElementById('faturaMiniValAvista');
    if (miniValAvista) miniValAvista.innerText = fmt(totalAvista);

    const miniValRest = document.getElementById('faturaMiniValRestante');
    if (miniValRest) miniValRest.innerText = fmt(totalFaturaSelecionada);

    const tbody = document.getElementById('parcelasTableBody');
    tbody.innerHTML = '';

    if (filteredItemsNoMes.length === 0) {
        tbody.innerHTML = `
            <tr class="fatura-empty-row">
                <td colspan="7" style="text-align:center; color:var(--muted); padding:48px 16px; font-size:14px;">
                    Nenhum lançamento encontrado para a fatura de ${capMonth}/${targetYear}.
                </td>
            </tr>
        `;
    } else {
        const parceladosList = filteredItemsNoMes.filter(i => i.isParcelado && i.total > 1);
        const avistaList = filteredItemsNoMes.filter(i => !(i.isParcelado && i.total > 1));

        const renderRow = (item) => {
            const tr = document.createElement('tr');
            tr.className = 'fatura-grid-row fatura-item-row';

            const itemDateObj = item.date instanceof Date && !isNaN(item.date)
                ? item.date
                : new Date(String(item.rawDate || item.date).slice(0, 10) + 'T12:00:00');
            const d = String(itemDateObj.getDate()).padStart(2, '0');
            const m = String(itemDateObj.getMonth() + 1).padStart(2, '0');
            const dateShort = `${d}/${m}`;
            const fullDate = itemDateObj.toLocaleDateString('pt-BR');

            const cat = item.category || 'Geral';
            const catColor = getCatColor(cat);
            const catIconSvg = getCategoryIconSvg(cat);

            const cardName = item.cartao || 'Cartão';
            const cardDotColor = getCardDotColor(cardName);

            let parcelaHtml = '';
            let restanteHtml = '';

            if (item.isParcelado && item.total > 1) {
                const parsedFromLabel = typeof item.parcelaExibida === 'string' && item.parcelaExibida.includes('/')
                    ? parseInt(item.parcelaExibida.split('/')[0], 10)
                    : NaN;
                const currentParcela = Number.isFinite(item.parcelaNoMes)
                    ? item.parcelaNoMes
                    : (Number.isFinite(parsedFromLabel) ? parsedFromLabel : (item.initAtual || 1));
                const tot = Math.max(1, item.total || 1);
                const clampedCur = Math.min(tot, Math.max(1, currentParcela));
                const progressPct = Math.min(100, Math.round((clampedCur / tot) * 100));
                const faltam = Math.max(0, tot - clampedCur);
                const isLastInstallment = faltam === 0;
                const isPenultimate = faltam === 1;
                const isEarlySettled = !isLastInstallment && Number(item.restanteAposEsteMes || 0) <= 0;
                const progressStateClass = (isLastInstallment || isEarlySettled) ? 'is-done' : (isPenultimate ? 'is-almost' : '');
                const tooltipText = isLastInstallment
                    ? `Parcela ${clampedCur} de ${tot} (100%) — última parcela`
                    : `Parcela ${clampedCur} de ${tot} (${progressPct}%) — ${faltam === 1 ? 'falta 1 parcela após esta' : `restam ${faltam} parcelas após esta`}`;

                let barHtml = '';
                if (tot <= 12) {
                    const segs = Array.from({ length: tot }, (_, idx) => {
                        const filled = (idx + 1) <= clampedCur;
                        return `<span class="fatura-seg${filled ? ' is-filled' : ''}"></span>`;
                    }).join('');
                    barHtml = `<div class="fatura-parcela-segments ${progressStateClass}" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100" aria-label="${tooltipText}">${segs}</div>`;
                } else {
                    barHtml = `<div class="fatura-parcela-bar ${progressStateClass}" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100" aria-label="${tooltipText}"><i style="width: ${progressPct}%;"></i></div>`;
                }

                parcelaHtml = `
                    <div class="fatura-parcela-wrap" title="${tooltipText}">
                        <div class="fatura-parcela-head">
                            <span class="fatura-parcela-text">${escapeHtml(item.parcelaExibida || `${clampedCur}/${tot}`)}</span>
                            <span class="fatura-parcela-pct ${progressStateClass}">${progressPct}%</span>
                        </div>
                        ${barHtml}
                    </div>
                `;

                let restanteSubHtml = '';
                if (isLastInstallment) {
                    restanteSubHtml = `<span class="fatura-restante-sub is-done">✓ Última</span>`;
                } else if (isEarlySettled) {
                    restanteSubHtml = `<span class="fatura-restante-sub is-done">✓ Quitado</span>`;
                } else if (isPenultimate) {
                    restanteSubHtml = `<span class="fatura-restante-sub is-almost">falta 1</span>`;
                } else {
                    restanteSubHtml = `<span class="fatura-restante-sub">restam ${faltam}</span>`;
                }

                restanteHtml = `
                    <div class="fatura-restante-wrap">
                        <span class="fatura-restante-val money ${(isLastInstallment || isEarlySettled) ? 'is-muted' : ''}">${fmt(item.restanteAposEsteMes)}</span>
                        ${restanteSubHtml}
                    </div>
                `;
            } else {
                parcelaHtml = `
                    <div class="fatura-avista-wrap">
                        <svg class="fatura-lightning-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                            <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" fill="var(--amber)" stroke="var(--amber)" stroke-width="1"/>
                        </svg>
                        <span class="fatura-avista-text">À vista</span>
                    </div>
                `;
                restanteHtml = `
                    <div class="fatura-quitado-wrap">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="var(--green)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M20 6L9 17l-5-5"/>
                        </svg>
                        <span>Quitado</span>
                        <span style="display:none;" class="money">R$ 0,00</span>
                    </div>
                `;
            }

            const valHtml = `<span class="money fatura-val-text">${fmt(item.value)}</span>`;

            const actionsHtml = `
                <div class="fatura-actions-wrap">
                    <button type="button" class="fatura-action-btn edit-btn" aria-label="Editar ${escapeHtml(item.desc)}" title="Editar lançamento" onclick="editTransaction('${item.id}')">
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M12 20h9"/>
                            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
                        </svg>
                    </button>
                    <button type="button" class="fatura-action-btn delete-btn" aria-label="Excluir ${escapeHtml(item.desc)}" title="Excluir lançamento" onclick="deleteTransaction('${item.id}')">
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </div>
            `;

            tr.innerHTML = `
                <td class="col-date" title="${fullDate}">${dateShort}</td>
                <td class="col-desc">
                    <div class="fatura-desc-cell-wrap">
                        <div class="fatura-cat-icon-box" style="background:color-mix(in srgb, ${catColor} 16%, transparent); color:${catColor};">
                            ${catIconSvg}
                        </div>
                        <div class="fatura-desc-text-group">
                            <span class="fatura-item-title" title="${escapeHtml(item.desc)}">${escapeHtml(item.desc)}</span>
                            <span class="fatura-item-cat-badge">${escapeHtml(cat)}</span>
                        </div>
                    </div>
                </td>
                <td class="col-cartao">
                    <div class="fatura-card-dot-wrap">
                        <span class="fatura-card-dot" style="background:${cardDotColor};"></span>
                        <span class="fatura-card-name" title="${escapeHtml(cardName)}">${escapeHtml(cardName)}</span>
                    </div>
                </td>
                <td class="col-parcela">${parcelaHtml}</td>
                <td class="col-val" style="text-align: center;">${valHtml}</td>
                <td class="col-restante" style="text-align: center;">${restanteHtml}</td>
                <td class="col-actions" style="text-align: center;">${actionsHtml}</td>
            `;
            return tr;
        };

        if (typeFilter === 'all') {
            filteredItemsNoMes.forEach(item => tbody.appendChild(renderRow(item)));
        } else {
            if (parceladosList.length > 0) {
                const subTotalParc = parceladosList.reduce((acc, i) => acc + (i.value || 0), 0);
                const groupTr = document.createElement('tr');
                groupTr.className = 'fatura-group-row';
                groupTr.innerHTML = `
                    <td colspan="7">
                        <div class="fatura-group-inner">
                            <div class="fatura-group-title-wrap">
                                <strong class="fatura-group-title">Parcelados</strong>
                                <span class="fatura-group-count">${parceladosList.length} lançamento${parceladosList.length === 1 ? '' : 's'}</span>
                            </div>
                            <div class="fatura-group-val money">${fmt(subTotalParc)}</div>
                        </div>
                    </td>
                `;
                tbody.appendChild(groupTr);
                parceladosList.forEach(item => tbody.appendChild(renderRow(item)));
            }

            if (avistaList.length > 0) {
                const subTotalAvista = avistaList.reduce((acc, i) => acc + (i.value || 0), 0);
                const groupTr = document.createElement('tr');
                groupTr.className = 'fatura-group-row';
                groupTr.innerHTML = `
                    <td colspan="7">
                        <div class="fatura-group-inner">
                            <div class="fatura-group-title-wrap">
                                <strong class="fatura-group-title">À vista</strong>
                                <span class="fatura-group-count">${avistaList.length} lançamento${avistaList.length === 1 ? '' : 's'}</span>
                            </div>
                            <div class="fatura-group-val money">${fmt(subTotalAvista)}</div>
                        </div>
                    </td>
                `;
                tbody.appendChild(groupTr);
                avistaList.forEach(item => tbody.appendChild(renderRow(item)));
            }
        }
    }

    const footerEl = document.getElementById('parcelasTableFooter');
    if (footerEl) {
        const totalInMes = (itemsNoMes && itemsNoMes.length) || 0;
        footerEl.innerHTML = `
            <span class="fatura-footer-left">Mostrando ${filteredItemsNoMes.length} de ${totalInMes} lançamentos</span>
            <span class="fatura-footer-right">Fatura ${capMonth}/${targetYear}</span>
        `;
    }

    // 5. CRONOGRAMA DE QUITAÇÃO DE PARCELAMENTOS
    const timelineContainer = document.getElementById('faturaTimelineContainer');
    const timelineSection = document.getElementById('faturaTimelineSection');
    if (timelineContainer && timelineSection) {
        const activeParcelados = itemsNoMes.filter(i => i.isParcelado && i.total > 1 && i.restanteAposEsteMes > 0);

        if (activeParcelados.length === 0) {
            timelineContainer.innerHTML = `
                <div style="grid-column: 1/-1; padding: 14px; background: var(--field); border-radius: 10px; color: var(--muted); font-size: 13px; text-align: center;">
                    ✨ Nenhum parcelamento pendente de encerramento nesta fatura. Suas parcelas futuras estão zeradas para este filtro!
                </div>
            `;
        } else {
            timelineContainer.innerHTML = '';
            // Agrupa compras únicas
            const uniqueActive = [];
            const seen = new Set();
            activeParcelados.forEach(i => {
                const key = i.grupo_parcela_id || i.desc;
                if (!seen.has(key)) {
                    seen.add(key);
                    uniqueActive.push(i);
                }
            });

            // Ordena pelas que encerram mais rápido
            uniqueActive.sort((a, b) => {
                const faltamA = a.total - (a.initAtual || 1);
                const faltamB = b.total - (b.initAtual || 1);
                return faltamA - faltamB;
            });

            uniqueActive.slice(0, 6).forEach(i => {
                const faltam = Math.max(0, i.total - (i.initAtual || 1));
                const finishMonthIdx = targetMonth + faltam;
                const finishDate = new Date(targetYear, finishMonthIdx, 1);
                const finishMonthName = (monthNamesBR && monthNamesBR[finishDate.getMonth()]) || '';

                const itemDiv = document.createElement('div');
                itemDiv.className = 'fatura-timeline-item';
                itemDiv.innerHTML = `
                    <div class="fatura-timeline-info">
                        <h4>${escapeHtml(i.desc)}</h4>
                        <p>Cartão ${escapeHtml(i.cartao || 'Crédito')} • Parcela atual: ${escapeHtml(i.parcelaExibida)}</p>
                        <p style="color: var(--blue); font-weight: 600;">📅 Encerra em ${finishMonthName}/${finishDate.getFullYear()} (${faltam} parcela${faltam === 1 ? '' : 's'} restante${faltam === 1 ? '' : 's'})</p>
                    </div>
                    <div class="fatura-timeline-relief">
                        <div class="relief-label">Alívio Mensal</div>
                        <div class="relief-val money">+ ${fmt(i.value)}</div>
                    </div>
                `;
                timelineContainer.appendChild(itemDiv);
            });
        }
    }
}

/* ==========================================================
   ASSINATURAS 2.0 (SEMI-AUTOMÁTICO)
   ========================================================== */
function getMonthItemsForSubscriptionCheck({ selectedYm, targetYear, targetMonth, cartaoFilter, typeFilter, catFilter, searchTerm, itemsNoMes }) {
    const isFiltered = cartaoFilter !== 'all' || typeFilter !== 'all' || catFilter !== 'all' || Boolean(searchTerm);
    const allCardItems = isFiltered
        ? calculateInvoiceSummary(selectedYm, globalData, globalCreditSettlements, null, globalSubscriptions).itemsNoMes
        : (itemsNoMes || []);

    const nonCardItems = (globalData || []).filter(d =>
        d && d.type === 'DESPESA' && d.pagamento !== 'Cartão de Crédito' && !d.cartao &&
        d.year === targetYear && d.month === targetMonth
    );

    return [...allCardItems, ...nonCardItems];
}

function renderFaturaSubscriptionsUI(ctx) {
    const activeSubs = (globalSubscriptions || []).filter(s => s && s.ativa !== false);
    const countBadge = document.getElementById('faturaSubsActiveCount');
    if (countBadge) countBadge.innerText = String(activeSubs.length);

    const bannerEl = document.getElementById('faturaSubscriptionsBanner');
    if (!bannerEl) return { pendingCardTotal: 0 };

    if (!window.subscriptionsAvailable || !window.getPendingSubscriptionsForMonth) {
        bannerEl.style.display = 'none';
        bannerEl.innerHTML = '';
        return { pendingCardTotal: 0 };
    }

    const monthItems = getMonthItemsForSubscriptionCheck(ctx);
    const { pendingItems } = window.getPendingSubscriptionsForMonth(ctx.selectedYm, globalSubscriptions, monthItems);

    const visiblePending = ctx.cartaoFilter !== 'all'
        ? pendingItems.filter(s =>
            (s.pagamento || 'Cartão de Crédito') === 'Cartão de Crédito' &&
            normalizeCatalogName(s.cartao) === normalizeCatalogName(ctx.cartaoFilter)
        )
        : pendingItems;

    const pendingCardTotal = visiblePending
        .filter(s => (s.pagamento || 'Cartão de Crédito') === 'Cartão de Crédito')
        .reduce((acc, s) => acc + (Number(s.valor) || 0), 0);

    if (visiblePending.length === 0) {
        bannerEl.style.display = 'none';
        bannerEl.innerHTML = '';
        return { pendingCardTotal: 0 };
    }

    const dueCount = visiblePending.filter(s => s.isDue).length;
    const visibleTotal = visiblePending.reduce((acc, s) => acc + (Number(s.valor) || 0), 0);
    const headerBadgeText = dueCount > 0
        ? `${dueCount} para confirmar`
        : `${visiblePending.length} a vencer`;

    const rowsHtml = visiblePending.map(sub => {
        const isPix = sub.pagamento && sub.pagamento !== 'Cartão de Crédito';
        const payLabel = isPix ? sub.pagamento : (sub.cartao || 'Cartão');
        const dayBadge = sub.isDue
            ? `<span class="fatura-subs-day-badge is-due">Dia ${sub.dia_cobranca} • Venceu</span>`
            : `<span class="fatura-subs-day-badge">Dia ${sub.dia_cobranca} • A vencer</span>`;

        return `
            <div class="fatura-subs-item ${sub.isDue ? 'is-due' : ''}" data-sub-id="${escapeHtml(sub.id)}">
                <div class="fatura-subs-item-left">
                    ${dayBadge}
                    <div class="fatura-subs-item-info">
                        <span class="fatura-subs-item-name">${escapeHtml(sub.descricao)}</span>
                        <span class="fatura-subs-item-meta">${escapeHtml(payLabel)} • ${escapeHtml(sub.categoria || 'Assinaturas')}</span>
                    </div>
                </div>
                <div class="fatura-subs-item-right">
                    <span class="fatura-subs-item-val money">${fmt(sub.valor)}</span>
                    <button type="button" class="fatura-subs-confirm-btn ${sub.isDue ? 'is-due' : ''}" onclick="confirmSubscriptionInMonth('${escapeHtml(sub.id)}', '${escapeHtml(ctx.selectedYm)}')" title="Lançar cobrança real na fatura">✓ Já caiu</button>
                    <button type="button" class="fatura-subs-skip-btn" onclick="skipSubscriptionInMonth('${escapeHtml(sub.id)}', '${escapeHtml(ctx.selectedYm)}')" title="Pular este mês sem lançar">Pular</button>
                </div>
            </div>
        `;
    }).join('');

    bannerEl.innerHTML = `
        <div class="fatura-subs-banner-head">
            <div class="fatura-subs-banner-title-wrap">
                <span class="fatura-subs-banner-title">Assinaturas pendentes</span>
                <span class="fatura-subs-pending-pill ${dueCount > 0 ? 'has-due' : ''}">${headerBadgeText}</span>
                <span class="fatura-subs-total-hint money">${fmt(visibleTotal)}</span>
                <span class="fatura-subs-note">A fatura acima só soma após confirmar</span>
            </div>
            <button type="button" class="fatura-subs-manage-link" onclick="openSubscriptionsModal()">Gerenciar</button>
        </div>
        <div class="fatura-subs-items-list">
            ${rowsHtml}
        </div>
    `;
    bannerEl.style.display = 'block';

    return { pendingCardTotal };
}

async function refreshAfterSubscriptionMutation({ refetchTransactions = false } = {}) {
    if (!currentUser) return;
    if (refetchTransactions) {
        const txsRes = await transactionsFetch();
        if (!txsRes.error && txsRes.data) {
            rawSupabaseData = txsRes.data;
            filterDataByActiveProfile();
            if (typeof setupMonthSelector === 'function') setupMonthSelector();
            if (typeof setupFaturaMonthSelector === 'function') setupFaturaMonthSelector();
        }
    }
    const subsRes = await window.fetchSubscriptions(currentUser.id);
    window.subscriptionsAvailable = !(subsRes?.error?.isTableMissing);
    if (!subsRes?.error) {
        globalSubscriptions = subsRes?.data || [];
    }
    const activeYm = document.getElementById('monthSelector')?.value || 'all';
    updateDashboard(activeYm);
    if (typeof renderParcelasTab === 'function') renderParcelasTab();
    if (typeof renderForecastTab === 'function') renderForecastTab();
    const subsModal = document.getElementById('subscriptionsModal');
    if (subsModal && subsModal.style.display !== 'none') {
        renderSubscriptionsModalList();
    }
}

function populateSubscriptionFormSelects(selectedCard = '', selectedCat = 'Assinaturas') {
    const cardSelect = document.getElementById('sub_cartao');
    if (cardSelect) {
        const cardNames = [...new Set([
            ...globalCartoes.map(c => c.nome),
            ...globalData.filter(d => d.type === 'DESPESA' && d.cartao).map(d => d.cartao),
            selectedCard
        ])].filter(Boolean).sort();

        if (cardNames.length === 0) cardNames.push('Cartão');
        cardSelect.innerHTML = '';
        cardNames.forEach(name => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            cardSelect.appendChild(opt);
        });
        if (selectedCard && cardNames.includes(selectedCard)) {
            cardSelect.value = selectedCard;
        }
    }

    const catSelect = document.getElementById('sub_categoria');
    if (catSelect) {
        const catNames = [...new Set([
            'Assinaturas',
            ...globalCategorias.filter(c => !c.tipo || c.tipo.toUpperCase() === 'DESPESA').map(c => c.nome),
            ...globalData.filter(d => d.type === 'DESPESA').map(d => d.category),
            selectedCat
        ])].filter(Boolean).sort();

        catSelect.innerHTML = '';
        catNames.forEach(name => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            catSelect.appendChild(opt);
        });
        if (selectedCat && catNames.includes(selectedCat)) {
            catSelect.value = selectedCat;
        }
    }
}

function getCurrentSubYm() {
    const now = new Date();
    return `${now.getFullYear()}-${now.getMonth()}`;
}

function updateSubStartMonthHint() {
    const hintEl = document.getElementById('sub_inicio_mes_hint');
    const inicioEl = document.getElementById('sub_inicio_mes');
    if (!hintEl || !inicioEl) return;

    const currentYm = getCurrentSubYm();
    const startYm = window.htmlMonthToYm(inicioEl.value) || currentYm;
    const dia = Math.max(1, Math.min(31, parseInt(document.getElementById('sub_dia')?.value || '1', 10) || 1));
    const pagamento = document.getElementById('sub_pagamento')?.value || 'Cartão de Crédito';
    const cartao = pagamento === 'Cartão de Crédito' ? (document.getElementById('sub_cartao')?.value || '').trim() : '';
    const descricao = (document.getElementById('sub_descricao')?.value || '').trim();

    hintEl.classList.remove('has-retro');

    const currentHtml = window.ymToHtmlMonth(currentYm);
    if (inicioEl.value && currentHtml && inicioEl.value > currentHtml) {
        hintEl.textContent = `Passará a cobrar a partir de ${window.formatYmLabel(startYm)}.`;
        return;
    }

    const candidateSub = {
        descricao: descricao || '__preview_assinatura__',
        dia_cobranca: dia,
        pagamento,
        cartao,
        ativa: true
    };

    const retroYms = window.buildRetroactiveSubscriptionMonths(
        candidateSub,
        startYm,
        (ym) => (descricao && typeof getExpensesByCompetence === 'function' ? getExpensesByCompetence(ym, globalData) : []),
        new Date()
    );

    if (retroYms.length > 0) {
        const firstLabel = window.formatYmLabel(retroYms[0]);
        const lastLabel = window.formatYmLabel(retroYms[retroYms.length - 1]);
        const rangeText = retroYms.length === 1 ? firstLabel : `${firstLabel} até ${lastLabel}`;
        const payTarget = pagamento === 'Cartão de Crédito' ? (cartao || 'Cartão') : pagamento;
        hintEl.textContent = `Lançará automaticamente ${retroYms.length} ${retroYms.length === 1 ? 'mês' : 'meses'} (${rangeText}) em ${payTarget}.`;
        hintEl.classList.add('has-retro');
        return;
    }

    if (window.htmlMonthToYm(inicioEl.value) && startYm !== currentYm) {
        hintEl.textContent = `Todos os meses desde ${window.formatYmLabel(startYm)} já possuem lançamento.`;
        return;
    }

    hintEl.textContent = 'Vale a partir deste mês (você confirma na fatura quando vencer).';
}

function toggleSubCardField() {
    const pagEl = document.getElementById('sub_pagamento');
    const cardWrap = document.getElementById('sub_cartao_wrap');
    if (!pagEl || !cardWrap) return;
    cardWrap.style.display = pagEl.value === 'Cartão de Crédito' ? 'flex' : 'none';
}

function resetSubscriptionForm() {
    const form = document.getElementById('subscriptionForm');
    if (form) form.reset();
    const editEl = document.getElementById('sub_edit_id');
    if (editEl) editEl.value = '';
    const diaEl = document.getElementById('sub_dia');
    if (diaEl) diaEl.value = '1';
    const pagEl = document.getElementById('sub_pagamento');
    if (pagEl) pagEl.value = 'Cartão de Crédito';
    const inicioEl = document.getElementById('sub_inicio_mes');
    if (inicioEl) inicioEl.value = window.ymToHtmlMonth(getCurrentSubYm());
    const btnSave = document.getElementById('btnSaveSubscription');
    if (btnSave) btnSave.textContent = 'Salvar assinatura';
    const btnCancel = document.getElementById('btnCancelSubEdit');
    if (btnCancel) btnCancel.style.display = 'none';
    populateSubscriptionFormSelects('', 'Assinaturas');
    toggleSubCardField();
    updateSubStartMonthHint();
}

function openSubscriptionsModal() {
    const modal = document.getElementById('subscriptionsModal');
    if (!modal) return;
    resetSubscriptionForm();
    const notice = document.getElementById('subsMissingTableNotice');
    const saveBtn = document.getElementById('btnSaveSubscription');
    if (notice) notice.style.display = window.subscriptionsAvailable ? 'none' : 'block';
    if (saveBtn) saveBtn.disabled = !window.subscriptionsAvailable;
    renderSubscriptionsModalList();
    modal.style.display = 'flex';
}

function closeSubscriptionsModal() {
    const modal = document.getElementById('subscriptionsModal');
    if (modal) modal.style.display = 'none';
    resetSubscriptionForm();
}

function editSubscriptionItem(id) {
    const sub = (globalSubscriptions || []).find(s => s.id === id);
    if (!sub) return;
    document.getElementById('sub_edit_id').value = sub.id;
    document.getElementById('sub_descricao').value = sub.descricao || '';
    document.getElementById('sub_valor').value = Number(sub.valor || 0).toFixed(2);
    document.getElementById('sub_dia').value = String(sub.dia_cobranca || 1);
    document.getElementById('sub_pagamento').value = sub.pagamento || 'Cartão de Crédito';
    const inicioEl = document.getElementById('sub_inicio_mes');
    if (inicioEl) {
        inicioEl.value = window.ymToHtmlMonth(sub.inicio_mes || getCurrentSubYm());
    }
    populateSubscriptionFormSelects(sub.cartao || '', sub.categoria || 'Assinaturas');
    toggleSubCardField();
    updateSubStartMonthHint();
    const btnSave = document.getElementById('btnSaveSubscription');
    if (btnSave) btnSave.textContent = 'Atualizar assinatura';
    const btnCancel = document.getElementById('btnCancelSubEdit');
    if (btnCancel) btnCancel.style.display = 'inline-flex';
    document.getElementById('sub_descricao')?.focus();
}

async function saveSubscriptionForm(e) {
    e.preventDefault();
    if (!currentUser || !window.subscriptionsAvailable) return;

    const editId = document.getElementById('sub_edit_id')?.value.trim() || '';
    const descricao = (document.getElementById('sub_descricao')?.value || '').trim();
    const valor = parseFloat(document.getElementById('sub_valor')?.value || '0');
    const dia_cobranca = Math.max(1, Math.min(31, parseInt(document.getElementById('sub_dia')?.value || '1', 10) || 1));
    const pagamento = document.getElementById('sub_pagamento')?.value || 'Cartão de Crédito';
    const cartao = pagamento === 'Cartão de Crédito' ? (document.getElementById('sub_cartao')?.value || '').trim() : '';
    const categoria = (document.getElementById('sub_categoria')?.value || 'Assinaturas').trim();
    const inicioHtml = document.getElementById('sub_inicio_mes')?.value || '';
    const inicio_mes = window.htmlMonthToYm(inicioHtml) || getCurrentSubYm();

    if (!descricao || !(valor > 0)) {
        showToast('Informe o nome e um valor maior que zero.', 'warning');
        return;
    }

    const btnSave = document.getElementById('btnSaveSubscription');
    if (btnSave) btnSave.disabled = true;

    try {
        const payload = { descricao, valor, dia_cobranca, pagamento, cartao, categoria, inicio_mes };
        const res = editId
            ? await window.updateSubscription(editId, currentUser.id, payload)
            : await window.createSubscription({ user_id: currentUser.id, ...payload, ativa: true });

        if (res.error) {
            showToast('Erro ao salvar assinatura: ' + res.error.message, 'error');
            return;
        }

        const savedSub = res.data || { id: editId, ...payload, ativa: true };
        const retroYms = window.buildRetroactiveSubscriptionMonths(
            savedSub,
            inicio_mes,
            (ym) => getExpensesByCompetence(ym, globalData),
            new Date()
        );

        let insertedCount = 0;
        let retroError = null;
        if (retroYms.length > 0 && savedSub.id) {
            const retroRes = await window.backfillSubscriptionMonths(savedSub, retroYms, currentUser.id);
            insertedCount = retroRes?.insertedCount || 0;
            retroError = retroRes?.error || null;
        }

        if (retroError) {
            showToast('Assinatura salva, mas houve erro ao lançar meses anteriores: ' + retroError.message, 'warning');
        } else if (insertedCount > 0) {
            showToast(`${editId ? 'Assinatura atualizada' : 'Assinatura cadastrada'}! + ${insertedCount} ${insertedCount === 1 ? 'mês lançado' : 'meses lançados'} automaticamente.`, 'success');
        } else {
            showToast(editId ? 'Assinatura atualizada!' : 'Assinatura cadastrada!', 'success');
        }

        resetSubscriptionForm();
        await refreshAfterSubscriptionMutation({ refetchTransactions: insertedCount > 0 });
    } finally {
        if (btnSave) btnSave.disabled = !window.subscriptionsAvailable;
    }
}

async function toggleSubscriptionActive(id) {
    if (!currentUser) return;
    const sub = (globalSubscriptions || []).find(s => s.id === id);
    if (!sub) return;
    const nextAtiva = sub.ativa === false;
    const res = await window.updateSubscription(id, currentUser.id, { ativa: nextAtiva });
    if (res.error) {
        showToast('Erro ao atualizar assinatura: ' + res.error.message, 'error');
        return;
    }
    showToast(nextAtiva ? 'Assinatura reativada.' : 'Assinatura pausada.', 'success');
    await refreshAfterSubscriptionMutation();
}

async function removeSubscriptionItem(id) {
    if (!currentUser) return;
    const sub = (globalSubscriptions || []).find(s => s.id === id);
    if (!sub) return;
    if (!confirm(`Excluir a assinatura "${sub.descricao}" (${fmt(sub.valor)})? As compras já confirmadas na fatura continuam intactas.`)) {
        return;
    }
    const res = await window.deleteSubscription(id, currentUser.id);
    if (res.error) {
        showToast('Erro ao excluir assinatura: ' + res.error.message, 'error');
        return;
    }
    showToast('Assinatura removida.', 'success');
    await refreshAfterSubscriptionMutation();
}

async function confirmSubscriptionInMonth(id, targetYm) {
    if (!currentUser) return;
    const sub = (globalSubscriptions || []).find(s => s.id === id);
    if (!sub) return;
    const res = await window.confirmSubscriptionCharge(sub, targetYm, currentUser.id);
    if (res.error) {
        showToast('Erro ao confirmar cobrança: ' + res.error.message, 'error');
        return;
    }
    showToast(`${sub.descricao} confirmada na fatura!`, 'success');
    await refreshAfterSubscriptionMutation({ refetchTransactions: true });
}

async function skipSubscriptionInMonth(id, targetYm) {
    if (!currentUser) return;
    const sub = (globalSubscriptions || []).find(s => s.id === id);
    if (!sub) return;
    const res = await window.skipSubscriptionMonth(id, currentUser.id, targetYm);
    if (res.error) {
        showToast('Erro ao pular mês: ' + res.error.message, 'error');
        return;
    }
    showToast(`${sub.descricao} pulada neste mês.`, 'info');
    await refreshAfterSubscriptionMutation();
}

function renderSubscriptionsModalList() {
    const listEl = document.getElementById('subscriptionsModalList');
    const summaryEl = document.getElementById('subscriptionsListSummary');
    if (!listEl) return;

    const subs = [...(globalSubscriptions || [])].sort((a, b) => {
        const aActive = a.ativa !== false ? 0 : 1;
        const bActive = b.ativa !== false ? 0 : 1;
        if (aActive !== bActive) return aActive - bActive;
        return (Number(a.dia_cobranca) || 1) - (Number(b.dia_cobranca) || 1);
    });

    const activeSubs = subs.filter(s => s.ativa !== false);
    const monthlySum = activeSubs.reduce((acc, s) => acc + (Number(s.valor) || 0), 0);
    if (summaryEl) {
        summaryEl.innerText = `${activeSubs.length} ativa${activeSubs.length === 1 ? '' : 's'} • ${fmt(monthlySum)}/mês`;
    }

    if (subs.length === 0) {
        listEl.innerHTML = `<div class="fatura-subs-empty">Nenhuma assinatura cadastrada ainda. Adicione acima em segundos.</div>`;
        return;
    }

    listEl.innerHTML = subs.map(sub => {
        const isPaused = sub.ativa === false;
        const payLabel = sub.pagamento && sub.pagamento !== 'Cartão de Crédito'
            ? sub.pagamento
            : (sub.cartao || 'Cartão');
        const inicioLabel = sub.inicio_mes ? window.formatYmLabel(sub.inicio_mes) : '';
        return `
            <div class="fatura-subs-modal-row ${isPaused ? 'is-paused' : ''}">
                <div class="fatura-subs-modal-row-info">
                    <div class="fatura-subs-modal-row-title">
                        <span>${escapeHtml(sub.descricao)}</span>
                        ${isPaused ? '<span class="fatura-subs-paused-badge">Pausada</span>' : ''}
                    </div>
                    <div class="fatura-subs-modal-row-meta">
                        Dia ${Number(sub.dia_cobranca) || 1} • ${escapeHtml(payLabel)} • ${escapeHtml(sub.categoria || 'Assinaturas')}${inicioLabel ? ` • Desde ${escapeHtml(inicioLabel)}` : ''}
                    </div>
                </div>
                <div class="fatura-subs-modal-row-actions">
                    <span class="fatura-subs-modal-row-val money">${fmt(sub.valor)}</span>
                    <button type="button" class="fatura-subs-row-btn" onclick="editSubscriptionItem('${escapeHtml(sub.id)}')" title="Editar">Editar</button>
                    <button type="button" class="fatura-subs-row-btn" onclick="toggleSubscriptionActive('${escapeHtml(sub.id)}')" title="${isPaused ? 'Reativar' : 'Pausar'}">${isPaused ? 'Reativar' : 'Pausar'}</button>
                    <button type="button" class="fatura-subs-row-btn danger" onclick="removeSubscriptionItem('${escapeHtml(sub.id)}')" title="Excluir">Excluir</button>
                </div>
            </div>
        `;
    }).join('');
}

function renderManageLists() {
    const catContainer = document.getElementById('manageCategoriesList');
    const subContainer = document.getElementById('manageSubcategoriesList');
    const payContainer = document.getElementById('managePaymentsList');
    const tagContainer = document.getElementById('manageTagsList');

    if (!catContainer) return;

    // Auxiliares de cálculo de uso no histórico
    const getCatUsage = (name) => {
        const norm = normalizeCatalogName(name);
        return globalData.filter(d => normalizeCatalogName(d.category) === norm).length;
    };
    const getSubUsage = (subName, catId) => {
        const normSub = normalizeCatalogName(subName);
        const parentCat = globalCategorias.find(c => c.id === catId);
        const normCat = parentCat ? normalizeCatalogName(parentCat.nome) : null;
        return globalData.filter(d => {
            const matchSub = normalizeCatalogName(d.subCat) === normSub;
            if (normCat) return matchSub && normalizeCatalogName(d.category) === normCat;
            return matchSub;
        }).length;
    };
    const getCardUsage = (name) => {
        const norm = normalizeCatalogName(name);
        return globalData.filter(d => normalizeCatalogName(d.cartao) === norm).length;
    };
    const getTagUsage = (name) => {
        const norm = normalizeCatalogName(name);
        return globalData.filter(d => (d.tags || []).some(t => normalizeCatalogName(t) === norm)).length;
    };

    // 1. Categorias
    if (globalCategorias.length === 0) {
        catContainer.innerHTML = '<div class="empty-state-box"><div class="empty-icon">📂</div><p>Nenhuma categoria cadastrada ainda.</p></div>';
    } else {
        catContainer.innerHTML = globalCategorias.map(c => {
            const uses = getCatUsage(c.nome);
            const statusBadge = c.ativo
                ? `<span class="tag-status tag-done">Ativo</span>`
                : `<span class="tag-status tag-inactive">Inativo</span>`;
            return `
                <div style="display:flex; justify-content:space-between; align-items:center; background:var(--card-bg); padding:0.7rem 0.9rem; border-radius:var(--radius-md); margin-bottom:0.5rem; border:1px solid var(--border); box-shadow:var(--shadow-xs); transition:transform var(--transition-fast), box-shadow var(--transition-fast);">
                    <div style="min-width:0; flex:1; margin-right:0.5rem;">
                        <div style="font-weight:600; font-size:0.925rem; color:var(--text-main); word-break:break-word;">${escapeHtml(c.nome)}</div>
                        <div style="font-size:0.75rem; color:var(--text-muted); display:flex; gap:0.4rem; align-items:center; margin-top:3px; flex-wrap:wrap;">
                            ${statusBadge}
                            <span class="uses-badge" style="background:var(--border-subtle); color:var(--text-muted); padding:1px 7px; border-radius:var(--radius-full); font-size:0.75rem; border:1px solid var(--border);">${uses} ${uses === 1 ? 'uso' : 'usos'}</span>
                        </div>
                    </div>
                    <div style="display:flex; gap:0.35rem; flex-shrink:0;">
                        <button class="action-icon-btn btn-action-edit" title="Editar" onclick="openCatalogModal({ type: 'categoria', itemId: '${c.id}' })">✏️</button>
                        <button class="action-icon-btn btn-action-merge" title="Mesclar" onclick="openMergeModal('categoria', '${c.id}')">🔀</button>
                        <button class="action-icon-btn btn-action-toggle" title="${c.ativo ? 'Desativar' : 'Reativar'}" onclick="toggleCatalogItemActive('categoria', '${c.id}', ${c.ativo})">${c.ativo ? '⏸️' : '▶️'}</button>
                        <button class="action-icon-btn btn-action-delete" title="Excluir" onclick="deleteCatalogItem('categoria', '${c.id}')">🗑️</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    // 2. Subcategorias
    if (globalSubcategorias.length === 0) {
        subContainer.innerHTML = '<div class="empty-state-box"><div class="empty-icon">🏷️</div><p>Nenhuma subcategoria cadastrada ainda.</p></div>';
    } else {
        subContainer.innerHTML = globalSubcategorias.map(s => {
            const parentCat = globalCategorias.find(c => c.id === s.categoria_id);
            const parentName = parentCat ? parentCat.nome : 'Sem categoria';
            const uses = getSubUsage(s.nome, s.categoria_id);
            const statusBadge = s.ativo
                ? `<span class="tag-status tag-done">Ativo</span>`
                : `<span class="tag-status tag-inactive">Inativo</span>`;
            return `
                <div style="display:flex; justify-content:space-between; align-items:center; background:var(--card-bg); padding:0.7rem 0.9rem; border-radius:var(--radius-md); margin-bottom:0.5rem; border:1px solid var(--border); box-shadow:var(--shadow-xs); transition:transform var(--transition-fast), box-shadow var(--transition-fast);">
                    <div style="min-width:0; flex:1; margin-right:0.5rem;">
                        <div style="font-weight:600; font-size:0.925rem; color:var(--text-main); word-break:break-word;">${escapeHtml(s.nome)}</div>
                        <div style="font-size:0.75rem; color:var(--text-muted); display:flex; gap:0.4rem; align-items:center; margin-top:3px; flex-wrap:wrap;">
                            <span style="color:var(--primary); font-weight:600; display:inline-flex; align-items:center; gap:2px;">📁 ${escapeHtml(parentName)}</span>
                            ${statusBadge}
                            <span class="uses-badge" style="background:var(--border-subtle); color:var(--text-muted); padding:1px 7px; border-radius:var(--radius-full); font-size:0.75rem; border:1px solid var(--border);">${uses} ${uses === 1 ? 'uso' : 'usos'}</span>
                        </div>
                    </div>
                    <div style="display:flex; gap:0.35rem; flex-shrink:0;">
                        <button class="action-icon-btn btn-action-edit" title="Editar" onclick="openCatalogModal({ type: 'subcategoria', itemId: '${s.id}' })">✏️</button>
                        <button class="action-icon-btn btn-action-merge" title="Mesclar" onclick="openMergeModal('subcategoria', '${s.id}')">🔀</button>
                        <button class="action-icon-btn btn-action-toggle" title="${s.ativo ? 'Desativar' : 'Reativar'}" onclick="toggleCatalogItemActive('subcategoria', '${s.id}', ${s.ativo})">${s.ativo ? '⏸️' : '▶️'}</button>
                        <button class="action-icon-btn btn-action-delete" title="Excluir" onclick="deleteCatalogItem('subcategoria', '${s.id}')">🗑️</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    // 3. Cartões
    if (globalCartoes.length === 0) {
        payContainer.innerHTML = '<div class="empty-state-box"><div class="empty-icon">💳</div><p>Nenhum cartão cadastrado ainda.</p></div>';
    } else {
        payContainer.innerHTML = globalCartoes.map(card => {
            const uses = getCardUsage(card.nome);
            const statusBadge = card.ativo
                ? `<span class="tag-status tag-done">Ativo</span>`
                : `<span class="tag-status tag-inactive">Inativo</span>`;
            const fechamentoInfo = card.dia_fechamento ? `F: ${card.dia_fechamento}` : '';
            const vencimentoInfo = card.dia_vencimento ? `V: ${card.dia_vencimento}` : '';
            const datesStr = (fechamentoInfo || vencimentoInfo) ? `(${[fechamentoInfo, vencimentoInfo].filter(Boolean).join(' | ')})` : '';

            return `
                <div style="display:flex; justify-content:space-between; align-items:center; background:var(--card-bg); padding:0.7rem 0.9rem; border-radius:var(--radius-md); margin-bottom:0.5rem; border:1px solid var(--border); border-left:4px solid ${card.cor || '#2563eb'}; box-shadow:var(--shadow-xs); transition:transform var(--transition-fast), box-shadow var(--transition-fast);">
                    <div style="min-width:0; flex:1; margin-right:0.5rem;">
                        <div style="font-weight:600; font-size:0.925rem; color:var(--text-main); word-break:break-word;">
                            ${escapeHtml(card.nome)} <small style="font-size:0.75rem; color:var(--text-muted); font-weight:normal;">${datesStr}</small>
                        </div>
                        <div style="font-size:0.75rem; color:var(--text-muted); display:flex; gap:0.4rem; align-items:center; margin-top:3px; flex-wrap:wrap;">
                            ${statusBadge}
                            <span class="uses-badge" style="background:var(--border-subtle); color:var(--text-muted); padding:1px 7px; border-radius:var(--radius-full); font-size:0.75rem; border:1px solid var(--border);">${uses} ${uses === 1 ? 'uso' : 'usos'}</span>
                        </div>
                    </div>
                    <div style="display:flex; gap:0.35rem; flex-shrink:0;">
                        <button class="action-icon-btn btn-action-edit" title="Editar" onclick="openCatalogModal({ type: 'cartao', itemId: '${card.id}' })">✏️</button>
                        <button class="action-icon-btn btn-action-merge" title="Mesclar" onclick="openMergeModal('cartao', '${card.id}')">🔀</button>
                        <button class="action-icon-btn btn-action-toggle" title="${card.ativo ? 'Desativar' : 'Reativar'}" onclick="toggleCatalogItemActive('cartao', '${card.id}', ${card.ativo})">${card.ativo ? '⏸️' : '▶️'}</button>
                        <button class="action-icon-btn btn-action-delete" title="Excluir" onclick="deleteCatalogItem('cartao', '${card.id}')">🗑️</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    // 4. Tags
    if (tagContainer) {
        if (globalTags.length === 0) {
            tagContainer.innerHTML = '<div class="empty-state-box"><div class="empty-icon">🔖</div><p>Nenhuma tag cadastrada ainda.</p></div>';
        } else {
            tagContainer.innerHTML = globalTags.map(t => {
                const uses = getTagUsage(t.nome);
                const statusBadge = t.ativo
                    ? `<span class="tag-status tag-done">Ativo</span>`
                    : `<span class="tag-status tag-inactive">Inativo</span>`;
                return `
                    <div style="display:flex; justify-content:space-between; align-items:center; background:var(--card-bg); padding:0.7rem 0.9rem; border-radius:var(--radius-md); margin-bottom:0.5rem; border:1px solid var(--border); border-left:4px solid ${t.cor || '#64748b'}; box-shadow:var(--shadow-xs); transition:transform var(--transition-fast), box-shadow var(--transition-fast);">
                        <div style="min-width:0; flex:1; margin-right:0.5rem;">
                            <div style="font-weight:600; font-size:0.925rem; color:var(--text-main); word-break:break-word;">${escapeHtml(t.nome)}</div>
                            <div style="font-size:0.75rem; color:var(--text-muted); display:flex; gap:0.4rem; align-items:center; margin-top:3px; flex-wrap:wrap;">
                                ${statusBadge}
                                <span class="uses-badge" style="background:var(--border-subtle); color:var(--text-muted); padding:1px 7px; border-radius:var(--radius-full); font-size:0.75rem; border:1px solid var(--border);">${uses} ${uses === 1 ? 'uso' : 'usos'}</span>
                            </div>
                        </div>
                        <div style="display:flex; gap:0.35rem; flex-shrink:0;">
                            <button class="action-icon-btn btn-action-edit" title="Editar" onclick="openCatalogModal({ type: 'tag', itemId: '${t.id}' })">✏️</button>
                            <button class="action-icon-btn btn-action-merge" title="Mesclar" onclick="openMergeModal('tag', '${t.id}')">🔀</button>
                            <button class="action-icon-btn btn-action-toggle" title="${t.ativo ? 'Desativar' : 'Reativar'}" onclick="toggleCatalogItemActive('tag', '${t.id}', ${t.ativo})">${t.ativo ? '⏸️' : '▶️'}</button>
                            <button class="action-icon-btn btn-action-delete" title="Excluir" onclick="deleteCatalogItem('tag', '${t.id}')">🗑️</button>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }
}
