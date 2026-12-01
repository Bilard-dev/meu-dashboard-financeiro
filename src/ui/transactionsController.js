// Controladores de Lançamentos, Parcelamentos, Aportes e Seletores de Período
async function addOrUpdateTransaction(e, isBatch = false) {
    if (e) e.preventDefault();
    if (isSavingTransaction) return;

    const btnSalvar = document.getElementById('btnSalvar');
    const btnSalvarOutro = document.getElementById('btnSalvarOutro');
    const btnCancelar = document.getElementById('btnCancelarEdicao');
    const editId = document.getElementById('edit_id')?.value;
    const activeBtn = isBatch ? btnSalvarOutro : btnSalvar;

    isSavingTransaction = true;
    if (btnSalvar) btnSalvar.disabled = true;
    if (btnSalvarOutro) btnSalvarOutro.disabled = true;
    if (btnCancelar) btnCancelar.disabled = true;
    if (activeBtn) activeBtn.innerText = 'Salvando...';

    try {
        const valorRaw = document.getElementById('i_valor').value;
        const descRaw = document.getElementById('i_descricao').value.trim();
        const valorNum = parseFloat(valorRaw);
        if (!valorRaw || isNaN(valorNum) || valorNum <= 0) {
            showToast('Informe um valor válido maior que zero.', 'warning');
            document.getElementById('i_valor')?.focus();
            return;
        }
        if (!descRaw) {
            showToast('Informe a descrição do lançamento.', 'warning');
            document.getElementById('i_descricao')?.focus();
            return;
        }
        const tipo = document.getElementById('i_tipo').value;
        const pagamento = document.getElementById('i_pagamento').value;
        const isCard = pagamento === 'Cartão de Crédito';

        let valorParcelaFinal = '';
        if (isCard) {
            const pSel = document.getElementById('i_parcela_select').value;
            if (pSel === 'CUSTOM') {
                let cVal = document.getElementById('i_parcela_custom').value.trim();
                if (/^\d+$/.test(cVal)) {
                    cVal = '1/' + cVal;
                }
                valorParcelaFinal = cVal;
            } else if (pSel !== 'À vista') {
                valorParcelaFinal = pSel;
            }
        }

        let grupoParcelaId = null;
        if (editId) {
            const existingItem = globalData.find(d => d.id === editId);
            // Preserva estritamente o grupo_parcela_id já existente (ou null se for legado)
            grupoParcelaId = existingItem ? (existingItem.grupo_parcela_id || null) : null;
        } else {
            // Nova transação: gera UUID exclusivo SOMENTE se for um parcelamento finito válido (ex: 1/3, 2/10)
            if (isCard && valorParcelaFinal && /^\d+\/\d+$/.test(valorParcelaFinal)) {
                grupoParcelaId = crypto.randomUUID();
            }
        }

        const descWithTags = buildDescWithTags(document.getElementById('i_descricao').value, document.getElementById('i_tags').value);

        // Se o usuário informou o Valor Total da Compra para um parcelamento, calculamos o valor por parcela
        const numParcelasFinal = getNumParcelasFromForm();
        let valorFinalParaSalvar = valorNum;
        if (isCard && parcelaInputMode === 'total' && numParcelasFinal > 1) {
            valorFinalParaSalvar = Math.round((valorNum / numParcelasFinal) * 100) / 100;
        }

        const payload = {
            user_id: currentUser.id,
            grupo_parcela_id: grupoParcelaId,
            tipo: tipo,
            data: document.getElementById('i_data').value,
            descricao: descWithTags,
            valor: valorFinalParaSalvar,
            pagamento: pagamento,
            cartao: isCard ? document.getElementById('i_cartao').value : '',
            fatura_destino: isCard ? document.getElementById('i_fatura_destino').value : 'ATUAL',
            parcela: valorParcelaFinal,
            categoria: document.getElementById('i_categoria').value || 'Outros',
            subcategoria: document.getElementById('i_subcategoria').value || '',
            custo: document.getElementById('i_custo').value
        };

        let res;
        if (editId) {
            const existingItem = globalData.find(d => d.id === editId);
            const hasActive = globalCreditSettlements.some(s =>
                (!s.status || s.status === 'ATIVA') &&
                !s.cancelled_at &&
                (s.transacao_id === editId || (existingItem?.grupo_parcela_id && s.grupo_parcela_id === existingItem.grupo_parcela_id))
            );

            if (hasActive && existingItem) {
                const isValChanged = Math.abs(existingItem.value - payload.valor) > 0.01;
                const isPaymentChanged = existingItem.pagamento !== payload.pagamento || existingItem.cartao !== payload.cartao;
                const isParcelaChanged = (existingItem.parcela || '') !== (payload.parcela || '');
                const isTypeChanged = existingItem.type !== payload.tipo.toUpperCase();

                if (isValChanged || isPaymentChanged || isParcelaChanged || isTypeChanged) {
                    showToast('Esta compra possui parcelas quitadas antecipadamente (via PIX). Para alterar valor, parcelamento ou forma de pagamento, desfaça as quitações primeiro.', 'error');
                    return;
                }
            }

            res = await transactionsUpdate(editId, payload);
        } else {
            res = await transactionsInsert([payload]);
        }

        if (res.error) {
            showToast('Erro ao salvar: ' + res.error.message, 'error');
        } else {
            showToast(editId ? 'Registro atualizado!' : 'Lançamento salvo com sucesso!', 'success');
            if (isBatch) {
                document.getElementById('i_descricao').value = '';
                document.getElementById('i_valor').value = '';
                document.getElementById('i_tags').value = '';
                setTimeout(() => { document.getElementById('i_valor')?.focus(); }, 50);
            } else {
                cancelEdit();
                switchTab('resumo');
            }
            await manualSync();
        }
    } catch (err) {
        console.error('Erro inesperado ao salvar transação:', err);
        showToast('Erro inesperado ao salvar transação.', 'error');
    } finally {
        isSavingTransaction = false;
        if (btnSalvar) {
            btnSalvar.disabled = false;
            if (btnSalvar.innerText === 'Salvando...') {
                const currentEditId = document.getElementById('edit_id')?.value;
                btnSalvar.innerText = currentEditId ? 'Atualizar Registro' : 'Salvar';
            }
        }
        if (btnSalvarOutro) {
            btnSalvarOutro.disabled = false;
            btnSalvarOutro.innerText = 'Salvar e lançar outro';
        }
        if (btnCancelar) {
            btnCancelar.disabled = false;
        }
    }
}



document.addEventListener('DOMContentLoaded', () => {
    const investForm = document.getElementById('investForm');
    if (investForm) {
        investForm.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                addOrUpdateInvestment(e);
            }
        });
    }
});

function setInvestQuickDate(offset) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    const dateInput = document.getElementById('inv_data');
    if (dateInput) {
        dateInput.value = formatLocalDateInput(d);
        dateInput.dispatchEvent(new Event('change'));
    }
}

async function addOrUpdateInvestment(e) {
    if (e) e.preventDefault();
    const btn = document.getElementById('btnSalvarInvest');
    const editId = document.getElementById('edit_inv_id').value;
    btn.innerText = 'Salvando...';

    const dataVal = document.getElementById('inv_data').value;
    const descVal = document.getElementById('inv_descricao').value.trim();
    const tagsVal = document.getElementById('inv_tags').value;
    const descWithTags = buildDescWithTags(descVal, tagsVal);
    const valorVal = parseFloat(document.getElementById('inv_valor').value);
    const custoVal = document.getElementById('inv_custo').value || 'Renda Fixa';
    const catVal = document.getElementById('inv_categoria').value || 'Investimentos';
    const subcatVal = document.getElementById('inv_subcategoria').value || '';

    const payload = {
        user_id: currentUser.id,
        grupo_parcela_id: null,
        tipo: 'Investimento',
        data: dataVal,
        descricao: descWithTags,
        valor: valorVal,
        pagamento: 'PIX',
        cartao: '',
        fatura_destino: 'ATUAL',
        parcela: '',
        categoria: catVal,
        subcategoria: subcatVal,
        custo: custoVal
    };

    let res;
    if (editId) {
        res = await transactionsUpdate(editId, payload);
    } else {
        res = await transactionsInsert([payload]);
    }

    if (res.error) {
        showToast('Erro ao salvar aporte: ' + res.error.message, 'error');
        btn.innerText = editId ? 'Atualizar Aporte' : 'Salvar Aporte';
    } else {
        showToast(editId ? 'Aporte atualizado com sucesso!' : 'Aporte lançado com sucesso!', 'success');
        cancelInvestEdit(true);
        await manualSync();
        renderInvestmentsTab();
    }
}

function toggleInvestForm(forceOpen) {
    const card = document.getElementById('investFormCard');
    const toggleBtn = document.getElementById('btnToggleInvestForm');
    if (!card) return;
    const currentlyOpen = card.style.display !== 'none';
    const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : !currentlyOpen;
    if (!nextOpen) {
        cancelInvestEdit();
        card.style.display = 'none';
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
        return;
    }
    card.style.display = '';
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'true');
    const invDataEl = document.getElementById('inv_data');
    if (invDataEl && !invDataEl.value) invDataEl.value = formatLocalDateInput();
    populateInvestFormDropdowns();
    if (typeof forceOpen !== 'boolean') {
        setTimeout(() => { document.getElementById('inv_valor')?.focus(); }, 40);
    }
}

function cancelInvestEdit(closePanel = false) {
    document.getElementById('edit_inv_id').value = '';
    document.getElementById('inv_descricao').value = '';
    document.getElementById('inv_valor').value = '';
    document.getElementById('inv_tags').value = '';
    document.getElementById('inv_categoria').value = '';
    document.getElementById('inv_subcategoria').innerHTML = '<option value="">-- Selecione a Categoria Primeiro --</option>';
    document.getElementById('inv_custo').value = 'Renda Fixa';
    document.getElementById('inv_data').value = formatLocalDateInput();

    const title = document.getElementById('investFormTitle');
    if (title) title.innerText = '💼 Lançar Novo Aporte / Investimento';

    const btn = document.getElementById('btnSalvarInvest');
    if (btn) btn.innerText = 'Salvar Aporte';

    const cancelBtn = document.getElementById('btnCancelarInvestEdit');
    if (cancelBtn) cancelBtn.style.display = 'none';
    if (closePanel) {
        const card = document.getElementById('investFormCard');
        if (card) card.style.display = 'none';
        const toggleBtn = document.getElementById('btnToggleInvestForm');
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
    }
}

function editTransaction(id) {
    const item = globalData.find(d => d.id === id);
    if (!item) return;

    if (item.type === 'INVESTIMENTO' || item.rawTipo === 'Investimento') {
        switchTab('investimentos');
        toggleInvestForm(true);

        document.getElementById('edit_inv_id').value = item.id;
        document.getElementById('inv_data').value = item.rawDate;
        document.getElementById('inv_descricao').value = (item.desc || '').replace(/^\s*\[(.*?)\]\s*/, '').trim();
        document.getElementById('inv_tags').value = (item.tags || []).join(', ');
        document.getElementById('inv_valor').value = item.value;
        document.getElementById('inv_custo').value = item.custo && (item.custo.includes('Variável') || item.custo.includes('Variavel')) ? 'Renda Variável' : (item.custo === 'Outros' ? 'Outros' : 'Renda Fixa');

        populateInvestFormDropdowns();

        const catSelect = document.getElementById('inv_categoria');
        if (item.category && item.category.trim() !== '') {
            const hasCatOption = Array.from(catSelect.options).some(opt => opt.value === item.category);
            if (!hasCatOption) {
                const histOpt = document.createElement('option');
                histOpt.value = item.category;
                histOpt.textContent = `${item.category} (Histórico)`;
                catSelect.insertBefore(histOpt, catSelect.lastElementChild);
            }
            catSelect.value = item.category;
        }

        onCategoryChange('inv_categoria', 'inv_subcategoria');

        const subSelect = document.getElementById('inv_subcategoria');
        if (item.subCat && item.subCat.trim() !== '') {
            const hasSubOption = Array.from(subSelect.options).some(opt => opt.value === item.subCat);
            if (!hasSubOption) {
                const histSubOpt = document.createElement('option');
                histSubOpt.value = item.subCat;
                histSubOpt.textContent = `${item.subCat} (Histórico)`;
                subSelect.insertBefore(histSubOpt, subSelect.lastElementChild);
            }
            subSelect.value = item.subCat;
        }

        document.getElementById('investFormTitle').innerText = '✏️ Editar Aporte de Investimento';
        document.getElementById('btnSalvarInvest').innerText = 'Atualizar Aporte';
        document.getElementById('btnCancelarInvestEdit').style.display = 'inline-block';

        const investFormEl = document.getElementById('investForm');
        if (investFormEl) investFormEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
    }

    document.getElementById('edit_id').value = item.id;
    document.getElementById('i_tipo').value = item.rawTipo;
    document.getElementById('i_data').value = item.rawDate;

    document.getElementById('i_descricao').value = (item.desc || '').replace(/^\s*\[(.*?)\]\s*/, '').trim();
    document.getElementById('i_tags').value = (item.tags || []).join(', ');

    document.getElementById('i_valor').value = item.value;
    document.getElementById('i_pagamento').value = item.pagamento || 'PIX';
    const elCusto = document.getElementById('i_custo'); if (elCusto) elCusto.value = item.custo || 'Variável';

    updateDynamicFaturaDropdown(item.faturaDestino || 'ATUAL');

    const pSel = document.getElementById('i_parcela_select');
    const pCustom = document.getElementById('i_parcela_custom');
    if (item.parcela && item.parcela.includes('/')) {
        const hasOption = Array.from(pSel.options).some(o => o.value === item.parcela);
        if (hasOption) {
            pSel.value = item.parcela;
            pCustom.style.display = 'none';
            pCustom.value = '';
        } else {
            pSel.value = 'CUSTOM';
            pCustom.value = item.parcela;
            pCustom.style.display = 'block';
        }
    } else {
        pSel.value = 'À vista';
        pCustom.style.display = 'none';
        pCustom.value = '';
    }

    populateFormDropdowns();
    parcelaInputMode = 'parcela';
    togglePaymentFields();
    updateParcelaCalculation();

    // Preservação de valores históricos não catalogados ou inativos
    const catSelect = document.getElementById('i_categoria');
    if (item.category && item.category.trim() !== '') {
        const hasCatOption = Array.from(catSelect.options).some(opt => opt.value === item.category);
        if (!hasCatOption) {
            const histOpt = document.createElement('option');
            histOpt.value = item.category;
            histOpt.textContent = `${item.category} (Histórico)`;
            catSelect.insertBefore(histOpt, catSelect.lastElementChild);
        }
        catSelect.value = item.category;
    }

    onCategoryChange('i_categoria', 'i_subcategoria');

    const subSelect = document.getElementById('i_subcategoria');
    if (item.subCat && item.subCat.trim() !== '') {
        const hasSubOption = Array.from(subSelect.options).some(opt => opt.value === item.subCat);
        if (!hasSubOption) {
            const histSubOpt = document.createElement('option');
            histSubOpt.value = item.subCat;
            histSubOpt.textContent = `${item.subCat} (Histórico)`;
            subSelect.insertBefore(histSubOpt, subSelect.lastElementChild);
        }
        subSelect.value = item.subCat;
    }

    const cardSelect = document.getElementById('i_cartao');
    if (item.cartao && item.cartao.trim() !== '') {
        const hasCardOption = Array.from(cardSelect.options).some(opt => opt.value === item.cartao);
        if (!hasCardOption) {
            const histCardOpt = document.createElement('option');
            histCardOpt.value = item.cartao;
            histCardOpt.textContent = `${item.cartao} (Histórico)`;
            cardSelect.insertBefore(histCardOpt, cardSelect.lastElementChild);
        }
        cardSelect.value = item.cartao;
    }

    document.getElementById('formTitle').innerText = "Editar Transação";
    if (item.subCat && item.subCat.trim() !== '') {
        const subWrap = document.getElementById('subWrap');
        const addSubBtn = document.getElementById('addSubBtn');
        if (subWrap) subWrap.style.display = 'block';
        if (addSubBtn) addSubBtn.style.display = 'none';
    } else {
        const subWrap = document.getElementById('subWrap');
        if (subWrap) subWrap.style.display = 'none';
    }
    const rawTags = extractTagsFromDesc(item.desc || '');
    if (rawTags.length > 0) {
        const tagWrap = document.getElementById('tagWrap');
        const addTagBtn = document.getElementById('addTagBtn');
        if (tagWrap) tagWrap.style.display = 'block';
        if (addTagBtn) addTagBtn.style.display = 'none';
    } else {
        const tagWrap = document.getElementById('tagWrap');
        if (tagWrap) tagWrap.style.display = 'none';
    }
    setFormTipo(item.rawTipo === 'Receita' || item.type === 'RECEITA' ? 'Receita' : 'Despesa');
    setFormPayment(item.pagamento || (item.cartao ? 'Cartão de Crédito' : 'PIX'));
    document.getElementById('btnSalvar').innerText = "Atualizar Registro";
    document.getElementById('btnCancelarEdicao').style.display = "inline-block";
    document.getElementById('tabNovoBtn').innerText = "✏️ Editando...";

    switchTab('novo');
}

function cancelEdit() {
    document.getElementById('edit_id').value = "";
    document.getElementById('insertForm').reset();
    document.getElementById('formTitle').innerText = "Cadastrar Nova Transação Individual";
    document.getElementById('btnSalvar').innerText = "Salvar e Ir pro Resumo";
    document.getElementById('btnCancelarEdicao').style.display = "none";
    document.getElementById('tabNovoBtn').innerText = "➕ Novo Registro";
    document.getElementById('i_pagamento').value = 'PIX';
    resetSubAndTagsOnBatch();
    setFormPayment('PIX');
    setFormTipo('Despesa');
    document.getElementById('i_parcela_select').value = 'À vista';
    document.getElementById('i_parcela_custom').style.display = 'none';
    parcelaInputMode = 'parcela';
    togglePaymentFields();
    updateParcelaCalculation();
}

async function deleteTransaction(id) {
    const item = globalData.find(d => d.id === id || String(d.id) === String(id));
    if (!item) return;

    const hasActive = globalCreditSettlements.some(s =>
        (!s.status || s.status === 'ATIVA') &&
        !s.cancelled_at &&
        (s.transacao_id === id || (item.grupo_parcela_id && s.grupo_parcela_id === item.grupo_parcela_id))
    );
    if (hasActive) {
        showToast('Não é possível excluir esta compra pois ela possui quitações antecipadas ativas. Reverta as quitações antes de excluir.', 'error');
        return;
    }

    if (confirm(`Excluir o lançamento "${item.desc}" de R$ ${item.value.toFixed(2)}?`)) {
        let error = null;
        if (item.grupo_parcela_id) {
            const res = await transactionsDeleteByGroup(currentUser.id, item.grupo_parcela_id);
            error = res.error;
        } else {
            const res = await transactionsDelete(currentUser.id, item.id);
            error = res.error;
        }

        if (error) {
            showToast('Erro ao excluir: ' + error.message, 'error');
        } else {
            globalCreditSettlements = globalCreditSettlements.filter(s => s.transacao_id !== item.id && s.transacao_id !== id);
            showToast('Lançamento excluído com sucesso!', 'success');
            await manualSync();
            const activeTabEl = document.querySelector('.tab-content.active');
            const activeTab = activeTabEl ? activeTabEl.id.replace('tab-', '') : 'resumo';
            if (activeTab === 'parcelas') {
                renderParcelasTab();
            } else if (activeTab === 'previsao') {
                renderForecastTab();
            } else if (activeTab === 'investimentos') {
                renderInvestmentsTab();
            }
        }
    }
}


function setupMonthSelector() {
    const select = document.getElementById('monthSelector');
    if (!select) return;
    const currVal = select.value;
    select.innerHTML = '<option value="all">Todo o Histórico</option>';

    const monthKeysSet = new Set();

    // 1. Meses de transações físicas e suas faturas financeiras
    globalData.forEach(d => {
        monthKeysSet.add(`${d.year}-${d.month}`);

        if (d.type === 'DESPESA' && (d.cartao || d.pagamento === 'Cartão de Crédito')) {
            let faturaOffset = d.faturaDestino === 'PROXIMA' ? 1 : 0;
            if (d.faturaDestino && d.faturaDestino.includes('-')) {
                const [absY, absM] = d.faturaDestino.split('-').map(Number);
                faturaOffset = (absY * 12 + absM) - (d.year * 12 + d.month);
            }
            const startYear = d.year;
            const startMonth = d.month + faturaOffset;

            let totalParcelas = 1;
            if (d.parcela && d.parcela.includes('/')) {
                totalParcelas = parseInt(d.parcela.split('/')[1]) || 1;
            }

            for (let p = 0; p < totalParcelas; p++) {
                const pDate = new Date(startYear, startMonth + p, 1);
                monthKeysSet.add(`${pDate.getFullYear()}-${pDate.getMonth()}`);
            }
        }
    });

    // 2. Meses de liquidações ativas
    globalCreditSettlements.forEach(s => {
        if (s && s.data_liquidacao) {
            const parts = s.data_liquidacao.split(/[-/T ]/).map(Number);
            if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
                monthKeysSet.add(`${parts[0]}-${parts[1] - 1}`);
            }
        }
    });

    // 3. Inclui os últimos meses e horizonte futuro para navegação natural
    const now = new Date();
    for (let i = -6; i <= 12; i++) {
        const nearDate = new Date(now.getFullYear(), now.getMonth() + i, 1);
        monthKeysSet.add(`${nearDate.getFullYear()}-${nearDate.getMonth()}`);
    }

    const sortedKeys = Array.from(monthKeysSet).sort((a, b) => {
        const [y1, m1] = a.split('-').map(Number);
        const [y2, m2] = b.split('-').map(Number);
        return (y1 * 12 + m1) - (y2 * 12 + m2);
    });

    const mList = window.monthNamesBR || window.MONTH_NAMES_BR || MONTH_NAMES_FULL_BR;
    sortedKeys.forEach(ym => {
        const [y, m] = ym.split('-').map(Number);
        const opt = document.createElement('option');
        opt.value = ym;
        opt.textContent = `${(mList && mList[m] ? mList[m].substring(0, 3) : m)} ${y}`;
        select.appendChild(opt);
    });

    const currYm = `${now.getFullYear()}-${now.getMonth()}`;
    if (currVal && sortedKeys.includes(currVal)) {
        select.value = currVal;
    } else if (sortedKeys.includes(currYm)) {
        select.value = currYm;
    }

    select.onchange = (e) => updateDashboard(e.target.value);
}

function setupFaturaMonthSelector() {
    const select = document.getElementById('faturaMonthSelector');
    if (!select) return;

    const currVal = select.value;
    select.innerHTML = '';

    const now = new Date();
    const currentYmKey = `${now.getFullYear()}-${now.getMonth()}`;

    const monthKeysSet = new Set();
    globalData.filter(d => d.type === 'DESPESA' && (d.cartao || d.pagamento === 'Cartão de Crédito')).forEach(d => {
        monthKeysSet.add(`${d.year}-${d.month}`);
    });

    globalCreditSettlements.forEach(s => {
        if (s && s.data_liquidacao) {
            const parts = s.data_liquidacao.split(/[-/T ]/).map(Number);
            if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
                monthKeysSet.add(`${parts[0]}-${parts[1] - 1}`);
            }
        }
    });

    for(let i = -6; i <= 12; i++) {
        const futureDate = new Date(now.getFullYear(), now.getMonth() + i, 1);
        monthKeysSet.add(`${futureDate.getFullYear()}-${futureDate.getMonth()}`);
    }

    const sortedKeys = Array.from(monthKeysSet).sort((a,b) => {
        const [y1, m1] = a.split('-').map(Number);
        const [y2, m2] = b.split('-').map(Number);
        return (y1 * 12 + m1) - (y2 * 12 + m2);
    });

    sortedKeys.forEach(ym => {
        const [y, m] = ym.split('-').map(Number);
        const opt = document.createElement('option');
        opt.value = ym;
        opt.textContent = `Fatura de ${monthNamesBR[m]}/${y}`;
        select.appendChild(opt);
    });

    if (currVal && sortedKeys.includes(currVal)) {
        select.value = currVal;
    } else {
        const cardTransactions = globalData.filter(d => d.type === 'DESPESA' && (d.cartao || d.pagamento === 'Cartão de Crédito'));
        const cardMonths = cardTransactions.map(d => `${d.year}-${d.month}`);
        if (cardMonths.length > 0 && !cardMonths.includes(currentYmKey)) {
            // Se o mês corrente não possui compras de cartão e existem dados históricos, seleciona o mês com registros
            select.value = cardMonths[0];
        } else if (sortedKeys.includes(currentYmKey)) {
            select.value = currentYmKey;
        } else {
            select.value = sortedKeys[0];
        }
    }
}

function setupParcelasFilterDropdowns() {
    const cartaoSelect = document.getElementById('parcelasCartaoFilter');
    if (cartaoSelect) {
        const currentVal = cartaoSelect.value || 'all';
        const cardNames = [...new Set([
            ...globalCartoes.map(c => c.nome),
            ...globalData.filter(d => d.type === 'DESPESA' && (d.cartao || d.pagamento === 'Cartão de Crédito')).map(d => d.cartao)
        ])].filter(Boolean).sort();

        cartaoSelect.innerHTML = '<option value="all">Todos os Cartões</option>';
        cardNames.forEach(name => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            cartaoSelect.appendChild(opt);
        });

        if (currentVal && (currentVal === 'all' || cardNames.includes(currentVal))) {
            cartaoSelect.value = currentVal;
        }
    }

    const catSelect = document.getElementById('parcelasCategoryFilter');
    if (catSelect) {
        const currentVal = catSelect.value || 'all';
        const catNames = [...new Set(
            globalData.filter(d => d.type === 'DESPESA' && (d.cartao || d.pagamento === 'Cartão de Crédito')).map(d => d.category)
        )].filter(Boolean).sort();

        catSelect.innerHTML = '<option value="all">Todas as Categorias</option>';
        catNames.forEach(name => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            catSelect.appendChild(opt);
        });

        if (currentVal && (currentVal === 'all' || catNames.includes(currentVal))) {
            catSelect.value = currentVal;
        }
    }
}

function resetParcelasFilters() {
    const cartaoSelect = document.getElementById('parcelasCartaoFilter');
    if (cartaoSelect) cartaoSelect.value = 'all';

    const typeSelect = document.getElementById('parcelasTypeFilter');
    if (typeSelect) typeSelect.value = 'all';

    const catSelect = document.getElementById('parcelasCategoryFilter');
    if (catSelect) catSelect.value = 'all';

    const searchInput = document.getElementById('parcelasSearchInput');
    if (searchInput) searchInput.value = '';

    renderParcelasTab();
}


function setupInvestSelector() {
    const periodSelect = document.getElementById('investPeriodSelector');
    const catSelect = document.getElementById('investCatSelector');
    const subcatSelect = document.getElementById('investTypeSelector');

    const allInvest = globalData.filter(d => d.type === 'INVESTIMENTO');

    // 1. Popula Período
    if (periodSelect) {
        const prevPeriod = periodSelect.value || 'all';
        periodSelect.innerHTML = '<option value="all">Todo o Histórico</option>';
        const activeMonths = [...new Set(allInvest.map(d => `${d.year}-${d.month}`))].sort().reverse();
        activeMonths.forEach(ym => {
            const [y, m] = ym.split('-');
            const opt = document.createElement('option');
            opt.value = ym;
            opt.textContent = `${monthNamesBR[parseInt(m)]} ${y}`;
            periodSelect.appendChild(opt);
        });
        if (activeMonths.includes(prevPeriod)) {
            periodSelect.value = prevPeriod;
        }
    }

    // 2. Popula Categorias
    if (catSelect) {
        const prevCat = catSelect.value || 'todos';
        catSelect.innerHTML = '<option value="todos">Todas as Categorias</option>';
        const categories = getFrequencySortedOptions(allInvest.map(d => d.category));
        categories.forEach(cat => {
            const opt = document.createElement('option');
            opt.value = cat;
            opt.textContent = cat;
            catSelect.appendChild(opt);
        });
        if (categories.includes(prevCat)) {
            catSelect.value = prevCat;
        }
    }

    // 3. Popula Subcategorias
    if (subcatSelect) {
        const prevSubcat = subcatSelect.value || 'todos';
        const selectedCat = catSelect ? catSelect.value : 'todos';
        const relevantInvest = selectedCat !== 'todos' ? allInvest.filter(d => d.category === selectedCat) : allInvest;
        subcatSelect.innerHTML = '<option value="todos">Todas as Subcategorias</option>';
        const subcats = getFrequencySortedOptions(relevantInvest.map(d => d.subCat));
        subcats.forEach(sub => {
            const opt = document.createElement('option');
            opt.value = sub;
            opt.textContent = sub;
            subcatSelect.appendChild(opt);
        });
        if (subcats.includes(prevSubcat)) {
            subcatSelect.value = prevSubcat;
        }
    }
}

function onInvestCategoryChange() {
    const catSelect = document.getElementById('investCatSelector');
    const subcatSelect = document.getElementById('investTypeSelector');
    const allInvest = globalData.filter(d => d.type === 'INVESTIMENTO');

    if (subcatSelect) {
        const selectedCat = catSelect ? catSelect.value : 'todos';
        const relevantInvest = selectedCat !== 'todos' ? allInvest.filter(d => d.category === selectedCat) : allInvest;
        subcatSelect.innerHTML = '<option value="todos">Todas as Subcategorias</option>';
        const subcats = getFrequencySortedOptions(relevantInvest.map(d => d.subCat));
        subcats.forEach(sub => {
            const opt = document.createElement('option');
            opt.value = sub;
            opt.textContent = sub;
            subcatSelect.appendChild(opt);
        });
        subcatSelect.value = 'todos';
    }
    renderInvestmentsTab();
}

function resetInvestFilters() {
    const periodSelect = document.getElementById('investPeriodSelector');
    const catSelect = document.getElementById('investCatSelector');
    const subcatSelect = document.getElementById('investTypeSelector');
    const searchInput = document.getElementById('investSearchInput');

    if (periodSelect) periodSelect.value = 'all';
    if (catSelect) catSelect.value = 'todos';
    if (subcatSelect) {
        setupInvestSelector();
        subcatSelect.value = 'todos';
    }
    if (searchInput) searchInput.value = '';

    renderInvestmentsTab();
}

function filterInvestCategory(catName) {
    const catSelect = document.getElementById('investCatSelector');
    if (catSelect) {
        if (catSelect.value === catName) {
            catSelect.value = 'todos';
        } else {
            catSelect.value = catName;
        }
        onInvestCategoryChange();
    }
}
