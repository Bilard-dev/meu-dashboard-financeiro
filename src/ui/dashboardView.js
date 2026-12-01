// Aba Resumo Geral, KPIs, Próximos Meses, Extrato, Insights e Tetos de Gastos
function getFinancialExpensesForMonth(selectedYm) {
    return getExpensesByCompetence(selectedYm, globalData);
}

function updateDashboard(selectedYm) {
    const filtered = selectedYm === 'all' ? globalData : globalData.filter(d => `${d.year}-${d.month}` === selectedYm);

    const receitasArr = filtered.filter(d => d.type === 'RECEITA');
    const receitas = receitasArr.reduce((a, b) => a + b.value, 0);

    const despesasArr = getFinancialExpensesForMonth(selectedYm);
    const despesas = despesasArr.reduce((a, b) => a + b.value, 0);

    const investArr = filtered.filter(d => d.type === 'INVESTIMENTO');
    const invest = investArr.reduce((a, b) => a + b.value, 0);

    const outflows = calculateEffectivePaymentOutflows(selectedYm, globalData, globalCreditSettlements);
    const totalDespesasEfetivas = Math.max(despesas, outflows.totalSaidaFinanceira);

    const saldo = receitas - totalDespesasEfetivas - invest;

    document.getElementById('kpi-receitas').innerText = fmt(receitas);
    document.getElementById('kpi-despesas').innerText = fmt(totalDespesasEfetivas);
    document.getElementById('kpi-investimentos').innerText = fmt(invest);

    const saldoEl = document.getElementById('kpi-saldo');
    saldoEl.innerText = fmt(saldo);
    saldoEl.style.color = saldo >= 0 ? 'var(--text-main)' : 'var(--danger)';

    renderReceitasDetalhes(receitasArr, selectedYm);
    renderDespesasDetalhes(despesasArr, totalDespesasEfetivas, selectedYm);
    renderInvestimentosDetalhes(investArr, invest, receitas);
    renderSaldoDetalhes(saldo, receitas, totalDespesasEfetivas, invest);

    applyExtratoFilters();
    updateDashboardForecastWidget(selectedYm);
    renderSmartInsights(selectedYm);
}

/* ==========================================================
   CONTROLE DOS CARDS, PRÓXIMOS MESES E EXTRATO (ETAPA 1)
   ========================================================== */
const CATS_COLORS = {
    'Alimentação': '#f0b84a',
    'Transporte': '#4f8cff',
    'Presentes': '#9d8cff',
    'Lazer Casal': '#ef6f6c',
    'Lazer': '#ef6f6c',
    'Esporte': '#4cc38a',
    'Equipamentos': '#8591ad',
    'Barbearia': '#f0b84a',
    'Cantina DAXV': '#f0b84a',
    'Gastos voluntários': '#9d8cff',
    'Investimento': '#9d8cff',
    'Investimentos': '#9d8cff',
    'Salário': '#4cc38a',
    'Saúde': '#ef6f6c',
    'Educação': '#4f8cff',
    'Assinaturas': '#4f8cff',
    'Casa': '#4cc38a'
};

const WD_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

function fmtExtratoDay(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        const dt = new Date(y, m, d, 12, 0, 0);
        return `${String(d).padStart(2, '0')}/${String(m + 1).padStart(2, '0')} · ${WD_NAMES[dt.getDay()] || ''}`;
    }
    return dateStr;
}

const fmt = (val) => (typeof window.fmt === 'function' ? window.fmt(val) : (Number(val) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const escapeHtml = (str) => (typeof window.escapeHtml === 'function' ? window.escapeHtml(str) : String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

function getCatColor(cat) {
    return CATS_COLORS[cat] || '#8591ad';
}

function getCatAbbr(cat) {
    return (cat || 'GE').slice(0, 2).toUpperCase();
}


let isMobileExtratoPanelOpen = false;

function toggleMobileExtratoSidePanel() {
    isMobileExtratoPanelOpen = !isMobileExtratoPanelOpen;
    const panel = document.getElementById('extratoSidePanel');
    const btn = document.getElementById('mobileExtratoInsightsToggle');
    const arrow = document.getElementById('mobileExtratoInsightsArrow');
    if (panel) panel.classList.toggle('is-mobile-open', isMobileExtratoPanelOpen);
    if (btn) btn.setAttribute('aria-expanded', isMobileExtratoPanelOpen ? 'true' : 'false');
    if (arrow) arrow.textContent = isMobileExtratoPanelOpen ? '▴' : '▾';
}

function setExtratoFilter(filterType, btnEl) {
    currentExtratoChipFilter = filterType;
    document.querySelectorAll('#extratoChips button').forEach(b => {
        b.classList.toggle('on', b === btnEl);
    });
    const recCard = document.getElementById('kpi-receitas-card');
    if (recCard) recCard.classList.toggle('is-filter-active', filterType === 'RECEITA');
    applyExtratoFilters();
}

function setExtratoCategoryFilter(catName) {
    const catEl = document.getElementById('extratoCategoryFilter');
    if (!catEl) return;

    const normTarget = normalizeCatalogName(catName);
    const normCurrent = normalizeCatalogName(catEl.value);

    if (!catName || catName === 'ALL' || (normTarget && normTarget === normCurrent)) {
        catEl.value = 'ALL';
    } else {
        const matchOpt = Array.from(catEl.options).find(o => normalizeCatalogName(o.value) === normTarget);
        if (matchOpt) {
            catEl.value = matchOpt.value;
        } else {
            const opt = document.createElement('option');
            opt.value = catName;
            opt.textContent = `Categoria: ${catName}`;
            catEl.appendChild(opt);
            catEl.value = catName;
        }
        if (currentExtratoChipFilter === 'RECEITA' || currentExtratoChipFilter === 'INVESTIMENTO') {
            currentExtratoChipFilter = 'ALL';
            document.querySelectorAll('#extratoChips button').forEach(b => {
                b.classList.toggle('on', b.dataset.f === 'ALL');
            });
        }
    }
    applyExtratoFilters();
}

function setupExtratoCategoryFilter(periodEvents) {
    const catEl = document.getElementById('extratoCategoryFilter');
    if (!catEl) return;
    const prevVal = catEl.value || 'ALL';
    const catSet = new Set();
    (periodEvents || []).forEach(ev => {
        if (ev && ev.category) catSet.add(ev.category);
    });
    if (prevVal && prevVal !== 'ALL') catSet.add(prevVal);

    const sortedCats = Array.from(catSet).sort((a, b) => a.localeCompare(b));
    catEl.innerHTML = '<option value="ALL">Categoria: Todas</option>';
    sortedCats.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = `Categoria: ${c}`;
        catEl.appendChild(opt);
    });
    if (prevVal && (prevVal === 'ALL' || sortedCats.includes(prevVal))) {
        catEl.value = prevVal;
    }
}

function focusTransactionInExtrato(txId) {
    if (!txId) return;
    let row = document.querySelector(`#resumoExtratoTableBody tr.tx-row[data-id="${CSS.escape(String(txId))}"]`);
    if (!row) {
        const catEl = document.getElementById('extratoCategoryFilter');
        const searchEl = document.getElementById('searchInput');
        if (catEl) catEl.value = 'ALL';
        if (searchEl) searchEl.value = '';
        currentExtratoChipFilter = 'ALL';
        document.querySelectorAll('#extratoChips button').forEach(b => b.classList.toggle('on', b.dataset.f === 'ALL'));
        applyExtratoFilters();
        row = document.querySelector(`#resumoExtratoTableBody tr.tx-row[data-id="${CSS.escape(String(txId))}"]`);
    }
    if (row) {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        row.classList.remove('tx-highlight');
        void row.offsetWidth;
        row.classList.add('tx-highlight');
        setTimeout(() => row.classList.remove('tx-highlight'), 1500);
    }
}

function renderExtratoSidePanel(selectedYm, activeCatFilter = 'ALL') {
    const panelEl = document.getElementById('extratoSidePanel');
    if (!panelEl) return;

    let periodExpenses = buildFinancialEvents(globalData, globalCreditSettlements, {
        selectedYm,
        typeFilter: 'DESPESA'
    });
    if (currentExtratoChipFilter === 'CARTAO') {
        periodExpenses = periodExpenses.filter(item => item.pagamento === 'Cartão de Crédito' || Boolean(item.cartao));
    } else if (currentExtratoChipFilter === 'PIX') {
        periodExpenses = periodExpenses.filter(item => (item.pagamento || '').toUpperCase() === 'PIX');
    }

    let monthItemsForSubs = [];
    if (selectedYm && selectedYm !== 'all' && typeof calculateInvoiceSummary === 'function') {
        const invItems = calculateInvoiceSummary(selectedYm, globalData, globalCreditSettlements, null, globalSubscriptions).itemsNoMes || [];
        const [tY, tM] = selectedYm.split('-').map(Number);
        const nonCard = (globalData || []).filter(d =>
            d && d.type === 'DESPESA' && d.pagamento !== 'Cartão de Crédito' && !d.cartao &&
            d.year === tY && d.month === tM
        );
        monthItemsForSubs = [...invItems, ...nonCard];
    }

    const insights = window.calculateExtratoSideInsights
        ? window.calculateExtratoSideInsights({
            selectedYm,
            expenses: periodExpenses,
            subscriptions: window.subscriptionsAvailable ? globalSubscriptions : [],
            monthItemsForSubs,
            budgets: userBudgets || {}
        })
        : { totalExpenses: 0, topCategories: [], topExpenses: [], pendingSubscriptions: { count: 0, dueCount: 0, total: 0 } };

    const normActiveCat = activeCatFilter && activeCatFilter !== 'ALL' ? normalizeCatalogName(activeCatFilter) : '';

    const catsHtml = insights.topCategories.length === 0
        ? '<div class="extrato-side-empty">Nenhuma despesa registrada neste período.</div>'
        : insights.topCategories.map(cat => {
            const color = getCatColor(cat.category);
            const isActive = normActiveCat && cat.normCategory === normActiveCat;
            const barPct = cat.budgetLimit
                ? Math.min(100, Math.max(0, cat.pctOfBudget || 0))
                : Math.min(100, Math.max(4, cat.pctOfMax || 0));
            const barColor = cat.budgetStatus === 'over'
                ? 'var(--red)'
                : cat.budgetStatus === 'warn'
                    ? 'var(--amber)'
                    : cat.budgetStatus === 'ok'
                        ? 'var(--green)'
                        : color;
            const rightSub = cat.budgetLimit
                ? `<span class="extrato-side-pct">de ${fmt(cat.budgetLimit)}</span>`
                : `<span class="extrato-side-pct">${cat.pctOfTotal.toFixed(0)}%</span>`;

            return `
                <button type="button" class="extrato-side-cat-row ${isActive ? 'active' : ''}" onclick="setExtratoCategoryFilter('${escapeHtml(cat.category)}')" title="Filtrar lançamentos de ${escapeHtml(cat.category)}">
                    <div class="extrato-side-cat-top">
                        <span class="extrato-side-cat-name">
                            <span class="extrato-side-swatch" style="background:${color};"></span>
                            <span>${escapeHtml(cat.category)}</span>
                        </span>
                        <span class="extrato-side-cat-val money">${fmt(cat.total)} ${rightSub}</span>
                    </div>
                    <div class="extrato-side-bar-bg">
                        <div class="extrato-side-bar-fill" style="width:${barPct.toFixed(1)}%; background:${barColor};"></div>
                    </div>
                </button>
            `;
        }).join('');

    const topExpHtml = insights.topExpenses.length === 0
        ? '<div class="extrato-side-empty">Sem gastos no período selecionado.</div>'
        : insights.topExpenses.map((exp, idx) => {
            const color = getCatColor(exp.category);
            const dateShort = exp.rawDate && exp.rawDate.length >= 10
                ? `${exp.rawDate.slice(8, 10)}/${exp.rawDate.slice(5, 7)}`
                : '';
            const payShort = exp.pagamento === 'Cartão de Crédito' || exp.cartao
                ? (exp.cartao || 'Cartão')
                : (exp.pagamento || 'PIX');

            return `
                <button type="button" class="extrato-top-exp-row" onclick="focusTransactionInExtrato('${escapeHtml(exp.id)}')" title="Localizar lançamento na lista">
                    <span class="extrato-top-exp-rank" style="background:${color}22; color:${color};">${idx + 1}</span>
                    <span class="extrato-top-exp-info">
                        <span class="extrato-top-exp-title">${escapeHtml(exp.desc)}</span>
                        <span class="extrato-top-exp-meta">${dateShort ? dateShort + ' · ' : ''}${escapeHtml(payShort)} · ${escapeHtml(exp.category)}</span>
                    </span>
                    <span class="extrato-top-exp-val money">${fmt(exp.value)}</span>
                </button>
            `;
        }).join('');

    const subsNoticeHtml = insights.pendingSubscriptions.count > 0
        ? `
            <div class="extrato-side-subs-strip">
                <span class="extrato-side-subs-text">
                    <b>${insights.pendingSubscriptions.count} assinatura${insights.pendingSubscriptions.count === 1 ? '' : 's'}</b> a cair (<span class="money">${fmt(insights.pendingSubscriptions.total)}</span>)
                </span>
                <button type="button" class="extrato-side-subs-btn" onclick="switchTab('parcelas')">Ver na fatura ›</button>
            </div>
        `
        : '';

    panelEl.innerHTML = `
        <div class="extrato-side-card">
            <div class="extrato-side-card-head">
                <h3 class="extrato-side-title">Onde mais gastou</h3>
                ${normActiveCat
                    ? `<button type="button" class="extrato-side-clear-btn" onclick="setExtratoCategoryFilter('ALL')">✕ Limpar filtro</button>`
                    : '<span class="extrato-side-hint">Clique para filtrar</span>'}
            </div>
            <div class="extrato-side-cat-list">${catsHtml}</div>
        </div>
        <div class="extrato-side-card">
            <div class="extrato-side-card-head">
                <h3 class="extrato-side-title">${selectedYm === 'all' ? 'Maiores gastos' : 'Maiores gastos do mês'}</h3>
                <span class="extrato-side-hint">Top 3</span>
            </div>
            <div class="extrato-top-exp-list">${topExpHtml}</div>
            ${subsNoticeHtml}
        </div>
    `;

    const mobileBtn = document.getElementById('mobileExtratoInsightsToggle');
    if (mobileBtn) {
        const labelSpan = mobileBtn.querySelector('span:first-child');
        if (labelSpan) {
            const catSuffix = normActiveCat ? ` (${activeCatFilter})` : '';
            const subSuffix = insights.pendingSubscriptions.count > 0 ? ` · ${insights.pendingSubscriptions.count} pendente${insights.pendingSubscriptions.count === 1 ? '' : 's'}` : '';
            labelSpan.textContent = `📊 Categorias e maiores gastos${catSuffix}${subSuffix}`;
        }
    }
}

function applyExtratoFilters() {
    const selectedYm = document.getElementById('monthSelector')?.value || 'all';
    const searchText = (document.getElementById('searchInput')?.value || '').trim();

    const allInPeriod = buildFinancialEvents(globalData, globalCreditSettlements, {
        selectedYm,
        typeFilter: 'ALL'
    });
    setupExtratoCategoryFilter(allInPeriod);
    const catFilter = document.getElementById('extratoCategoryFilter')?.value || 'ALL';

    let typeFilter = 'ALL';
    if (currentExtratoChipFilter === 'RECEITA') typeFilter = 'RECEITA';
    else if (currentExtratoChipFilter === 'INVESTIMENTO') typeFilter = 'INVESTIMENTO';

    let filtered = buildFinancialEvents(globalData, globalCreditSettlements, {
        selectedYm,
        typeFilter,
        searchText
    });

    if (currentExtratoChipFilter === 'CARTAO') {
        filtered = filtered.filter(item => item.pagamento === 'Cartão de Crédito' || Boolean(item.cartao));
    } else if (currentExtratoChipFilter === 'PIX') {
        filtered = filtered.filter(item => (item.pagamento || '').toUpperCase() === 'PIX');
    }

    if (catFilter && catFilter !== 'ALL') {
        const normCat = normalizeCatalogName(catFilter);
        filtered = filtered.filter(item => normalizeCatalogName(item.category || 'Geral') === normCat);
    }

    const countPill = document.getElementById('extratoCountPill');
    if (countPill) {
        countPill.textContent = `${filtered.length} lançamento${filtered.length === 1 ? '' : 's'}`;
    }

    setFilteredExtratoData(filtered);
    renderResumoExtrato(getFilteredExtratoData());
    renderExtratoSidePanel(selectedYm, catFilter);
}

function filterExtratoFromSummaryCard(targetType) {
    const nextType = currentExtratoChipFilter === targetType ? 'ALL' : targetType;
    const chipBtn = document.querySelector(`#extratoChips button[data-f="${nextType}"]`);
    setExtratoFilter(nextType, chipBtn || document.querySelector('#extratoChips button[data-f="ALL"]'));
    const recCard = document.getElementById('kpi-receitas-card');
    if (recCard) recCard.classList.toggle('is-filter-active', nextType === 'RECEITA');
}

function renderReceitasDetalhes(receitasArr, selectedYm = 'all') {
    const container = document.getElementById('kpi-receitas-detalhes');
    if (!container) return;
    const total = receitasArr ? receitasArr.reduce((a, b) => a + b.value, 0) : 0;

    if (!selectedYm || selectedYm === 'all' || !String(selectedYm).includes('-')) {
        container.innerHTML = total > 0 ? 'Todo o histórico' : 'Sem receitas';
        return;
    }

    const [y, m] = String(selectedYm).split('-').map(Number);
    const prevDate = new Date(y, m - 1, 1);
    const prevTotal = (globalData || [])
        .filter(d => d && d.type === 'RECEITA' && d.year === prevDate.getFullYear() && d.month === prevDate.getMonth())
        .reduce((a, b) => a + b.value, 0);

    if (prevTotal > 0) {
        const diffPct = ((total - prevTotal) / prevTotal) * 100;
        const absPct = Math.abs(diffPct);
        if (absPct < 0.5) {
            container.innerHTML = '<span class="kpi-delta neutral">≈ igual ao mês ant.</span>';
        } else if (diffPct > 0) {
            container.innerHTML = `<span class="kpi-delta up">+${absPct.toFixed(1)}% vs mês ant.</span>`;
        } else {
            container.innerHTML = `<span class="kpi-delta down">−${absPct.toFixed(1)}% vs mês ant.</span>`;
        }
    } else {
        container.innerHTML = total > 0 ? 'No mês selecionado' : 'Sem receitas';
    }
}

function renderDespesasDetalhes(despesasArr, totalDespesas, selectedYm = 'all') {
    const container = document.getElementById('kpi-despesas-detalhes');
    if (!container) return;

    const ym = selectedYm || document.getElementById('monthSelector')?.value || 'all';
    const outflows = calculateEffectivePaymentOutflows(ym, globalData, globalCreditSettlements);
    const pagMap = outflows.byPaymentMethod || {};

    const sorted = Object.entries(pagMap).filter(([_, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const cartaoVal = pagMap['Cartão de Crédito'] || pagMap['Cartão'] || 0;
    const otherEntries = sorted.filter(([meio]) => !meio.includes('Cartão'));

    const parts = [];
    if (cartaoVal > 0) {
        parts.push(`Cartão <b class="money">${fmt(cartaoVal)}</b>`);
    }
    const maxOthers = cartaoVal > 0 ? 1 : 2;
    otherEntries.slice(0, maxOthers).forEach(([meio, val]) => {
        parts.push(`${escapeHtml(meio)} <b class="money">${fmt(val)}</b>`);
    });

    if (parts.length === 0) {
        container.innerHTML = 'Sem despesas no período';
        return;
    }

    container.title = 'Clique para abrir Faturas & Parcelas';
    container.innerHTML = parts.join(' · ');
}

function renderInvestimentosDetalhes(investArr, totalInvest, totalReceitas) {
    const container = document.getElementById('kpi-investimentos-detalhes');
    if (!container) return;
    if (totalReceitas > 0) {
        const taxaAporte = ((totalInvest / totalReceitas) * 100).toFixed(1);
        container.innerHTML = `<b>${taxaAporte}%</b> da receita`;
    } else if (totalInvest > 0) {
        container.innerHTML = 'Sem receita base';
    } else {
        container.innerHTML = '<b>0.0%</b> da receita';
    }
}

function renderSaldoDetalhes(saldo, totalReceitas, totalDespesas = null, totalInvest = 0) {
    const container = document.getElementById('kpi-saldo-detalhes');
    const spendFill = document.getElementById('sobraProgressFill');
    const investFill = document.getElementById('sobraInvestFill');

    const desp = (totalDespesas !== null && totalDespesas !== undefined)
        ? totalDespesas
        : Math.max(0, (totalReceitas || 0) - (saldo || 0));
    const inv = Number(totalInvest) || 0;

    const pctGastos = (totalReceitas && totalReceitas > 0) ? Math.max(0, (desp / totalReceitas) * 100) : 0;
    const pctInvest = (totalReceitas && totalReceitas > 0) ? Math.max(0, (inv / totalReceitas) * 100) : 0;

    const barSpend = Math.min(100, pctGastos);
    const barInvest = Math.min(Math.max(0, 100 - barSpend), pctInvest);

    if (spendFill) spendFill.style.width = barSpend.toFixed(1) + '%';
    if (investFill) investFill.style.width = barInvest.toFixed(1) + '%';

    const taxaPoupanca = totalReceitas > 0 ? ((saldo / totalReceitas) * 100).toFixed(1) : '0.0';
    const statusStr = saldo >= 0 ? 'Superávit' : 'Déficit';

    if (container) {
        container.innerHTML = `
            <span class="kpi-seg-leg"><i class="kpi-seg-dot spend"></i><b>${pctGastos.toFixed(1)}%</b> gastos</span>
            <span class="kpi-seg-sep">·</span>
            <span class="kpi-seg-leg"><i class="kpi-seg-dot invest"></i><b>${pctInvest.toFixed(1)}%</b> investidos</span>
            <span style="display:none;" aria-hidden="true">Taxa de Sobra: ${taxaPoupanca}% · ${statusStr}</span>
        `;
    }
}

function renderResumoExtrato(dataArr) {
    const tbody = document.getElementById('resumoExtratoTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const list = [...(dataArr || [])].sort((a, b) => {
        const dateA = a.rawDate || (a.date instanceof Date ? a.date.toISOString().slice(0, 10) : '');
        const dateB = b.rawDate || (b.date instanceof Date ? b.date.toISOString().slice(0, 10) : '');
        return dateB.localeCompare(dateA) || (b.id - a.id);
    });

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty">Nenhum lançamento encontrado. Ajuste o filtro ou toque em "+ Novo Registro".</td></tr>';
        return;
    }

    // Agrupa por data YYYY-MM-DD
    const dayGroups = new Map();
    list.forEach(item => {
        const dateKey = item.rawDate || (item.date instanceof Date ? item.date.toISOString().slice(0, 10) : 'Sem Data');
        if (!dayGroups.has(dateKey)) {
            dayGroups.set(dateKey, []);
        }
        dayGroups.get(dateKey).push(item);
    });

    dayGroups.forEach((items, dateKey) => {
        // Calcula saldo líquido do dia: receitas - despesas - aportes
        const netDay = items.reduce((acc, t) => {
            const isEnt = t.type === 'RECEITA';
            return acc + (isEnt ? t.value : -t.value);
        }, 0);

        // Cabeçalho dedicado do dia (ocupa a largura inteira, sem sobrepor a descrição)
        const dayTr = document.createElement('tr');
        dayTr.className = 'day-header-row';
        dayTr.innerHTML = `
            <td colspan="6" class="day-header-cell">
                <div class="day-banner">
                    <span class="day-label">${fmtExtratoDay(dateKey)} <span class="day-count-badge">• ${items.length} ${items.length === 1 ? 'item' : 'itens'}</span></span>
                    <span class="day-net money ${netDay >= 0 ? 'green' : 'red'}">${netDay < 0 ? '−' : '+'} ${fmt(Math.abs(netDay))}</span>
                </div>
            </td>
        `;
        tbody.appendChild(dayTr);

        items.forEach((item) => {
            const tr = document.createElement('tr');
            tr.className = 'tx-row';
            tr.dataset.id = item.id;
            tr.onclick = (e) => handleTxRowClick(item, dateKey, e);

            const isEntrada = item.type === 'RECEITA';
            const isAporte = item.type === 'INVESTIMENTO';
            const catName = item.category || 'Geral';
            const catColor = getCatColor(catName);
            const catAbbr = getCatAbbr(catName);

            const isCredit = item.pagamento === 'Cartão de Crédito' || Boolean(item.cartao);
            const isPix = !isCredit && (item.pagamento || '').toUpperCase() === 'PIX';
            const hasParcela = Boolean(item.parcela && item.parcela !== 'À vista');
            const isProx = isCredit && item.faturaDestino && item.faturaDestino !== 'ATUAL';

            let paymentLabel = item.pagamento || 'PIX';
            if (isCredit) {
                paymentLabel = (item.cartao && item.cartao !== 'Cartão') ? item.cartao : 'Cartão';
            } else {
                paymentLabel = paymentLabel.toUpperCase();
            }

            let desktopPayHtml = '';
            if (isCredit) {
                const dotColor = typeof getCardDotColor === 'function' ? getCardDotColor(paymentLabel) : '#38bdf8';
                desktopPayHtml = `
                    <span class="tx-pay-wrap">
                        <span class="tx-card-dot" style="background:${dotColor};"></span>
                        <span class="tx-card-name">${escapeHtml(paymentLabel)}</span>
                        ${hasParcela ? `<span class="tx-parc-pill">${escapeHtml(item.parcela)}</span>` : ''}
                        ${isProx ? '<span class="tx-prox-pill">Próx.</span>' : ''}
                    </span>
                `;
            } else if (isPix) {
                desktopPayHtml = '<span class="tx-pix-pill">PIX</span>';
            } else {
                desktopPayHtml = `<span class="tag">${escapeHtml(paymentLabel)}</span>`;
            }

            const subcatBadge = item.subCat ? `<span class="tx-sub-badge">${escapeHtml(item.subCat)}</span>` : '';
            const subcatTextMobile = item.subCat ? ` <span style="color:var(--muted); font-size:11.5px;">(${escapeHtml(item.subCat)})</span>` : '';
            const mobilePayText = isCredit
                ? `${paymentLabel.toUpperCase()}${hasParcela ? ' ' + item.parcela : ''}${isProx ? ' PROXIMA' : ''}`
                : paymentLabel;

            const actsHtml = `
                <button type="button" title="Editar" aria-label="Editar lançamento" onclick="event.stopPropagation(); editTransaction('${item.id}')">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                </button>
                <button type="button" title="Duplicar" aria-label="Duplicar lançamento" onclick="event.stopPropagation(); duplicateTransaction('${item.id}')">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                </button>
                <button type="button" title="Excluir" aria-label="Excluir lançamento" onclick="event.stopPropagation(); quickDeleteTransaction('${item.id}')">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
            `;

            tr.innerHTML = `
                <td class="dot-col">
                    <div class="dot" style="background:${catColor}22; color:${catColor};">${catAbbr}</div>
                </td>
                <td class="desc-col">
                    <div class="desc-line">
                        <span class="desc">${escapeHtml(item.desc || 'Sem descrição')}</span>
                        ${subcatBadge}
                    </div>
                    <div class="meta">
                        <span>${escapeHtml(catName)}</span>${subcatTextMobile}
                        <span class="tag">${escapeHtml(mobilePayText)}</span>
                    </div>
                </td>
                <td class="cat-col">
                    <button type="button" class="tx-cat-pill" onclick="event.stopPropagation(); setExtratoCategoryFilter('${escapeHtml(catName)}')" title="Filtrar por ${escapeHtml(catName)}">${escapeHtml(catName)}</button>
                </td>
                <td class="pay-col">
                    ${desktopPayHtml}
                </td>
                <td class="val-col val money ${isEntrada ? 'green' : isAporte ? 'violet' : 'red'}">
                    ${isEntrada ? '+ ' : ''}${fmt(item.value != null ? item.value : (item.valor || 0))}
                </td>
                <td class="acts-col">
                    <div class="acts">
                        ${actsHtml}
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });
    });
}

async function duplicateTransaction(id) {
    const item = globalData.find(d => d.id === id || String(d.id) === String(id));
    if (!item) return;
    const payload = {
        user_id: currentUser ? currentUser.id : null,
        tipo: item.type === 'RECEITA' ? 'Receita' : item.type === 'INVESTIMENTO' ? 'Investimento' : 'Despesa',
        data: item.rawDate || formatLocalDateInput(),
        descricao: item.desc,
        valor: item.value,
        pagamento: item.pagamento || 'PIX',
        cartao: item.cartao || '',
        fatura_destino: item.faturaDestino || 'ATUAL',
        parcela: item.parcela || 'À vista',
        categoria: item.category || 'Outros',
        subcategoria: item.subCat || '',
        custo: item.custo || 'Variável'
    };
    const res = await transactionsInsert([payload]);
    if (res && res.error) {
        showToast('Erro ao duplicar: ' + res.error.message, 'error');
    } else {
        showToast('Lançamento duplicado com sucesso!', 'success');
        await loadDashboardData();
    }
}

async function quickDeleteTransaction(id) {
    const item = globalData.find(d => d.id === id || String(d.id) === String(id));
    if (!item) return;

    const hasActive = globalCreditSettlements.some(s =>
        (!s.status || s.status === 'ATIVA') &&
        !s.cancelled_at &&
        (s.transacao_id === id || (item.grupo_parcela_id && s.grupo_parcela_id === item.grupo_parcela_id))
    );
    if (hasActive) {
        showToast('Não é possível excluir: possui quitações antecipadas ativas.', 'error');
        return;
    }

    const userId = currentUser ? currentUser.id : item.user_id;
    let res;
    if (item.grupo_parcela_id) {
        res = await transactionsDeleteByGroup(userId, item.grupo_parcela_id);
    } else {
        res = await transactionsDelete(userId, item.id);
    }

    if (res && res.error) {
        showToast('Erro ao excluir: ' + res.error.message, 'error');
    } else {
        globalData = globalData.filter(d => d.id !== item.id && (!item.grupo_parcela_id || d.grupo_parcela_id !== item.grupo_parcela_id));
        globalCreditSettlements = globalCreditSettlements.filter(s => s.transacao_id !== item.id && s.transacao_id !== id);
        showToast(`Lançamento "${item.desc}" excluído`, 'info');
        await manualSync();
        const activeTabEl = document.querySelector('.tab-content.active');
        const activeTab = activeTabEl ? activeTabEl.id.replace('tab-', '') : 'resumo';
        if (activeTab === 'parcelas') {
            renderParcelasTab();
        } else if (activeTab === 'previsao') {
            renderForecastTab();
        }
    }
}

let lastDeletedTransactionBackup = null;
let mobileToastTimer = null;

function handleTxRowClick(item, dateKey, e) {
    if (window.innerWidth > 768) return;
    if (e && e.target && e.target.closest('button')) return;

    const dateFormatted = fmtExtratoDay(dateKey);
    const valFormatted = fmt(item.value != null ? item.value : (item.valor || 0));

    const html = `
        <div class="sh">
            <b>${escapeHtml(item.desc || item.descricao || 'Sem descrição')}</b>
            <span>${dateFormatted} · ${valFormatted}</span>
        </div>
        <button type="button" class="act" onclick="closeMobileSheet(); editTransaction('${item.id}');">
            <svg viewBox="0 0 24 24" style="width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>
            Editar
        </button>
        <button type="button" class="act" onclick="closeMobileSheet(); duplicateTransaction('${item.id}');">
            <svg viewBox="0 0 24 24" style="width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 012-2h9"/></svg>
            Duplicar
        </button>
        <button type="button" class="act del" onclick="closeMobileSheet(); handleMobileDeleteTransaction('${item.id}');">
            <svg viewBox="0 0 24 24" style="width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>
            Excluir
        </button>
    `;
    openMobileSheet(html);
}

async function handleMobileDeleteTransaction(id) {
    const item = globalData.find(d => d.id === id || String(d.id) === String(id));
    if (!item) return;

    const payload = {
        user_id: currentUser ? currentUser.id : item.user_id,
        tipo: item.type === 'RECEITA' ? 'Receita' : item.type === 'INVESTIMENTO' ? 'Investimento' : 'Despesa',
        data: item.rawDate || formatLocalDateInput(),
        descricao: item.desc,
        valor: item.value,
        pagamento: item.pagamento || 'PIX',
        cartao: item.cartao || '',
        fatura_destino: item.faturaDestino || 'ATUAL',
        parcela: item.parcela || 'À vista',
        categoria: item.category || 'Outros',
        subcategoria: item.subCat || '',
        custo: item.custo || 'Variável'
    };

    lastDeletedTransactionBackup = { item, payload };
    showMobileToast('Lançamento excluído', true);
    try {
        await quickDeleteTransaction(id);
    } catch (err) {
        console.warn('Erro na sincronização da exclusão:', err);
    }
}

function showMobileToast(message, allowUndo = false) {
    const toastEl = document.getElementById('toast');
    const ttEl = document.getElementById('tt');
    const undoBtn = document.getElementById('undo');
    if (!toastEl || !ttEl || !undoBtn) return;

    ttEl.textContent = message;
    undoBtn.style.display = allowUndo ? '' : 'none';
    toastEl.classList.add('show');

    clearTimeout(mobileToastTimer);
    mobileToastTimer = setTimeout(() => {
        toastEl.classList.remove('show');
        lastDeletedTransactionBackup = null;
    }, 5000);
}

document.addEventListener('DOMContentLoaded', () => {
    const undoBtn = document.getElementById('undo');
    if (undoBtn) {
        undoBtn.onclick = async () => {
            if (lastDeletedTransactionBackup && lastDeletedTransactionBackup.payload) {
                const p = lastDeletedTransactionBackup.payload;
                lastDeletedTransactionBackup = null;
                const toastEl = document.getElementById('toast');
                if (toastEl) toastEl.classList.remove('show');
                await transactionsInsert([p]);
                await loadDashboardData();
                showMobileToast('Ação desfeita com sucesso!', false);
            }
        };
    }
});

function updateDashboardForecastWidget(selectedYm) {
    const container = document.getElementById('dashboardForecastCards');
    if (!container) return;

    const selectorVal = document.getElementById('monthSelector')?.value;
    const baseYm = (selectedYm && selectedYm !== 'all') 
        ? selectedYm 
        : ((selectorVal && selectorVal !== 'all') ? selectorVal : `${new Date().getFullYear()}-${new Date().getMonth()}`);
    const forecastData = getFinancialForecast(baseYm, 4);
    const next3Months = forecastData.slice(1, 4);
    container.innerHTML = '';

    if (next3Months.length === 0) return;

    const MONTH_ABBR = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    next3Months.forEach(m => {
        const monthIndex = typeof m.month === 'number' ? m.month : parseInt(m.yearMonth.split('-')[1], 10);
        const abbr = MONTH_ABBR[monthIndex] || m.label.slice(0, 3);

        const chip = document.createElement('div');
        chip.className = 'chip-up cm';
        chip.style.cursor = 'pointer';
        chip.title = `Ver previsão de ${m.label}`;
        chip.onclick = () => {
            selectedForecastYm = m.yearMonth;
            switchTab('previsao');
        };

        const valHtml = m.totalComprometido > 0 
            ? `<b class="money">${fmt(m.totalComprometido)}</b>` 
            : `<b class="money" style="color:var(--muted); font-weight:600;">R$ 0,00</b>`;

        chip.innerHTML = `<span>${escapeHtml(abbr)}</span> ${valHtml}`;
        container.appendChild(chip);
    });
}

function getCategoryBudgets() {
    try {
        const stored = localStorage.getItem('user_category_budgets');
        if (stored) return JSON.parse(stored);
    } catch (_) {}
    return {
        'Alimentação': 800,
        'Lazer': 300
    };
}

function openBudgetModal() {
    const modal = document.getElementById('budgetConfigModal');
    const listEl = document.getElementById('budgetModalList');
    if (!modal || !listEl) return;

    const budgets = getCategoryBudgets();
    const systemCats = (Array.isArray(globalCategorias) && globalCategorias.length > 0)
        ? globalCategorias.map(c => c.nome)
        : ['Alimentação', 'Lazer', 'Transporte', 'Moradia', 'Saúde', 'Educação', 'Outros'];

    const allCats = [...new Set([...Object.keys(budgets), ...systemCats])].filter(Boolean).sort();

    listEl.innerHTML = allCats.map(cat => {
        const curVal = budgets[cat] || '';
        return `
            <div class="budget-modal-item">
                <span class="budget-modal-cat-name">${escapeHtml(cat)}</span>
                <div class="budget-modal-input-wrap">
                    <span>R$</span>
                    <input type="number" step="10" min="0" class="budget-modal-input" data-cat="${escapeHtml(cat)}" value="${curVal}" placeholder="Sem limite">
                </div>
            </div>
        `;
    }).join('');

    modal.style.display = 'flex';
}

function closeBudgetModal() {
    const modal = document.getElementById('budgetConfigModal');
    if (modal) modal.style.display = 'none';
}

function saveBudgetModalSettings() {
    const inputs = document.querySelectorAll('#budgetModalList .budget-modal-input');
    const newBudgets = {};
    inputs.forEach(input => {
        const cat = input.dataset.cat;
        const val = parseFloat(input.value);
        if (cat && !isNaN(val) && val > 0) {
            newBudgets[cat] = val;
        }
    });

    try {
        localStorage.setItem('user_category_budgets', JSON.stringify(newBudgets));
    } catch (_) {}

    closeBudgetModal();
    showToast('Tetos de gastos atualizados com sucesso!', 'success');
    renderSmartInsights(document.getElementById('monthSelector')?.value || 'all');
}

function renderSmartInsights(selectedYm) {
    const container = document.getElementById('smartInsightsContainer');
    const section = document.getElementById('smartInsightsSection');
    const countEl = document.getElementById('smartInsightsCount');
    if (!container) return;

    const targetYm = selectedYm || document.getElementById('an_mes')?.value || document.getElementById('monthSelector')?.value || 'all';
    const isPrivacy = typeof getPrivacyMode === 'function' ? getPrivacyMode() : false;
    const categoryBudgets = getCategoryBudgets();
    const insights = (typeof generateSmartInsights === 'function' && Array.isArray(globalData))
        ? generateSmartInsights(globalData, targetYm, { isPrivacy, categoryBudgets })
        : [];

    if (countEl) {
        countEl.textContent = insights.length > 0
            ? `${insights.length} insight${insights.length === 1 ? '' : 's'}`
            : '';
    }

    if (insights.length === 0) {
        if (section) section.style.display = 'none';
        container.innerHTML = '';
        return;
    }

    if (section) section.style.display = 'block';

    const esc = typeof escapeHtml === 'function' ? escapeHtml : (s) => String(s || '');

    container.innerHTML = insights.map(item => {
        let progressHtml = '';
        if (item.budgetProgress) {
            const bp = item.budgetProgress;
            const fillClass = bp.status === 'danger' ? 'danger' : (bp.status === 'warning' ? 'warning' : 'ok');
            progressHtml = `
                <div class="smart-insight-budget-wrap">
                    <div class="smart-insight-progress-bar">
                        <div class="smart-insight-progress-fill ${fillClass}" style="width: ${bp.pct}%;"></div>
                    </div>
                    <div class="smart-insight-budget-labels">
                        <span class="budget-pct-tag ${fillClass}">${bp.status === 'danger' ? '🔴' : (bp.status === 'warning' ? '🟡' : '🟢')} ${bp.pct}% consumido</span>
                        <span class="budget-vals">${isPrivacy ? 'R$ ****,** / R$ ****,**' : (fmt(bp.current) + ' de ' + fmt(bp.limit))}</span>
                    </div>
                </div>
            `;
        }

        let recurringHtml = '';
        if (Array.isArray(item.recurringItems) && item.recurringItems.length > 0) {
            recurringHtml = `
                <div class="smart-insight-recurrings-chips">
                    ${item.recurringItems.slice(0, 4).map(r => `
                        <span class="smart-insight-chip">
                            <span class="chip-name">${esc(r.name)}</span>
                            <span class="chip-val money">${isPrivacy ? 'R$ ****,**' : fmt(r.value)}</span>
                        </span>
                    `).join('')}
                </div>
            `;
        }

        return `
            <div class="smart-insight-card ${esc(item.type || 'info')}" data-id="${esc(item.id)}">
                <div class="smart-insight-icon-col">
                    <span class="smart-insight-icon">${item.icon || '💡'}</span>
                </div>
                <div class="smart-insight-content">
                    <div class="smart-insight-top">
                        <span class="smart-insight-badge">${esc(item.badge || 'Insight')}</span>
                        <h4 class="smart-insight-card-title">${esc(item.title || '')}</h4>
                    </div>
                    <p class="smart-insight-message">${esc(item.message || '')}</p>
                    ${progressHtml}
                    ${recurringHtml}
                </div>
            </div>
        `;
    }).join('');
}

window.openBudgetModal = openBudgetModal;
window.closeBudgetModal = closeBudgetModal;
window.saveBudgetModalSettings = saveBudgetModalSettings;
window.getCategoryBudgets = getCategoryBudgets;
