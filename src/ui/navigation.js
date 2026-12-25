// Roteamento SPA (Hash), Navegação Mobile, Formulário Sem Atrito e Header
/* ==========================================================
   🌐 BASE 3.0 — SPA HASH ROUTING
   ========================================================== */
const ROUTE_MAP = {
    'dashboard': 'resumo',
    'resumo': 'resumo',
    'extrato': 'analise',
    'analise': 'analise',
    'faturas': 'parcelas',
    'parcelas': 'parcelas',
    'previsao': 'previsao',
    'investimentos': 'investimentos',
    'configuracoes': 'gerenciar-listas',
    'gerenciar-listas': 'gerenciar-listas',
    'categorias': 'gerenciar-listas',
    'novo': 'novo',
    'novo-registro': 'novo',
    'conta': 'conta',
    'perfil': 'conta',
    'admin': 'admin',
    'reset-password': 'reset-password'
};

const TAB_TO_CANONICAL_ROUTE = {
    'resumo': 'dashboard',
    'analise': 'extrato',
    'parcelas': 'parcelas',
    'previsao': 'previsao',
    'investimentos': 'investimentos',
    'gerenciar-listas': 'configuracoes',
    'novo': 'novo',
    'conta': 'conta',
    'admin': 'admin',
    'reset-password': 'reset-password'
};

function getRouteFromHash() {
    const raw = (window.location.hash || '').replace(/^#\/?/, '').trim().toLowerCase();
    if (!raw) return null;
    // Trata hashes com query params ou fragments adicionais (ex: reset-password?access_token=...)
    const cleanRoute = raw.split('?')[0].split('&')[0];
    return ROUTE_MAP[cleanRoute] || null;
}

async function handleHashChange() {
    const currentHash = (window.location.hash || '').toLowerCase();
    if (currentHash.includes('reset-password') || currentHash.includes('type=recovery')) {
        showResetPasswordScreen();
        return;
    }

    if (!currentUser) return;
    if (getRoutingSync()) {
        setRoutingSync(false);
        return;
    }

    const targetTab = getRouteFromHash();
    if (targetTab === 'admin') {
        // Rota Administrativa: Guard de Segurança via RPC is_admin()
        const isAdmin = await adminCheckIsAdmin();
        if (!isAdmin) {
            currentUserIsAdmin = false;
            showToast('Acesso negado: apenas administradores podem acessar a Central Administrativa.', 'error');
            switchTab('resumo', false);
            setRoutingSync(true);
            window.location.hash = '#/dashboard';
            return;
        }
        currentUserIsAdmin = true;
        switchTab('admin', false);
        return;
    }

    if (targetTab) {
        switchTab(targetTab, false);
    } else {
        switchTab('resumo', false);
        setRoutingSync(true);
        window.location.hash = '#/dashboard';
    }
}

window.addEventListener('hashchange', handleHashChange);

function updateBottomNavActive(tabId) {
    document.querySelectorAll('.bottom-nav-item, .tab').forEach(i => {
        i.classList.remove('active', 'on');
        i.removeAttribute('aria-current');
    });

    if (tabId === 'resumo') {
        const item = document.getElementById('bnav-resumo');
        if (item) { item.classList.add('active', 'on'); item.setAttribute('aria-current', 'page'); }
    } else if (tabId === 'parcelas') {
        const item = document.getElementById('bnav-parcelas');
        if (item) { item.classList.add('active', 'on'); item.setAttribute('aria-current', 'page'); }
    } else if (tabId === 'investimentos') {
        const item = document.getElementById('bnav-investimentos');
        if (item) { item.classList.add('active', 'on'); item.setAttribute('aria-current', 'page'); }
    } else if (tabId !== 'novo') {
        const item = document.getElementById('bnav-mais');
        if (item) { item.classList.add('active', 'on'); item.setAttribute('aria-current', 'page'); }
    }
}

function openMobileMoreSheet() {
    const svgChevron = '<svg viewBox="0 0 24 24" style="width:20px;height:20px;margin-left:auto;color:var(--muted);stroke:currentColor;fill:none;stroke-width:2;"><path d="M9 6l6 6-6 6"/></svg>';
    const html = `
        <div id="mobileMoreSheet" class="mobile-more-sheet-inner" role="dialog" aria-modal="true" aria-label="Mais Opções">
            <div class="sh"><b>Mais Opções</b><span>Navegação e configurações</span></div>
            <button type="button" class="act" onclick="closeMobileSheet(); switchTab('analise');">
                <span>Análise de Gastos</span>${svgChevron}
            </button>
            <button type="button" class="act" onclick="closeMobileSheet(); switchTab('previsao');">
                <span>Previsão Financeira</span>${svgChevron}
            </button>
            <button type="button" class="act" onclick="closeMobileSheet(); switchTab('gerenciar-listas');">
                <span>Categorias</span>${svgChevron}
            </button>
            <button type="button" class="act" onclick="closeMobileSheet(); switchTab('conta');">
                <span>Minha Conta</span>${svgChevron}
            </button>
            <button type="button" class="act" onclick="closeMobileSheet(); switchTab('admin');">
                <span>Central Admin</span>${svgChevron}
            </button>
        </div>
    `;
    openMobileSheet(html);
}

function closeMobileMoreSheet() {
    closeMobileSheet();
    const sheet = document.getElementById('mobileMoreSheet');
    const overlay = document.getElementById('mobileMoreSheetOverlay');
    if (sheet) sheet.style.display = 'none';
    if (overlay) overlay.style.display = 'none';
    const maisBtn = document.getElementById('bnav-mais');
    if (maisBtn) maisBtn.setAttribute('aria-expanded', 'false');
}

// Acessibilidade: Fecha modais abertos ao pressionar a tecla ESC
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'Esc') {
        const catModal = document.getElementById('catalogModal');
        if (catModal && catModal.style.display !== 'none') {
            closeCatalogModal();
            return;
        }
        const renameModal = document.getElementById('renamePreviewModal');
        if (renameModal && renameModal.style.display !== 'none') {
            closeRenamePreviewModal();
            return;
        }
        const mergeModal = document.getElementById('mergeModal');
        if (mergeModal && mergeModal.style.display !== 'none') {
            closeMergeModal();
            return;
        }
        const subsModal = document.getElementById('subscriptionsModal');
        if (subsModal && subsModal.style.display !== 'none') {
            closeSubscriptionsModal();
            return;
        }
    }
});

function navigateToFromMore(tabId) {
    closeMobileMoreSheet();
    switchTab(tabId);
}

window.openMobileMoreSheet = openMobileMoreSheet;
window.closeMobileMoreSheet = closeMobileMoreSheet;
window.navigateToFromMore = navigateToFromMore;
window.updateBottomNavActive = updateBottomNavActive;

function switchTab(tabId, updateUrl = true) {
    if (!tabId || !document.getElementById(`tab-${tabId}`)) {
        tabId = 'resumo';
    }

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        btn.classList.remove('on');
    });
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

    const activeBtn = Array.from(document.querySelectorAll('.tab-btn')).find(b => b.getAttribute('onclick')?.includes(tabId));
    if (activeBtn) {
        activeBtn.classList.add('active');
        activeBtn.classList.add('on');
    }

    const contentEl = document.getElementById(`tab-${tabId}`);
    if (contentEl) contentEl.classList.add('active');

    updateBottomNavActive(tabId);
    closeMobileMoreSheet();

    const appHeaderEl = document.querySelector('#appView > header');
    if (appHeaderEl) {
        appHeaderEl.classList.toggle('no-month', tabId !== 'resumo');
    }

    if (updateUrl && currentUser) {
        const canonical = TAB_TO_CANONICAL_ROUTE[tabId] || 'dashboard';
        const targetHash = `#/${canonical}`;
        if (window.location.hash !== targetHash) {
            setRoutingSync(true);
            window.location.hash = targetHash;
        }
    }

    if(tabId === 'analise') initAnaliseTab();
    if(tabId === 'parcelas') renderParcelasTab();
    if(tabId === 'previsao') renderForecastTab();
    if(tabId === 'investimentos') {
        if(!document.getElementById('edit_inv_id')?.value) {
            const invDataEl = document.getElementById('inv_data');
            if (invDataEl && !invDataEl.value) invDataEl.value = formatLocalDateInput();
            populateInvestFormDropdowns();
        }
        renderInvestmentsTab();
    }
    if(tabId === 'gerenciar-listas') renderManageLists();
    if(tabId === 'novo') {
        if(!document.getElementById('edit_id').value) {
            document.getElementById('i_data').value = formatLocalDateInput();
            populateFormDropdowns();
            renderTopCategoryChips();
            togglePaymentFields();
            updateDynamicFaturaDropdown();
            if (!(document.getElementById('i_descricao')?.value || '').trim()) {
                resetHistoryAutoState();
            }
        } else {
            clearNlHistoryHint();
        }
        setTimeout(() => { document.getElementById('i_valor')?.focus(); }, 50);
    }
    if(tabId === 'admin') loadAdminUsersView();
}

async function manualSync() {
    const syncBtn = document.getElementById('syncBtn');
    if (syncBtn) {
        syncBtn.style.opacity = '0.6';
        syncBtn.title = 'Buscando dados...';
    }
    await loadDashboardData();
    await loadCatalogsData();
    if (syncBtn) {
        syncBtn.style.opacity = '1';
        syncBtn.title = 'Atualizado com sucesso!';
        setTimeout(() => { if (syncBtn) syncBtn.title = 'Atualizar Dados'; }, 2000);
    }
}


/* ==========================================================
   ETAPA 2: CONTROLADORES DO FORMULÁRIO SEM ATRITO
   ========================================================== */
function handlePaymentSelectChange(val) {
    setFormPayment(val);
}

function setFormMode(mode) {
    const form = document.getElementById('insertForm');
    const iTipo = document.getElementById('i_tipo');
    const iPag = document.getElementById('i_pagamento');
    const parcWrap = document.getElementById('parcWrap');
    const valLabel = document.getElementById('i_valor_label');
    const descInput = document.getElementById('i_descricao');
    const prevTipo = iTipo ? iTipo.value : 'Despesa';

    let normalizedMode = mode;
    if (mode === 'Receita' || mode === 'Entrada') normalizedMode = 'Entrada';
    else if (mode === 'Cartão de Crédito' || mode === 'Cartão') normalizedMode = 'Cartão';
    else if (mode === 'Dinheiro') normalizedMode = 'Dinheiro';
    else normalizedMode = 'PIX';

    if (normalizedMode === 'Entrada') {
        if (form) form.dataset.tipo = 'entrada';
        if (iTipo) iTipo.value = 'Receita';
        if (iPag) iPag.value = 'PIX';
        if (parcWrap) parcWrap.style.display = 'none';
        if (valLabel) valLabel.textContent = 'Valor da Entrada';
        if (descInput) descInput.placeholder = 'Ex.: Salário, Rendimentos, Freelance…';
        parcelaInputMode = 'parcela';
        updateParcelaCalculation();
    } else if (normalizedMode === 'Cartão') {
        if (form) form.dataset.tipo = 'despesa';
        if (iTipo) iTipo.value = 'Despesa';
        if (iPag) iPag.value = 'Cartão de Crédito';
        if (parcWrap) parcWrap.style.display = 'block';
        if (valLabel) valLabel.textContent = 'Valor';
        if (descInput) descInput.placeholder = 'Ex.: Mercado, Uber, Almoço…';
        updateParcelaCalculation();
    } else if (normalizedMode === 'Dinheiro') {
        if (form) form.dataset.tipo = 'despesa';
        if (iTipo) iTipo.value = 'Despesa';
        if (iPag) iPag.value = 'Dinheiro';
        if (parcWrap) parcWrap.style.display = 'none';
        if (valLabel) valLabel.textContent = 'Valor em Dinheiro (Espécie)';
        if (descInput) descInput.placeholder = 'Ex.: Padaria, Feira, Lanche…';
    } else { // PIX
        if (form) form.dataset.tipo = 'despesa';
        if (iTipo) iTipo.value = 'Despesa';
        if (iPag && !['Boleto', 'Transferência', 'Outro'].includes(iPag.value)) iPag.value = 'PIX';
        if (parcWrap) parcWrap.style.display = 'none';
        if (valLabel) valLabel.textContent = 'Valor';
        if (descInput) descInput.placeholder = 'Ex.: Mercado, Uber, Almoço…';
    }

    document.querySelectorAll('#tipoSeg button').forEach(b => {
        b.classList.toggle('on', b.dataset.v === normalizedMode);
    });

    onTypeChange();
    togglePaymentFields();

    const nextTipo = iTipo ? iTipo.value : 'Despesa';
    if (prevTipo !== nextTipo) {
        resetHistoryAutoState({ revertFields: true });
    }
    const editId = document.getElementById('edit_id')?.value;
    if (!editId && descInput && descInput.value.trim().length >= 3) {
        handleDescHistoryAutocomplete(descInput.value);
    }
}

function setFormTipo(tipo) {
    if (tipo === 'Receita') {
        setFormMode('Entrada');
    } else {
        const currentPag = document.getElementById('i_pagamento')?.value;
        if (currentPag === 'Cartão de Crédito') {
            setFormMode('Cartão');
        } else if (currentPag === 'Dinheiro') {
            setFormMode('Dinheiro');
        } else {
            setFormMode('PIX');
        }
    }
}

function setFormPayment(meio) {
    const iPag = document.getElementById('i_pagamento');
    if (iPag && meio) {
        iPag.value = meio;
    }
    if (meio === 'Cartão de Crédito' || meio === 'Cartão') {
        setFormMode('Cartão');
    } else if (meio === 'Dinheiro') {
        setFormMode('Dinheiro');
    } else {
        const currentTipo = document.getElementById('i_tipo')?.value;
        if (currentTipo === 'Receita') {
            setFormMode('Entrada');
        } else {
            setFormMode('PIX');
        }
    }
}

function setFormQuickDate(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const dtInput = document.getElementById('i_data');
    if (dtInput) {
        dtInput.value = formatLocalDateInput(d);
        updateDynamicFaturaDropdown();
    }
}

function revealSubcategoryField() {
    const addSubBtn = document.getElementById('addSubBtn');
    const subWrap = document.getElementById('subWrap');
    const subInput = document.getElementById('i_subcategoria');
    if (addSubBtn) addSubBtn.style.display = 'none';
    if (subWrap) subWrap.style.display = 'block';
    if (subInput) subInput.focus();
}

function revealTagsField() {
    const addTagBtn = document.getElementById('addTagBtn');
    const tagWrap = document.getElementById('tagWrap');
    const tagInput = document.getElementById('i_tags');
    if (addTagBtn) addTagBtn.style.display = 'none';
    if (tagWrap) tagWrap.style.display = 'block';
    if (tagInput) tagInput.focus();
}

let historyAutoState = {
    appliedCat: '',
    appliedSub: '',
    appliedCard: '',
    lastMatch: null
};

function selectHasOption(selectEl, value) {
    if (!selectEl || !value) return false;
    return Array.from(selectEl.options).some(opt => opt.value === value);
}

function clearNlHistoryHint() {
    const hint = document.getElementById('nlHistoryHint');
    if (hint) hint.innerHTML = '';
}

function syncTopCategoryChipsHighlight(catName) {
    document.querySelectorAll('#topCategoriesChips button').forEach(b => {
        b.classList.toggle('active', Boolean(catName) && b.innerText === catName);
    });
}

function resetHistoryAutoState({ revertFields = false } = {}) {
    if (revertFields) {
        const catSelect = document.getElementById('i_categoria');
        const subSelect = document.getElementById('i_subcategoria');
        const cardSelect = document.getElementById('i_cartao');

        if (catSelect && historyAutoState.appliedCat && catSelect.value === historyAutoState.appliedCat) {
            catSelect.value = '';
            onCategoryChange('i_categoria', 'i_subcategoria');
            syncTopCategoryChipsHighlight('');
            if (subSelect) subSelect.value = '';
            const subWrap = document.getElementById('subWrap');
            const addSubBtn = document.getElementById('addSubBtn');
            if (subWrap) subWrap.style.display = 'none';
            if (addSubBtn) addSubBtn.style.display = 'inline-block';
        } else if (subSelect && historyAutoState.appliedSub && subSelect.value === historyAutoState.appliedSub) {
            subSelect.value = '';
        }

        if (cardSelect && historyAutoState.appliedCard && cardSelect.value === historyAutoState.appliedCard) {
            cardSelect.value = '';
        }
    }

    historyAutoState = {
        appliedCat: '',
        appliedSub: '',
        appliedCard: '',
        lastMatch: null
    };
    clearNlHistoryHint();
}

function handleFormCategoryChange(catName, { isAuto = false } = {}) {
    onCategoryChange('i_categoria', 'i_subcategoria');
    const subSelect = document.getElementById('i_subcategoria');
    if (subSelect) subSelect.value = '';

    // Se subcategoria estiver oculta, garante que + Subcategoria continue visível
    const subWrap = document.getElementById('subWrap');
    const addSubBtn = document.getElementById('addSubBtn');
    if (subWrap && subWrap.style.display === 'none' && addSubBtn) {
        addSubBtn.style.display = 'inline-block';
    }

    syncTopCategoryChipsHighlight(catName);

    if (!isAuto) {
        historyAutoState.appliedCat = '';
        historyAutoState.appliedSub = '';
        refreshHistoryHintOnly();
    }
}

function handleFormSubcategoryChange() {
    historyAutoState.appliedSub = '';
    refreshHistoryHintOnly();
}

function handleFormCardChange() {
    historyAutoState.appliedCard = '';
    refreshHistoryHintOnly();
}

function resetSubAndTagsOnBatch() {
    const subWrap = document.getElementById('subWrap');
    const tagWrap = document.getElementById('tagWrap');
    const addSubBtn = document.getElementById('addSubBtn');
    const addTagBtn = document.getElementById('addTagBtn');

    if (subWrap) subWrap.style.display = 'none';
    if (tagWrap) tagWrap.style.display = 'none';
    if (addSubBtn) addSubBtn.style.display = 'inline-block';
    if (addTagBtn) addTagBtn.style.display = 'inline-block';
    resetHistoryAutoState();
}

function renderHistoryHint(match, { didAutoApplyCat = false, didAutoApplySub = false, appliedCardName = '' } = {}) {
    const hint = document.getElementById('nlHistoryHint');
    if (!hint || !match) return;

    const safeCat = escapeHtml(match.category || '');
    const safeSub = match.subCat ? escapeHtml(match.subCat) : '';
    const label = safeSub ? `${safeCat} (${safeSub})` : safeCat;

    const catSelect = document.getElementById('i_categoria');
    const subSelect = document.getElementById('i_subcategoria');
    const cardSelect = document.getElementById('i_cartao');
    const isCardMode = document.getElementById('i_pagamento')?.value === 'Cartão de Crédito';

    if (didAutoApplyCat || didAutoApplySub || appliedCardName) {
        const cardBit = appliedCardName ? ` • <b>${escapeHtml(appliedCardName)}</b>` : '';
        hint.className = 'nl-hint';
        hint.innerHTML = `<span>✓ Preenchido pelo histórico: <b>${label}</b>${cardBit}</span><button type="button" class="nl-hint-btn" onclick="undoHistoryAutoFill()">Desfazer</button>`;
        return;
    }

    const curCat = catSelect ? catSelect.value : '';
    const curSub = subSelect ? subSelect.value : '';
    const catDiffers = Boolean(match.category && selectHasOption(catSelect, match.category) && curCat !== match.category);
    const subDiffers = Boolean(match.subCat && curCat === match.category && curSub !== match.subCat && selectHasOption(subSelect, match.subCat));

    if (catDiffers || subDiffers) {
        hint.className = 'nl-hint is-suggestion';
        hint.innerHTML = `<span>💡 Histórico: <b>${label}</b></span><button type="button" class="nl-hint-btn apply" onclick="applyHistoryCategorySuggestion()">Usar categoria</button>`;
        return;
    }

    if (isCardMode && match.cartao && cardSelect && cardSelect.value !== match.cartao && selectHasOption(cardSelect, match.cartao)) {
        const safeCard = escapeHtml(match.cartao);
        hint.className = 'nl-hint is-suggestion';
        hint.innerHTML = `<span>💳 Cartão usado antes: <b>${safeCard}</b></span><button type="button" class="nl-hint-btn apply" onclick="applyHistoryCardSuggestion()">Usar ${safeCard}</button>`;
        return;
    }

    hint.innerHTML = '';
}

function refreshHistoryHintOnly() {
    if (!historyAutoState.lastMatch) {
        clearNlHistoryHint();
        return;
    }
    const catSelect = document.getElementById('i_categoria');
    const subSelect = document.getElementById('i_subcategoria');
    const cardSelect = document.getElementById('i_cartao');
    const didAutoApplyCat = Boolean(historyAutoState.appliedCat && catSelect && catSelect.value === historyAutoState.appliedCat);
    const didAutoApplySub = Boolean(historyAutoState.appliedSub && subSelect && subSelect.value === historyAutoState.appliedSub);
    const appliedCardName = (historyAutoState.appliedCard && cardSelect && cardSelect.value === historyAutoState.appliedCard)
        ? historyAutoState.appliedCard
        : '';

    renderHistoryHint(historyAutoState.lastMatch, { didAutoApplyCat, didAutoApplySub, appliedCardName });
}

function applyHistorySuggestionFields(match, { forceCategory = false, forceCard = false } = {}) {
    if (!match) return;

    const catSelect = document.getElementById('i_categoria');
    const subSelect = document.getElementById('i_subcategoria');
    const cardSelect = document.getElementById('i_cartao');
    const isCardMode = document.getElementById('i_pagamento')?.value === 'Cartão de Crédito';

    let didAutoApplyCat = false;
    let didAutoApplySub = false;
    let appliedCardName = '';

    // 1. Categoria: só preenche se estiver vazia, se já foi preenchida pelo próprio autocomplete ou se usuário clicou em "Usar categoria"
    if (match.category && catSelect && selectHasOption(catSelect, match.category)) {
        const canApplyCat = forceCategory || !catSelect.value || catSelect.value === historyAutoState.appliedCat;
        if (canApplyCat) {
            if (catSelect.value !== match.category) {
                catSelect.value = match.category;
                handleFormCategoryChange(match.category, { isAuto: true });
            }
            historyAutoState.appliedCat = match.category;
            didAutoApplyCat = true;
        }
    }

    // 2. Subcategoria: somente se a categoria atual bater com a do histórico
    if (match.subCat && match.subCat.trim() !== '' && catSelect && catSelect.value === match.category && subSelect) {
        if (selectHasOption(subSelect, match.subCat)) {
            const canApplySub = forceCategory || !subSelect.value || subSelect.value === historyAutoState.appliedSub;
            if (canApplySub) {
                const subWrap = document.getElementById('subWrap');
                const addSubBtn = document.getElementById('addSubBtn');
                if (subWrap) subWrap.style.display = 'block';
                if (addSubBtn) addSubBtn.style.display = 'none';
                subSelect.value = match.subCat;
                historyAutoState.appliedSub = match.subCat;
                didAutoApplySub = true;
            }
        }
    }

    // 3. Cartão: apenas se o usuário JÁ está em modo Cartão (nunca muda de PIX para Cartão nem de Cartão para PIX!)
    if (isCardMode && match.cartao && cardSelect && selectHasOption(cardSelect, match.cartao)) {
        const canApplyCard = forceCard || !cardSelect.value || cardSelect.value === historyAutoState.appliedCard;
        if (canApplyCard) {
            cardSelect.value = match.cartao;
            historyAutoState.appliedCard = match.cartao;
            appliedCardName = match.cartao;
        }
    }

    renderHistoryHint(match, { didAutoApplyCat, didAutoApplySub, appliedCardName });
}

function applyHistoryCategorySuggestion() {
    if (!historyAutoState.lastMatch) return;
    applyHistorySuggestionFields(historyAutoState.lastMatch, { forceCategory: true, forceCard: false });
}

function applyHistoryCardSuggestion() {
    if (!historyAutoState.lastMatch) return;
    applyHistorySuggestionFields(historyAutoState.lastMatch, { forceCategory: false, forceCard: true });
}

function undoHistoryAutoFill() {
    resetHistoryAutoState({ revertFields: true });
}

function handleDescHistoryAutocomplete(val) {
    if (document.getElementById('edit_id')?.value) {
        clearNlHistoryHint();
        return;
    }

    if (!val || val.trim().length < 3) {
        resetHistoryAutoState({ revertFields: true });
        return;
    }

    const targetTipo = document.getElementById('i_tipo')?.value || 'Despesa';
    const preferredPagamento = document.getElementById('i_pagamento')?.value || '';

    const match = typeof window.findBestHistoryMatch === 'function'
        ? window.findBestHistoryMatch(val, globalData || [], { targetTipo, preferredPagamento })
        : null;

    if (!match) {
        resetHistoryAutoState({ revertFields: true });
        return;
    }

    historyAutoState.lastMatch = match;
    applyHistorySuggestionFields(match, { forceCategory: false, forceCard: false });
}


/* ==========================================================
   ETAPA 3: NAVEGAÇÃO, MÊS COMPACTO E MENU DROPDOWN
   ========================================================== */
const MONTH_NAMES_FULL_BR = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

function openMobileSheet(html) {
    const sbg = document.getElementById('sbg');
    const sheetEl = document.getElementById('sheet');
    if (!sbg || !sheetEl) return;
    sheetEl.innerHTML = '<div class="grip"></div>' + html;
    sbg.classList.add('open');
}

function closeMobileSheet() {
    const sbg = document.getElementById('sbg');
    if (sbg) sbg.classList.remove('open');
}

function handleMobileSheetBackdropClick(e) {
    if (e.target && e.target.id === 'sbg') {
        closeMobileSheet();
    }
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeMobileSheet();
    }
});

function openMobileMenuSheet() {
    const svgChevron = '<svg viewBox="0 0 24 24" style="width:20px;height:20px;margin-left:auto;color:var(--muted);stroke:currentColor;fill:none;stroke-width:2;"><path d="M9 6l6 6-6 6"/></svg>';
    const isDark = document.body.classList.contains('dark-theme') || !document.body.classList.contains('light-theme');
    const themeIcon = isDark ? '☀️' : '🌙';
    const themeLabel = isDark ? 'Modo Claro' : 'Modo Escuro';
    const html = `
        <div class="sh"><b>Painel Financeiro</b><span>Ações rápidas da conta</span></div>
        <button type="button" class="act" onclick="closeMobileSheet(); switchTab('novo');">
            <span>➕ Lançador celular</span>${svgChevron}
        </button>
        <button type="button" class="act" onclick="closeMobileSheet(); toggleTheme();">
            <span>${themeIcon} ${themeLabel}</span>${svgChevron}
        </button>
        <button type="button" class="act" onclick="closeMobileSheet(); manualSync();">
            <span>🔄 Sincronizar</span>${svgChevron}
        </button>
        <button type="button" class="act del" onclick="closeMobileSheet(); logout();">
            <span>🚪 Sair</span>${svgChevron}
        </button>
    `;
    openMobileSheet(html);
}

function toggleHeaderMenu() {
    if (window.innerWidth <= 768) {
        openMobileMenuSheet();
    } else {
        const menu = document.getElementById('headerMenu');
        if (menu) menu.classList.toggle('open');
    }
}

function closeHeaderMenu() {
    const menu = document.getElementById('headerMenu');
    if (menu) menu.classList.remove('open');
}

document.addEventListener('click', (e) => {
    const menu = document.getElementById('headerMenu');
    if (menu && !menu.contains(e.target)) {
        menu.classList.remove('open');
    }
});

function updateMonthLabel() {
    const sel = document.getElementById('monthSelector');
    const label = document.getElementById('monthLabel');
    if (!sel || !label) return;

    const selectedOpt = sel.options[sel.selectedIndex];
    if (selectedOpt) {
        if (selectedOpt.value && selectedOpt.value.includes('-')) {
            const [y, m] = selectedOpt.value.split('-').map(Number);
            if (MONTH_NAMES_FULL_BR[m]) {
                label.textContent = `${MONTH_NAMES_FULL_BR[m]} ${y}`;
            } else {
                label.textContent = selectedOpt.textContent || selectedOpt.value;
            }
        } else if (selectedOpt.value === 'all') {
            label.textContent = 'Todo o Histórico';
        } else {
            label.textContent = selectedOpt.textContent || selectedOpt.value;
        }
    }
}

function changeMonthOffset(delta) {
    const sel = document.getElementById('monthSelector');
    if (!sel || sel.options.length === 0) return;

    let newIdx = sel.selectedIndex + delta;
    if (newIdx < 0) newIdx = 0;
    if (newIdx >= sel.options.length) newIdx = sel.options.length - 1;

    if (newIdx !== sel.selectedIndex) {
        sel.selectedIndex = newIdx;
        updateMonthLabel();
        sel.dispatchEvent(new Event('change'));
    }
}

// Sincroniza o label do mês quando o seletor original mudar
document.addEventListener('DOMContentLoaded', () => {
    const sel = document.getElementById('monthSelector');
    if (sel) {
        sel.addEventListener('change', updateMonthLabel);
        updateMonthLabel();
    }

    const insertForm = document.getElementById('insertForm');
    if (insertForm) {
        insertForm.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                addOrUpdateTransaction(e, true);
            }
        });
    }
});
