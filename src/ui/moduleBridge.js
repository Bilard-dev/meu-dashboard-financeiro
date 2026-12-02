// Ponte de Módulos ES6 -> Escopo Global de UI
import {
    normalizeCatalogName,
    normalizeText,
    extractTagsFromDesc,
    buildDescWithTags
} from '../core/textUtils.js';

import {
    escapeHtml,
    isStrongPassword
} from '../core/security.js';

import {
    MONTH_NAMES_BR,
    formatLocalDateInput
} from '../core/dateUtils.js';

import {
    formatCurrency,
    formatFaturaBadge
} from '../core/formatters.js';

import {
    calculateInvoiceSummary
} from '../domain/creditCard/invoiceCalculator.js';

import {
    getExpensesByCompetence
} from '../domain/competence/competenceEngine.js';

import {
    calculateFinancialForecast
} from '../domain/forecast/forecastEngine.js';

import {
    generateSmartInsights
} from '../domain/insights/insightsEngine.js';

import {
    calculatePeriodDivisors,
    calculateAverageValue,
    compareWithCurrentMonth,
    filterCurrentMonthRealized
} from '../domain/analytics/analyticsEngine.js';

import {
    getPrivacyMode,
    togglePrivacyMode,
    getRoutingSync,
    setRoutingSync,
    getPendingRenameData,
    setPendingRenameData,
    clearPendingRenameData,
    getFilteredExtratoData,
    setFilteredExtratoData,
    addCustomInvestmentCategoryName,
    hasCustomInvestmentCategoryName
} from '../store/state.js';

import {
    getSession,
    signIn,
    signUp,
    signOut,
    updatePassword,
    requestPasswordReset,
    onAuthStateChange
} from '../services/authService.js';

import {
    checkIsAdmin,
    checkHasAppAccess,
    getMyAccessStatus,
    completeLegacyProfile,
    listAdminUsers,
    setUserAccess,
    getActivityMetrics,
    getActivitySummary,
    requestUserPasswordReset,
    resetUserData,
    restoreUserData,
    getUserResetStatus,
    deleteUserAccount
} from '../services/adminService.js';

import {
    fetchCategoriasOrdered,
    fetchCategorias,
    fetchSubcategoriasOrdered,
    fetchCartoesOrdered,
    fetchTagsOrdered,
    insertCatalogItem,
    updateCatalogItem,
    deleteCatalogItem,
    callCatalogRpc
} from '../services/catalogsService.js';

import {
    fetchTransactions,
    insertTransactions,
    updateTransaction,
    deleteTransaction,
    deleteTransactionsByGroup,
    updateTransactionCategory,
    updateTransactionSubcategory,
    updateTransactionCard,
    updateTransactionDescription
} from '../services/transactionsService.js';

import {
    fetchCreditSettlements,
    insertCreditSettlement,
    cancelCreditSettlement,
    reactivateCreditSettlement,
    deleteCreditSettlement,
    deleteCreditSettlementByTransaction,
    deleteCreditSettlementsByTransactionId
} from '../services/creditSettlementService.js';

import {
    isInstallmentSettled,
    createSettlementMap,
    validateSettlementPayload,
    calculateEffectivePaymentOutflows,
    buildFinancialEvents
} from '../domain/creditSettlement/settlementEngine.js';

import {
    getPendingSubscriptionsForMonth,
    buildRetroactiveSubscriptionMonths,
    ymToHtmlMonth,
    htmlMonthToYm,
    formatYmLabel
} from '../domain/subscriptions/subscriptionEngine.js';

import {
    calculateExtratoFilterSummary,
    calculateExtratoSideInsights
} from '../domain/analytics/extratoSummary.js';

import {
    fetchSubscriptions,
    createSubscription,
    updateSubscription,
    deleteSubscription,
    confirmSubscriptionCharge,
    skipSubscriptionMonth,
    backfillSubscriptionMonths
} from '../services/subscriptionsService.js';

// Ponte de compatibilidade da Base 3.0 (mantém interoperabilidade com código legado e handlers inline)
window.escapeHtml = escapeHtml;
window.normalizeCatalogName = normalizeCatalogName;
window.normalizeText = normalizeText;
window.isStrongPassword = isStrongPassword;
window.extractTagsFromDesc = extractTagsFromDesc;
window.buildDescWithTags = buildDescWithTags;
window.monthNamesBR = MONTH_NAMES_BR;
window.MONTH_NAMES_BR = MONTH_NAMES_BR;
window.formatLocalDateInput = formatLocalDateInput;
window.formatFaturaBadge = formatFaturaBadge;
window.calculateInvoiceSummary = calculateInvoiceSummary;
window.calculateEffectivePaymentOutflows = calculateEffectivePaymentOutflows;
window.buildFinancialEvents = buildFinancialEvents;
window.getExpensesByCompetence = getExpensesByCompetence;
window.calculateFinancialForecast = calculateFinancialForecast;
window.generateSmartInsights = generateSmartInsights;
window.getPrivacyMode = getPrivacyMode;
window.togglePrivacyMode = togglePrivacyMode;
window.getRoutingSync = getRoutingSync;
window.setRoutingSync = setRoutingSync;
window.getPendingRenameData = getPendingRenameData;
window.setPendingRenameData = setPendingRenameData;
window.clearPendingRenameData = clearPendingRenameData;
window.getFilteredExtratoData = getFilteredExtratoData;
window.setFilteredExtratoData = setFilteredExtratoData;
window.addCustomInvestmentCategoryName = addCustomInvestmentCategoryName;
window.hasCustomInvestmentCategoryName = hasCustomInvestmentCategoryName;
window.fmt = (val) => formatCurrency(val, getPrivacyMode());
window.authGetSession = getSession;
window.authSignIn = signIn;
window.authSignUp = signUp;
window.authSignOut = signOut;
window.authUpdatePassword = updatePassword;
window.authRequestPasswordReset = requestPasswordReset;
window.authOnAuthStateChange = onAuthStateChange;
window.adminCheckIsAdmin = checkIsAdmin;
window.adminCheckHasAppAccess = checkHasAppAccess;
window.adminGetMyAccessStatus = getMyAccessStatus;
window.adminCompleteLegacyProfile = completeLegacyProfile;
window.adminListUsers = listAdminUsers;
window.adminSetUserAccess = setUserAccess;
window.adminGetActivityMetrics = getActivityMetrics;
window.adminGetActivitySummary = getActivitySummary;
window.adminRequestUserPasswordReset = requestUserPasswordReset;
window.adminResetUserData = resetUserData;
window.adminRestoreUserData = restoreUserData;
window.adminGetUserResetStatus = getUserResetStatus;
window.adminDeleteUserAccount = deleteUserAccount;
window.catalogFetchCategoriasOrdered = fetchCategoriasOrdered;
window.catalogFetchCategorias = fetchCategorias;
window.catalogFetchSubcategoriasOrdered = fetchSubcategoriasOrdered;
window.catalogFetchCartoesOrdered = fetchCartoesOrdered;
window.catalogFetchTagsOrdered = fetchTagsOrdered;
window.catalogInsertItem = insertCatalogItem;
window.catalogUpdateItem = updateCatalogItem;
window.catalogDeleteItem = deleteCatalogItem;
window.catalogCallRpc = callCatalogRpc;
window.transactionsFetch = fetchTransactions;
window.transactionsInsert = insertTransactions;
window.transactionsUpdate = updateTransaction;
window.transactionsDelete = deleteTransaction;
window.transactionsDeleteByGroup = deleteTransactionsByGroup;
window.transactionsUpdateCategory = updateTransactionCategory;
window.transactionsUpdateSubcategory = updateTransactionSubcategory;
window.transactionsUpdateCard = updateTransactionCard;
window.transactionsUpdateDescription = updateTransactionDescription;
window.fetchCreditSettlements = fetchCreditSettlements;
window.insertCreditSettlement = insertCreditSettlement;
window.cancelCreditSettlement = cancelCreditSettlement;
window.reactivateCreditSettlement = reactivateCreditSettlement;
window.deleteCreditSettlement = deleteCreditSettlement;
window.deleteCreditSettlementByTransaction = deleteCreditSettlementByTransaction;
window.deleteCreditSettlementsByTransactionId = deleteCreditSettlementsByTransactionId;
window.isInstallmentSettled = isInstallmentSettled;
window.createSettlementMap = createSettlementMap;
window.validateSettlementPayload = validateSettlementPayload;
window.creditSettlementAvailable = true;
window.getPendingSubscriptionsForMonth = getPendingSubscriptionsForMonth;
window.buildRetroactiveSubscriptionMonths = buildRetroactiveSubscriptionMonths;
window.ymToHtmlMonth = ymToHtmlMonth;
window.htmlMonthToYm = htmlMonthToYm;
window.formatYmLabel = formatYmLabel;
window.calculateExtratoFilterSummary = calculateExtratoFilterSummary;
window.calculateExtratoSideInsights = calculateExtratoSideInsights;
window.fetchSubscriptions = fetchSubscriptions;
window.createSubscription = createSubscription;
window.updateSubscription = updateSubscription;
window.deleteSubscription = deleteSubscription;
window.confirmSubscriptionCharge = confirmSubscriptionCharge;
window.skipSubscriptionMonth = skipSubscriptionMonth;
window.backfillSubscriptionMonths = backfillSubscriptionMonths;
window.subscriptionsAvailable = true;


// Fase 4.7-A — Médias Financeiras & Análise Comparativa
window.calculatePeriodDivisors = calculatePeriodDivisors;
window.calculateAverageValue = calculateAverageValue;
window.compareWithCurrentMonth = compareWithCurrentMonth;
window.filterCurrentMonthRealized = filterCurrentMonthRealized;
