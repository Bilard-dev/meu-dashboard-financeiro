// Central Administrativa: Governança, Senha, Reset 48h e Exclusão Permanente
/* ==========================================================
   🛡️ CENTRAL ADMINISTRATIVA — CONTROLADORES & INTERFACE
   ========================================================== */
/* Estado administrativo inicializado no bloco global principal (topo do script) */

function handleAdminSearchInput() {
    clearTimeout(adminSearchTimeout);
    adminSearchTimeout = setTimeout(() => {
        loadAdminUsersView();
    }, 300);
}

function formatAdminDateTime(isoStr) {
    if (!isoStr) return 'Nunca';
    try {
        const d = new Date(isoStr);
        if (isNaN(d.getTime())) return 'Nunca';
        return d.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch {
        return 'Nunca';
    }
}

async function loadAdminUsersView() {
    // Guard de Segurança
    if (!currentUser) return;

    const loadingEl = document.getElementById('adminUsersLoading');
    const errorEl = document.getElementById('adminUsersError');
    const errorMsgEl = document.getElementById('adminUsersErrorMessage');
    const emptyEl = document.getElementById('adminUsersEmpty');
    const tableRespEl = document.getElementById('adminUsersTableResponsive');
    const tbody = document.getElementById('adminUsersTableBody');
    const searchInput = document.getElementById('adminSearchInput');
    const statusFilter = document.getElementById('adminStatusFilter');

    if (loadingEl) loadingEl.style.display = 'block';
    if (errorEl) errorEl.style.display = 'none';
    if (emptyEl) emptyEl.style.display = 'none';
    if (tableRespEl) tableRespEl.style.display = 'none';

    const searchTerm = (searchInput?.value || '').trim();
    const statusTerm = (statusFilter?.value || '').trim();

    try {
        // Consulta a lista restrita de usuários e métricas via adminService em paralelo
        const [usersRes, summaryRes, metricsRes] = await Promise.all([
            adminListUsers({
                search: searchTerm || null,
                status: statusTerm || null,
                limit: 100,
                offset: 0
            }),
            adminGetActivitySummary ? adminGetActivitySummary().catch(() => ({ summary: null, error: null })) : Promise.resolve({ summary: null }),
            adminGetActivityMetrics ? adminGetActivityMetrics().catch(() => ({ metrics: [], error: null })) : Promise.resolve({ metrics: [] })
        ]);

        if (loadingEl) loadingEl.style.display = 'none';

        if (usersRes.error) {
            if (errorEl) errorEl.style.display = 'block';
            if (errorMsgEl) errorMsgEl.innerText = usersRes.error.message || 'Erro ao carregar usuários.';
            return;
        }

        adminUsersCache = usersRes.users || [];

        // Atualiza contadores dos KPI Cards de Status
        let allUsersForMetrics = adminUsersCache;
        if (searchTerm || statusTerm) {
            const fullRes = await adminListUsers({ limit: 100, offset: 0 });
            if (!fullRes.error && Array.isArray(fullRes.users)) {
                allUsersForMetrics = fullRes.users;
            }
        }

        const total = allUsersForMetrics.length;
        const pending = allUsersForMetrics.filter(u => u.access_status === 'pending').length;
        const approved = allUsersForMetrics.filter(u => u.access_status === 'approved').length;
        const suspended = allUsersForMetrics.filter(u => u.access_status === 'suspended').length;

        const totalEl = document.getElementById('adminTotalUsers');
        const pendingEl = document.getElementById('adminPendingUsers');
        const approvedEl = document.getElementById('adminApprovedUsers');
        const suspendedEl = document.getElementById('adminSuspendedUsers');

        if (totalEl) totalEl.innerText = total;
        if (pendingEl) pendingEl.innerText = pending;
        if (approvedEl) approvedEl.innerText = approved;
        if (suspendedEl) suspendedEl.innerText = suspended;

        // Atualiza Cards de Atividade do Sistema (Falha Graciosa / Resumo Global)
        const active7dEl = document.getElementById('adminActive7d');
        const active30dEl = document.getElementById('adminActive30d');
        const inactive30dEl = document.getElementById('adminInactive30d');

        const summaryData = summaryRes?.summary || null;
        if (summaryData) {
            if (active7dEl) active7dEl.innerText = summaryData.active_7d ?? '0';
            if (active30dEl) active30dEl.innerText = summaryData.active_30d ?? '0';
            if (inactive30dEl) inactive30dEl.innerText = summaryData.inactive_30d ?? '0';
        } else {
            // Fallback gracioso se a RPC de summary não responder
            if (active7dEl) active7dEl.innerText = '-';
            if (active30dEl) active30dEl.innerText = '-';
            if (inactive30dEl) inactive30dEl.innerText = '-';
        }

        // Mapeamento de métricas por user_id
        const metricsMap = new Map();
        if (metricsRes && Array.isArray(metricsRes.metrics)) {
            metricsRes.metrics.forEach(m => {
                if (m && m.user_id) {
                    metricsMap.set(m.user_id, m);
                }
            });
        }

        if (adminUsersCache.length === 0) {
            if (emptyEl) {
                emptyEl.style.display = 'block';
                const emptyMsg = document.getElementById('adminUsersEmptyMessage');
                if (emptyMsg) {
                    emptyMsg.innerText = (searchTerm || statusTerm)
                        ? 'Nenhum usuário encontrado para os filtros selecionados.'
                        : 'Nenhum usuário registrado no sistema.';
                }
            }
            return;
        }

        if (tableRespEl) tableRespEl.style.display = 'block';
        if (tbody) {
            tbody.innerHTML = '';

            adminUsersCache.forEach(u => {
                const tr = document.createElement('tr');
                const isSelf = u.user_id === currentUser.id;
                const userMetric = metricsMap.get(u.user_id) || null;

                // Rótulos e classes de Status
                let statusBadgeHtml = '';
                if (u.access_status === 'approved') {
                    statusBadgeHtml = `<span class="badge-status badge-status-approved">✓ Aprovado</span>`;
                } else if (u.access_status === 'pending') {
                    statusBadgeHtml = `<span class="badge-status badge-status-pending">⏳ Aguardando aprovação</span>`;
                } else if (u.access_status === 'needs_profile') {
                    statusBadgeHtml = `<span class="badge-status badge-status-needs_profile">📝 Cadastro incompleto</span>`;
                } else if (u.access_status === 'rejected') {
                    statusBadgeHtml = `<span class="badge-status badge-status-rejected">✕ Rejeitado</span>`;
                } else if (u.access_status === 'suspended') {
                    statusBadgeHtml = `<span class="badge-status badge-status-suspended">🔒 Suspenso</span>`;
                } else {
                    statusBadgeHtml = `<span class="badge-status badge-status-pending">${escapeHtml(u.access_status || 'Pendente')}</span>`;
                }

                // Métricas de Atividade & Engajamento
                const lastActAt = userMetric ? userMetric.last_activity_at : u.last_sign_in_at;
                const actLevel = userMetric?.activity_level || (lastActAt ? 'LOW_ACTIVITY' : 'NEVER');
                const opsBand = userMetric?.operations_30d_band || '0';

                let actBadgeClass = 'badge-activity-never';
                let actLabel = 'Nunca utilizou';
                if (actLevel === 'ACTIVE') {
                    actBadgeClass = 'badge-activity-active';
                    actLabel = 'Ativo';
                } else if (actLevel === 'LOW_ACTIVITY') {
                    actBadgeClass = 'badge-activity-low';
                    actLabel = 'Pouco ativo';
                } else if (actLevel === 'INACTIVE') {
                    actBadgeClass = 'badge-activity-inactive';
                    actLabel = 'Inativo';
                }

                // Pills de Recursos Utilizados (Apenas flags booleanas EXISTS, estrita privacidade)
                const pTrans = userMetric?.uses_transactions;
                const pCards = userMetric?.uses_cards;
                const pInvest = userMetric?.uses_investments;
                const pSettle = userMetric?.uses_settlements;
                const pMetas = userMetric?.uses_metas;

                const featuresHtml = `
                    <div style="display: inline-flex; flex-wrap: wrap; gap: 0.25rem;">
                        <span class="feature-pill ${pTrans ? 'active' : ''}" title="${pTrans ? 'Utiliza lançamentos' : 'Sem lançamentos'}">📝 Lançamentos</span>
                        <span class="feature-pill ${pCards ? 'active' : ''}" title="${pCards ? 'Utiliza cartões/faturas' : 'Sem cartões'}">💳 Cartões</span>
                        <span class="feature-pill ${pInvest ? 'active' : ''}" title="${pInvest ? 'Possui investimentos' : 'Sem investimentos'}">📈 Investimentos</span>
                        <span class="feature-pill ${pSettle ? 'active' : ''}" title="${pSettle ? 'Utiliza liquidação antecipada' : 'Sem liquidações'}">⚡ Quitações</span>
                        <span class="feature-pill ${pMetas ? 'active' : ''}" title="${pMetas ? 'Possui metas configuradas' : 'Sem metas'}">🎯 Metas</span>
                    </div>
                `;

                // Ações permitidas por status
                let actionsHtml = '';
                if (isSelf) {
                    actionsHtml = `<span class="badge-status badge-admin-self" title="Sua própria conta de administrador">👑 Administrador (Você)</span>`;
                } else {
                    let statusButtons = '';
                    if (u.access_status === 'needs_profile') {
                        statusButtons = `<span style="font-size: 0.775rem; color: var(--text-muted); font-style: italic;">Aguardando o usuário completar o cadastro</span>`;
                    } else if (u.access_status === 'pending') {
                        statusButtons = `
                            <button type="button" class="btn-success" style="padding: 0.35rem 0.65rem; font-size: 0.775rem; border-radius: var(--radius-sm);" onclick="handleAdminSetAccess('${u.user_id}', 'approved', '${escapeHtml(u.display_name || u.email)}')">
                                ✓ Aprovar
                            </button>
                            <button type="button" class="btn-danger" style="padding: 0.35rem 0.65rem; font-size: 0.775rem; border-radius: var(--radius-sm);" onclick="handleAdminSetAccess('${u.user_id}', 'rejected', '${escapeHtml(u.display_name || u.email)}')">
                                ✕ Rejeitar
                            </button>
                        `;
                    } else if (u.access_status === 'approved') {
                        statusButtons = `
                            <button type="button" class="btn-danger" style="padding: 0.35rem 0.65rem; font-size: 0.775rem; border-radius: var(--radius-sm);" onclick="handleAdminSetAccess('${u.user_id}', 'suspended', '${escapeHtml(u.display_name || u.email)}')">
                                🔒 Suspender
                            </button>
                        `;
                    } else if (u.access_status === 'rejected') {
                        statusButtons = `
                            <button type="button" class="btn-success" style="padding: 0.35rem 0.65rem; font-size: 0.775rem; border-radius: var(--radius-sm);" onclick="handleAdminSetAccess('${u.user_id}', 'approved', '${escapeHtml(u.display_name || u.email)}')">
                                ✓ Aprovar
                            </button>
                        `;
                    } else if (u.access_status === 'suspended') {
                        statusButtons = `
                            <button type="button" class="btn-primary" style="padding: 0.35rem 0.65rem; font-size: 0.775rem; border-radius: var(--radius-sm);" onclick="handleAdminSetAccess('${u.user_id}', 'approved', '${escapeHtml(u.display_name || u.email)}')">
                                🔓 Reativar
                            </button>
                        `;
                    }

                    // Botão padrão de "Ações da Conta" (disponível para todos os usuários exceto o próprio admin)
                    const safeUserName = escapeHtml(u.display_name || u.email || 'Usuário');
                    const safeEmail = escapeHtml(u.email || '');
                    actionsHtml = `
                        <div style="display: flex; align-items: center; gap: 0.4rem; justify-content: flex-end; flex-wrap: wrap;">
                            ${statusButtons}
                            <button type="button" class="btn-secondary btn-user-actions" data-user-id="${u.user_id}" data-user-name="${safeUserName}" data-user-email="${safeEmail}" style="padding: 0.35rem 0.65rem; font-size: 0.775rem; border-radius: var(--radius-sm); border: 1px solid var(--border);" onclick="openAdminUserActionsModal('${u.user_id}', '${safeUserName}', '${safeEmail}')" title="Gerenciar ações da conta deste usuário">
                                ⚙️ Ações
                            </button>
                        </div>
                    `;
                }

                const displayName = u.display_name
                    ? escapeHtml(u.display_name)
                    : '<span style="color: var(--text-muted); font-style: italic;">Não informado</span>';

                tr.innerHTML = `
                    <td class="cell-user-info">
                        <span class="cell-user-name">${displayName}</span>
                        <span class="cell-user-email">${escapeHtml(u.email || '')}</span>
                    </td>
                    <td style="font-size: 0.85rem; color: var(--text-muted); word-break: break-all;">
                        ${escapeHtml(u.email || '')}
                    </td>
                    <td class="cell-user-dates">
                        <span><strong>Cadastro:</strong> ${formatAdminDateTime(u.signup_at)}</span>
                        <span style="display: block; font-size: 0.75rem; color: var(--text-muted);"><strong>Última atividade:</strong> ${formatAdminDateTime(lastActAt)}</span>
                    </td>
                    <td style="font-size: 0.85rem; color: var(--text-muted);">
                        ${formatAdminDateTime(lastActAt)}
                    </td>
                    <td class="cell-user-activity" style="text-align: center;">
                        <span class="badge-activity ${actBadgeClass}">${actLabel}</span>
                        <div style="font-size: 0.7rem; color: var(--text-muted); margin-top: 0.2rem;" title="Operações registradas nos últimos 30 dias (faixa agregada)">
                            Faixa 30d: <strong>${opsBand}</strong>
                        </div>
                    </td>
                    <td class="cell-user-features">
                        ${featuresHtml}
                    </td>
                    <td class="cell-user-status" style="text-align: center;">
                        ${statusBadgeHtml}
                    </td>
                    <td class="cell-user-actions">
                        ${actionsHtml}
                    </td>
                `;
                tbody.appendChild(tr);
            });

            // Event delegation resiliente para o botão Ações da tabela de admin
            if (!tbody._adminActionsListenerAttached) {
                tbody._adminActionsListenerAttached = true;
                tbody.addEventListener('click', (ev) => {
                    const btn = ev.target.closest('.btn-user-actions');
                    if (!btn) return;
                    const uid = btn.dataset.userId || btn.getAttribute('data-user-id');
                    const uname = btn.dataset.userName || btn.getAttribute('data-user-name') || 'Usuário';
                    const uemail = btn.dataset.userEmail || btn.getAttribute('data-user-email') || '';
                    if (uid && typeof openAdminUserActionsModal === 'function') {
                        openAdminUserActionsModal(uid, uname, uemail);
                    }
                });
            }
        }

    } catch (err) {
        if (loadingEl) loadingEl.style.display = 'none';
        if (errorEl) errorEl.style.display = 'block';
        if (errorMsgEl) errorMsgEl.innerText = err.message || 'Exceção ao consultar usuários.';
    }
}

async function handleAdminSetAccess(userId, newStatus, userName) {
    if (!userId || !newStatus) return;

    const actionDescriptions = {
        'approved': 'Aprovar e liberar acesso para',
        'rejected': 'Rejeitar a solicitação de acesso de',
        'suspended': 'Suspender temporariamente o acesso de'
    };

    const actionPrompt = actionDescriptions[newStatus] || `Definir status (${newStatus}) para`;
    const confirmed = window.confirm(`Deseja realmente ${actionPrompt} "${userName}"?`);
    if (!confirmed) return;

    showToast('Atualizando permissões...', 'info');

    const { success, error } = await adminSetUserAccess(userId, newStatus);
    if (!success || error) {
        showToast('Erro ao atualizar status: ' + (error?.message || 'Falha na operação.'), 'error');
    } else {
        const successMsg = newStatus === 'approved'
            ? `Acesso concedido com sucesso para "${userName}"!`
            : (newStatus === 'suspended' ? `Acesso de "${userName}" foi suspenso.` : `Solicitação de "${userName}" rejeitada.`);
        showToast(successMsg, 'success');
        await loadAdminUsersView();
    }
}

/* ==========================================================
   🛡️ CONTROLADORES: AÇÕES DA CONTA, SENHA & RESET 48H (FASE 4.5-C5-C / C5-D)
   ========================================================== */
let activeAdminActionUser = null;
let activeAdminActionUserResetStatus = null;
let isAdminResetSubmitting = false;
let isAdminResetStatusLoading = false;
let isAdminDataResetSubmitting = false;
let isAdminDataRestoreSubmitting = false;

function formatResetDateTime(isoString) {
    if (!isoString) return '—';
    try {
        const d = new Date(isoString);
        if (isNaN(d.getTime())) return isoString;
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        const hours = String(d.getHours()).padStart(2, '0');
        const mins = String(d.getMinutes()).padStart(2, '0');
        return `${day}/${month}/${year} às ${hours}:${mins}`;
    } catch {
        return isoString;
    }
}

function getRemainingHoursText(expiresAtIso) {
    if (!expiresAtIso) return '';
    try {
        const expires = new Date(expiresAtIso).getTime();
        const now = Date.now();
        const diffMs = expires - now;
        if (diffMs <= 0) return 'prazo expirado';
        const hours = Math.ceil(diffMs / (1000 * 60 * 60));
        if (hours <= 1) return 'menos de 1 hora restante';
        return `menos de ${hours}h restantes`;
    } catch {
        return '';
    }
}

async function loadAdminUserResetStatus(userId) {
    if (!userId) return;

    const loadingEl = document.getElementById('adminDataResetLoading');
    const errorEl = document.getElementById('adminDataResetError');
    const defaultView = document.getElementById('adminDataResetDefaultView');
    const activeView = document.getElementById('adminDataResetActiveView');
    const badgeEl = document.getElementById('adminDataResetBadge');
    const resetBtn = document.getElementById('btnAdminOpenResetConfirm');
    const feedbackEl = document.getElementById('adminDataResetFeedback');
    const createdAtEl = document.getElementById('adminActiveResetCreatedAt');
    const expiresInfoEl = document.getElementById('adminActiveResetExpiresInfo');
    const expiredNoticeEl = document.getElementById('adminDataResetExpiredNotice');

    // Reset visual inicial (fail-closed)
    if (feedbackEl) { feedbackEl.style.display = 'none'; feedbackEl.innerText = ''; }
    if (loadingEl) loadingEl.style.display = 'block';
    if (errorEl) errorEl.style.display = 'none';
    if (defaultView) defaultView.style.display = 'none';
    if (activeView) activeView.style.display = 'none';
    if (badgeEl) badgeEl.style.display = 'none';
    if (resetBtn) resetBtn.disabled = true;

    isAdminResetStatusLoading = true;
    activeAdminActionUserResetStatus = null;

    // Proteção contra auto-reset
    if (currentUser && currentUser.id === userId) {
        if (loadingEl) loadingEl.style.display = 'none';
        if (defaultView) defaultView.style.display = 'block';
        if (resetBtn) {
            resetBtn.disabled = true;
            resetBtn.title = 'Operação não permitida sobre a própria conta.';
        }
        isAdminResetStatusLoading = false;
        return;
    }

    try {
        const statusRes = await adminGetUserResetStatus(userId);

        if (loadingEl) loadingEl.style.display = 'none';

        if (statusRes.error) {
            console.warn('[AdminReset] Erro ao carregar status do reset:', statusRes.error);
            if (errorEl) {
                errorEl.style.display = 'block';
                errorEl.innerText = '⚠️ Não foi possível consultar o estado do reset.';
            }
            if (resetBtn) resetBtn.disabled = true;
            isAdminResetStatusLoading = false;
            return;
        }

        activeAdminActionUserResetStatus = statusRes;

        if (statusRes.hasActiveReset && statusRes.isRecoverable) {
            // Reset ativo e recuperável (janela de 48h)
            if (activeView) activeView.style.display = 'block';
            if (defaultView) defaultView.style.display = 'none';
            if (badgeEl) {
                badgeEl.style.display = 'inline-block';
                badgeEl.style.background = 'rgba(245, 158, 11, 0.2)';
                badgeEl.style.color = 'var(--warning)';
                badgeEl.innerText = 'Reset Ativo (48h)';
            }
            if (createdAtEl) {
                createdAtEl.innerText = formatResetDateTime(statusRes.createdAt);
            }
            if (expiresInfoEl) {
                const remaining = getRemainingHoursText(statusRes.expiresAt);
                expiresInfoEl.innerText = `Recuperável até ${formatResetDateTime(statusRes.expiresAt)}${remaining ? ` (${remaining})` : ''}`;
            }
        } else {
            // Sem reset ativo (normal ou expirado)
            if (defaultView) defaultView.style.display = 'block';
            if (activeView) activeView.style.display = 'none';
            if (badgeEl) badgeEl.style.display = 'none';
            if (resetBtn) resetBtn.disabled = false;

            const isExpired = statusRes.createdAt && (!statusRes.hasActiveReset || !statusRes.isRecoverable);
            if (expiredNoticeEl) {
                expiredNoticeEl.style.display = isExpired ? 'block' : 'none';
            }
        }
    } catch (err) {
        console.error('[AdminReset] Exceção ao carregar status do reset:', err);
        if (loadingEl) loadingEl.style.display = 'none';
        if (errorEl) {
            errorEl.style.display = 'block';
            errorEl.innerText = '⚠️ Não foi possível consultar o estado do reset.';
        }
        if (resetBtn) resetBtn.disabled = true;
    } finally {
        isAdminResetStatusLoading = false;
    }
}

function openAdminResetConfirmModal() {
    if (isAdminResetStatusLoading || !activeAdminActionUser) return;
    if (activeAdminActionUserResetStatus?.hasActiveReset) {
        showToast('Este usuário já possui um reset ativo em andamento.', 'warning');
        return;
    }

    const modal = document.getElementById('adminResetConfirmModal');
    const nameEl = document.getElementById('adminResetConfirmUserName');
    const emailEl = document.getElementById('adminResetConfirmUserEmail');
    const feedbackEl = document.getElementById('adminResetConfirmFeedback');
    const confirmBtn = document.getElementById('btnAdminExecuteReset');

    if (nameEl) nameEl.innerText = activeAdminActionUser.userName;
    if (emailEl) emailEl.innerText = activeAdminActionUser.userEmail;
    if (feedbackEl) { feedbackEl.style.display = 'none'; feedbackEl.innerText = ''; }
    if (confirmBtn) {
        confirmBtn.disabled = false;
        confirmBtn.innerText = 'Confirmar reset';
    }

    if (modal) modal.style.display = 'flex';
}

function closeAdminResetConfirmModal() {
    const modal = document.getElementById('adminResetConfirmModal');
    if (modal) modal.style.display = 'none';
    isAdminDataResetSubmitting = false;
}

async function executeAdminResetData() {
    if (!activeAdminActionUser || !activeAdminActionUser.userId) {
        showToast('Nenhum usuário válido selecionado.', 'error');
        return;
    }

    if (isAdminDataResetSubmitting) return;

    const confirmBtn = document.getElementById('btnAdminExecuteReset');
    const feedbackEl = document.getElementById('adminResetConfirmFeedback');
    const sectionFeedbackEl = document.getElementById('adminDataResetFeedback');

    isAdminDataResetSubmitting = true;
    if (confirmBtn) {
        confirmBtn.disabled = true;
        confirmBtn.innerText = 'Resetando...';
    }
    if (feedbackEl) feedbackEl.style.display = 'none';

    try {
        const res = await adminResetUserData(activeAdminActionUser.userId);

        if (!res.success || res.error) {
            const errMsg = res.error?.message || 'Falha ao resetar dados do usuário.';
            if (feedbackEl) {
                feedbackEl.style.display = 'block';
                feedbackEl.style.background = 'rgba(239, 68, 68, 0.15)';
                feedbackEl.style.color = 'var(--danger)';
                feedbackEl.style.border = '1px solid var(--danger)';
                feedbackEl.innerText = `❌ ${errMsg}`;
            }
            showToast('Erro no reset: ' + errMsg, 'error');
            return;
        }

        // Sucesso: fecha modal de confirmação e atualiza interface
        closeAdminResetConfirmModal();

        const successMsg = 'Dados resetados com sucesso. É possível desfazer esta ação por até 48 horas.';
        if (sectionFeedbackEl) {
            sectionFeedbackEl.style.display = 'block';
            sectionFeedbackEl.style.background = 'rgba(16, 185, 129, 0.15)';
            sectionFeedbackEl.style.color = 'var(--success)';
            sectionFeedbackEl.style.border = '1px solid var(--success)';
            sectionFeedbackEl.innerText = `✅ ${successMsg}`;
        }
        showToast(successMsg, 'success', 5000);

        await loadAdminUserResetStatus(activeAdminActionUser.userId);
        await loadAdminUsersView();

    } catch (err) {
        console.error('[AdminReset] Exceção ao executar reset:', err);
        if (feedbackEl) {
            feedbackEl.style.display = 'block';
            feedbackEl.style.background = 'rgba(239, 68, 68, 0.15)';
            feedbackEl.style.color = 'var(--danger)';
            feedbackEl.style.border = '1px solid var(--danger)';
            feedbackEl.innerText = `❌ Exceção ao processar reset: ${err.message || err}`;
        }
        showToast('Erro inesperado ao resetar dados.', 'error');
    } finally {
        isAdminDataResetSubmitting = false;
        if (confirmBtn) {
            confirmBtn.disabled = false;
            confirmBtn.innerText = 'Confirmar reset';
        }
    }
}

function openAdminRestoreConfirmModal() {
    if (isAdminResetStatusLoading || !activeAdminActionUser) return;
    if (!activeAdminActionUserResetStatus?.hasActiveReset || !activeAdminActionUserResetStatus?.isRecoverable) {
        showToast('Não há reset recuperável ativo para este usuário.', 'warning');
        return;
    }

    const modal = document.getElementById('adminRestoreConfirmModal');
    const nameEl = document.getElementById('adminRestoreConfirmUserName');
    const emailEl = document.getElementById('adminRestoreConfirmUserEmail');
    const feedbackEl = document.getElementById('adminRestoreConfirmFeedback');
    const restoreBtn = document.getElementById('btnAdminExecuteRestore');

    if (nameEl) nameEl.innerText = activeAdminActionUser.userName;
    if (emailEl) emailEl.innerText = activeAdminActionUser.userEmail;
    if (feedbackEl) { feedbackEl.style.display = 'none'; feedbackEl.innerText = ''; }
    if (restoreBtn) {
        restoreBtn.disabled = false;
        restoreBtn.innerText = 'Restaurar dados';
    }

    if (modal) modal.style.display = 'flex';
}

function closeAdminRestoreConfirmModal() {
    const modal = document.getElementById('adminRestoreConfirmModal');
    if (modal) modal.style.display = 'none';
    isAdminDataRestoreSubmitting = false;
}

async function executeAdminRestoreData() {
    if (!activeAdminActionUser || !activeAdminActionUser.userId || !activeAdminActionUserResetStatus?.resetId) {
        showToast('Dados de identificação do reset incompletos ou ausentes.', 'error');
        return;
    }

    if (isAdminDataRestoreSubmitting) return;

    const restoreBtn = document.getElementById('btnAdminExecuteRestore');
    const feedbackEl = document.getElementById('adminRestoreConfirmFeedback');
    const sectionFeedbackEl = document.getElementById('adminDataResetFeedback');

    isAdminDataRestoreSubmitting = true;
    if (restoreBtn) {
        restoreBtn.disabled = true;
        restoreBtn.innerText = 'Restaurando...';
    }
    if (feedbackEl) feedbackEl.style.display = 'none';

    try {
        const targetUserId = activeAdminActionUser.userId;
        const resetId = activeAdminActionUserResetStatus.resetId;

        const res = await adminRestoreUserData(targetUserId, resetId);

        if (!res.success || res.error) {
            const rawMsg = (res.error?.message || '').toLowerCase();
            const isNewDataConflict = res.error?.code === '22000' ||
                rawMsg.includes('novos dados') ||
                rawMsg.includes('dados criados');

            const userErrMsg = isNewDataConflict
                ? 'Não foi possível restaurar porque o usuário já possui novos dados após o reset.'
                : (res.error?.message || 'Falha ao restaurar dados do usuário.');

            if (feedbackEl) {
                feedbackEl.style.display = 'block';
                feedbackEl.style.background = 'rgba(239, 68, 68, 0.15)';
                feedbackEl.style.color = 'var(--danger)';
                feedbackEl.style.border = '1px solid var(--danger)';
                feedbackEl.innerText = `❌ ${userErrMsg}`;
            }
            showToast(userErrMsg, 'error', 5000);
            return;
        }

        // Sucesso: fecha modal de confirmação e atualiza interface
        closeAdminRestoreConfirmModal();

        const successMsg = 'Dados restaurados com sucesso!';
        if (sectionFeedbackEl) {
            sectionFeedbackEl.style.display = 'block';
            sectionFeedbackEl.style.background = 'rgba(16, 185, 129, 0.15)';
            sectionFeedbackEl.style.color = 'var(--success)';
            sectionFeedbackEl.style.border = '1px solid var(--success)';
            sectionFeedbackEl.innerText = `✅ ${successMsg}`;
        }
        showToast(successMsg, 'success');

        await loadAdminUserResetStatus(activeAdminActionUser.userId);
        await loadAdminUsersView();

    } catch (err) {
        console.error('[AdminRestore] Exceção ao executar restauração:', err);
        if (feedbackEl) {
            feedbackEl.style.display = 'block';
            feedbackEl.style.background = 'rgba(239, 68, 68, 0.15)';
            feedbackEl.style.color = 'var(--danger)';
            feedbackEl.style.border = '1px solid var(--danger)';
            feedbackEl.innerText = `❌ Exceção ao processar restauração: ${err.message || err}`;
        }
        showToast('Erro inesperado ao restaurar dados.', 'error');
    } finally {
        isAdminDataRestoreSubmitting = false;
        if (restoreBtn) {
            restoreBtn.disabled = false;
            restoreBtn.innerText = 'Restaurar dados';
        }
    }
}

function openAdminUserActionsModal(userId, userName, userEmail) {
    if (!userId) return;
    const modal = document.getElementById('adminUserActionsModal');
    if (modal && modal.style.display === 'flex' && activeAdminActionUser && activeAdminActionUser.userId === userId) {
        return;
    }
    activeAdminActionUser = {
        userId,
        userName: userName || 'Usuário',
        userEmail: userEmail || ''
    };

    const nameEl = document.getElementById('adminModalUserName');
    const emailInput = document.getElementById('adminModalUserEmail');
    const feedbackEl = document.getElementById('adminPasswordResetFeedback');
    const sendBtn = document.getElementById('btnAdminSendPasswordReset');

    if (nameEl) nameEl.innerText = activeAdminActionUser.userName;
    if (emailInput) emailInput.value = activeAdminActionUser.userEmail;
    if (feedbackEl) {
        feedbackEl.style.display = 'none';
        feedbackEl.innerText = '';
    }
    if (sendBtn) {
        sendBtn.disabled = false;
        sendBtn.innerText = '✉️ Enviar Redefinição de Senha';
    }

    if (modal) modal.style.display = 'flex';

    // Carrega o status de reset de dados do usuário (Fase 4.5-C5-D)
    loadAdminUserResetStatus(userId);
}

function closeAdminUserActionsModal() {
    const modal = document.getElementById('adminUserActionsModal');
    if (modal) modal.style.display = 'none';
    closeAdminResetConfirmModal();
    closeAdminRestoreConfirmModal();
    closeAdminDeleteUserModal();
    activeAdminActionUser = null;
    activeAdminActionUserResetStatus = null;
    isAdminResetSubmitting = false;
    isAdminDataResetSubmitting = false;
    isAdminDataRestoreSubmitting = false;
    isAdminDeleteSubmitting = false;
}

async function executeAdminPasswordReset() {
    if (!activeAdminActionUser || !activeAdminActionUser.userEmail || !activeAdminActionUser.userId) {
        showToast('Nenhum usuário válido selecionado.', 'error');
        return;
    }

    // Proteção contra cliques múltiplos acidentais
    if (isAdminResetSubmitting) return;

    const sendBtn = document.getElementById('btnAdminSendPasswordReset');
    const feedbackEl = document.getElementById('adminPasswordResetFeedback');

    isAdminResetSubmitting = true;
    if (sendBtn) {
        sendBtn.disabled = true;
        sendBtn.innerText = '⏳ Enviando...';
    }
    if (feedbackEl) feedbackEl.style.display = 'none';

    try {
        const targetEmail = activeAdminActionUser.userEmail;
        const targetUserId = activeAdminActionUser.userId;
        const targetUserName = activeAdminActionUser.userName;

        const res = await adminRequestUserPasswordReset(targetEmail, targetUserId);

        if (res.rateLimited) {
            const waitMsg = res.retryAfterSeconds
                ? `Aguarde ${res.retryAfterSeconds} segundos antes de tentar novamente.`
                : 'Muitas solicitações recentes. Aguarde alguns instantes.';
            const errorMsg = `Limite de solicitações atingido (Rate Limit). ${waitMsg}`;

            if (feedbackEl) {
                feedbackEl.style.display = 'block';
                feedbackEl.style.background = 'rgba(245, 158, 11, 0.15)';
                feedbackEl.style.color = 'var(--warning)';
                feedbackEl.style.border = '1px solid var(--warning)';
                feedbackEl.innerText = `⚠️ ${errorMsg}`;
            }
            showToast(errorMsg, 'warning', 5000);
            return;
        }

        if (!res.success || res.error) {
            const errMsg = res.error?.message || 'Falha ao enviar e-mail de redefinição.';
            if (feedbackEl) {
                feedbackEl.style.display = 'block';
                feedbackEl.style.background = 'rgba(239, 68, 68, 0.15)';
                feedbackEl.style.color = 'var(--danger)';
                feedbackEl.style.border = '1px solid var(--danger)';
                feedbackEl.innerText = `❌ ${errMsg}`;
            }
            showToast('Erro ao solicitar redefinição: ' + errMsg, 'error');
            return;
        }

        // Sucesso confirmado
        const successMsg = `Link oficial de redefinição enviado com sucesso para ${targetEmail}!`;
        if (feedbackEl) {
            feedbackEl.style.display = 'block';
            feedbackEl.style.background = 'rgba(16, 185, 129, 0.15)';
            feedbackEl.style.color = 'var(--success)';
            feedbackEl.style.border = '1px solid var(--success)';
            feedbackEl.innerText = `✅ ${successMsg}`;
        }
        showToast(`E-mail de redefinição enviado para "${targetUserName}".`, 'success');

    } catch (err) {
        console.error('[AdminPasswordReset] Exceção:', err);
        if (feedbackEl) {
            feedbackEl.style.display = 'block';
            feedbackEl.style.background = 'rgba(239, 68, 68, 0.15)';
            feedbackEl.style.color = 'var(--danger)';
            feedbackEl.style.border = '1px solid var(--danger)';
            feedbackEl.innerText = `❌ Exceção ao processar solicitação: ${err.message || err}`;
        }
        showToast('Erro inesperado: ' + (err.message || 'Falha na operação.'), 'error');
    } finally {
        isAdminResetSubmitting = false;
        if (sendBtn) {
            sendBtn.disabled = false;
            sendBtn.innerText = '✉️ Reenviar Redefinição';
        }
    }
}

/* ==========================================================
   🔑 TELA / FLUXO DE REDEFINIÇÃO DE SENHA DO USUÁRIO (#/reset-password)
   ========================================================== */
let isResetPasswordSubmitting = false;

function showResetPasswordScreen() {
    // Oculta todas as telas normais da aplicação
    const appView = document.getElementById('appView');
    const loginView = document.getElementById('loginView');
    const completeProfileView = document.getElementById('completeProfileView');
    const pendingApprovalView = document.getElementById('pendingApprovalView');
    const resetView = document.getElementById('resetPasswordView');

    if (appView) appView.style.display = 'none';
    if (loginView) loginView.style.display = 'none';
    if (completeProfileView) completeProfileView.style.display = 'none';
    if (pendingApprovalView) pendingApprovalView.style.display = 'none';

    if (resetView) {
        resetView.style.display = 'block';
        const novaInput = document.getElementById('resetNovaSenha');
        const confirmaInput = document.getElementById('resetConfirmaSenha');
        const btn = document.getElementById('btnSubmitResetPassword');
        const msgEl = document.getElementById('resetPasswordMessage');

        if (isPasswordRecoverySession) {
            // Sessão de recuperação válida confirmada pelo Supabase Auth
            if (novaInput) { novaInput.value = ''; novaInput.disabled = false; novaInput.focus(); }
            if (confirmaInput) { confirmaInput.value = ''; confirmaInput.disabled = false; }
            if (btn) btn.disabled = false;
            if (msgEl) { msgEl.style.display = 'none'; msgEl.innerText = ''; }
        } else {
            // Acesso direto sem sessão válida de recuperação (link expirado ou inválido)
            if (novaInput) { novaInput.value = ''; novaInput.disabled = true; }
            if (confirmaInput) { confirmaInput.value = ''; confirmaInput.disabled = true; }
            if (btn) btn.disabled = true;
            if (msgEl) {
                msgEl.innerText = 'Link de recuperação inválido ou expirado. Solicite um novo link de redefinição na tela de login.';
                msgEl.style.display = 'block';
                msgEl.style.background = 'rgba(239, 68, 68, 0.1)';
                msgEl.style.color = 'var(--danger)';
                msgEl.style.border = '1px solid var(--danger)';
            }
        }
    }
}

async function handleResetPasswordSubmit(e) {
    e.preventDefault();
    if (isResetPasswordSubmitting) return;

    const novaInput = document.getElementById('resetNovaSenha');
    const confirmaInput = document.getElementById('resetConfirmaSenha');
    const btn = document.getElementById('btnSubmitResetPassword');
    const msgEl = document.getElementById('resetPasswordMessage');

    const showResetMsg = (text, isError = true) => {
        if (msgEl) {
            msgEl.innerText = text;
            msgEl.style.display = 'block';
            msgEl.style.background = isError ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)';
            msgEl.style.color = isError ? 'var(--danger)' : 'var(--success)';
            msgEl.style.border = isError ? '1px solid var(--danger)' : '1px solid var(--success)';
        }
    };

    // Guarda estrita de sessão de recuperação (Fase 4.5-C5-C.1)
    if (!isPasswordRecoverySession) {
        showResetMsg('Link de recuperação inválido ou expirado. Solicite um novo link de redefinição na tela de login.', true);
        return;
    }

    const novaSenha = (novaInput?.value || '');
    const confirmaSenha = (confirmaInput?.value || '');

    // Validação de correspondência
    if (novaSenha !== confirmaSenha) {
        showResetMsg('As duas senhas digitadas não coincidem!', true);
        if (confirmaInput) confirmaInput.focus();
        return;
    }

    // Validação de força de senha
    if (!isStrongPassword(novaSenha)) {
        showResetMsg('A nova senha deve ter no mínimo 8 caracteres, contendo pelo menos 1 letra maiúscula, 1 número e 1 caractere especial (!@#$%^&*).', true);
        if (novaInput) novaInput.focus();
        return;
    }

    isResetPasswordSubmitting = true;
    if (btn) {
        btn.disabled = true;
        btn.innerText = 'Salvando Nova Senha...';
    }
    if (msgEl) msgEl.style.display = 'none';

    try {
        const { error } = await authUpdatePassword(novaSenha);

        if (error) {
            showResetMsg('Erro ao redefinir senha: ' + error.message, true);
            return;
        }

        // Senha atualizada com sucesso
        isPasswordRecoverySession = false;
        showToast('Senha redefinida com sucesso! Você já pode entrar.', 'success');
        showResetMsg('Senha alterada com sucesso! Redirecionando...', false);

        // Limpeza estrita de credenciais da memória/DOM
        if (novaInput) novaInput.value = '';
        if (confirmaInput) confirmaInput.value = '';

        setTimeout(() => {
            const resetView = document.getElementById('resetPasswordView');
            if (resetView) resetView.style.display = 'none';
            window.location.hash = '#/dashboard';
            checkSession();
        }, 1200);

    } catch (err) {
        console.error('[ResetPassword] Exceção:', err);
        showResetMsg('Exceção ao atualizar senha: ' + (err.message || 'Tente novamente.'), true);
    } finally {
        isResetPasswordSubmitting = false;
        if (btn) {
            btn.disabled = false;
            btn.innerText = 'Salvar Nova Senha';
        }
    }
}

function cancelResetPassword() {
    isPasswordRecoverySession = false;
    const resetView = document.getElementById('resetPasswordView');
    if (resetView) resetView.style.display = 'none';
    const novaInput = document.getElementById('resetNovaSenha');
    const confirmaInput = document.getElementById('resetConfirmaSenha');
    if (novaInput) novaInput.value = '';
    if (confirmaInput) confirmaInput.value = '';

    window.location.hash = '';
    checkSession();
}

/* ==========================================================
   🗑️ EXCLUSÃO PERMANENTE DE CONTA DO USUÁRIO (FASE 4.5-C5-E)
   ========================================================== */
let isAdminDeleteSubmitting = false;
let adminDeleteExpectedText = '';

function openAdminDeleteUserModal() {
    if (!activeAdminActionUser || !activeAdminActionUser.userId) {
        showToast('Nenhum usuário válido selecionado.', 'error');
        return;
    }

    if (currentUser && activeAdminActionUser.userId === currentUser.id) {
        showToast('Operação não permitida sobre a própria conta de administrador.', 'warning');
        return;
    }

    const modal = document.getElementById('adminDeleteUserModal');
    const nameEl = document.getElementById('adminDeleteUserName');
    const emailEl = document.getElementById('adminDeleteUserEmail');
    const step1 = document.getElementById('adminDeleteStep1');
    const step2 = document.getElementById('adminDeleteStep2');
    const phraseEl = document.getElementById('adminDeleteExpectedPhrase');
    const inputEl = document.getElementById('adminDeleteConfirmationInput');
    const feedbackEl = document.getElementById('adminDeleteFeedback');
    const deleteBtn = document.getElementById('btnAdminExecuteDelete');

    const hasValidDisplayName = Boolean(
        activeAdminActionUser.userName &&
        activeAdminActionUser.userName !== '—' &&
        activeAdminActionUser.userName !== 'Usuário' &&
        activeAdminActionUser.userName !== 'Não informado' &&
        activeAdminActionUser.userName.trim().length > 0
    );

    const confirmTarget = hasValidDisplayName
        ? activeAdminActionUser.userName.trim()
        : (activeAdminActionUser.userEmail || '').trim();

    adminDeleteExpectedText = `EXCLUIR ${confirmTarget}`;

    if (nameEl) nameEl.innerText = activeAdminActionUser.userName;
    if (emailEl) emailEl.innerText = activeAdminActionUser.userEmail;
    if (phraseEl) phraseEl.innerText = adminDeleteExpectedText;
    if (inputEl) inputEl.value = '';
    if (feedbackEl) { feedbackEl.style.display = 'none'; feedbackEl.innerText = ''; }
    if (deleteBtn) {
        deleteBtn.disabled = true;
        deleteBtn.style.opacity = '0.5';
        deleteBtn.style.cursor = 'not-allowed';
        deleteBtn.innerText = '🗑️ Excluir permanentemente';
    }

    if (step1) step1.style.display = 'block';
    if (step2) step2.style.display = 'none';
    if (modal) modal.style.display = 'flex';
}

function closeAdminDeleteUserModal() {
    const modal = document.getElementById('adminDeleteUserModal');
    if (modal) modal.style.display = 'none';
    const inputEl = document.getElementById('adminDeleteConfirmationInput');
    if (inputEl) inputEl.value = '';
    isAdminDeleteSubmitting = false;
}

function goToAdminDeleteStep2() {
    const step1 = document.getElementById('adminDeleteStep1');
    const step2 = document.getElementById('adminDeleteStep2');
    const inputEl = document.getElementById('adminDeleteConfirmationInput');
    const phraseEl = document.getElementById('adminDeleteExpectedPhrase');

    if (phraseEl) phraseEl.innerText = adminDeleteExpectedText;
    if (step1) step1.style.display = 'none';
    if (step2) step2.style.display = 'block';
    if (inputEl) {
        inputEl.value = '';
        inputEl.focus();
    }
}

function goToAdminDeleteStep1() {
    const step1 = document.getElementById('adminDeleteStep1');
    const step2 = document.getElementById('adminDeleteStep2');
    if (step1) step1.style.display = 'block';
    if (step2) step2.style.display = 'none';
}

function handleAdminDeleteInput(e) {
    const val = (e?.target?.value || '').trim();
    const isMatch = (e?.target?.value === adminDeleteExpectedText) || (val === adminDeleteExpectedText);
    const deleteBtn = document.getElementById('btnAdminExecuteDelete');
    if (deleteBtn) {
        deleteBtn.disabled = !isMatch;
        deleteBtn.style.opacity = isMatch ? '1' : '0.5';
        deleteBtn.style.cursor = isMatch ? 'pointer' : 'not-allowed';
    }
}

async function executeAdminDeleteUser() {
    if (!activeAdminActionUser || !activeAdminActionUser.userId) {
        showToast('Nenhum usuário válido selecionado.', 'error');
        return;
    }

    if (currentUser && activeAdminActionUser.userId === currentUser.id) {
        showToast('Operação não permitida sobre a própria conta de administrador.', 'warning');
        return;
    }

    if (isAdminDeleteSubmitting) return;

    const inputEl = document.getElementById('adminDeleteConfirmationInput');
    const inputVal = (inputEl?.value || '').trim();
    if (inputVal !== adminDeleteExpectedText && inputEl?.value !== adminDeleteExpectedText) {
        showToast('A frase digitada não corresponde à confirmação exigida.', 'warning');
        return;
    }

    const deleteBtn = document.getElementById('btnAdminExecuteDelete');
    const feedbackEl = document.getElementById('adminDeleteFeedback');

    isAdminDeleteSubmitting = true;
    if (deleteBtn) {
        deleteBtn.disabled = true;
        deleteBtn.innerText = 'Excluindo permanentemente...';
    }
    if (feedbackEl) feedbackEl.style.display = 'none';

    try {
        const targetUserId = activeAdminActionUser.userId;
        const targetUserName = activeAdminActionUser.userName;

        const res = await adminDeleteUserAccount(targetUserId);

        if (!res.success || res.error) {
            const errMsg = res.error?.message || 'Falha ao excluir a conta do usuário.';
            if (feedbackEl) {
                feedbackEl.style.display = 'block';
                feedbackEl.style.background = 'rgba(239, 68, 68, 0.15)';
                feedbackEl.style.color = 'var(--danger)';
                feedbackEl.style.border = '1px solid var(--danger)';
                feedbackEl.innerText = `❌ ${errMsg}`;
            }
            showToast('Erro ao excluir conta: ' + errMsg, 'error');
            return;
        }

        // Sucesso: fecha modais e recarrega dados da visão administrativa
        closeAdminDeleteUserModal();
        closeAdminUserActionsModal();

        showToast(`A conta de "${targetUserName}" e todos os seus dados foram excluídos permanentemente.`, 'success', 6000);

        await loadAdminUsersView();

    } catch (err) {
        console.error('[AdminDelete] Exceção ao executar exclusão:', err);
        if (feedbackEl) {
            feedbackEl.style.display = 'block';
            feedbackEl.style.background = 'rgba(239, 68, 68, 0.15)';
            feedbackEl.style.color = 'var(--danger)';
            feedbackEl.style.border = '1px solid var(--danger)';
            feedbackEl.innerText = `❌ Exceção ao processar exclusão: ${err.message || err}`;
        }
        showToast('Erro inesperado ao excluir conta: ' + (err.message || 'Falha'), 'error');
    } finally {
        isAdminDeleteSubmitting = false;
        if (deleteBtn) {
            deleteBtn.disabled = false;
            deleteBtn.innerText = '🗑️ Excluir permanentemente';
        }
    }
}

window.loadAdminUsersView = loadAdminUsersView;
window.handleAdminSearchInput = handleAdminSearchInput;
window.handleAdminSetAccess = handleAdminSetAccess;
window.openAdminUserActionsModal = openAdminUserActionsModal;
window.closeAdminUserActionsModal = closeAdminUserActionsModal;
window.executeAdminPasswordReset = executeAdminPasswordReset;
window.showResetPasswordScreen = showResetPasswordScreen;
window.handleResetPasswordSubmit = handleResetPasswordSubmit;
window.cancelResetPassword = cancelResetPassword;
window.isPasswordRecoverySession = () => isPasswordRecoverySession;
window.setPasswordRecoverySession = (val) => { isPasswordRecoverySession = Boolean(val); };
window.loadAdminUserResetStatus = loadAdminUserResetStatus;
window.openAdminResetConfirmModal = openAdminResetConfirmModal;
window.closeAdminResetConfirmModal = closeAdminResetConfirmModal;
window.executeAdminResetData = executeAdminResetData;
window.openAdminRestoreConfirmModal = openAdminRestoreConfirmModal;
window.closeAdminRestoreConfirmModal = closeAdminRestoreConfirmModal;
window.executeAdminRestoreData = executeAdminRestoreData;
window.getActiveAdminActionUserResetStatus = () => activeAdminActionUserResetStatus;
window.getIsAdminResetStatusLoading = () => isAdminResetStatusLoading;
window.openAdminDeleteUserModal = openAdminDeleteUserModal;
window.closeAdminDeleteUserModal = closeAdminDeleteUserModal;
window.goToAdminDeleteStep2 = goToAdminDeleteStep2;
window.goToAdminDeleteStep1 = goToAdminDeleteStep1;
window.handleAdminDeleteInput = handleAdminDeleteInput;
window.executeAdminDeleteUser = executeAdminDeleteUser;
window.getAdminDeleteExpectedText = () => adminDeleteExpectedText;
window.getIsAdminDeleteSubmitting = () => isAdminDeleteSubmitting;
window.clearFinancialMemory = clearFinancialMemory;
