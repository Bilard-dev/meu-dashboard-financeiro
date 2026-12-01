// Estado Global, Autenticação, Sessão e Catálogos 2.0
let currentUser = null;
let currentUserIsAdmin = false;
let adminUsersCache = [];
let adminSearchTimeout = null;
let rawSupabaseData = [];
let globalData = [];
let globalCreditSettlements = [];
let globalSubscriptions = [];
let isSavingTransaction = false;
let currentForecastHorizon = 6;
let selectedForecastYm = null;
let rawMetas = [];
let userBudgets = {};
let charts = {};
let currentExtratoChipFilter = 'ALL';

// Estado de recuperação de senha segura (Fase 4.5-C5-C.1 Hardening)
let isPasswordRecoverySession = false;
let authSubscription = null;

// ESTADO GLOBAL: Catálogos Gerenciados 2.0
let globalCategorias = [];
let globalSubcategorias = [];
let globalCartoes = [];
let globalTags = [];

const INVEST_PALETTE = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#14b8a6', '#6366f1', '#f97316', '#84cc16'];
const DEFAULT_INVEST_KEYWORDS = [
    'investimento', 'investimentos', 'renda fixa', 'renda variavel', 'renda variável',
    'acao', 'acoes', 'ação', 'ações', 'fii', 'fiis', 'fundo imobiliario', 'fundos imobiliarios',
    'fundo imobiliário', 'fundos imobiliários', 'cripto', 'criptoativo', 'criptoativos',
    'criptomoeda', 'criptomoedas', 'bitcoin', 'tesouro direto', 'cdb', 'lci', 'lca',
    'reserva de emergencia', 'reserva de emergência', 'previdencia', 'previdência', 'etf', 'etfs'
];

function isInvestmentCategory(catName) {
    if (!catName) return false;
    const norm = normalizeCatalogName(catName);
    if (DEFAULT_INVEST_KEYWORDS.includes(norm)) return true;
    if (hasCustomInvestmentCategoryName(norm)) return true;

    // Se no histórico há aportes nesta categoria e NENHUMA despesa ou receita
    const hasInvestTx = globalData.some(d => d.type === 'INVESTIMENTO' && normalizeCatalogName(d.category) === norm);
    const hasOtherTx = globalData.some(d => d.type !== 'INVESTIMENTO' && normalizeCatalogName(d.category) === norm);
    if (hasInvestTx && !hasOtherTx) return true;

    return false;
}

function updateThemeMeta(isDark) {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
        meta.setAttribute('content', isDark ? '#0d1220' : '#f4f6fa');
    }
}

function updateThemeUI() {
    const isDark = document.body.classList.contains('dark-theme');
    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) {
        themeBtn.innerHTML = isDark
            ? '☀️ <span id="themeBtnText">Modo Claro</span>'
            : '🌙 <span id="themeBtnText">Modo Escuro</span>';
    }
    const menuThemeBtn = document.getElementById('menuThemeBtn');
    if (menuThemeBtn) {
        menuThemeBtn.innerHTML = isDark
            ? '☀️ <span id="menuThemeText">Modo Claro</span>'
            : '🌙 <span id="menuThemeText">Modo Escuro</span>';
    }
    updateThemeMeta(isDark);
}

function initTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
    }
    updateThemeUI();
}

function toggleTheme() {
    const isCurrentlyDark = document.body.classList.contains('dark-theme') || !document.body.classList.contains('light-theme');
    if (isCurrentlyDark) {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        localStorage.setItem('theme', 'light');
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        localStorage.setItem('theme', 'dark');
    }
    updateThemeUI();

    try {
        if (typeof renderInvestStats === 'function') renderInvestStats();
        if (typeof renderCategoryAverages === 'function') renderCategoryAverages();
    } catch (e) {
        console.warn('[Theme] Erro ao re-renderizar gráficos:', e);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initTheme();

    // Detecção de eventos de autenticação (ex: recuperação de senha via link)
    if (typeof authOnAuthStateChange === 'function' && !authSubscription) {
        try {
            const { data: authListener } = authOnAuthStateChange((event, session) => {
                if (event === 'PASSWORD_RECOVERY' && session) {
                    isPasswordRecoverySession = true;
                    showResetPasswordScreen();
                }
            });
            authSubscription = authListener?.subscription || null;
        } catch (e) {
            console.warn('[Auth] Falha ao registrar onAuthStateChange:', e);
        }
    }

    checkSession();
});

async function checkSession() {
    // Se o usuário acessou via link de recuperação (#/reset-password ou hash com recovery)
    const currentHash = (window.location.hash || '').toLowerCase();
    if (currentHash.includes('reset-password') || currentHash.includes('type=recovery')) {
        showResetPasswordScreen();
        return;
    }

    const { data: { session } } = await authGetSession();
    if (session) {
        currentUser = session.user;
        document.getElementById('loginView').style.display = 'none';

        // Verificação de Autorização e Perfil (Fase 4.5-C5-F)
        // Princípio da Falha Segura (Fail-Safe Defaults): fallback estritamente fechado (pending, sem acesso)
        let accessInfo = { status: 'pending', hasAccess: false, isAdmin: false };
        try {
            accessInfo = await adminGetMyAccessStatus();
        } catch (err) {
            console.warn('[Auth] Falha ao consultar status de acesso do usuário. Falha fechada (pending):', err);
            accessInfo = { status: 'pending', hasAccess: false, isAdmin: false };
        }

        const isAdmin = Boolean(accessInfo.isAdmin);
        currentUserIsAdmin = isAdmin;

        // CASO A: Administrador possui acesso ao aplicativo para gerenciar o sistema
        if (isAdmin) {
            const tabAdminBtn = document.getElementById('tabAdminBtn');
            if (tabAdminBtn) tabAdminBtn.style.display = 'none';
            const menuAdminBtn = document.getElementById('menuAdminBtn');
            if (menuAdminBtn) menuAdminBtn.style.display = 'block';

            const adminAccountCard = document.getElementById('adminAccountCard');
            if (adminAccountCard) adminAccountCard.style.display = 'block';

            const mobileMoreAdminBtn = document.getElementById('mobileMoreAdminBtn');
            if (mobileMoreAdminBtn) mobileMoreAdminBtn.style.display = 'flex';

            document.getElementById('completeProfileView').style.display = 'none';
            document.getElementById('pendingApprovalView').style.display = 'none';
            document.getElementById('appView').style.display = 'block';

            loadDashboardData();
            loadCatalogsData();
            return;
        }

        // Configurações para usuário não-admin
        const tabAdminBtn = document.getElementById('tabAdminBtn');
        if (tabAdminBtn) tabAdminBtn.style.display = 'none';
        const menuAdminBtn = document.getElementById('menuAdminBtn');
        if (menuAdminBtn) menuAdminBtn.style.display = 'none';

        const adminAccountCard = document.getElementById('adminAccountCard');
        if (adminAccountCard) adminAccountCard.style.display = 'none';

        const mobileMoreAdminBtn = document.getElementById('mobileMoreAdminBtn');
        if (mobileMoreAdminBtn) mobileMoreAdminBtn.style.display = 'none';

        // CASO B: Usuário legado sem perfil cadastrado
        if (accessInfo.status === 'needs_profile') {
            clearFinancialMemory();
            document.getElementById('appView').style.display = 'none';
            document.getElementById('pendingApprovalView').style.display = 'none';
            document.getElementById('completeProfileView').style.display = 'block';
            document.getElementById('legacyNomeInput')?.focus();
            return;
        }

        // CASO C, D, E e Bloqueios: Usuário comum pending, rejected, suspended ou desconhecido
        if (accessInfo.status !== 'approved') {
            clearFinancialMemory();
            document.getElementById('appView').style.display = 'none';
            document.getElementById('completeProfileView').style.display = 'none';
            document.getElementById('pendingApprovalView').style.display = 'block';

            const iconEl = document.getElementById('approvalStatusIcon');
            const titleEl = document.getElementById('approvalStatusTitle');
            const msgEl = document.getElementById('approvalStatusMessage');

            if (accessInfo.status === 'pending') {
                if (iconEl) iconEl.innerText = '⏳';
                if (titleEl) titleEl.innerText = 'Aguardando Aprovação';
                if (msgEl) msgEl.innerText = 'Seu cadastro está aguardando aprovação do administrador do sistema.';
            } else if (accessInfo.status === 'rejected') {
                if (iconEl) iconEl.innerText = '🚫';
                if (titleEl) titleEl.innerText = 'Acesso Não Autorizado';
                if (msgEl) msgEl.innerText = 'Seu pedido de acesso não foi aprovado pelo administrador.';
            } else if (accessInfo.status === 'suspended') {
                if (iconEl) iconEl.innerText = '🔒';
                if (titleEl) titleEl.innerText = 'Acesso Suspenso';
                if (msgEl) msgEl.innerText = 'Seu acesso a este sistema foi temporariamente suspenso pelo administrador.';
            } else {
                if (iconEl) iconEl.innerText = '⏳';
                if (titleEl) titleEl.innerText = 'Aguardando Aprovação';
                if (msgEl) msgEl.innerText = 'Seu cadastro está aguardando aprovação do administrador do sistema.';
            }
            return;
        }

        // CASO F: Usuário comum APROVADO (approved)
        document.getElementById('completeProfileView').style.display = 'none';
        document.getElementById('pendingApprovalView').style.display = 'none';
        document.getElementById('appView').style.display = 'block';

        loadDashboardData();
        loadCatalogsData();
    } else {
        currentUser = null;
        currentUserIsAdmin = false;
        clearFinancialMemory();

        const tabAdminBtn = document.getElementById('tabAdminBtn');
        if (tabAdminBtn) tabAdminBtn.style.display = 'none';
        const menuAdminBtn = document.getElementById('menuAdminBtn');
        if (menuAdminBtn) menuAdminBtn.style.display = 'none';
        const adminAccountCard = document.getElementById('adminAccountCard');
        if (adminAccountCard) adminAccountCard.style.display = 'none';
        const mobileMoreAdminBtn = document.getElementById('mobileMoreAdminBtn');
        if (mobileMoreAdminBtn) mobileMoreAdminBtn.style.display = 'none';

        document.getElementById('completeProfileView').style.display = 'none';
        document.getElementById('pendingApprovalView').style.display = 'none';
        document.getElementById('appView').style.display = 'none';
        document.getElementById('loginView').style.display = 'block';
        switchAuthMode('login');
    }
}

async function handleCompleteLegacyProfile(e) {
    e.preventDefault();
    const inputEl = document.getElementById('legacyNomeInput');
    const btnEl = document.getElementById('completeProfileBtnText');
    const msgEl = document.getElementById('completeProfileMessage');

    const nome = (inputEl?.value || '').trim();
    if (!nome || nome.length < 2) {
        if (msgEl) {
            msgEl.innerText = 'Por favor, informe seu nome completo (mínimo 2 caracteres).';
            msgEl.style.display = 'block';
            msgEl.style.color = 'var(--danger)';
        }
        return;
    }

    if (nome.length > 80) {
        if (msgEl) {
            msgEl.innerText = 'O nome deve ter no máximo 80 caracteres.';
            msgEl.style.display = 'block';
            msgEl.style.color = 'var(--danger)';
        }
        return;
    }

    btnEl.innerText = 'Salvando...';

    const { success, error } = await adminCompleteLegacyProfile(nome);
    btnEl.innerText = 'Concluir cadastro';

    if (!success || error) {
        if (msgEl) {
            msgEl.innerText = 'Erro ao salvar perfil: ' + (error?.message || 'Tente novamente.');
            msgEl.style.display = 'block';
            msgEl.style.color = 'var(--danger)';
        }
    } else {
        clearFinancialMemory();
        showToast('Cadastro concluído com sucesso!', 'success');
        checkSession();
    }
}

function showMessage(msg, isError = true) {
    const msgEl = document.getElementById('loginMessage');
    if (!msgEl) return;
    msgEl.innerText = msg;
    msgEl.style.display = 'block';
    msgEl.style.backgroundColor = isError ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)';
    msgEl.style.color = isError ? 'var(--danger)' : 'var(--success)';
    msgEl.style.border = isError ? '1px solid var(--danger)' : '1px solid var(--success)';
}

function showSignupMessage(msg, isError = true) {
    const msgEl = document.getElementById('signupMessage') || document.getElementById('loginMessage');
    if (!msgEl) return;
    msgEl.innerText = msg;
    msgEl.style.display = 'block';
    msgEl.style.backgroundColor = isError ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)';
    msgEl.style.color = isError ? 'var(--danger)' : 'var(--success)';
    msgEl.style.border = isError ? '1px solid var(--danger)' : '1px solid var(--success)';
}

function switchAuthMode(mode) {
    const loginBox = document.getElementById('loginBox');
    const signupBox = document.getElementById('signupBox');
    const loginMsg = document.getElementById('loginMessage');
    const signupMsg = document.getElementById('signupMessage');

    if (loginMsg) loginMsg.style.display = 'none';
    if (signupMsg) signupMsg.style.display = 'none';

    if (mode === 'signup') {
        if (loginBox) loginBox.style.display = 'none';
        if (signupBox) {
            signupBox.style.display = 'block';
            const emailLogin = document.getElementById('email')?.value || '';
            const signupEmail = document.getElementById('signupEmail');
            if (signupEmail && !signupEmail.value && emailLogin) {
                signupEmail.value = emailLogin;
            }
            document.getElementById('signupNome')?.focus();
        }
    } else {
        if (signupBox) signupBox.style.display = 'none';
        if (loginBox) {
            loginBox.style.display = 'block';
            document.getElementById('email')?.focus();
        }
    }
}
window.switchAuthMode = switchAuthMode;

/* SISTEMA NÃO-BLOQUEANTE DE TOAST (DESIGN 2.0) */
function showToast(message, type = 'success', duration = 3500) {
    let container = document.getElementById('toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        container.className = 'toast-container';
        container.setAttribute('aria-live', 'polite');
        document.body.appendChild(container);
    }

    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };
    const icon = icons[type] || icons.info;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <div class="toast-content">
            <span class="toast-icon">${icon}</span>
            <span class="toast-message">${escapeHtml(message)}</span>
        </div>
        <button type="button" class="toast-close" aria-label="Fechar" onclick="this.parentElement.remove()">✕</button>
    `;

    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.add('toast-show');
    });

    let timeoutId = setTimeout(() => {
        toast.classList.remove('toast-show');
        toast.classList.add('toast-hide');
        setTimeout(() => {
            if (toast.parentElement) toast.remove();
        }, 300);
    }, duration);

    toast.addEventListener('mouseenter', () => clearTimeout(timeoutId));
    toast.addEventListener('mouseleave', () => {
        timeoutId = setTimeout(() => {
            toast.classList.remove('toast-show');
            toast.classList.add('toast-hide');
            setTimeout(() => {
                if (toast.parentElement) toast.remove();
            }, 300);
        }, 1500);
    });
}

function togglePasswordVisibility(inputId, buttonEl) {
    const input = document.getElementById(inputId);
    if (input.type === 'password') {
        input.type = 'text';
        buttonEl.innerText = '🙈';
    } else {
        input.type = 'password';
        buttonEl.innerText = '👁️';
    }
}

async function handleForgotPassword() {
    const email = document.getElementById('email').value.trim();
    if (!email) {
        showMessage("Digite seu e-mail no campo acima para receber a redefinição de senha.");
        return;
    }

    const { error } = await authRequestPasswordReset(email, {
        redirectTo: window.location.href
    });

    if (error) {
        showMessage("Erro ao solicitar redefinição: " + error.message);
    } else {
        showMessage("Enviamos um link de redefinição para o seu e-mail!", false);
    }
}

async function handleChangePasswordLoggedIn(e) {
    e.preventDefault();
    const novaSenha = document.getElementById('novaSenhaInput').value;
    const confirmaSenha = document.getElementById('confirmaNovaSenhaInput').value;
    const btn = document.getElementById('btnUpdatePass');

    if (novaSenha !== confirmaSenha) {
        showToast("As duas senhas digitadas não coincidem!", "error");
        return;
    }

    if (!isStrongPassword(novaSenha)) {
        showToast("A nova senha deve ter no mínimo 8 caracteres, 1 maiúscula, 1 número e 1 caractere especial (!@#$%^&*).", "warning");
        return;
    }

    btn.innerText = "Atualizando...";

    const { error } = await authUpdatePassword(novaSenha);

    btn.innerText = "Atualizar Senha Agora";

    if (error) {
        showToast("Erro ao alterar senha: " + error.message, "error");
    } else {
        showToast("Sua senha foi alterada com sucesso!", "success");
        document.getElementById('novaSenhaInput').value = "";
        document.getElementById('confirmaNovaSenhaInput').value = "";
        switchTab('resumo');
    }
}

async function handleSignUp(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const nomeInput = document.getElementById('signupNome');
    const emailInput = document.getElementById('signupEmail') || document.getElementById('email');
    const passwordInput = document.getElementById('signupSenha') || document.getElementById('senha');
    const confirmInput = document.getElementById('signupConfirmSenha');
    const signUpBtn = document.getElementById('signUpBtnText');

    const nome = (nomeInput?.value || '').trim();
    const email = (emailInput?.value || '').trim();
    const password = passwordInput?.value || '';
    const confirmPassword = confirmInput ? confirmInput.value : password;

    if (!nome || nome.length < 2) {
        showSignupMessage("Por favor, informe seu nome completo (mínimo 2 caracteres).");
        nomeInput?.focus();
        return;
    }

    if (nome.length > 80) {
        showSignupMessage("O nome deve ter no máximo 80 caracteres.");
        return;
    }

    if (!email || !password) {
        showSignupMessage("Por favor, informe um e-mail e uma senha.");
        return;
    }

    if (confirmInput && password !== confirmPassword) {
        showSignupMessage("As duas senhas digitadas não coincidem!");
        confirmInput.focus();
        return;
    }

    if (!isStrongPassword(password)) {
        showSignupMessage("Senha fraca! A senha deve ter no mínimo 8 caracteres, contendo pelo menos 1 letra maiúscula, 1 número e 1 caractere especial (!@#$%^&*).");
        return;
    }

    if (signUpBtn) signUpBtn.innerText = "Criando conta...";

    // Envia SOMENTE o nome em user_metadata. NUNCA enviar status ou role.
    const { data, error } = await authSignUp(email, password, {
        data: {
            display_name: nome
        }
    });

    if (signUpBtn) signUpBtn.innerText = "Criar conta";

    if (error) {
        showSignupMessage("Erro ao criar conta: " + error.message);
    } else {
        if (data && data.session) {
            showSignupMessage("Conta criada com sucesso! Seu acesso está aguardando aprovação.", false);
            checkSession();
        } else {
            showSignupMessage("Conta criada com sucesso! Verifique a caixa de entrada do seu e-mail para confirmar a conta antes de entrar. O acesso aguardará aprovação do administrador.", false);
        }
    }
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('senha').value;
    const btn = document.getElementById('loginBtnText');

    btn.innerText = 'Entrando...';

    const { data, error } = await authSignIn(email, password);

    if (error) {
        showMessage("Erro de login: " + error.message);
        btn.innerText = 'Entrar';
    } else {
        checkSession();
    }
});

function clearFinancialMemory() {
    rawSupabaseData = [];
    allTransacoes = [];
    globalCreditSettlements = [];
    globalSubscriptions = [];
    allMetas = [];
    allCategorias = [];
    allSubcategorias = [];
    allCartoes = [];
    allTags = [];
}

async function logout() {
    clearFinancialMemory();
    await authSignOut();
    currentUser = null;
    currentUserIsAdmin = false;
    window.location.hash = '';
    window.location.reload();
}

async function loadDashboardData() {
    document.getElementById('loading').style.display = 'block';
    document.getElementById('dashboard').style.display = 'none';

    try {
        const [txsRes, settlementsRes, subsRes] = await Promise.all([
            transactionsFetch(),
            (window.fetchCreditSettlements && currentUser) ? window.fetchCreditSettlements(currentUser.id) : Promise.resolve({ data: [], error: null }),
            (window.fetchSubscriptions && currentUser) ? window.fetchSubscriptions(currentUser.id) : Promise.resolve({ data: [], error: null })
        ]);
        if (txsRes.error) throw txsRes.error;

        rawSupabaseData = txsRes.data || [];
        if (settlementsRes?.error?.isTableMissing) {
            window.creditSettlementAvailable = false;
        } else {
            window.creditSettlementAvailable = true;
        }
        globalCreditSettlements = settlementsRes?.data || [];

        if (subsRes?.error?.isTableMissing) {
            window.subscriptionsAvailable = false;
        } else {
            window.subscriptionsAvailable = true;
        }
        globalSubscriptions = subsRes?.data || [];
        filterDataByActiveProfile();

        document.getElementById('loading').style.display = 'none';
        document.getElementById('dashboard').style.display = 'block';

        setupMonthSelector();
        setupInvestSelector();
        togglePaymentFields();

        // Preenche os seletores de fatura com base na data padrão atual
        updateDynamicFaturaDropdown();

        await loadCatalogsData();
        updateDashboard(document.getElementById('monthSelector').value);

        // Resolução inicial de rota após carregamento completo
        const requestedTab = getRouteFromHash();
        if (requestedTab === 'admin') {
            const isAdmin = currentUserIsAdmin || (await adminCheckIsAdmin());
            if (!isAdmin) {
                currentUserIsAdmin = false;
                showToast('Acesso negado: apenas administradores podem acessar a Central Administrativa.', 'error');
                switchTab('resumo', false);
                setRoutingSync(true);
                window.location.hash = '#/dashboard';
            } else {
                currentUserIsAdmin = true;
                switchTab('admin', false);
                const targetHash = '#/admin';
                if (window.location.hash !== targetHash) {
                    setRoutingSync(true);
                    window.location.hash = targetHash;
                }
            }
        } else if (requestedTab) {
            switchTab(requestedTab, false);
            const canonical = TAB_TO_CANONICAL_ROUTE[requestedTab] || 'dashboard';
            const targetHash = `#/${canonical}`;
            if (window.location.hash !== targetHash) {
                setRoutingSync(true);
                window.location.hash = targetHash;
            }
        } else {
            if (window.location.hash && window.location.hash !== '#/dashboard' && window.location.hash !== '#dashboard') {
                // Rota inválida (ex: #/batata) -> redireciona para #/dashboard
                setRoutingSync(true);
                window.location.hash = '#/dashboard';
                switchTab('resumo', false);
            } else if (!window.location.hash || window.location.hash === '#' || window.location.hash === '#/') {
                setRoutingSync(true);
                window.location.hash = '#/dashboard';
            }
        }

    } catch (error) {
        console.error(error);
        document.getElementById('loading').innerText = "Erro ao buscar dados: " + error.message;
    }
}

async function loadCatalogsData() {
    if (!currentUser) return;
    try {
        const [catsRes, subcatsRes, cardsRes, tagsRes] = await Promise.all([
            catalogFetchCategoriasOrdered(currentUser.id),
            catalogFetchSubcategoriasOrdered(currentUser.id),
            catalogFetchCartoesOrdered(currentUser.id),
            catalogFetchTagsOrdered(currentUser.id)
        ]);

        if (!catsRes.error && catsRes.data) globalCategorias = catsRes.data;
        if (!subcatsRes.error && subcatsRes.data) globalSubcategorias = subcatsRes.data;
        if (!cardsRes.error && cardsRes.data) globalCartoes = cardsRes.data;
        if (!tagsRes.error && tagsRes.data) globalTags = tagsRes.data;

        populateFormDropdowns();
        renderTopCategoryChips();
        renderManageLists();
    } catch (e) {
        console.error("Erro ao carregar catálogos do Supabase:", e);
    }
}

function filterDataByActiveProfile() {
    let filteredRows = rawSupabaseData.filter(d => d.user_id === currentUser.id);

    globalData = filteredRows.map(row => {
        const d = new Date(row.data + 'T12:00:00');
        const rawDesc = row.descricao || '';
        const tags = extractTagsFromDesc(rawDesc);

        return {
            id: row.id,
            user_id: row.user_id,
            grupo_parcela_id: row.grupo_parcela_id || null,
            type: row.tipo ? row.tipo.toUpperCase() : 'DESPESA',
            rawTipo: row.tipo || 'Despesa',
            date: d,
            rawDate: row.data,
            desc: rawDesc,
            tags: tags,
            custo: row.custo || '',
            category: row.categoria || 'Outros',
            subCat: row.subcategoria || '',
            value: parseFloat(row.valor) || 0,
            pagamento: row.pagamento || '',
            cartao: row.cartao || '',
            parcela: row.parcela || '',
            faturaDestino: row.fatura_destino || 'ATUAL',
            month: d.getMonth(),
            year: d.getFullYear()
        };
    });
}


// === MODO DE VALOR PARA COMPRAS PARCELADAS (Fase 4.5) ===
let parcelaInputMode = 'parcela'; // 'parcela' = Valor da Parcela | 'total' = Valor Total da Compra

function getNumParcelasFromForm() {
    const isCard = document.getElementById('i_pagamento')?.value === 'Cartão de Crédito';
    if (!isCard) return 1;

    const pSel = document.getElementById('i_parcela_select')?.value;
    if (!pSel || pSel === 'À vista') return 1;

    let pStr = pSel;
    if (pSel === 'CUSTOM') {
        pStr = (document.getElementById('i_parcela_custom')?.value || '').trim();
    }

    if (!pStr) return 1;

    if (pStr.includes('/')) {
        const parts = pStr.split('/');
        const total = parseInt(parts[1], 10);
        return (!isNaN(total) && total > 1) ? total : 1;
    }

    const num = parseInt(pStr, 10);
    return (!isNaN(num) && num > 1) ? num : 1;
}

function setParcelaInputMode(mode) {
    if (parcelaInputMode === mode) return;

    const numParcelas = getNumParcelasFromForm();
    const valInput = document.getElementById('i_valor');
    const valRaw = valInput ? valInput.value : '';
    const valNum = parseFloat(valRaw);

    if (valRaw && !isNaN(valNum) && valNum > 0 && numParcelas > 1) {
        if (mode === 'total') {
            // Estava em parcela, convertendo para total: total = parcela * numParcelas
            valInput.value = (Math.round((valNum * numParcelas) * 100) / 100).toFixed(2);
        } else {
            // Estava em total, convertendo para parcela: parcela = total / numParcelas
            valInput.value = (Math.round((valNum / numParcelas) * 100) / 100).toFixed(2);
        }
    }

    parcelaInputMode = mode;
    updateParcelaCalculation();
}

function handleValorInputCalc() {
    updateParcelaCalculation();
}

function updateParcelaCalculation() {
    const isCard = document.getElementById('i_pagamento')?.value === 'Cartão de Crédito';
    const numParcelas = getNumParcelasFromForm();
    const isParcelado = isCard && numParcelas > 1;

    const toggleGroup = document.getElementById('parcModeToggleGroup');
    const bottomToggleGroup = document.getElementById('parcModeSectionInParcWrap');
    const previewBadge = document.getElementById('parcelaCalcPreview');
    const bottomPreviewBadge = document.getElementById('parcCalcSummaryBottom');
    const valorLabel = document.getElementById('i_valor_label');

    if (!isParcelado) {
        if (toggleGroup) toggleGroup.style.display = 'none';
        if (bottomToggleGroup) bottomToggleGroup.style.display = 'none';
        if (previewBadge) previewBadge.style.display = 'none';
        if (bottomPreviewBadge) bottomPreviewBadge.style.display = 'none';
        return;
    }

    // Exibe os seletores de modo
    if (toggleGroup) toggleGroup.style.display = 'block';
    if (bottomToggleGroup) bottomToggleGroup.style.display = 'block';

    // Atualiza estados dos botões
    const isTotal = (parcelaInputMode === 'total');
    document.getElementById('chipModoParcela')?.classList.toggle('on', !isTotal);
    document.getElementById('chipModoTotal')?.classList.toggle('on', isTotal);
    document.getElementById('chipModoParcelaBottom')?.classList.toggle('on', !isTotal);
    document.getElementById('chipModoTotalBottom')?.classList.toggle('on', isTotal);

    // Atualiza o texto do label
    if (valorLabel) {
        valorLabel.textContent = isTotal ? 'Valor Total da Compra' : 'Valor da Parcela';
    }

    // Realiza cálculo dinâmico do valor
    const valRaw = document.getElementById('i_valor')?.value;
    const valNum = parseFloat(valRaw);

    if (!valRaw || isNaN(valNum) || valNum <= 0) {
        if (previewBadge) previewBadge.style.display = 'none';
        if (bottomPreviewBadge) bottomPreviewBadge.style.display = 'none';
        return;
    }

    let summaryHtml = '';
    if (isTotal) {
        const valParc = Math.round((valNum / numParcelas) * 100) / 100;
        const formattedTotal = valNum.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const formattedParc = valParc.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        summaryHtml = '💳 <span>Total <b>R$ ' + formattedTotal + '</b> ÷ ' + numParcelas + 'x = <b>R$ ' + formattedParc + '</b> por parcela</span>';
    } else {
        const totalCalc = Math.round((valNum * numParcelas) * 100) / 100;
        const formattedParc = valNum.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const formattedTotal = totalCalc.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        summaryHtml = '💳 <span><b>' + numParcelas + 'x</b> de <b>R$ ' + formattedParc + '</b> = Total: <b>R$ ' + formattedTotal + '</b></span>';
    }

    if (previewBadge) {
        previewBadge.innerHTML = summaryHtml;
        previewBadge.style.display = 'flex';
    }
    if (bottomPreviewBadge) {
        bottomPreviewBadge.innerHTML = summaryHtml;
        bottomPreviewBadge.style.display = 'flex';
    }
}

function updateFormCardLabels() {
    const isCard = document.getElementById('i_pagamento')?.value === 'Cartão de Crédito';
    const pSel = document.getElementById('i_parcela_select')?.value;
    const valorLabel = document.getElementById('i_valor_label');
    const faturaLabel = document.getElementById('i_fatura_destino_label');

    if (valorLabel) {
        if (isCard) {
            if (pSel === 'CUSTOM' || (pSel && pSel.includes('/'))) {
                valorLabel.innerText = '4. Valor da Parcela (R$) *';
            } else {
                valorLabel.innerText = '4. Valor da Compra (R$) *';
            }
        } else {
            valorLabel.innerText = '4. Valor (R$) *';
        }
    }

    if (faturaLabel) {
        if (pSel === 'CUSTOM' || (pSel && pSel.includes('/'))) {
            faturaLabel.innerText = 'Primeira Parcela na Fatura *';
        } else {
            faturaLabel.innerText = 'Fatura de Pagamento *';
        }
    }
}

function togglePaymentFields() {
    const pagamento = document.getElementById('i_pagamento').value;
    const isCard = pagamento === 'Cartão de Crédito';

    document.querySelectorAll('.card-only-field').forEach(el => {
        el.style.display = isCard ? 'block' : 'none';
    });
    updateFormCardLabels();
    updateParcelaCalculation();
}

function handleParcelaSelectChange(selectEl, customInputId) {
    const customInput = document.getElementById(customInputId);
    if (selectEl.value === 'CUSTOM') {
        customInput.style.display = 'block';
        customInput.focus();
    } else {
        customInput.style.display = 'none';
        customInput.value = '';
    }
    updateFormCardLabels();
    updateParcelaCalculation();
}

function getFrequencySortedOptions(arrayValues) {
    const counts = {};
    arrayValues.forEach(val => {
        if (val && val.trim() !== '') {
            counts[val] = (counts[val] || 0) + 1;
        }
    });
    return Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
}

function renderTopCategoryChips() {
    let categoriesList = [];
    if (globalCategorias.length > 0) {
        const activeCats = globalCategorias.filter(c => c.ativo && !isInvestmentCategory(c.nome)).map(c => c.nome);
        const freq = getFrequencySortedOptions(globalData.filter(d => d.type === 'DESPESA' && !isInvestmentCategory(d.category)).map(d => d.category));
        categoriesList = [...activeCats].sort((a, b) => {
            const idxA = freq.indexOf(a);
            const idxB = freq.indexOf(b);
            const scoreA = idxA === -1 ? 9999 : idxA;
            const scoreB = idxB === -1 ? 9999 : idxB;
            return scoreA - scoreB;
        }).slice(0, 6);
    } else {
        const despesas = globalData.filter(d => d.type === 'DESPESA' && !isInvestmentCategory(d.category));
        categoriesList = getFrequencySortedOptions(despesas.map(d => d.category)).slice(0, 6);
    }

    const desktopContainer = document.getElementById('topCategoriesChips');
    if (!desktopContainer) return;
    desktopContainer.innerHTML = '';

    if (categoriesList.length === 0) {
        desktopContainer.innerHTML = '<span style="font-size:0.8rem; color:var(--text-muted);">Nenhuma categoria cadastrada ainda.</span>';
        return;
    }

    categoriesList.forEach(cat => {
        const btn1 = document.createElement('button');
        btn1.type = 'button';
        btn1.className = 'chip-btn';
        btn1.innerText = cat;
        btn1.onclick = () => quickSelectCategory(cat);
        desktopContainer.appendChild(btn1);
    });
}

function quickSelectCategory(catName) {
    const iCat = document.getElementById('i_categoria');
    if (iCat) iCat.value = catName;
    onCategoryChange('i_categoria', 'i_subcategoria');
}

function onCategoryChange(catSelectId, subSelectId) {
    const selectedCat = document.getElementById(catSelectId)?.value;
    const subSelect = document.getElementById(subSelectId);
    if (!subSelect) return;

    if (!selectedCat || selectedCat === '' || selectedCat === '__NEW__') {
        subSelect.innerHTML = '<option value="">-- Selecione a Categoria Primeiro --</option>';
        return;
    }

    subSelect.innerHTML = '<option value="">-- Selecione --</option>';

    const catObj = globalCategorias.find(c => normalizeCatalogName(c.nome) === normalizeCatalogName(selectedCat));
    let subList = [];

    if (catObj) {
        subList = globalSubcategorias
            .filter(s => s.ativo && s.categoria_id === catObj.id)
            .map(s => s.nome);
    }

    if (subList.length === 0 && globalCategorias.length === 0) {
        // Fallback legado antes do usuário criar/importar catálogos
        subList = getFrequencySortedOptions(
            globalData
                .filter(d => normalizeCatalogName(d.category) === normalizeCatalogName(selectedCat))
                .map(d => d.subCat)
        );
    }

    subList.forEach(sub => {
        if (sub && sub.trim() !== '') {
            const opt = document.createElement('option');
            opt.value = sub;
            opt.textContent = sub;
            subSelect.appendChild(opt);
        }
    });

    const newOpt = document.createElement('option');
    newOpt.value = "__NEW__";
    newOpt.textContent = "➕ Adicionar Nova Subcategoria...";
    newOpt.style.fontWeight = "bold";
    subSelect.appendChild(newOpt);
}

/* GERADOR DINÂMICO DE OPÇÕES DE FATURA (100% DINÂMICO A PARTIR DA DATA DA COMPRA) */
function populateFaturaDropdown(selectElementId, selectedValue = null) {
    const selectEl = document.getElementById(selectElementId);
    if (!selectEl) return;

    const currVal = selectedValue || selectEl.value || 'ATUAL';
    selectEl.innerHTML = '';

    const dateInputId = selectElementId.startsWith('m_') ? 'm_data' : 'i_data';
    const dateVal = document.getElementById(dateInputId)?.value;
    const baseDate = dateVal ? new Date(dateVal + 'T12:00:00') : new Date();

    const baseYear = baseDate.getFullYear();
    const baseMonth = baseDate.getMonth();

    // 1. Opções relativas inteligentes (calculam o ano e mês exatos da compra e do mês seguinte)
    const nextDate = new Date(baseYear, baseMonth + 1, 1);
    const options = [
        { val: 'ATUAL', label: `Fatura de ${monthNamesBR[baseMonth]}/${baseYear} (Mês da Compra)` },
        { val: 'PROXIMA', label: `Fatura de ${monthNamesBR[nextDate.getMonth()]}/${nextDate.getFullYear()} (Mês Seguinte)` }
    ];

    // 2. Opções absolutas dinâmicas (do mês anterior até 12 meses após a data da compra)
    const addedKeys = new Set(['ATUAL', 'PROXIMA']);
    for (let i = -1; i <= 12; i++) {
        const targetDate = new Date(baseYear, baseMonth + i, 1);
        const y = targetDate.getFullYear();
        const m = targetDate.getMonth();
        const key = `${y}-${m}`;
        if (!addedKeys.has(key)) {
            addedKeys.add(key);
            options.push({ val: key, label: `Fatura de ${monthNamesBR[m]}/${y}` });
        }
    }

    // 3. Proteção para edições antigas: se o registro já tinha uma fatura fora da faixa, mantém a opção
    if (currVal && !addedKeys.has(currVal) && currVal.includes('-')) {
        const [oldY, oldM] = currVal.split('-').map(Number);
        if (!isNaN(oldY) && !isNaN(oldM) && monthNamesBR[oldM] !== undefined) {
            options.push({ val: currVal, label: `Fatura de ${monthNamesBR[oldM]}/${oldY}` });
            addedKeys.add(currVal);
        }
    }

    // 4. Preenchimento do seletor
    options.forEach(optData => {
        const opt = document.createElement('option');
        opt.value = optData.val;
        opt.textContent = optData.label;
        selectEl.appendChild(opt);
    });

    if (currVal && (addedKeys.has(currVal) || currVal === 'ATUAL' || currVal === 'PROXIMA')) {
        selectEl.value = currVal;
    } else {
        selectEl.value = 'ATUAL';
    }
}

function updateDynamicFaturaDropdown(selectedValue = null) {
    populateFaturaDropdown('i_fatura_destino', selectedValue);
}

function onTypeChange() {
    populateFormDropdowns();
}

function populateFormDropdowns() {
    let catOptions = [];
    if (globalCategorias.length > 0) {
        catOptions = globalCategorias
            .filter(c => c.ativo && !isInvestmentCategory(c.nome))
            .map(c => c.nome);
    } else {
        const selectedType = (document.getElementById('i_tipo')?.value || 'Despesa').toUpperCase();
        const typeFilteredData = globalData.filter(d => (d.type === selectedType || d.type === 'DESPESA' || d.type === 'RECEITA') && !isInvestmentCategory(d.category));
        catOptions = getFrequencySortedOptions(typeFilteredData.map(d => d.category));
    }

    let cardOptions = [];
    if (globalCartoes.length > 0) {
        cardOptions = globalCartoes.filter(c => c.ativo).map(c => c.nome);
    } else {
        cardOptions = getFrequencySortedOptions(globalData.map(d => d.cartao));
    }

    populateSelect('i_categoria', catOptions);
    populateSelect('i_cartao', cardOptions);

    // Sincroniza formulário de investimentos
    populateInvestFormDropdowns();
}

function populateInvestFormDropdowns() {
    let investCatOptions = [];
    if (globalCategorias.length > 0) {
        investCatOptions = globalCategorias
            .filter(c => c.ativo && isInvestmentCategory(c.nome))
            .map(c => c.nome);
    }

    if (investCatOptions.length === 0) {
        const histInvestCats = getFrequencySortedOptions(
            globalData.filter(d => d.type === 'INVESTIMENTO').map(d => d.category)
        );
        if (histInvestCats.length > 0) {
            investCatOptions = histInvestCats;
        } else {
            investCatOptions = ['Renda Fixa', 'Renda Variável', 'Ações', 'FIIs', 'Cripto', 'Reserva de Emergência'];
        }
    }

    populateSelect('inv_categoria', investCatOptions);
}

function populateSelect(elementId, valuesArray) {
    const select = document.getElementById(elementId);
    if (!select) return;
    const currentValue = select.value;
    const uniqueValues = [...new Set(valuesArray.filter(v => v && v.trim() !== ''))];

    select.innerHTML = '<option value="">-- Selecione --</option>';
    uniqueValues.forEach(val => {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = val;
        select.appendChild(opt);
    });

    const newOpt = document.createElement('option');
    newOpt.value = "__NEW__";
    newOpt.textContent = "➕ Adicionar Novo(a)...";
    newOpt.style.fontWeight = "bold";
    select.appendChild(newOpt);

    if (currentValue && (uniqueValues.includes(currentValue) || select.querySelector(`option[value="${currentValue}"]`))) {
        select.value = currentValue;
    }
}

function handleDynamicSelect(selectElement, label) {
    if (selectElement.value === '__NEW__') {
        let type = 'categoria';
        if (label === 'Subcategoria') type = 'subcategoria';
        else if (label === 'Cartão') type = 'cartao';
        else if (label === 'Tag') type = 'tag';

        let parentCatId = null;
        if (type === 'subcategoria') {
            const isInvest = selectElement.id.startsWith('inv_');
            const catSelectId = isInvest ? 'inv_categoria' : 'i_categoria';
            const selCatName = document.getElementById(catSelectId)?.value;
            const catObj = globalCategorias.find(c => normalizeCatalogName(c.nome) === normalizeCatalogName(selCatName));
            if (catObj) parentCatId = catObj.id;
        }

        openCatalogModal({
            type: type,
            isQuickNew: true,
            sourceSelectId: selectElement.id,
            parentCatId: parentCatId
        });
    }
}

/* MODAL REUTILIZÁVEL DE CATÁLOGOS */
function openCatalogModal({ type = 'categoria', itemId = null, isQuickNew = false, sourceSelectId = null, parentCatId = null } = {}) {
    const modal = document.getElementById('catalogModal');
    const form = document.getElementById('catalogModalForm');
    const titleEl = document.getElementById('catalogModalTitle');
    const errEl = document.getElementById('catalogModalError');

    if (!modal || !form) return;
    errEl.style.display = 'none';
    errEl.innerText = '';
    form.reset();

    document.getElementById('cat_modal_type').value = type;
    document.getElementById('cat_modal_id').value = itemId || '';
    document.getElementById('cat_modal_source_select').value = sourceSelectId || '';

    // Exibir/ocultar campos específicos
    document.getElementById('cat_modal_parent_group').style.display = type === 'subcategoria' ? 'block' : 'none';
    document.getElementById('cat_modal_card_fields').style.display = type === 'cartao' ? 'block' : 'none';
    document.getElementById('cat_modal_tag_fields').style.display = type === 'tag' ? 'block' : 'none';

    // Popula seletor de Categoria Pai para Subcategoria
    if (type === 'subcategoria') {
        const parentSelect = document.getElementById('cat_modal_parent_id');
        parentSelect.innerHTML = '<option value="">-- Selecione a Categoria Pai --</option>';
        globalCategorias.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.textContent = c.nome + (c.ativo ? '' : ' (Inativa)');
            parentSelect.appendChild(opt);
        });
        if (parentCatId) parentSelect.value = parentCatId;
    }

    const typeLabels = { categoria: 'Categoria', subcategoria: 'Subcategoria', cartao: 'Cartão de Crédito', tag: 'Tag' };
    const label = typeLabels[type] || 'Item';
    const histGroup = document.getElementById('cat_modal_history_group');
    const histCheck = document.getElementById('cat_modal_update_history');
    const histCount = document.getElementById('cat_modal_history_count');

    if (itemId) {
        titleEl.innerText = `Editar ${label}`;
        let item = null;
        let uses = 0;
        if (type === 'categoria') {
            item = globalCategorias.find(c => c.id === itemId);
            if (item) uses = globalData.filter(d => normalizeCatalogName(d.category) === normalizeCatalogName(item.nome)).length;
        }
        if (type === 'subcategoria') {
            item = globalSubcategorias.find(s => s.id === itemId);
            if (item) {
                const parentCat = globalCategorias.find(c => c.id === item.categoria_id);
                const normCat = parentCat ? normalizeCatalogName(parentCat.nome) : null;
                uses = globalData.filter(d => normalizeCatalogName(d.subCat) === normalizeCatalogName(item.nome) && (!normCat || normalizeCatalogName(d.category) === normCat)).length;
            }
        }
        if (type === 'cartao') {
            item = globalCartoes.find(c => c.id === itemId);
            if (item) uses = globalData.filter(d => normalizeCatalogName(d.cartao) === normalizeCatalogName(item.nome)).length;
        }
        if (type === 'tag') {
            item = globalTags.find(t => t.id === itemId);
            if (item) uses = globalData.filter(d => (d.tags || []).some(t => normalizeCatalogName(t) === normalizeCatalogName(item.nome))).length;
        }

        if (item) {
            document.getElementById('cat_modal_name').value = item.nome;
            if (type === 'subcategoria' && item.categoria_id) {
                document.getElementById('cat_modal_parent_id').value = item.categoria_id;
            }
            if (type === 'cartao') {
                document.getElementById('cat_modal_fechamento').value = item.dia_fechamento || '';
                document.getElementById('cat_modal_vencimento').value = item.dia_vencimento || '';
                document.getElementById('cat_modal_cor_cartao').value = item.cor || '#2563eb';
            }
            if (type === 'tag') {
                document.getElementById('cat_modal_cor_tag').value = item.cor || '#64748b';
            }
        }

        if (histGroup) {
            if (uses > 0) {
                histGroup.style.display = 'block';
                if (histCount) histCount.innerText = uses;
                if (histCheck) histCheck.checked = false;
            } else {
                histGroup.style.display = 'none';
                if (histCheck) histCheck.checked = false;
            }
        }
    } else {
        titleEl.innerText = type === 'cartao' ? 'Novo Cartão de Crédito' : `Nova ${label}`;
        if (histGroup) {
            histGroup.style.display = 'none';
            if (histCheck) histCheck.checked = false;
        }
    }

    modal.style.display = 'flex';
    setTimeout(() => document.getElementById('cat_modal_name')?.focus(), 50);
}

function closeCatalogModal() {
    const modal = document.getElementById('catalogModal');
    if (modal) modal.style.display = 'none';

    // Se aberto via __NEW__ de um seletor e cancelado, reseta o seletor
    const sourceSelectId = document.getElementById('cat_modal_source_select')?.value;
    if (sourceSelectId) {
        const sourceSelect = document.getElementById(sourceSelectId);
        if (sourceSelect && sourceSelect.value === '__NEW__') {
            sourceSelect.value = '';
        }
    }
}

function openRenamePreviewModal({ type, itemId, oldName, newName, payload, sourceSelectId }) {
    setPendingRenameData({ type, itemId, oldName, newName, payload, sourceSelectId });
    const modal = document.getElementById('renamePreviewModal');
    const content = document.getElementById('renamePreviewContent');
    const metaSection = document.getElementById('renameMetaConflictSection');
    const errEl = document.getElementById('renamePreviewError');

    if (!modal || !content) return;
    if (errEl) { errEl.style.display = 'none'; errEl.innerText = ''; }

    const normOld = normalizeCatalogName(oldName);
    let detailsHtml = '';
    let hasMeta = false;

    if (type === 'categoria') {
        const affectedTxs = globalData.filter(d => normalizeCatalogName(d.category) === normOld).length;
        hasMeta = (rawMetas || []).some(m => normalizeCatalogName(m.categoria) === normOld);
        detailsHtml = `
            <div class="preview-flow-banner">
                <span>${escapeHtml(oldName)}</span>
                <span>➔</span>
                <span style="color:var(--primary); font-weight:bold;">${escapeHtml(newName)}</span>
            </div>
            <div class="preview-stat-grid">
                <div class="preview-stat-card">
                    <div class="preview-stat-val">${affectedTxs}</div>
                    <div class="preview-stat-label">Lançamentos Afetados</div>
                </div>
            </div>
            <div style="background:var(--bg-color); padding:0.8rem; border-radius:var(--radius-md); border:1px solid var(--border); margin-bottom:0.8rem;">
                <div style="margin-bottom:0.4rem;"><b>Categoria:</b> ${escapeHtml(oldName)} ➔ <b style="color:var(--primary);">${escapeHtml(newName)}</b></div>
                <div style="color:var(--text-muted); font-size:0.85rem;"><b>Lançamentos Afetados:</b> ${affectedTxs} transação(ões) terão o campo <code>categoria</code> atualizado no histórico.</div>
            </div>
        `;
    } else if (type === 'subcategoria') {
        const parentCat = globalCategorias.find(c => c.id === payload.categoria_id);
        const normParent = parentCat ? normalizeCatalogName(parentCat.nome) : '';
        const affectedTxs = globalData.filter(d => normalizeCatalogName(d.subCat) === normOld && (!normParent || normalizeCatalogName(d.category) === normParent)).length;
        detailsHtml = `
            <div class="preview-flow-banner">
                <span>${escapeHtml(oldName)}</span>
                <span>➔</span>
                <span style="color:var(--primary); font-weight:bold;">${escapeHtml(newName)}</span>
            </div>
            <div class="preview-stat-grid">
                <div class="preview-stat-card">
                    <div class="preview-stat-val">${affectedTxs}</div>
                    <div class="preview-stat-label">Lançamentos Afetados</div>
                </div>
            </div>
            <div style="background:var(--bg-color); padding:0.8rem; border-radius:var(--radius-md); border:1px solid var(--border); margin-bottom:0.8rem;">
                <div style="margin-bottom:0.4rem;"><b>Categoria Pai:</b> ${escapeHtml(parentCat ? parentCat.nome : '')}</div>
                <div style="margin-bottom:0.4rem;"><b>Subcategoria:</b> ${escapeHtml(oldName)} ➔ <b style="color:var(--primary);">${escapeHtml(newName)}</b></div>
                <div style="color:var(--text-muted); font-size:0.85rem;"><b>Lançamentos Afetados:</b> ${affectedTxs} transação(ões) vinculadas a esta categoria pai terão a <code>subcategoria</code> atualizada.</div>
            </div>
        `;
    } else if (type === 'cartao') {
        const affectedTxs = globalData.filter(d => normalizeCatalogName(d.cartao) === normOld).length;
        detailsHtml = `
            <div class="preview-flow-banner">
                <span>${escapeHtml(oldName)}</span>
                <span>➔</span>
                <span style="color:var(--primary); font-weight:bold;">${escapeHtml(newName)}</span>
            </div>
            <div class="preview-stat-grid">
                <div class="preview-stat-card">
                    <div class="preview-stat-val">${affectedTxs}</div>
                    <div class="preview-stat-label">Lançamentos Afetados</div>
                </div>
            </div>
            <div style="background:var(--bg-color); padding:0.8rem; border-radius:var(--radius-md); border:1px solid var(--border); margin-bottom:0.8rem;">
                <div style="margin-bottom:0.4rem;"><b>Cartão:</b> ${escapeHtml(oldName)} ➔ <b style="color:var(--primary);">${escapeHtml(newName)}</b></div>
                <div style="color:var(--text-muted); font-size:0.85rem;"><b>Lançamentos Afetados:</b> ${affectedTxs} compra(s) terão o nome do cartão atualizado. Datas, parcelas, faturas e valores permanecem intactos.</div>
            </div>
        `;
    } else if (type === 'tag') {
        const affectedTxs = globalData.filter(d => (d.tags || []).some(t => normalizeCatalogName(t) === normOld)).length;
        detailsHtml = `
            <div class="preview-flow-banner">
                <span>[${escapeHtml(oldName)}]</span>
                <span>➔</span>
                <span style="color:var(--primary); font-weight:bold;">[${escapeHtml(newName)}]</span>
            </div>
            <div class="preview-stat-grid">
                <div class="preview-stat-card">
                    <div class="preview-stat-val">${affectedTxs}</div>
                    <div class="preview-stat-label">Lançamentos Afetados</div>
                </div>
            </div>
            <div style="background:var(--bg-color); padding:0.8rem; border-radius:var(--radius-md); border:1px solid var(--border); margin-bottom:0.8rem;">
                <div style="margin-bottom:0.4rem;"><b>Tag:</b> ${escapeHtml(oldName)} ➔ <b style="color:var(--primary);">${escapeHtml(newName)}</b></div>
                <div style="color:var(--text-muted); font-size:0.85rem;"><b>Lançamentos Afetados:</b> ${affectedTxs} transação(ões) com a tag <code>[${escapeHtml(oldName)}]</code> no prefixo terão o prefixo atualizado para <code>[${escapeHtml(newName)}]</code>.</div>
            </div>
        `;
    }

    content.innerHTML = detailsHtml;
    if (metaSection) metaSection.style.display = hasMeta ? 'block' : 'none';

    modal.style.display = 'flex';
}

function closeRenamePreviewModal() {
    const modal = document.getElementById('renamePreviewModal');
    if (modal) modal.style.display = 'none';
    clearPendingRenameData();
}

async function confirmRenameWithHistory() {
    const pendingRename = getPendingRenameData();
    if (!pendingRename) return;
    const { type, itemId, oldName, newName, payload, sourceSelectId } = pendingRename;
    const metaActionRadio = document.querySelector('input[name="rename_meta_action"]:checked');
    const metaAction = metaActionRadio ? metaActionRadio.value : 'KEEP_OLD';
    const btn = document.getElementById('btnConfirmRenameWithHistory');
    const errEl = document.getElementById('renamePreviewError');

    btn.disabled = true;
    btn.innerText = 'Atualizando...';

    try {
        await submitRenameWithHistory({ type, itemId, oldName, newName, payload, metaAction });
        closeRenamePreviewModal();
        closeCatalogModal();
        showToast('Histórico e catálogo atualizados com sucesso!', 'success');
        await manualSync();
    } catch (err) {
        console.error('Erro na renomeação histórica:', err);
        if (errEl) {
            errEl.innerText = 'Erro ao atualizar: ' + err.message;
            errEl.style.display = 'block';
        } else {
            showToast('Erro ao atualizar: ' + err.message, 'error');
        }
        await manualSync();
    } finally {
        btn.disabled = false;
        btn.innerText = 'Confirmar e Atualizar';
    }
}

async function submitRenameWithHistory({ type, itemId, oldName, newName, payload, metaAction }) {
    const tableMap = { categoria: 'app_categorias', subcategoria: 'app_subcategorias', cartao: 'app_cartoes', tag: 'app_tags' };
    const tableName = tableMap[type];

    // 1. Atualiza o catálogo
    const { error: catErr } = await catalogUpdateItem(tableName, itemId, payload);
    if (catErr) throw catErr;

    const normOld = normalizeCatalogName(oldName);

    // 2. Atualiza transações e metas conforme o tipo
    if (type === 'categoria') {
        const { error: txErr } = await transactionsUpdateCategory(currentUser.id, oldName, newName);
        if (txErr) throw txErr;

        if (metaAction === 'UPDATE' && typeof metasUpdateCategory === 'function') {
            const { error: metaErr } = await metasUpdateCategory(currentUser.id, oldName, newName);
            if (metaErr) throw metaErr;
        }
    } else if (type === 'subcategoria') {
        const parentCat = globalCategorias.find(c => c.id === payload.categoria_id);
        if (parentCat) {
            const { error: txErr } = await transactionsUpdateSubcategory(currentUser.id, parentCat.nome, oldName, newName);
            if (txErr) throw txErr;
        }
    } else if (type === 'cartao') {
        const { error: txErr } = await transactionsUpdateCard(currentUser.id, oldName, newName);
        if (txErr) throw txErr;
    } else if (type === 'tag') {
        const affectedTxs = globalData.filter(d => (d.tags || []).some(t => normalizeCatalogName(t) === normOld));
        for (const tx of affectedTxs) {
            const match = tx.desc.match(/^\s*\[(.*?)\]\s*(.*)$/);
            if (match) {
                const tagsList = match[1].split(',').map(t => t.trim()).filter(Boolean);
                const replacedTags = tagsList.map(t => normalizeCatalogName(t) === normOld ? newName : t);
                const newDesc = `[${replacedTags.join(', ')}] ${match[2]}`;
                const { error: txErr } = await transactionsUpdateDescription(tx.id, newDesc);
                if (txErr) throw txErr;
            }
        }
    }
}

async function saveCatalogModalItem(e) {
    if (e) e.preventDefault();
    const type = document.getElementById('cat_modal_type').value;
    const itemId = document.getElementById('cat_modal_id').value;
    const sourceSelectId = document.getElementById('cat_modal_source_select').value;
    const rawName = document.getElementById('cat_modal_name').value;
    const cleanName = (rawName || '').trim();
    const normName = normalizeCatalogName(cleanName);
    const errEl = document.getElementById('catalogModalError');
    const btn = document.getElementById('btnSaveCatalogModal');

    if (!cleanName) {
        errEl.innerText = 'Por favor, informe o nome do item.';
        errEl.style.display = 'block';
        return;
    }

    let tableName = 'app_categorias';
    let payload = { user_id: currentUser.id, nome: cleanName };

    if (type === 'categoria') {
        tableName = 'app_categorias';
        const duplicate = globalCategorias.some(c => c.id !== itemId && normalizeCatalogName(c.nome) === normName);
        if (duplicate) {
            errEl.innerText = `Já existe uma categoria cadastrada com o nome "${cleanName}".`;
            errEl.style.display = 'block';
            return;
        }
    } else if (type === 'subcategoria') {
        tableName = 'app_subcategorias';
        const parentId = document.getElementById('cat_modal_parent_id').value;
        if (!parentId) {
            errEl.innerText = 'Por favor, selecione a categoria pai para esta subcategoria.';
            errEl.style.display = 'block';
            return;
        }
        payload.categoria_id = parentId;
        const duplicate = globalSubcategorias.some(s => s.id !== itemId && s.categoria_id === parentId && normalizeCatalogName(s.nome) === normName);
        if (duplicate) {
            errEl.innerText = `Já existe uma subcategoria com este nome para a categoria selecionada.`;
            errEl.style.display = 'block';
            return;
        }
    } else if (type === 'cartao') {
        tableName = 'app_cartoes';
        const duplicate = globalCartoes.some(c => c.id !== itemId && normalizeCatalogName(c.nome) === normName);
        if (duplicate) {
            errEl.innerText = `Já existe um cartão cadastrado com o nome "${cleanName}".`;
            errEl.style.display = 'block';
            return;
        }
        const fechamento = parseInt(document.getElementById('cat_modal_fechamento').value) || null;
        const vencimento = parseInt(document.getElementById('cat_modal_vencimento').value) || null;
        const cor = document.getElementById('cat_modal_cor_cartao').value || '#2563eb';
        payload.dia_fechamento = fechamento;
        payload.dia_vencimento = vencimento;
        payload.cor = cor;
    } else if (type === 'tag') {
        tableName = 'app_tags';
        const duplicate = globalTags.some(t => t.id !== itemId && normalizeCatalogName(t.nome) === normName);
        if (duplicate) {
            errEl.innerText = `Já existe uma tag cadastrada com o nome "${cleanName}".`;
            errEl.style.display = 'block';
            return;
        }
        const cor = document.getElementById('cat_modal_cor_tag').value || '#64748b';
        payload.cor = cor;
    }

    let originalItem = null;
    if (itemId) {
        if (type === 'categoria') originalItem = globalCategorias.find(c => c.id === itemId);
        else if (type === 'subcategoria') originalItem = globalSubcategorias.find(s => s.id === itemId);
        else if (type === 'cartao') originalItem = globalCartoes.find(c => c.id === itemId);
        else if (type === 'tag') originalItem = globalTags.find(t => t.id === itemId);
    }

    const shouldUpdateHistory = document.getElementById('cat_modal_update_history')?.checked;

    if (originalItem && cleanName !== originalItem.nome && shouldUpdateHistory) {
        openRenamePreviewModal({ type, itemId, oldName: originalItem.nome, newName: cleanName, payload, sourceSelectId });
        return;
    }

    btn.innerText = 'Salvando...';
    btn.disabled = true;

    try {
        let res;
        if (itemId) {
            res = await catalogUpdateItem(tableName, itemId, payload);
        } else {
            res = await catalogInsertItem(tableName, payload);
        }

        if (res.error) {
            errEl.innerText = 'Erro ao salvar no banco: ' + res.error.message;
            errEl.style.display = 'block';
            return;
        }

        await loadCatalogsData();
        closeCatalogModal();

        const typeMsgs = {
            categoria: itemId ? 'Categoria atualizada com sucesso!' : 'Categoria criada com sucesso!',
            subcategoria: itemId ? 'Subcategoria atualizada com sucesso!' : 'Subcategoria criada com sucesso!',
            cartao: itemId ? 'Cartão atualizado com sucesso!' : 'Cartão criado com sucesso!',
            tag: itemId ? 'Tag atualizada com sucesso!' : 'Tag criada com sucesso!'
        };
        showToast(typeMsgs[type] || 'Item salvo com sucesso!', 'success');

        // Se acionado a partir de um select de formulário, seleciona automaticamente o item
        if (sourceSelectId) {
            const isInvest = sourceSelectId.startsWith('inv_');
            const catSelectId = isInvest ? 'inv_categoria' : 'i_categoria';
            const subSelectId = isInvest ? 'inv_subcategoria' : 'i_subcategoria';
            const selectEl = document.getElementById(sourceSelectId);

            if (type === 'categoria') {
                if (isInvest) {
                    addCustomInvestmentCategoryName(normName);
                    populateInvestFormDropdowns();
                }
                if (selectEl) selectEl.value = cleanName;
                onCategoryChange(sourceSelectId, subSelectId);
            } else if (type === 'subcategoria') {
                // Garante que a categoria pai correspondente permaneça/fique selecionada
                const catObj = globalCategorias.find(c => c.id === payload.categoria_id);
                const catSelect = document.getElementById(catSelectId);
                if (catObj && catSelect && (!catSelect.value || catSelect.value === '')) {
                    catSelect.value = catObj.nome;
                }
                // Re-popula e filtra as subcategorias da categoria pai
                onCategoryChange(catSelectId, subSelectId);
                // Seleciona a nova subcategoria no select
                const subSelect = document.getElementById(subSelectId);
                if (subSelect) {
                    subSelect.value = cleanName;
                }
            } else if (type === 'cartao' || type === 'tag') {
                if (selectEl) selectEl.value = cleanName;
            }
        }
    } catch (err) {
        errEl.innerText = 'Exceção ao salvar: ' + err.message;
        errEl.style.display = 'block';
    } finally {
        btn.innerText = 'Salvar';
        btn.disabled = false;
    }
}

/* FUNÇÕES DO MODAL DE MESCLAGEM (MERGE 2.0 VIA RPCs) */
function openMergeModal(type, sourceId) {
    const modal = document.getElementById('mergeModal');
    const titleEl = document.getElementById('mergeModalTitle');
    const form = document.getElementById('mergeForm');
    const errEl = document.getElementById('mergeModalError');
    const btn = document.getElementById('btnConfirmMerge');

    if (!modal || !form) return;
    form.reset();
    if (errEl) { errEl.style.display = 'none'; errEl.innerText = ''; }
    btn.disabled = true;
    btn.innerText = 'Confirmar Mesclagem';

    document.getElementById('merge_type').value = type;

    const typeLabels = { categoria: 'Categoria', subcategoria: 'Subcategoria', cartao: 'Cartão de Crédito', tag: 'Tag' };
    titleEl.innerText = `🔀 Mesclar ${typeLabels[type] || 'Itens'}`;

    const sourceSelect = document.getElementById('merge_source_id');
    const targetSelect = document.getElementById('merge_target_id');

    let itemsList = [];
    if (type === 'categoria') itemsList = globalCategorias;
    else if (type === 'subcategoria') itemsList = globalSubcategorias;
    else if (type === 'cartao') itemsList = globalCartoes;
    else if (type === 'tag') itemsList = globalTags;

    sourceSelect.innerHTML = '<option value="">-- Selecione a Origem --</option>';
    targetSelect.innerHTML = '<option value="">-- Selecione o Destino --</option>';

    itemsList.forEach(item => {
        let label = item.nome;
        if (type === 'subcategoria') {
            const pCat = globalCategorias.find(c => c.id === item.categoria_id);
            label = `${item.nome} (${pCat ? pCat.nome : 'Sem Cat'})`;
        }
        const optSource = document.createElement('option');
        optSource.value = item.id;
        optSource.textContent = label + (item.ativo ? '' : ' [Inativo]');
        sourceSelect.appendChild(optSource);

        const optTarget = document.createElement('option');
        optTarget.value = item.id;
        optTarget.textContent = label + (item.ativo ? '' : ' [Inativo]');
        targetSelect.appendChild(optTarget);
    });

    if (sourceId) {
        sourceSelect.value = sourceId;
    }

    modal.style.display = 'flex';
    renderMergePreview();
}

function closeMergeModal() {
    const modal = document.getElementById('mergeModal');
    if (modal) modal.style.display = 'none';
}

function renderMergePreview() {
    const type = document.getElementById('merge_type').value;
    const sourceId = document.getElementById('merge_source_id').value;
    const targetId = document.getElementById('merge_target_id').value;
    const container = document.getElementById('mergePreviewContainer');
    const details = document.getElementById('mergePreviewDetails');
    const metaSection = document.getElementById('mergeMetaConflictSection');
    const btn = document.getElementById('btnConfirmMerge');
    const errEl = document.getElementById('mergeModalError');

    if (errEl) { errEl.style.display = 'none'; errEl.innerText = ''; }

    if (!sourceId || !targetId || sourceId === targetId) {
        if (container) container.style.display = 'none';
        btn.disabled = true;
        return;
    }

    btn.disabled = false;
    if (metaSection) metaSection.style.display = 'none';

    if (type === 'categoria') {
        const src = globalCategorias.find(c => c.id === sourceId);
        const tgt = globalCategorias.find(c => c.id === targetId);
        if (!src || !tgt) return;

        const normSrc = normalizeCatalogName(src.nome);
        const normTgt = normalizeCatalogName(tgt.nome);
        const affectedTxs = globalData.filter(d => normalizeCatalogName(d.category) === normSrc).length;

        const srcSubs = globalSubcategorias.filter(s => s.categoria_id === src.id);
        const tgtSubs = globalSubcategorias.filter(s => s.categoria_id === tgt.id);

        let movedSubs = 0;
        let dupSubs = 0;
        srcSubs.forEach(s => {
            const hasDup = tgtSubs.some(ts => normalizeCatalogName(ts.nome) === normalizeCatalogName(s.nome));
            if (hasDup) dupSubs++;
            else movedSubs++;
        });

        const metaSrc = (rawMetas || []).find(m => normalizeCatalogName(m.categoria) === normSrc);
        const metaTgt = (rawMetas || []).find(m => normalizeCatalogName(m.categoria) === normTgt);

        const srcVal = metaSrc ? (parseFloat(metaSrc.valor_limite) || 0) : 0;
        const tgtVal = metaTgt ? (parseFloat(metaTgt.valor_limite) || 0) : 0;

        let metaHtml = '• <b>Metas:</b> Nenhuma meta vinculada.';
        if (metaSrc && metaTgt) {
            metaHtml = `• <b style="color:var(--danger);">⚠️ Conflito de Metas:</b> Origem possui R$ ${srcVal.toFixed(2)} e Destino possui R$ ${tgtVal.toFixed(2)}.`;
            if (metaSection) {
                metaSection.style.display = 'block';
                document.getElementById('metaTargetValText').innerText = `R$ ${tgtVal.toFixed(2)}`;
                document.getElementById('metaSourceValText').innerText = `R$ ${srcVal.toFixed(2)}`;
                document.getElementById('metaSumValText').innerText = `R$ ${(srcVal + tgtVal).toFixed(2)}`;
            }
        } else if (metaSrc) {
            metaHtml = `• <b>Metas:</b> A meta da origem (R$ ${srcVal.toFixed(2)}) será transferida para <b>${escapeHtml(tgt.nome)}</b>.`;
        } else if (metaTgt) {
            metaHtml = `• <b>Metas:</b> O limite existente do destino (R$ ${tgtVal.toFixed(2)}) será mantido.`;
        }

        details.innerHTML = `
            <div class="preview-flow-banner">
                <span>${escapeHtml(src.nome)}</span>
                <span>➔</span>
                <span style="color:var(--primary); font-weight:bold;">${escapeHtml(tgt.nome)}</span>
            </div>
            <div class="preview-stat-grid">
                <div class="preview-stat-card">
                    <div class="preview-stat-val">${affectedTxs}</div>
                    <div class="preview-stat-label">Transações Afetadas</div>
                </div>
                <div class="preview-stat-card">
                    <div class="preview-stat-val">${movedSubs + dupSubs}</div>
                    <div class="preview-stat-label">Subcategorias</div>
                </div>
            </div>
            <div style="background:var(--bg-color); padding:0.8rem; border-radius:var(--radius-md); border:1px solid var(--border);">
                <div style="margin-bottom:0.4rem;"><b>Origem:</b> ${escapeHtml(src.nome)} ➔ <b>Destino:</b> <span style="color:var(--primary); font-weight:bold;">${escapeHtml(tgt.nome)}</span></div>
                <div style="margin-bottom:0.4rem;">• <b>Transações Afetadas:</b> ${affectedTxs} lançamento(s) terão a categoria alterada para "${escapeHtml(tgt.nome)}".</div>
                <div style="margin-bottom:0.4rem;">• <b>Subcategorias:</b> ${movedSubs} subcategoria(s) serão movidas; ${dupSubs} subcategoria(s) duplicadas serão consolidadas.</div>
                <div>${metaHtml}</div>
                <div style="margin-top:0.6rem; font-size:0.75rem; color:var(--text-muted); border-top:1px dashed var(--border); padding-top:0.4rem;">* O item "${escapeHtml(src.nome)}" será desativado após a mesclagem.</div>
            </div>
        `;
    } else if (type === 'subcategoria') {
        const src = globalSubcategorias.find(s => s.id === sourceId);
        const tgt = globalSubcategorias.find(s => s.id === targetId);
        if (!src || !tgt) return;

        const srcParent = globalCategorias.find(c => c.id === src.categoria_id);
        const tgtParent = globalCategorias.find(c => c.id === tgt.categoria_id);
        const normSrcCat = srcParent ? normalizeCatalogName(srcParent.nome) : '';
        const normSrcSub = normalizeCatalogName(src.nome);
        const affectedTxs = globalData.filter(d => normalizeCatalogName(d.subCat) === normSrcSub && (!normSrcCat || normalizeCatalogName(d.category) === normSrcCat)).length;

        const isCatChange = src.categoria_id !== tgt.categoria_id;
        const catChangeWarning = isCatChange
            ? `<div style="color:var(--primary); margin-top:0.4rem;">• <b>Mudança de Categoria:</b> As transações também terão a categoria alterada de "${escapeHtml(srcParent ? srcParent.nome : '')}" para "${escapeHtml(tgtParent ? tgtParent.nome : '')}".</div>`
            : '';

        details.innerHTML = `
            <div class="preview-flow-banner">
                <span>${escapeHtml(src.nome)}</span>
                <span>➔</span>
                <span style="color:var(--primary); font-weight:bold;">${escapeHtml(tgt.nome)}</span>
            </div>
            <div class="preview-stat-grid">
                <div class="preview-stat-card">
                    <div class="preview-stat-val">${affectedTxs}</div>
                    <div class="preview-stat-label">Transações Afetadas</div>
                </div>
            </div>
            <div style="background:var(--bg-color); padding:0.8rem; border-radius:var(--radius-md); border:1px solid var(--border);">
                <div style="margin-bottom:0.4rem;"><b>Origem:</b> ${escapeHtml(src.nome)} (${escapeHtml(srcParent ? srcParent.nome : '')}) ➔ <b>Destino:</b> <span style="color:var(--primary); font-weight:bold;">${escapeHtml(tgt.nome)} (${escapeHtml(tgtParent ? tgtParent.nome : '')})</span></div>
                <div style="margin-bottom:0.4rem;">• <b>Transações Afetadas:</b> ${affectedTxs} lançamento(s) terão a subcategoria alterada para "${escapeHtml(tgt.nome)}".</div>
                ${catChangeWarning}
                <div style="margin-top:0.6rem; font-size:0.75rem; color:var(--text-muted); border-top:1px dashed var(--border); padding-top:0.4rem;">* O item "${escapeHtml(src.nome)}" será desativado após a mesclagem.</div>
            </div>
        `;
    } else if (type === 'cartao') {
        const src = globalCartoes.find(c => c.id === sourceId);
        const tgt = globalCartoes.find(c => c.id === targetId);
        if (!src || !tgt) return;

        const normSrc = normalizeCatalogName(src.nome);
        const cardTxs = globalData.filter(d => normalizeCatalogName(d.cartao) === normSrc);
        const totalTxs = cardTxs.length;
        const parcelasCount = cardTxs.filter(d => d.parcela && d.parcela.includes('/')).length;
        const futureCount = cardTxs.filter(d => d.faturaDestino && d.faturaDestino !== 'ATUAL').length;

        details.innerHTML = `
            <div class="preview-flow-banner">
                <span>${escapeHtml(src.nome)}</span>
                <span>➔</span>
                <span style="color:var(--primary); font-weight:bold;">${escapeHtml(tgt.nome)}</span>
            </div>
            <div class="preview-stat-grid">
                <div class="preview-stat-card">
                    <div class="preview-stat-val">${totalTxs}</div>
                    <div class="preview-stat-label">Compras no Cartão</div>
                </div>
                <div class="preview-stat-card">
                    <div class="preview-stat-val">${parcelasCount}</div>
                    <div class="preview-stat-label">Parcelamentos</div>
                </div>
            </div>
            <div style="background:var(--bg-color); padding:0.8rem; border-radius:var(--radius-md); border:1px solid var(--border);">
                <div style="margin-bottom:0.4rem;"><b>Origem:</b> ${escapeHtml(src.nome)} ➔ <b>Destino:</b> <span style="color:var(--primary); font-weight:bold;">${escapeHtml(tgt.nome)}</span></div>
                <div style="margin-bottom:0.4rem;">• <b>Transações Afetadas:</b> ${totalTxs} compra(s) no cartão.</div>
                <div style="margin-bottom:0.4rem;">• <b>Parcelamentos:</b> ${parcelasCount} compra(s) parcelada(s).</div>
                <div style="margin-bottom:0.4rem;">• <b>Faturas Futuras:</b> ${futureCount} lançamento(s) em faturas futuras.</div>
                <div style="margin-top:0.6rem; font-size:0.75rem; color:var(--text-muted); border-top:1px dashed var(--border); padding-top:0.4rem;">* Competência de faturas, parcelas e grupo_parcela_id serão 100% preservados. O cartão "${escapeHtml(src.nome)}" será desativado.</div>
            </div>
        `;
    } else if (type === 'tag') {
        const src = globalTags.find(t => t.id === sourceId);
        const tgt = globalTags.find(t => t.id === targetId);
        if (!src || !tgt) return;

        const normSrc = normalizeCatalogName(src.nome);
        const normTgt = normalizeCatalogName(tgt.nome);
        const tagTxs = globalData.filter(d => (d.tags || []).some(t => normalizeCatalogName(t) === normSrc));
        const totalTxs = tagTxs.length;
        const dupCount = tagTxs.filter(d => (d.tags || []).some(t => normalizeCatalogName(t) === normTgt)).length;

        details.innerHTML = `
            <div class="preview-flow-banner">
                <span>[${escapeHtml(src.nome)}]</span>
                <span>➔</span>
                <span style="color:var(--primary); font-weight:bold;">[${escapeHtml(tgt.nome)}]</span>
            </div>
            <div class="preview-stat-grid">
                <div class="preview-stat-card">
                    <div class="preview-stat-val">${totalTxs}</div>
                    <div class="preview-stat-label">Lançamentos c/ Tag</div>
                </div>
                ${dupCount > 0 ? `
                <div class="preview-stat-card">
                    <div class="preview-stat-val" style="color:var(--warning);">${dupCount}</div>
                    <div class="preview-stat-label">Desduplicações</div>
                </div>` : ''}
            </div>
            <div style="background:var(--bg-color); padding:0.8rem; border-radius:var(--radius-md); border:1px solid var(--border);">
                <div style="margin-bottom:0.4rem;"><b>Origem:</b> [${escapeHtml(src.nome)}] ➔ <b>Destino:</b> <span style="color:var(--primary); font-weight:bold;">[${escapeHtml(tgt.nome)}]</span></div>
                <div style="margin-bottom:0.4rem;">• <b>Transações Afetadas:</b> ${totalTxs} lançamento(s) com a tag no prefixo.</div>
                ${dupCount > 0 ? `<div style="color:var(--primary); margin-bottom:0.4rem;">• <b>Desduplicação:</b> ${dupCount} lançamento(s) já contêm a tag destino e serão desduplicados no prefixo.</div>` : ''}
                <div style="margin-top:0.6rem; font-size:0.75rem; color:var(--text-muted); border-top:1px dashed var(--border); padding-top:0.4rem;">* Colchetes no corpo da descrição são preservados. A tag "${escapeHtml(src.nome)}" será desativada.</div>
            </div>
        `;
    }

    container.style.display = 'block';
}

async function submitMerge(e) {
    if (e) e.preventDefault();
    const type = document.getElementById('merge_type').value;
    const sourceId = document.getElementById('merge_source_id').value;
    const targetId = document.getElementById('merge_target_id').value;
    const btn = document.getElementById('btnConfirmMerge');
    const errEl = document.getElementById('mergeModalError');

    if (!sourceId || !targetId || sourceId === targetId) return;

    btn.disabled = true;
    btn.innerText = 'Processando...';
    if (errEl) { errEl.style.display = 'none'; errEl.innerText = ''; }

    try {
        let rpcName = 'merge_categories';
        let rpcParams = { p_source_id: sourceId, p_target_id: targetId };

        if (type === 'categoria') {
            rpcName = 'merge_categories';
            const metaActionRadio = document.querySelector('input[name="merge_meta_action"]:checked');
            rpcParams.p_meta_action = metaActionRadio ? metaActionRadio.value : 'KEEP_TARGET';
        } else if (type === 'subcategoria') {
            rpcName = 'merge_subcategories';
        } else if (type === 'cartao') {
            rpcName = 'merge_cards';
        } else if (type === 'tag') {
            rpcName = 'merge_tags';
        }

        const { data, error } = await catalogCallRpc(rpcName, rpcParams);

        if (error) {
            if (errEl) {
                errEl.innerText = 'Erro ao executar mesclagem: ' + error.message;
                errEl.style.display = 'block';
            } else {
                showToast('Erro ao executar mesclagem: ' + error.message, 'error');
            }
            btn.disabled = false;
            btn.innerText = 'Confirmar Mesclagem';
            await manualSync();
            return;
        }

        // Sucesso: feedback amigável com números reais retornados pelo banco
        let msg = 'Mesclagem concluída com sucesso!';
        if (data && data.updated_transactions !== undefined) msg += ` (${data.updated_transactions} lançamentos atualizados)`;

        showToast(msg, 'success');
        closeMergeModal();
        await manualSync();
    } catch (err) {
        console.error('Exceção no merge:', err);
        if (errEl) {
            errEl.innerText = 'Exceção ao mesclar: ' + err.message;
            errEl.style.display = 'block';
        } else {
            showToast('Exceção ao mesclar: ' + err.message, 'error');
        }
        btn.disabled = false;
        btn.innerText = 'Confirmar Mesclagem';
        await manualSync();
    }
}

async function toggleCatalogItemActive(type, id, currentActive) {
    const tableMap = { categoria: 'app_categorias', subcategoria: 'app_subcategorias', cartao: 'app_cartoes', tag: 'app_tags' };
    const tableName = tableMap[type];
    if (!tableName) return;

    const newActive = !currentActive;
    const { error } = await catalogUpdateItem(tableName, id, { ativo: newActive });

    if (error) {
        showToast('Erro ao alterar status: ' + error.message, 'error');
    } else {
        showToast(newActive ? 'Item reativado com sucesso!' : 'Item desativado com sucesso!', 'success');
        await loadCatalogsData();
    }
}

async function deleteCatalogItem(type, id) {
    const tableMap = { categoria: 'app_categorias', subcategoria: 'app_subcategorias', cartao: 'app_cartoes', tag: 'app_tags' };
    const tableName = tableMap[type];
    if (!tableName) return;

    let item = null;
    let uses = 0;

    if (type === 'categoria') {
        item = globalCategorias.find(c => c.id === id);
        if (item) uses = globalData.filter(d => normalizeCatalogName(d.category) === normalizeCatalogName(item.nome)).length;
    } else if (type === 'subcategoria') {
        item = globalSubcategorias.find(s => s.id === id);
        if (item) {
            const parentCat = globalCategorias.find(c => c.id === item.categoria_id);
            const normCat = parentCat ? normalizeCatalogName(parentCat.nome) : null;
            uses = globalData.filter(d => {
                const matchSub = normalizeCatalogName(d.subCat) === normalizeCatalogName(item.nome);
                if (normCat) return matchSub && normalizeCatalogName(d.category) === normCat;
                return matchSub;
            }).length;
        }
    } else if (type === 'cartao') {
        item = globalCartoes.find(c => c.id === id);
        if (item) uses = globalData.filter(d => normalizeCatalogName(d.cartao) === normalizeCatalogName(item.nome)).length;
    } else if (type === 'tag') {
        item = globalTags.find(t => t.id === id);
        if (item) uses = globalData.filter(d => (d.tags || []).some(t => normalizeCatalogName(t) === normalizeCatalogName(item.nome))).length;
    }

    if (!item) return;

    if (uses > 0) {
        const msg = `Este item possui ${uses} ${uses === 1 ? 'lançamento vinculado' : 'lançamentos vinculados'} no seu histórico financeiro.\n\nPara proteger seus relatórios e extratos, a exclusão física é bloqueada.\n\nDeseja DESATIVAR o item em vez de excluir? Desativar oculta o item para novos lançamentos mas preserva o histórico.`;
        if (confirm(msg)) {
            await toggleCatalogItemActive(type, id, true);
        }
        return;
    }

    if (confirm(`Deseja realmente excluir permanentemente "${item.nome}"? Esta ação não pode ser desfeita.`)) {
        const { error } = await catalogDeleteItem(tableName, id);
        if (error) {
            showToast('Erro ao excluir: ' + error.message, 'error');
        } else {
            showToast('Item excluído com sucesso!', 'success');
            await loadCatalogsData();
        }
    }
}

function togglePrivacy() {
    const isPrivacy = togglePrivacyMode();
    const btn = document.getElementById('privacyToggleBtn');
    if (btn) {
        btn.style.backgroundColor = isPrivacy ? '#dbeafe' : 'var(--card-bg)';
        btn.title = isPrivacy ? 'Modo Privacidade (Ativo - valores ocultos)' : 'Modo Privacidade (Ocultar/Exibir Valores)';
    }
    const menuPrivacyText = document.getElementById('menuPrivacyText');
    if (menuPrivacyText) {
        menuPrivacyText.textContent = isPrivacy ? 'Exibir valores' : 'Ocultar valores';
    }
    updateDashboard(document.getElementById('monthSelector').value);
}
