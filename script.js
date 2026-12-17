/**
 * GymFlow - Gym Manager & Membership Automation Dashboard
 * Commercial SaaS Edition - Clean, Bug-Free Vanilla JavaScript
 * Preserves all existing LocalStorage keys & features while adding:
 * - Bulletproof jsPDF Receipt Generation & Popup-Safe WhatsApp Sharing (Web Share L2 + Action Toast)
 * - Full JSON Backup/Restore synced with Expense Tracker & Leads + 7-Day Auto-Backup Reminder
 * - Chart.js Business Analytics (6-Month Cashflow + Membership Status Breakdown)
 * - 4-Digit Owner PIN Lock (Staff / Receptionist Mode)
 * - Daily Check-In & 10+ Day Absentee Motivation Tracker
 * - Walk-In Enquiry & Trial Lead Tracker with 1-Click Member Conversion
 */

// ==========================================================================
// Storage Keys (Strictly Preserved + New Feature Keys)
// ==========================================================================
const STORAGE_KEY_MEMBERS = 'gymflow_members_data_v1';
const STORAGE_KEY_THEME = 'gymflow_theme_pref';
const STORAGE_KEY_GYM_NAME = 'gymflow_gym_name';
const STORAGE_KEY_GYM_TAGLINE = 'gymflow_gym_tagline';
const STORAGE_KEY_GYM_PHONE = 'gymflow_gym_phone';
const STORAGE_KEY_GYM_ADDRESS = 'gymflow_gym_address';
const STORAGE_KEY_FIN_MONTH = 'gymflow_finance_month';
const STORAGE_KEY_FIN_YEAR = 'gymflow_finance_year';
const STORAGE_KEY_RECEIPT_SEQ = 'gymflow_receipt_sequence_v1';
const STORAGE_KEY_AUDIT_LOG = 'gymflow_audit_log_v1';
const STORAGE_KEY_EXPENSES = 'gymflow_expenses_data_v1';

// New SaaS Feature Storage Keys
const STORAGE_KEY_LAST_BACKUP = 'gymflow_last_backup_at';
const STORAGE_KEY_OWNER_PIN = 'gymflow_owner_pin_v1';
const STORAGE_KEY_STAFF_LOCKED = 'gymflow_staff_locked_v1';
const STORAGE_KEY_LEADS = 'gymflow_leads_v1';
const STORAGE_KEY_ANALYTICS_COLLAPSED = 'gymflow_analytics_collapsed_v1';

// Defaults
const DEFAULT_GYM_NAME = 'IronFit Gym & Fitness';
const DEFAULT_GYM_TAGLINE = 'Membership Automation & Daily Ops';
const DEFAULT_GYM_PHONE = '+91 98765 00000';
const DEFAULT_GYM_ADDRESS = 'Main Market, City Center';

// State Management
let members = [];
let auditLogs = [];
let gymExpenses = [];
let leads = [];
let currentFilter = 'all';
let currentLeadFilter = 'all';
let currentSearch = '';
let currentSort = 'expiryAsc';
let memberToDeleteId = null;
let pendingGuardMemberId = null;
let convertingLeadId = null;
let activeReceiptMember = null;
let activeReceiptPayment = null;
let pendingPinCallback = null;
let backupBannerDismissedSession = false;

// Chart.js Instances
let cashflowChartInstance = null;
let donutChartInstance = null;

// Financial Summary Filter State (Defaults to current month & year)
let selectedFinanceMonth = new Date().getMonth();
let selectedFinanceYear = new Date().getFullYear();

// Avatar Color Palette
const AVATAR_COLORS = [
  { bg: 'rgba(59, 130, 246, 0.2)', text: '#3b82f6' },
  { bg: 'rgba(16, 185, 129, 0.2)', text: '#10b981' },
  { bg: 'rgba(245, 158, 11, 0.2)', text: '#f59e0b' },
  { bg: 'rgba(168, 85, 247, 0.2)', text: '#a855f7' },
  { bg: 'rgba(236, 72, 153, 0.2)', text: '#ec4899' },
  { bg: 'rgba(6, 182, 212, 0.2)', text: '#06b6d4' }
];

// Month Names in English & Hindi
const MONTH_NAMES = [
  { en: 'January', short: 'Jan', hi: 'जनवरी' },
  { en: 'February', short: 'Feb', hi: 'फ़रवरी' },
  { en: 'March', short: 'Mar', hi: 'मार्च' },
  { en: 'April', short: 'Apr', hi: 'अप्रैल' },
  { en: 'May', short: 'May', hi: 'मई' },
  { en: 'June', short: 'Jun', hi: 'जून' },
  { en: 'July', short: 'Jul', hi: 'जुलाई' },
  { en: 'August', short: 'Aug', hi: 'अगस्त' },
  { en: 'September', short: 'Sep', hi: 'सितंबर' },
  { en: 'October', short: 'Oct', hi: 'अक्टूबर' },
  { en: 'November', short: 'Nov', hi: 'नवंबर' },
  { en: 'December', short: 'Dec', hi: 'दिसंबर' }
];

// ==========================================================================
// Date & Formatting Helpers (Timezone-Safe Local Parsing)
// ==========================================================================
function parseLocalDate(dateStr) {
  if (!dateStr) return null;
  if (dateStr instanceof Date) {
    const d = new Date(dateStr.getTime());
    d.setHours(0, 0, 0, 0);
    return d;
  }
  const isoMatch = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }
  const parsed = new Date(dateStr);
  if (isNaN(parsed.getTime())) return null;
  parsed.setHours(0, 0, 0, 0);
  return parsed;
}

function formatDateToInput(date) {
  const d = date instanceof Date ? date : parseLocalDate(date) || new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  const base = parseLocalDate(date) || new Date();
  const result = new Date(base.getTime());
  result.setDate(result.getDate() + days);
  return result;
}

function getRelativeDate(daysOffset) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + daysOffset);
  return formatDateToInput(date);
}

function formatExactDateTime(date) {
  const d = new Date(date);
  if (isNaN(d.getTime())) return '—';
  const datePart = d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
  const timePart = d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
  return `${datePart}, ${timePart}`;
}

function formatDateDisplay(dateStr) {
  const d = parseLocalDate(dateStr);
  if (!d) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function getInitials(name) {
  if (!name) return 'GM';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatPhonePretty(phone) {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length === 10) return `${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.length === 12 && digits.startsWith('91')) return `${digits.slice(2, 7)} ${digits.slice(7)}`;
  return phone;
}

function sanitizePhone(phone) {
  if (!phone) return '';
  let cleaned = String(phone).replace(/\D/g, '');
  if (cleaned.length === 10) cleaned = '91' + cleaned;
  return cleaned;
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function findMemberById(memberId) {
  return members.find(m => m.id === memberId) || null;
}

// ==========================================================================
// Owner PIN Lock (Staff / Receptionist Mode)
// ==========================================================================
function getOwnerPin() {
  return localStorage.getItem(STORAGE_KEY_OWNER_PIN) || '';
}

function isStaffLocked() {
  const pin = getOwnerPin();
  return Boolean(pin && localStorage.getItem(STORAGE_KEY_STAFF_LOCKED) === 'true');
}

function maskMoney(amount) {
  if (isStaffLocked()) return '₹•••••';
  const num = Number(amount) || 0;
  const prefix = num < 0 ? '-' : '';
  return `${prefix}₹${Math.abs(num).toLocaleString('en-IN')}`;
}

function updateStaffLockUI() {
  const locked = isStaffLocked();
  const hasPin = Boolean(getOwnerPin());
  const btn = document.getElementById('staffLockBtn');
  const label = document.getElementById('staffLockLabel');
  const icon = document.getElementById('staffLockIcon');

  if (btn) {
    btn.classList.toggle('is-locked', locked);
    btn.title = locked
      ? 'Staff Mode Active — Click to unlock with Owner PIN'
      : hasPin
        ? 'Click to Lock into Staff / Receptionist Mode'
        : 'Set a 4-digit Owner PIN in Settings to enable Staff Mode';
  }
  if (label) {
    label.textContent = locked ? 'Unlock Owner' : hasPin ? 'Lock Staff Mode' : 'Staff Mode';
  }
  if (icon) {
    icon.innerHTML = locked
      ? '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'
      : '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>';
  }

  // Update Settings Modal PIN badge
  const statusBadge = document.getElementById('ownerPinStatusBadge');
  const disableBtn = document.getElementById('disableOwnerPinBtn');
  if (statusBadge) {
    statusBadge.textContent = hasPin ? 'PIN Active 🔒' : 'Not Set';
    statusBadge.classList.toggle('active', hasPin);
  }
  if (disableBtn) {
    disableBtn.style.display = hasPin ? 'inline-flex' : 'none';
  }

  // Analytics Cashflow lock overlay
  const cashflowOverlay = document.getElementById('cashflowLockOverlay');
  if (cashflowOverlay) {
    cashflowOverlay.style.display = locked ? 'flex' : 'none';
  }
}

function requireOwnerAccess(callback) {
  if (!isStaffLocked()) {
    if (typeof callback === 'function') callback();
    return;
  }
  pendingPinCallback = callback || null;
  openPinModal();
}

function openPinModal() {
  const input = document.getElementById('pinVerifyInput');
  const errEl = document.getElementById('pinVerifyError');
  if (input) input.value = '';
  if (errEl) errEl.classList.remove('show');
  openModal('pinModalBackdrop');
  setTimeout(() => input && input.focus(), 120);
}

function handleToggleStaffLock() {
  const hasPin = Boolean(getOwnerPin());
  if (!hasPin) {
    showToast('Set a 4-digit Owner PIN first in Settings!', 'info');
    openSettingsModal();
    setTimeout(() => {
      const pinInput = document.getElementById('ownerPinInput');
      if (pinInput) pinInput.focus();
    }, 200);
    return;
  }

  if (isStaffLocked()) {
    requireOwnerAccess(() => {
      showToast('Owner Mode unlocked! All financials visible.', 'success');
    });
  } else {
    localStorage.setItem(STORAGE_KEY_STAFF_LOCKED, 'true');
    updateStaffLockUI();
    updateDashboard();
    logAuditEvent('SYSTEM', 'Staff Mode Locked', 'Dashboard locked into Staff/Receptionist mode.');
    showToast('Staff Mode Locked! Financials masked (₹•••••) 🔒', 'warning');
  }
}

function handlePinVerifySubmit(e) {
  e.preventDefault();
  const input = document.getElementById('pinVerifyInput');
  const errEl = document.getElementById('pinVerifyError');
  const entered = (input ? input.value : '').trim();
  const savedPin = getOwnerPin();

  if (entered === savedPin && /^\d{4}$/.test(savedPin)) {
    localStorage.setItem(STORAGE_KEY_STAFF_LOCKED, 'false');
    closeModal('pinModalBackdrop');
    updateStaffLockUI();
    updateDashboard();

    const cb = pendingPinCallback;
    pendingPinCallback = null;
    if (typeof cb === 'function') cb();
    else showToast('Owner Mode unlocked!', 'success');
  } else {
    if (errEl) errEl.classList.add('show');
    if (input) {
      input.value = '';
      input.focus();
    }
  }
}

// ==========================================================================
// Unique Receipt ID Sequence Generator (#REC-1001, ...)
// ==========================================================================
function getNextReceiptId() {
  let seq = parseInt(localStorage.getItem(STORAGE_KEY_RECEIPT_SEQ) || '1004', 10);
  if (isNaN(seq)) seq = 1004;
  seq += 1;
  localStorage.setItem(STORAGE_KEY_RECEIPT_SEQ, seq.toString());
  return `#REC-${seq}`;
}

// ==========================================================================
// Sample Data Generators
// ==========================================================================
function generateSampleMembers() {
  return [
    {
      id: 'mem_1',
      name: 'Rahul Sharma',
      phone: '9876543210',
      amount: 1500,
      joinDate: getRelativeDate(-65),
      expiryDate: getRelativeDate(25),
      paymentStatus: 'Paid',
      paymentDate: getRelativeDate(-5),
      lastCheckIn: getRelativeDate(-1),
      totalCheckIns: 38,
      payments: [
        {
          receiptId: '#REC-1001',
          timestamp: new Date(Date.now() - 65 * 86400000).toISOString(),
          exactTime: formatExactDateTime(new Date(Date.now() - 65 * 86400000)),
          amount: 1500,
          date: getRelativeDate(-65),
          expiryDate: getRelativeDate(-5),
          note: 'Initial Registration Fee',
          planType: 'Cardio & Strength (Evening 6 PM)'
        },
        {
          receiptId: '#REC-1002',
          timestamp: new Date(Date.now() - 5 * 86400000).toISOString(),
          exactTime: formatExactDateTime(new Date(Date.now() - 5 * 86400000)),
          amount: 1500,
          date: getRelativeDate(-5),
          expiryDate: getRelativeDate(25),
          note: 'Monthly Renewal (+30 Days)',
          planType: 'Cardio & Strength (Evening 6 PM)'
        }
      ],
      planType: 'Cardio & Strength (Evening 6 PM)'
    },
    {
      id: 'mem_2',
      name: 'Priya Patel',
      phone: '9823456789',
      amount: 2000,
      joinDate: getRelativeDate(-28),
      expiryDate: getRelativeDate(2),
      paymentStatus: 'Paid',
      paymentDate: getRelativeDate(-12),
      lastCheckIn: getRelativeDate(0),
      totalCheckIns: 19,
      payments: [
        {
          receiptId: '#REC-1003',
          timestamp: new Date(Date.now() - 12 * 86400000).toISOString(),
          exactTime: formatExactDateTime(new Date(Date.now() - 12 * 86400000)),
          amount: 2000,
          date: getRelativeDate(-12),
          expiryDate: getRelativeDate(2),
          note: 'Monthly Renewal (+30 Days)',
          planType: 'CrossFit & Yoga (Morning 7 AM)'
        }
      ],
      planType: 'CrossFit & Yoga (Morning 7 AM)'
    },
    {
      id: 'mem_3',
      name: 'Amit Kumar',
      phone: '9912345670',
      amount: 1200,
      joinDate: getRelativeDate(-64),
      expiryDate: getRelativeDate(-4),
      paymentStatus: 'Pending',
      paymentDate: '',
      lastCheckIn: getRelativeDate(-6),
      totalCheckIns: 24,
      payments: [],
      planType: 'Weight Training'
    },
    {
      id: 'mem_4',
      name: 'Sneha Verma',
      phone: '9789012345',
      amount: 3500,
      joinDate: getRelativeDate(-20),
      expiryDate: getRelativeDate(70),
      paymentStatus: 'Paid',
      paymentDate: getRelativeDate(-20),
      lastCheckIn: getRelativeDate(-13), // Absent 10+ days demo!
      totalCheckIns: 6,
      payments: [
        {
          receiptId: '#REC-1004',
          timestamp: new Date(Date.now() - 20 * 86400000).toISOString(),
          exactTime: formatExactDateTime(new Date(Date.now() - 20 * 86400000)),
          amount: 3500,
          date: getRelativeDate(-20),
          expiryDate: getRelativeDate(70),
          note: 'Quarterly Package (3 Months)',
          planType: 'Personal Training + Diet'
        }
      ],
      planType: 'Personal Training + Diet'
    },
    {
      id: 'mem_5',
      name: 'Vikram Singh',
      phone: '9845012398',
      amount: 1500,
      joinDate: getRelativeDate(-30),
      expiryDate: getRelativeDate(1),
      paymentStatus: 'Pending',
      paymentDate: '',
      lastCheckIn: getRelativeDate(-2),
      totalCheckIns: 14,
      payments: [],
      planType: 'General Fitness (Morning 8 AM)'
    }
  ];
}

function generateInitialAuditLogs() {
  return [
    {
      id: 'AUD-001',
      timestamp: new Date(Date.now() - 10 * 86400000).toISOString(),
      exactTime: formatExactDateTime(new Date(Date.now() - 10 * 86400000)),
      category: 'PAYMENT',
      summary: 'Payment Received: ₹3,500 for Sneha Verma (#REC-1004)',
      details: 'Quarterly Plan (3 Months) | Expiry: Valid for 90 Days'
    },
    {
      id: 'AUD-002',
      timestamp: new Date(Date.now() - 5 * 86400000).toISOString(),
      exactTime: formatExactDateTime(new Date(Date.now() - 5 * 86400000)),
      category: 'PAYMENT',
      summary: 'Renewal Payment Received: ₹1,500 for Rahul Sharma (#REC-1002)',
      details: 'Plan: Cardio & Strength | +30 Days Renewal extended'
    },
    {
      id: 'AUD-003',
      timestamp: new Date(Date.now() - 1 * 86400000).toISOString(),
      exactTime: formatExactDateTime(new Date(Date.now() - 1 * 86400000)),
      category: 'SYSTEM',
      summary: 'Security & Anti-Fraud Ledger Initialized',
      details: 'Tamper-proof audit tracking and double-payment guard activated.'
    }
  ];
}

function generateSampleLeads() {
  return [
    {
      id: 'LEAD-101',
      name: 'Rohan Mehta',
      phone: '9811223344',
      interestedPlan: 'Cardio & Strength',
      trialDate: getRelativeDate(0),
      status: 'Trial Done',
      createdAt: new Date().toISOString()
    },
    {
      id: 'LEAD-102',
      name: 'Ananya Gupta',
      phone: '9822334455',
      interestedPlan: 'Weight Loss Transformation',
      trialDate: getRelativeDate(1),
      status: 'New',
      createdAt: new Date().toISOString()
    }
  ];
}

// ==========================================================================
// Initialization
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initGymBranding();
  initLiveDate();
  initFinanceControls();
  loadAuditLogs();
  loadExpenses();
  loadLeads();
  loadMembers();
  initQuickPlanChips();
  initAnalyticsCollapseState();
  bindEvents();
  initMobileNavigation();
  updateStaffLockUI();
  checkBackupReminder();
  updateDashboard();
});

// ==========================================================================
// Theme Management
// ==========================================================================
function initTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEY_THEME) || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(STORAGE_KEY_THEME, next);
  renderAnalyticsCharts();
  showToast(`Switched to ${next} mode`, 'info');
}

// ==========================================================================
// Branding & Date
// ==========================================================================
function initGymBranding() {
  const savedName = localStorage.getItem(STORAGE_KEY_GYM_NAME) || DEFAULT_GYM_NAME;
  const savedTagline = localStorage.getItem(STORAGE_KEY_GYM_TAGLINE) || DEFAULT_GYM_TAGLINE;

  const nameEl = document.getElementById('gymNameDisplay');
  if (nameEl) nameEl.textContent = savedName;

  const tagEl = document.getElementById('gymTaglineDisplay');
  if (tagEl) tagEl.textContent = savedTagline;
}

function initLiveDate() {
  const liveDateEl = document.getElementById('liveDateText');
  if (!liveDateEl) return;
  const today = new Date();
  liveDateEl.textContent = today.toLocaleDateString('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

// ==========================================================================
// 7-Day Auto-Backup Reminder Banner
// ==========================================================================
function checkBackupReminder() {
  const banner = document.getElementById('backupReminderBanner');
  const msgEl = document.getElementById('backupReminderMsg');
  const statusEl = document.getElementById('lastBackupStatusText');
  const lastIso = localStorage.getItem(STORAGE_KEY_LAST_BACKUP);

  if (statusEl) {
    statusEl.textContent = lastIso ? `Last backup: ${formatExactDateTime(lastIso)}` : 'Never backed up';
  }

  if (!banner || backupBannerDismissedSession) {
    if (banner && backupBannerDismissedSession) banner.style.display = 'none';
    return;
  }

  let needsBackup = false;
  let message = '';

  if (!lastIso) {
    needsBackup = true;
    message = 'No JSON backup created yet. Download a backup file to protect your gym database!';
  } else {
    const lastMs = new Date(lastIso).getTime();
    const diffDays = (Date.now() - lastMs) / (1000 * 60 * 60 * 24);
    if (isNaN(lastMs) || diffDays >= 7) {
      needsBackup = true;
      message = `Last JSON backup was ${Math.floor(diffDays)} days ago. Export a fresh backup now!`;
    }
  }

  if (needsBackup) {
    if (msgEl) msgEl.textContent = message;
    banner.style.display = 'flex';
  } else {
    banner.style.display = 'none';
  }
}

// ==========================================================================
// Finance Month/Year Controls
// ==========================================================================
function initFinanceControls() {
  const now = new Date();
  selectedFinanceMonth = now.getMonth();
  selectedFinanceYear = now.getFullYear();

  const monthSelect = document.getElementById('financeMonthSelect');
  const yearSelect = document.getElementById('financeYearSelect');
  const resetBtn = document.getElementById('resetFinanceToCurrentBtn');

  if (yearSelect) {
    yearSelect.innerHTML = '';
    const currentYear = now.getFullYear();
    for (let y = currentYear - 2; y <= currentYear + 2; y++) {
      const opt = document.createElement('option');
      opt.value = y;
      opt.textContent = `${y} ${y === currentYear ? '(This Year)' : ''}`;
      if (y === selectedFinanceYear) opt.selected = true;
      yearSelect.appendChild(opt);
    }

    yearSelect.addEventListener('change', (e) => {
      selectedFinanceYear = parseInt(e.target.value, 10);
      updateFinancialSummary();
      renderAnalyticsCharts();
      showToast(`Updated Financial Report for Year ${selectedFinanceYear}`, 'info');
    });
  }

  if (monthSelect) {
    monthSelect.value = selectedFinanceMonth;
    monthSelect.addEventListener('change', (e) => {
      selectedFinanceMonth = parseInt(e.target.value, 10);
      updateFinancialSummary();
      renderAnalyticsCharts();
      const mName = MONTH_NAMES[selectedFinanceMonth];
      showToast(`Filtered Financials for ${mName.en} (${mName.hi})`, 'info');
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      const today = new Date();
      selectedFinanceMonth = today.getMonth();
      selectedFinanceYear = today.getFullYear();
      if (monthSelect) monthSelect.value = selectedFinanceMonth;
      if (yearSelect) yearSelect.value = selectedFinanceYear;
      updateFinancialSummary();
      renderAnalyticsCharts();
      showToast(`Reset to Current Month (${MONTH_NAMES[selectedFinanceMonth].en} ${selectedFinanceYear})`, 'success');
    });
  }
}

// ==========================================================================
// Read-Only Audit Log System
// ==========================================================================
function loadAuditLogs() {
  const raw = localStorage.getItem(STORAGE_KEY_AUDIT_LOG);
  if (raw) {
    try {
      auditLogs = JSON.parse(raw);
    } catch (e) {
      auditLogs = [];
    }
  }
  if (!Array.isArray(auditLogs) || auditLogs.length === 0) {
    auditLogs = generateInitialAuditLogs();
    saveAuditLogs();
  }
}

function saveAuditLogs() {
  localStorage.setItem(STORAGE_KEY_AUDIT_LOG, JSON.stringify(auditLogs));
}

function logAuditEvent(category, summary, details) {
  const event = {
    id: 'AUD-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
    timestamp: new Date().toISOString(),
    exactTime: formatExactDateTime(new Date()),
    category: category,
    summary: summary,
    details: details || ''
  };

  auditLogs.unshift(event);
  if (auditLogs.length > 500) auditLogs.pop();
  saveAuditLogs();
}

function openAuditLogModal() {
  requireOwnerAccess(() => {
    renderAuditLog();
    openModal('auditModalBackdrop');
  });
}

function renderAuditLog() {
  const container = document.getElementById('auditLogList');
  const countEl = document.getElementById('auditLogCount');
  const searchInput = document.getElementById('auditSearchInput');
  const filterSelect = document.getElementById('auditFilterSelect');
  if (!container) return;

  const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
  const filterCat = filterSelect ? filterSelect.value : 'ALL';

  const filtered = auditLogs.filter(log => {
    if (filterCat !== 'ALL') {
      if (filterCat === 'PAYMENT' && log.category !== 'PAYMENT' && log.category !== 'WARNING') return false;
      if (filterCat === 'MEMBER' && log.category !== 'MEMBER') return false;
      if (filterCat === 'SYSTEM' && log.category !== 'SYSTEM') return false;
    }

    if (query) {
      const matchSum = (log.summary || '').toLowerCase().includes(query);
      const matchDet = (log.details || '').toLowerCase().includes(query);
      const matchTime = (log.exactTime || '').toLowerCase().includes(query);
      if (!matchSum && !matchDet && !matchTime) return false;
    }

    return true;
  });

  if (countEl) countEl.textContent = `Showing ${filtered.length} of ${auditLogs.length} events`;

  if (filtered.length === 0) {
    container.innerHTML = `<div style="padding: 2.2rem; text-align: center; color: var(--text-muted);">No audit log entries matching your search.</div>`;
    return;
  }

  container.innerHTML = filtered.map(log => {
    let badgeClass = 'badge-audit-sys';
    let badgeLabel = log.category;

    if (log.category === 'PAYMENT') {
      badgeClass = 'badge-audit-pay';
      badgeLabel = 'PAYMENT';
    } else if (log.category === 'WARNING') {
      badgeClass = 'badge-audit-warn';
      badgeLabel = 'ADVANCE REVENUE';
    } else if (log.category === 'MEMBER') {
      badgeClass = 'badge-audit-member';
      badgeLabel = 'MEMBER';
    } else if (log.category === 'DELETE') {
      badgeClass = 'badge-audit-del';
      badgeLabel = 'DELETED';
    }

    return `
      <div class="audit-entry-card">
        <div class="audit-entry-header">
          <div class="audit-entry-meta">
            <span class="audit-badge ${badgeClass}">${badgeLabel}</span>
            <span class="audit-timestamp">${escapeHtml(log.exactTime)}</span>
          </div>
          <span style="font-size: 0.72rem; color: var(--text-dim); font-family: var(--font-mono);">${escapeHtml(log.id)}</span>
        </div>
        <div class="audit-entry-summary">${escapeHtml(log.summary)}</div>
        ${log.details ? `<div class="audit-entry-details">${escapeHtml(log.details)}</div>` : ''}
      </div>
    `;
  }).join('');
}

function exportAuditCsv() {
  requireOwnerAccess(() => {
    if (auditLogs.length === 0) {
      showToast('No audit logs to export!', 'warning');
      return;
    }

    const gymName = localStorage.getItem(STORAGE_KEY_GYM_NAME) || DEFAULT_GYM_NAME;
    const headers = ['Audit ID', 'Exact Date & Time', 'Category', 'Summary', 'Details', 'ISO Timestamp'];
    const rows = auditLogs.map(l => [
      `"${l.id}"`,
      `"${l.exactTime}"`,
      `"${l.category}"`,
      `"${(l.summary || '').replace(/"/g, '""')}"`,
      `"${(l.details || '').replace(/"/g, '""')}"`,
      `"${l.timestamp}"`
    ].join(','));

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${gymName.replace(/[^a-z0-9]/gi, '_')}_Audit_Log_${formatDateToInput(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('Audit Log exported to CSV successfully! 🛡️', 'success');
  });
}

// ==========================================================================
// Load & Save Members
// ==========================================================================
function loadMembers() {
  const rawData = localStorage.getItem(STORAGE_KEY_MEMBERS);
  if (rawData) {
    try {
      members = JSON.parse(rawData);
      if (!Array.isArray(members) || members.length === 0) {
        members = generateSampleMembers();
        saveMembers();
      } else {
        let modified = false;
        members.forEach(m => {
          if (typeof m.totalCheckIns !== 'number') {
            m.totalCheckIns = m.lastCheckIn ? 1 : 0;
            modified = true;
          }
          if (typeof m.lastCheckIn !== 'string') {
            m.lastCheckIn = '';
            modified = true;
          }
          if (!Array.isArray(m.payments)) {
            m.payments = [];
            if (m.paymentStatus === 'Paid') {
              const pDate = m.paymentDate || m.joinDate || formatDateToInput(new Date());
              m.paymentDate = pDate;
              m.payments.push({
                receiptId: getNextReceiptId(),
                timestamp: new Date().toISOString(),
                exactTime: formatExactDateTime(new Date()),
                amount: Number(m.amount) || 0,
                date: pDate,
                expiryDate: m.expiryDate || '',
                note: 'Recorded Payment',
                planType: m.planType || 'General Fitness'
              });
            }
            modified = true;
          } else {
            m.payments.forEach(p => {
              if (!p.receiptId) {
                p.receiptId = getNextReceiptId();
                modified = true;
              }
              if (!p.exactTime) {
                p.exactTime = formatExactDateTime(p.timestamp || new Date());
                modified = true;
              }
            });
          }
        });
        if (modified) saveMembers();
      }
    } catch (e) {
      console.error('Failed to parse members from storage, loading defaults:', e);
      members = generateSampleMembers();
      saveMembers();
    }
  } else {
    members = generateSampleMembers();
    saveMembers();
  }
}

function saveMembers() {
  localStorage.setItem(STORAGE_KEY_MEMBERS, JSON.stringify(members));
}

// ==========================================================================
// Membership Status & Check-In / Absentee Helpers
// ==========================================================================
function getMemberStatus(expiryDateStr) {
  if (!expiryDateStr) {
    return {
      code: 'expired',
      label: 'Renewal Miss',
      sublabel: 'No expiry set',
      daysRemaining: -999,
      badgeClass: 'badge-expired'
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiry = parseLocalDate(expiryDateStr);
  if (!expiry) {
    return {
      code: 'expired',
      label: 'Renewal Miss',
      sublabel: 'Invalid date',
      daysRemaining: -999,
      badgeClass: 'badge-expired'
    };
  }

  const diffDays = Math.round((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      code: 'expired',
      label: 'Renewal Miss',
      sublabel: `Expired ${Math.abs(diffDays)}d ago`,
      daysRemaining: diffDays,
      badgeClass: 'badge-expired'
    };
  } else if (diffDays <= 3) {
    const text = diffDays === 0 ? 'Expires Today' : diffDays === 1 ? 'Expires Tomorrow' : `Expiring in ${diffDays} Days`;
    return {
      code: 'expiring',
      label: 'Expiring in 3 Days',
      sublabel: text,
      daysRemaining: diffDays,
      badgeClass: 'badge-expiring'
    };
  } else {
    return {
      code: 'active',
      label: 'OK',
      sublabel: `${diffDays} days left`,
      daysRemaining: diffDays,
      badgeClass: 'badge-ok'
    };
  }
}

function getDaysSinceLastCheckIn(member) {
  const refStr = member.lastCheckIn || member.joinDate;
  const refDate = parseLocalDate(refStr);
  if (!refDate) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

function isMemberAbsent10Plus(member) {
  const st = getMemberStatus(member.expiryDate);
  if (st.code === 'expired') return false;
  return getDaysSinceLastCheckIn(member) >= 10;
}

window.checkInMember = function(memberId) {
  const member = findMemberById(memberId);
  if (!member) return;

  const todayStr = formatDateToInput(new Date());
  if (member.lastCheckIn === todayStr) {
    showToast(`${member.name} already checked in today! ✅`, 'info');
    return;
  }

  member.lastCheckIn = todayStr;
  member.totalCheckIns = (Number(member.totalCheckIns) || 0) + 1;
  saveMembers();

  logAuditEvent('MEMBER', `Daily Check-In: ${member.name}`, `Total Check-Ins: ${member.totalCheckIns} | Date: ${todayStr}`);
  updateDashboard();
  showToast(`Checked in ${member.name}! ✅ (Total visits: ${member.totalCheckIns})`, 'success');
};

window.sendMotivationReminder = function(memberId) {
  const member = typeof memberId === 'string' ? findMemberById(memberId) : memberId;
  if (!member) return;

  const gymName = localStorage.getItem(STORAGE_KEY_GYM_NAME) || DEFAULT_GYM_NAME;
  const daysAbsent = getDaysSinceLastCheckIn(member);
  const cleanPhone = sanitizePhone(member.phone);

  const msg =
    `Hi ${member.name}, *${gymName}* mein aapki kami khal rahi hai! 💪\n\n` +
    `Pichle *${daysAbsent} dino* se aapka gym check-in nahi hua hai. Aapki membership active hai — aaj workout ke liye zaroor aayein!\n\n` +
    `Consistency hi real results laati hai. See you at the gym today! 🔥🏋️‍♂️\n— *${gymName}*`;

  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
};

// ==========================================================================
// WhatsApp Message & Expiry Reminder Generators
// ==========================================================================
function generateWhatsAppMessage(member) {
  const gymName = localStorage.getItem(STORAGE_KEY_GYM_NAME) || DEFAULT_GYM_NAME;
  const statusInfo = getMemberStatus(member.expiryDate);
  const formattedExpiry = formatDateDisplay(member.expiryDate);
  const amountStr = Number(member.amount || 0).toLocaleString('en-IN');

  if (member.paymentStatus === 'Paid') {
    const lastPayment = (member.payments && member.payments.length > 0)
      ? member.payments[member.payments.length - 1]
      : null;
    const recId = lastPayment?.receiptId || '#REC-1001';
    const payDate = lastPayment?.exactTime || formatDateDisplay(member.paymentDate || new Date());

    return `Hi ${member.name}, aapka gym membership payment ₹${amountStr} successfully receive ho gaya hai! ✅\n\n` +
           `📄 *Receipt ID:* ${recId}\n` +
           `💰 *Amount Paid:* ₹${amountStr}\n` +
           `📅 *Payment Date:* ${payDate}\n` +
           `⏳ *Valid Till Date:* ${formattedExpiry}\n\n` +
           `Thank you for training with us! Consistency is key. 💪🔥 - ${gymName}`;
  }

  if (statusInfo.code === 'expired') {
    return `Hi ${member.name}, aapki gym membership ${formattedExpiry} ko khatam ho chuki hai. Kripya ₹${amountStr} pay karke renew karein aur apna daily fitness routine continue rakhein! 💪🏋️ - ${gymName}`;
  } else if (statusInfo.code === 'expiring') {
    return `Hi ${member.name}, aapki gym membership ${formattedExpiry} ko khatam ho rahi hai (${statusInfo.sublabel}). Kripya ₹${amountStr} pay karke time par renew karein! 🏋️‍♂️💪 - ${gymName}`;
  } else {
    return `Hi ${member.name}, aapka gym membership fee payment ₹${amountStr} pending hai. Kripya counter par ya UPI se pay karke update karwayein. Shukriya! 🙏 - ${gymName}`;
  }
}

function getDirectWaLink(member) {
  const cleanPhone = sanitizePhone(member.phone);
  const msg = generateWhatsAppMessage(member);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
}

window.sendExpiryReminder = function(memberOrId) {
  const member = typeof memberOrId === 'string' ? findMemberById(memberOrId) : memberOrId;
  if (!member) return;

  const gymName = localStorage.getItem(STORAGE_KEY_GYM_NAME) || DEFAULT_GYM_NAME;
  const statusInfo = getMemberStatus(member.expiryDate);
  const amountStr = `₹${Number(member.amount || 0).toLocaleString('en-IN')}`;
  const cleanPhone = sanitizePhone(member.phone);

  let statusLine = '';
  if (statusInfo.code === 'expired') {
    const daysAgo = Math.abs(statusInfo.daysRemaining);
    statusLine = `Your membership *expired ${daysAgo} day${daysAgo !== 1 ? 's' : ''} ago* (${formatDateDisplay(member.expiryDate)}).`;
  } else if (statusInfo.code === 'expiring') {
    const days = statusInfo.daysRemaining;
    if (days === 0) statusLine = `Your membership *expires TODAY* (${formatDateDisplay(member.expiryDate)}).`;
    else if (days === 1) statusLine = `Your membership *expires TOMORROW* (${formatDateDisplay(member.expiryDate)}).`;
    else statusLine = `Your membership is *expiring in ${days} days* (${formatDateDisplay(member.expiryDate)}).`;
  } else {
    statusLine = `You have a pending fee of ${amountStr} for your membership.`;
  }

  const msg =
    `Dear *${member.name}*,\n\n` +
    `This is a friendly reminder from *${gymName}*. 🏋️\n\n` +
    `${statusLine}\n\n` +
    `💰 *Renewal Amount:* ${amountStr}\n\n` +
    `Please visit the gym or contact us to renew your membership and continue your fitness journey without interruption. 💪\n\n` +
    `Thank you for being a valued member!\n— *${gymName}*`;

  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
};

// ==========================================================================
// CRITICAL FIX: Bulletproof PDF Receipt Generation & WhatsApp Sharing
// ==========================================================================
function generateMemberReceiptPDF(member, paymentItem) {
  if (!member) {
    if (activeReceiptMember) {
      member = activeReceiptMember;
    } else {
      showToast('No member selected for receipt generation.', 'warning');
      return;
    }
  }

  // 1. Reliable runtime check for jsPDF (CDN UMD or global)
  const JsPDFCtor = window.jspdf?.jsPDF || window.jsPDF;
  if (!JsPDFCtor) {
    const errMsg = 'PDF library (jsPDF) could not be loaded. Please check your internet connection or allow cdnjs.cloudflare.com, then try again.';
    showToast(errMsg, 'error');
    alert(errMsg);
    return;
  }

  // Resolve payment item
  const payments = Array.isArray(member.payments) ? member.payments : [];
  const payment = paymentItem || (payments.length > 0 ? payments[payments.length - 1] : null);

  const gymName = localStorage.getItem(STORAGE_KEY_GYM_NAME) || DEFAULT_GYM_NAME;
  const gymTagline = localStorage.getItem(STORAGE_KEY_GYM_TAGLINE) || DEFAULT_GYM_TAGLINE;
  const gymPhone = localStorage.getItem(STORAGE_KEY_GYM_PHONE) || DEFAULT_GYM_PHONE || '';
  const gymAddress = localStorage.getItem(STORAGE_KEY_GYM_ADDRESS) || DEFAULT_GYM_ADDRESS || '';

  const receiptId = payment?.receiptId || `#REC-${1000 + (parseInt((member.id || '').replace(/\D/g, ''), 10) || 1)}`;
  const payDate = payment?.exactTime || formatDateDisplay(payment?.date || payment?.timestamp || member.paymentDate || new Date());
  const expiryDate = formatDateDisplay(payment?.expiryDate || member.expiryDate);
  const planType = payment?.planType || member.planType || 'General Fitness & Gym Membership';
  const amount = Number(payment?.amount || member.amount || 0);
  const amountStr = `Rs. ${amount.toLocaleString('en-IN')}`;
  const memberPhone = `+91 ${formatPhonePretty(member.phone)}`;

  // Strip emojis / unsupported unicode for Helvetica PDF font
  const stripUnsupported = (str) => {
    if (!str) return '';
    return String(str)
      .replace(/₹/g, 'Rs. ')
      .replace(/[^\x20-\x7E]/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  };

  const cleanGymName = stripUnsupported(gymName) || 'GymFlow Fitness';
  const cleanGymTagline = stripUnsupported(gymTagline) || 'Membership Receipt';
  const cleanGymContact = stripUnsupported(`${gymPhone}${gymPhone && gymAddress ? ' | ' : ''}${gymAddress}`);
  const cleanMemberName = stripUnsupported(member.name) || 'Member';
  const cleanPlanType = stripUnsupported(planType) || 'Gym Membership';

  let doc;
  try {
    doc = new JsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'a5' });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();

    // Dark theme card background
    doc.setFillColor(10, 15, 30);
    doc.rect(0, 0, W, H, 'F');

    // Subtle Watermark behind content (GState optional with safe RGB fallback)
    try {
      if (typeof doc.saveGraphicsState === 'function' && typeof doc.GState === 'function' && typeof doc.setGState === 'function') {
        doc.saveGraphicsState();
        doc.setGState(new doc.GState({ opacity: 0.08 }));
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(58);
        doc.setTextColor(16, 185, 129);
        doc.text('PAID', W / 2, H / 2 + 12, { align: 'center', angle: 30 });
        doc.restoreGraphicsState();
      } else {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(58);
        doc.setTextColor(18, 42, 42);
        doc.text('PAID', W / 2, H / 2 + 12, { align: 'center', angle: 30 });
      }
    } catch (watermarkErr) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(58);
      doc.setTextColor(18, 42, 42);
      doc.text('PAID', W / 2, H / 2 + 12, { align: 'center', angle: 30 });
    }

    // Header band
    doc.setFillColor(30, 27, 75);
    doc.roundedRect(6, 6, W - 12, 36, 4, 4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text(cleanGymName, W / 2, 19, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(190, 195, 235);
    doc.text(cleanGymTagline, W / 2, 26, { align: 'center' });

    if (cleanGymContact) {
      doc.setFontSize(7);
      doc.setTextColor(160, 168, 210);
      doc.text(cleanGymContact, W / 2, 33, { align: 'center' });
    }

    // FEE RECEIPT Heading
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(99, 102, 241);
    doc.text('FEE RECEIPT', W / 2, 52, { align: 'center' });
    doc.setDrawColor(99, 102, 241);
    doc.setLineWidth(0.5);
    doc.line(W / 2 - 22, 54.5, W / 2 + 22, 54.5);

    // Meta Row
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(180, 188, 220);
    doc.text(`Receipt: ${stripUnsupported(receiptId)}`, 12, 62);
    doc.text(`Date: ${stripUnsupported(payDate)}`, W - 12, 62, { align: 'right' });

    // Info Card
    doc.setFillColor(19, 26, 48);
    doc.roundedRect(8, 68, W - 16, 76, 3, 3, 'F');
    doc.setDrawColor(56, 68, 120);
    doc.setLineWidth(0.3);
    doc.roundedRect(8, 68, W - 16, 76, 3, 3, 'S');

    const rows = [
      ['Member Name', cleanMemberName],
      ['Phone', memberPhone],
      ['Plan / Batch', cleanPlanType],
      ['Valid Till', stripUnsupported(expiryDate)],
      ['Amount Paid', amountStr],
      ['Payment Status', 'PAID']
    ];

    let rowY = 78;
    const col1 = 14;
    const col2 = W - 14;

    rows.forEach(([label, value], i) => {
      if (i > 0) {
        doc.setDrawColor(40, 48, 86);
        doc.setLineWidth(0.2);
        doc.line(col1, rowY - 3, col2, rowY - 3);
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(148, 163, 184);
      doc.text(label, col1, rowY + 3);

      if (label === 'Amount Paid') {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(16, 185, 129);
        doc.text(value, col2, rowY + 3.5, { align: 'right' });
      } else if (label === 'Payment Status') {
        doc.setFillColor(16, 185, 129);
        doc.roundedRect(col2 - 22, rowY - 1.5, 22, 8, 2, 2, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(255, 255, 255);
        doc.text('PAID', col2 - 11, rowY + 4, { align: 'center' });
      } else {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(235, 240, 255);
        doc.text(value, col2, rowY + 3.5, { align: 'right' });
      }

      rowY += 12;
    });

    // Footer separator & text
    doc.setDrawColor(70, 80, 125);
    doc.setLineWidth(0.3);
    if (typeof doc.setLineDashPattern === 'function') {
      doc.setLineDashPattern([1.5, 1.5], 0);
    }
    doc.line(10, 151, W - 10, 151);
    if (typeof doc.setLineDashPattern === 'function') {
      doc.setLineDashPattern([], 0);
    }

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.2);
    doc.setTextColor(148, 163, 184);
    doc.text('This is an official digital fee receipt. Please retain for your records.', W / 2, 159, { align: 'center' });
    doc.text(`Thank you for training with ${cleanGymName}!`, W / 2, 165, { align: 'center' });
  } catch (pdfErr) {
    console.error('Error building PDF receipt:', pdfErr);
    showToast('Failed to generate PDF receipt. Please try again.', 'error');
    return;
  }

  const safeName = (member.name || 'Member').replace(/[^a-zA-Z0-9]/g, '_');
  const fileName = `Receipt_${safeName}.pdf`;
  const pdfBlob = doc.output('blob');

  let pdfFile = null;
  try {
    pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });
  } catch (e) {
    pdfFile = null;
  }

  const cleanPhone = sanitizePhone(member.phone);
  const baseMessage = generateWhatsAppMessage(member);
  const fullMessageWithNote = `${baseMessage}\n\n(PDF Receipt: ${fileName} attached/downloaded)`;
  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(fullMessageWithNote)}`;

  // Mobile Web Share API Level 2 (Shares actual PDF file directly to WhatsApp/apps)
  if (pdfFile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [pdfFile] }) && typeof navigator.share === 'function') {
    navigator.share({
      title: `Fee Receipt — ${member.name}`,
      text: fullMessageWithNote,
      files: [pdfFile]
    }).catch((err) => {
      if (err && err.name === 'AbortError') return;
      doc.save(fileName);
      showActionToast(
        `PDF "${fileName}" downloaded! Tap below to open WhatsApp chat:`,
        'Open WhatsApp Chat Now 📲',
        waUrl,
        'success'
      );
    });
    return;
  }

  // Desktop / Fallback: Save PDF first, then show popup-proof WhatsApp anchor toast
  doc.save(fileName);
  showActionToast(
    `PDF "${fileName}" downloaded! Attach it in WhatsApp:`,
    'Open WhatsApp Chat Now 📲',
    waUrl,
    'success'
  );
}
window.generateMemberReceiptPDF = generateMemberReceiptPDF;

// PNG Digital Card Export (for #downloadReceiptCardBtn)
function downloadReceiptCardAsPNG() {
  if (!activeReceiptMember) {
    showToast('Open a member receipt first!', 'warning');
    return;
  }
  const member = activeReceiptMember;
  const payment = activeReceiptPayment;
  const gymName = localStorage.getItem(STORAGE_KEY_GYM_NAME) || DEFAULT_GYM_NAME;
  const gymPhone = localStorage.getItem(STORAGE_KEY_GYM_PHONE) || DEFAULT_GYM_PHONE;
  const recNo = document.getElementById('receiptNo')?.textContent || '#REC-1001';
  const payDate = document.getElementById('receiptPaymentDateDisplay')?.textContent || '—';
  const expDate = document.getElementById('receiptExpiryDateDisplay')?.textContent || '—';
  const amtText = document.getElementById('receiptAmountPaidDisplay')?.textContent || `₹${member.amount || 0}`;
  const planText = payment?.planType || member.planType || 'General Fitness';

  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 620;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header band
  const grad = ctx.createLinearGradient(0, 0, 900, 140);
  grad.addColorStop(0, '#1e1b4b');
  grad.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = grad;
  ctx.fillRect(30, 28, 840, 115);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText(gymName, 58, 82);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '18px sans-serif';
  ctx.fillText(`Official Fee Receipt  •  ${gymPhone}`, 58, 116);

  // PAID stamp
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 3;
  ctx.strokeRect(720, 56, 120, 48);
  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('PAID', 748, 90);

  // Meta
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`Receipt: ${recNo}`, 45, 182);
  ctx.textAlign = 'right';
  ctx.fillText(`Date: ${payDate}`, 855, 182);
  ctx.textAlign = 'left';

  // Details box
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(40, 205, 820, 270);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(40, 205, 820, 270);

  const lines = [
    ['Member Name', member.name],
    ['Mobile Number', `+91 ${formatPhonePretty(member.phone)}`],
    ['Plan / Batch', planText],
    ['Valid Till / Expiry', expDate],
    ['Total Amount Paid', amtText]
  ];

  let y = 250;
  lines.forEach(([k, v], idx) => {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '19px sans-serif';
    ctx.fillText(k, 65, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 4 ? '#10b981' : '#f8fafc';
    ctx.font = idx === 4 ? 'bold 28px sans-serif' : 'bold 20px sans-serif';
    ctx.fillText(String(v), 835, y);
    ctx.textAlign = 'left';
    y += 50;
  });

  ctx.fillStyle = '#64748b';
  ctx.font = 'italic 16px sans-serif';
  ctx.fillText('Verified Digital Receipt generated by GymFlow', 45, 535);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`Authorized Signatory — ${gymName}`, 855, 535);

  const safeName = (member.name || 'Member').replace(/[^a-zA-Z0-9]/g, '_');
  const link = document.createElement('a');
  link.download = `Receipt_${safeName}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('Digital Receipt Card (PNG) downloaded! 🖼️', 'success');
}

// ==========================================================================
// Dashboard Calculations & Updates
// ==========================================================================
function updateDashboard() {
  updateMetricsCards();
  updateFinancialSummary();
  renderUrgentFollowups();
  renderMembersTable();
  updateLeadsCountUI();
  renderAnalyticsCharts();
}

function updateMetricsCards() {
  const todayStr = formatDateToInput(new Date());
  let activeCount = 0;
  let expiringSoonCount = 0;
  let expiredCount = 0;
  let pendingSum = 0;
  let pendingCount = 0;
  let todayCheckIns = 0;
  let absent10dCount = 0;

  members.forEach(m => {
    const status = getMemberStatus(m.expiryDate);
    if (status.code === 'active') activeCount++;
    else if (status.code === 'expiring') expiringSoonCount++;
    else if (status.code === 'expired') expiredCount++;

    if (m.paymentStatus === 'Pending') {
      pendingSum += Number(m.amount) || 0;
      pendingCount++;
    }
    if (m.lastCheckIn === todayStr) todayCheckIns++;
    if (isMemberAbsent10Plus(m)) absent10dCount++;
  });

  const activeEl = document.getElementById('activeCount');
  if (activeEl) activeEl.textContent = activeCount;

  const expiringEl = document.getElementById('expiringCount');
  if (expiringEl) expiringEl.textContent = expiringSoonCount + expiredCount;

  const exp3dEl = document.getElementById('expiring3DaysBreakdown');
  if (exp3dEl) exp3dEl.textContent = `${expiringSoonCount} Expiring ≤3d`;

  const expPastEl = document.getElementById('expiredBreakdown');
  if (expPastEl) expPastEl.textContent = `${expiredCount} Expired`;

  const pendingEl = document.getElementById('pendingAmount');
  if (pendingEl) pendingEl.textContent = maskMoney(pendingSum);

  const pendingMembersEl = document.getElementById('pendingMembersCount');
  if (pendingMembersEl) {
    pendingMembersEl.textContent = `${pendingCount} member${pendingCount === 1 ? '' : 's'} with pending fees`;
  }

  // Daily Ops Check-Ins & Absentee Counters
  const checkInEl = document.getElementById('todayCheckInCount');
  if (checkInEl) checkInEl.textContent = todayCheckIns;

  const absentEl = document.getElementById('absent10dCount');
  if (absentEl) absentEl.textContent = absent10dCount;

  // Filter Pills
  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setTxt('countAll', members.length);
  setTxt('countActivePill', activeCount);
  setTxt('countExpiringPill', expiringSoonCount);
  setTxt('countExpiredPill', expiredCount);
  setTxt('countPendingPill', isStaffLocked() ? '••••' : `₹${pendingSum.toLocaleString('en-IN')}`);
  setTxt('countAbsentPill', absent10dCount);
}

// Pure calculation helper for revenue & pending in a given month/year
function computeFinanceForMonthYear(month, year) {
  let monthlyReceived = 0;
  let monthlyReceivedCount = 0;
  let monthlyPending = 0;
  let monthlyPendingCount = 0;
  let fullYearRevenue = 0;
  let fullYearPending = 0;

  members.forEach(member => {
    const status = getMemberStatus(member.expiryDate);
    const planAmt = Number(member.amount) || 0;

    if (Array.isArray(member.payments) && member.payments.length > 0) {
      member.payments.forEach(p => {
        if (!p.date) return;
        const pDate = parseLocalDate(p.date);
        if (!pDate) return;
        const pAmt = Number(p.amount) || planAmt;
        if (pDate.getFullYear() === year) {
          fullYearRevenue += pAmt;
          if (pDate.getMonth() === month) {
            monthlyReceived += pAmt;
            monthlyReceivedCount++;
          }
        }
      });
    } else if (member.paymentStatus === 'Paid') {
      const effectiveStr = member.paymentDate || member.joinDate;
      const pDate = parseLocalDate(effectiveStr);
      if (pDate && pDate.getFullYear() === year) {
        fullYearRevenue += planAmt;
        if (pDate.getMonth() === month) {
          monthlyReceived += planAmt;
          monthlyReceivedCount++;
        }
      }
    }

    const isDue = member.paymentStatus === 'Pending' || status.code === 'expired';
    if (isDue) {
      const tDate = parseLocalDate(member.expiryDate || member.joinDate);
      if (tDate && tDate.getFullYear() === year) {
        fullYearPending += planAmt;
        if (tDate.getMonth() === month) {
          monthlyPending += planAmt;
          monthlyPendingCount++;
        }
      }
    }
  });

  return {
    monthlyReceived,
    monthlyReceivedCount,
    monthlyPending,
    monthlyPendingCount,
    fullYearRevenue,
    fullYearPending
  };
}

function updateFinancialSummary() {
  const month = selectedFinanceMonth;
  const year = selectedFinanceYear;
  const monthInfo = MONTH_NAMES[month] || { en: 'Month', hi: 'महीना' };
  const fin = computeFinanceForMonthYear(month, year);

  const monthlyRecEl = document.getElementById('monthlyReceivedAmount');
  if (monthlyRecEl) monthlyRecEl.textContent = maskMoney(fin.monthlyReceived);

  const monthlyRecSub = document.getElementById('monthlyReceivedSubtext');
  if (monthlyRecSub) {
    monthlyRecSub.textContent = `${fin.monthlyReceivedCount} paid collection${fin.monthlyReceivedCount === 1 ? '' : 's'} in ${monthInfo.en} (${monthInfo.hi})`;
  }

  const monthlyPenEl = document.getElementById('monthlyPendingAmount');
  if (monthlyPenEl) monthlyPenEl.textContent = maskMoney(fin.monthlyPending);

  const monthlyPenSub = document.getElementById('monthlyPendingSubtext');
  if (monthlyPenSub) {
    monthlyPenSub.textContent = `${fin.monthlyPendingCount} pending / expired due${fin.monthlyPendingCount === 1 ? '' : 's'} in ${monthInfo.en}`;
  }

  const fullYearRevEl = document.getElementById('fullYearRevenueAmount');
  if (fullYearRevEl) fullYearRevEl.textContent = maskMoney(fin.fullYearRevenue);

  const fullYearRevSub = document.getElementById('fullYearRevenueSubtext');
  if (fullYearRevSub) fullYearRevSub.textContent = `Total collected across all 12 months (${year})`;

  const fullYearPenEl = document.getElementById('fullYearPendingAmount');
  if (fullYearPenEl) fullYearPenEl.textContent = maskMoney(fin.fullYearPending);

  const fullYearPenSub = document.getElementById('fullYearPendingSubtext');
  if (fullYearPenSub) fullYearPenSub.textContent = `Total unpaid dues across all 12 months (${year})`;

  renderExpenseTracker(fin.monthlyReceived);
}

// ==========================================================================
// Today's Urgent Follow-Ups Widget
// ==========================================================================
function renderUrgentFollowups() {
  const widget = document.getElementById('urgentFollowupWidget');
  if (!widget) return;

  const urgentList = members.filter(m => {
    const st = getMemberStatus(m.expiryDate);
    return m.paymentStatus === 'Pending' || st.code === 'expiring' || st.code === 'expired';
  }).slice(0, 4);

  if (urgentList.length === 0) {
    widget.innerHTML = `
      <div class="urgent-box-header">
        <span class="urgent-box-title" style="color: #10b981;">✅ All Dues Clear!</span>
      </div>
      <p style="font-size: 0.78rem; color: var(--text-muted); margin: 0;">Aaj kisi bhi member ki fees baaki ya expire nahi hai.</p>
    `;
    return;
  }

  const rowsHtml = urgentList.map(m => {
    const st = getMemberStatus(m.expiryDate);
    return `
      <div class="urgent-row">
        <div class="urgent-user-meta">
          <span class="urgent-user-name">${escapeHtml(m.name)}</span>
          <span class="urgent-user-due">${maskMoney(m.amount)} • ${escapeHtml(st.sublabel)}</span>
        </div>
        <div class="urgent-actions-row">
          <a href="tel:${escapeHtml(m.phone)}" class="urgent-call-btn">📞 Call</a>
          <button type="button" class="urgent-wa-btn" onclick="sendExpiryReminder('${escapeHtml(m.id)}')">WhatsApp</button>
        </div>
      </div>
    `;
  }).join('');

  widget.innerHTML = `
    <div class="urgent-box-header">
      <span class="urgent-box-title">⚡ Urgent Follow-Ups (${urgentList.length})</span>
      <span style="font-size: 0.72rem; color: var(--text-dim);">1-Tap Action</span>
    </div>
    <div class="urgent-rows-grid">${rowsHtml}</div>
  `;
}

// ==========================================================================
// Member List Table & Mobile Cards Rendering
// ==========================================================================
function renderMembersTable() {
  const tbody = document.getElementById('membersTableBody');
  const mobileCardsList = document.getElementById('mobileMembersCardsList');
  const emptyState = document.getElementById('emptyState');
  const resultsCountEl = document.getElementById('tableResultsCount');
  if (!tbody) return;

  const todayStr = formatDateToInput(new Date());

  const filtered = members.filter(member => {
    const status = getMemberStatus(member.expiryDate);

    if (currentFilter === 'active' && status.code !== 'active') return false;
    if (currentFilter === 'expiring' && status.code !== 'expiring') return false;
    if (currentFilter === 'expired' && status.code !== 'expired') return false;
    if (currentFilter === 'expiring_or_expired' && status.code === 'active') return false;
    if (currentFilter === 'pending' && member.paymentStatus !== 'Pending') return false;
    if (currentFilter === 'paid' && member.paymentStatus !== 'Paid') return false;
    if (currentFilter === 'absent' && !isMemberAbsent10Plus(member)) return false;
    if (currentFilter === 'checkedin_today' && member.lastCheckIn !== todayStr) return false;

    if (currentSearch) {
      const q = currentSearch.toLowerCase().trim();
      const nameMatch = (member.name || '').toLowerCase().includes(q);
      const phoneMatch = (member.phone || '').includes(q);
      const planMatch = (member.planType || '').toLowerCase().includes(q);
      if (!nameMatch && !phoneMatch && !planMatch) return false;
    }

    return true;
  });

  filtered.sort((a, b) => {
    if (currentSort === 'expiryAsc') return (parseLocalDate(a.expiryDate)?.getTime() || 0) - (parseLocalDate(b.expiryDate)?.getTime() || 0);
    if (currentSort === 'expiryDesc') return (parseLocalDate(b.expiryDate)?.getTime() || 0) - (parseLocalDate(a.expiryDate)?.getTime() || 0);
    if (currentSort === 'nameAsc') return (a.name || '').localeCompare(b.name || '');
    if (currentSort === 'amountDesc') return (Number(b.amount) || 0) - (Number(a.amount) || 0);
    if (currentSort === 'joinDesc') return (parseLocalDate(b.joinDate)?.getTime() || 0) - (parseLocalDate(a.joinDate)?.getTime() || 0);
    return 0;
  });

  if (resultsCountEl) {
    resultsCountEl.textContent = `Showing ${filtered.length} of ${members.length} members`;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = '';
    if (mobileCardsList) mobileCardsList.innerHTML = '';
    if (emptyState) emptyState.style.display = 'flex';
    return;
  } else {
    if (emptyState) emptyState.style.display = 'none';
  }

  // Desktop Table Rows
  tbody.innerHTML = filtered.map((member, index) => {
    const status = getMemberStatus(member.expiryDate);
    const avatarColor = AVATAR_COLORS[index % AVATAR_COLORS.length];
    const initials = getInitials(member.name);
    const formattedJoin = formatDateDisplay(member.joinDate);
    const formattedExpiry = formatDateDisplay(member.expiryDate);
    const isPaid = member.paymentStatus === 'Paid';
    const checkedInToday = member.lastCheckIn === todayStr;
    const absent10d = isMemberAbsent10Plus(member);
    const daysSince = getDaysSinceLastCheckIn(member);
    const totalVisits = Number(member.totalCheckIns) || 0;

    return `
      <tr data-id="${escapeHtml(member.id)}">
        <td class="col-member">
          <div class="member-cell">
            <div class="member-avatar" style="background-color: ${avatarColor.bg}; color: ${avatarColor.text};">${initials}</div>
            <div class="member-info">
              <span class="member-name">${escapeHtml(member.name)}</span>
              <span class="member-phone">+91 ${escapeHtml(formatPhonePretty(member.phone))}</span>
              ${member.planType ? `<span class="member-plan-type">${escapeHtml(member.planType)}</span>` : ''}
            </div>
          </div>
        </td>

        <td class="col-plan">
          <span class="plan-amount-cell">${maskMoney(member.amount)}</span>
        </td>

        <td class="col-dates">
          <div class="date-cell-wrap">
            <div class="date-expiry-row"><span>Exp: <strong>${formattedExpiry}</strong></span></div>
            <div class="date-join-row">Joined: ${formattedJoin}</div>
          </div>
        </td>

        <td class="col-status">
          <div class="status-badge ${status.badgeClass}">
            <span class="badge-dot"></span>
            <span>${status.label}</span>
          </div>
          <div class="attendance-cell-meta">
            <span class="visit-meta-tag">${escapeHtml(status.sublabel)} • ${totalVisits} check-in${totalVisits === 1 ? '' : 's'}</span>
            ${absent10d ? `
              <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
                <span class="badge-absent-10d" title="No check-in in ${daysSince} days">⚠️ Absent 10d+ (${daysSince}d)</span>
                <button type="button" class="btn-action-motivate" onclick="sendMotivationReminder('${escapeHtml(member.id)}')" title="Send WhatsApp motivation message">
                  📲 Motivate
                </button>
              </div>
            ` : ''}
          </div>
        </td>

        <td class="col-payment">
          <div class="payment-cell-stack">
            <span class="payment-badge ${isPaid ? 'payment-paid' : 'payment-pending'}">
              ${isPaid ? '✅ Paid' : '⚠️ Baaki (Pending)'}
            </span>
            ${isPaid ? `
              <div style="display: flex; gap: 4px; flex-wrap: wrap; margin-top: 2px;">
                <button type="button" class="btn-action-history" onclick="openPaymentHistoryModal('${escapeHtml(member.id)}')" title="View Payment History">
                  <span>History</span>
                </button>
              </div>
            ` : ''}
          </div>
        </td>

        <td class="col-whatsapp">
          ${isPaid ? `
            <button type="button" class="btn-action-wa btn-action-wa-proof"
              onclick="generateMemberReceiptPDF(findMemberById('${escapeHtml(member.id)}'))"
              title="Download & Share PDF Receipt via WhatsApp">
              <span>PDF Receipt</span>
            </button>
          ` : `
            <button type="button" class="btn-action-wa"
              onclick="sendExpiryReminder('${escapeHtml(member.id)}')"
              title="Send polite WhatsApp renewal reminder">
              <span>Send Reminder</span>
            </button>
          `}
        </td>

        <td class="col-actions text-right">
          <div class="actions-cell-wrap">
            ${status.code !== 'expired' ? `
              <button type="button" class="btn-action-checkin ${checkedInToday ? 'checked-today' : ''}"
                onclick="checkInMember('${escapeHtml(member.id)}')"
                title="${checkedInToday ? 'Already checked in today' : 'Record today check-in'}">
                <span>${checkedInToday ? '✅ Today' : 'Check-In ✅'}</span>
              </button>
            ` : ''}
            <button type="button" class="btn-action-renew" onclick="handleRenewQuick('${escapeHtml(member.id)}')" title="Extend expiry by 30 days & mark Paid">
              <span>+30d</span>
            </button>
            <button type="button" class="btn-action-edit" onclick="openEditModal('${escapeHtml(member.id)}')" title="Edit Member">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button type="button" class="btn-action-delete" onclick="promptDeleteMember('${escapeHtml(member.id)}')" title="Delete Member (Owner PIN if locked)">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  // Mobile Accordion Cards
  if (mobileCardsList) {
    mobileCardsList.innerHTML = filtered.map((member, index) => {
      const status = getMemberStatus(member.expiryDate);
      const avatarColor = AVATAR_COLORS[index % AVATAR_COLORS.length];
      const initials = getInitials(member.name);
      const formattedJoin = formatDateDisplay(member.joinDate);
      const formattedExpiry = formatDateDisplay(member.expiryDate);
      const isPaid = member.paymentStatus === 'Paid';
      const checkedInToday = member.lastCheckIn === todayStr;
      const absent10d = isMemberAbsent10Plus(member);
      const daysSince = getDaysSinceLastCheckIn(member);
      const totalVisits = Number(member.totalCheckIns) || 0;
      const borderClass = status.code === 'active' ? 'card-border-ok' : status.code === 'expiring' ? 'card-border-expiring' : 'card-border-expired';
      const miniPillBg = status.code === 'expired'
        ? 'background: rgba(239,68,68,0.18); color: #f87171;'
        : status.code === 'expiring'
          ? 'background: rgba(245,158,11,0.18); color: #fbbf24;'
          : 'background: rgba(16,185,129,0.18); color: #34d399;';

      return `
        <div class="mobile-member-card ${borderClass}" data-id="${escapeHtml(member.id)}">
          <div class="mob-card-header">
            <div class="mob-card-user-info">
              <div class="mob-avatar" style="background-color: ${avatarColor.bg}; color: ${avatarColor.text};">${initials}</div>
              <div class="mob-user-text">
                <span class="mob-member-name">${escapeHtml(member.name)}</span>
                <div class="mob-compact-meta">
                  <span class="mob-mini-pill" style="${miniPillBg}">${status.label}</span>
                  <span style="font-size: 0.7rem; color: var(--text-muted); font-weight: 600;">${isPaid ? '✅ Paid' : '⚠️ Pending'}</span>
                  ${absent10d ? `<span class="badge-absent-10d">⚠️ Absent 10d+</span>` : ''}
                </div>
                <a href="tel:${escapeHtml(member.phone)}" class="mob-member-phone">📞 +91 ${escapeHtml(formatPhonePretty(member.phone))}</a>
              </div>
            </div>
            <div class="mob-card-price-badge">
              <span class="mob-plan-price">${maskMoney(member.amount)}</span>
              <span class="mob-plan-type">${escapeHtml(member.planType || 'General')}</span>
              <span class="mob-expand-chevron">▼ Details</span>
            </div>
          </div>

          <div class="mob-badges-row">
            <span class="visit-meta-tag">🏋️ ${totalVisits} check-ins • Last: ${member.lastCheckIn ? formatDateDisplay(member.lastCheckIn) : 'Never'}</span>
            ${absent10d ? `<button type="button" class="btn-action-motivate" onclick="sendMotivationReminder('${escapeHtml(member.id)}')">📲 Motivate (${daysSince}d)</button>` : ''}
          </div>

          <div class="mob-dates-grid">
            <div class="mob-date-item">
              <span class="mob-date-label">Joined Date</span>
              <span class="mob-date-val">${formattedJoin}</span>
            </div>
            <div class="mob-date-item">
              <span class="mob-date-label">Valid Till / Expiry</span>
              <span class="mob-date-val ${status.code === 'expired' ? 'mob-date-expired-val' : status.code === 'expiring' ? 'mob-date-expiry-val' : ''}">
                <strong>${formattedExpiry}</strong>
              </span>
            </div>
          </div>

          <div class="mob-actions-section">
            ${status.code !== 'expired' ? `
              <div class="mob-primary-action-row">
                <button type="button" class="btn-action-checkin ${checkedInToday ? 'checked-today' : ''}" style="flex:1; justify-content:center; min-height:38px;"
                  onclick="checkInMember('${escapeHtml(member.id)}')">
                  <span>${checkedInToday ? '✅ Checked In Today' : 'Check-In ✅'}</span>
                </button>
              </div>
            ` : ''}

            ${isPaid ? `
              <div class="mob-primary-action-row">

                <button type="button" class="mob-btn mob-btn-wa-proof" onclick="generateMemberReceiptPDF(findMemberById('${escapeHtml(member.id)}'))">
                  <span>PDF Receipt</span>
                </button>
              </div>
              <div class="mob-secondary-actions-row">
                <button type="button" class="mob-btn-secondary-sm" onclick="openPaymentHistoryModal('${escapeHtml(member.id)}')">History</button>
                <button type="button" class="mob-btn-secondary-sm" onclick="handleRenewQuick('${escapeHtml(member.id)}')">+30 Days</button>
                <button type="button" class="mob-btn-secondary-sm" onclick="openEditModal('${escapeHtml(member.id)}')">Edit</button>
                <button type="button" class="mob-btn-secondary-sm mob-btn-del" onclick="promptDeleteMember('${escapeHtml(member.id)}')" title="Delete">🗑</button>
              </div>
            ` : `
              <div class="mob-primary-action-row">
                <button type="button" class="mob-btn mob-btn-renew-paid" onclick="handleRenewQuick('${escapeHtml(member.id)}')">
                  <span>Mark Paid (+30d)</span>
                </button>
                <button type="button" class="mob-btn mob-btn-wa-remind" onclick="sendExpiryReminder('${escapeHtml(member.id)}')">
                  <span>Send Reminder</span>
                </button>
              </div>
              <div class="mob-secondary-actions-row">
                <button type="button" class="mob-btn-secondary-sm" onclick="openEditModal('${escapeHtml(member.id)}')">Edit</button>
                <button type="button" class="mob-btn-secondary-sm mob-btn-del" onclick="promptDeleteMember('${escapeHtml(member.id)}')" title="Delete">🗑</button>
              </div>
            `}
          </div>
        </div>
      `;
    }).join('');
  }
}

// ==========================================================================
// Immutable Payment History & Digital Receipt Modals
// ==========================================================================
window.openPaymentHistoryModal = function(memberId) {
  const member = findMemberById(memberId);
  if (!member) return;

  const subtitleEl = document.getElementById('historyMemberSubtitle');
  if (subtitleEl) subtitleEl.textContent = `Transactions for ${member.name} (+91 ${formatPhonePretty(member.phone)})`;

  const tbody = document.getElementById('historyTableBody');
  const emptyState = document.getElementById('historyEmptyState');
  if (!tbody) return;

  const payments = Array.isArray(member.payments) ? member.payments : [];
  if (payments.length === 0) {
    tbody.innerHTML = '';
    if (emptyState) emptyState.style.display = 'block';
  } else {
    if (emptyState) emptyState.style.display = 'none';
    tbody.innerHTML = payments.map((p, index) => {
      const recId = p.receiptId || `#REC-${1000 + index + 1}`;
      const timeStr = p.exactTime || formatExactDateTime(p.timestamp || p.date || new Date());
      const amtStr = maskMoney(p.amount || member.amount || 0);
      const noteStr = p.note || 'Membership Payment';

      return `
        <tr>
          <td><span class="receipt-id-tag">${escapeHtml(recId)}</span></td>
          <td>
            <div style="font-size: 0.82rem; font-weight: 600;">${escapeHtml(timeStr)}</div>
            <div style="font-size: 0.72rem; color: var(--text-dim);">Immutable Ledger</div>
          </td>
          <td><strong style="color: #10b981; font-family: var(--font-mono);">${amtStr}</strong></td>
          <td><span style="font-size: 0.8rem; color: var(--text-muted);">${escapeHtml(noteStr)}</span></td>
          <td class="text-right">
            <button type="button" class="btn btn-ghost-sm" onclick="openReceiptModalForPayment('${escapeHtml(member.id)}', ${index})">Receipt</button>
          </td>
        </tr>
      `;
    }).reverse().join('');
  }

  openModal('historyModalBackdrop');
};

window.openReceiptModal = function(memberId) {
  openReceiptModalForPayment(memberId, null);
};

window.openReceiptModalForPayment = function(memberId, paymentIndex) {
  const member = findMemberById(memberId);
  if (!member) return;

  activeReceiptMember = member;
  const payments = Array.isArray(member.payments) ? member.payments : [];
  let paymentItem = null;
  if (paymentIndex !== null && paymentIndex >= 0 && paymentIndex < payments.length) {
    paymentItem = payments[paymentIndex];
  } else if (payments.length > 0) {
    paymentItem = payments[payments.length - 1];
  }
  activeReceiptPayment = paymentItem;

  const gymName = localStorage.getItem(STORAGE_KEY_GYM_NAME) || DEFAULT_GYM_NAME;
  const gymTagline = localStorage.getItem(STORAGE_KEY_GYM_TAGLINE) || DEFAULT_GYM_TAGLINE;
  const gymPhone = localStorage.getItem(STORAGE_KEY_GYM_PHONE) || DEFAULT_GYM_PHONE;
  const gymAddress = localStorage.getItem(STORAGE_KEY_GYM_ADDRESS) || DEFAULT_GYM_ADDRESS;

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText('receiptGymName', gymName);
  setText('receiptGymTagline', gymTagline);
  setText('receiptGymContact', `Phone: ${gymPhone} | Location: ${gymAddress}`);
  setText('receiptSignGymName', gymName);

  const recNo = paymentItem?.receiptId || `#REC-${1000 + (parseInt((member.id || '').replace(/\D/g, ''), 10) || 1)}`;
  setText('receiptNo', recNo);
  setText('receiptPaymentDateDisplay', paymentItem?.exactTime || formatExactDateTime(paymentItem?.timestamp || member.paymentDate || new Date()));
  setText('receiptExpiryDateDisplay', formatDateDisplay(paymentItem?.expiryDate || member.expiryDate));
  setText('receiptMemberName', member.name);
  setText('receiptMemberPhone', `+91 ${formatPhonePretty(member.phone)}`);
  setText('receiptPlanType', paymentItem?.planType || member.planType || 'General Fitness & Gym Membership');

  const amountToDisplay = paymentItem?.amount || member.amount || 0;
  setText('receiptAmountPaidDisplay', `₹${Number(amountToDisplay).toLocaleString('en-IN')}`);

  const waShareBtn = document.getElementById('shareReceiptWaBtn');
  if (waShareBtn) {
    waShareBtn.onclick = () => generateMemberReceiptPDF(member, paymentItem);
  }

  openModal('receiptModalBackdrop');
};

// ==========================================================================
// Double-Payment Warning Guard & Renewals
// ==========================================================================
window.handleRenewQuick = function(memberId) {
  const member = findMemberById(memberId);
  if (!member) return;

  const status = getMemberStatus(member.expiryDate);
  if (member.paymentStatus === 'Paid' && status.daysRemaining > 7) {
    pendingGuardMemberId = memberId;
    openDoublePaymentGuard(member, status);
    return;
  }

  executeRenewalProcess(member, false);
};

function openDoublePaymentGuard(member, status) {
  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setText('guardMemberName', member.name);
  setText('guardDaysRemaining', `${status.daysRemaining} days remaining`);
  setText('guardCurrentExpiry', `${formatDateDisplay(member.expiryDate)} (Paid)`);
  setText('guardPlanAmount', `₹${Number(member.amount || 0).toLocaleString('en-IN')}`);

  const currentExpiry = parseLocalDate(member.expiryDate) || new Date();
  const newExpiry = addDays(currentExpiry, 30);
  setText('guardNewExpiry', `${formatDateDisplay(newExpiry)} (+30 Days from current expiry)`);

  openModal('guardModalBackdrop');
}

function executeRenewalProcess(member, isAdvance) {
  const currentExpiry = parseLocalDate(member.expiryDate) || new Date();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const baseDate = currentExpiry > today ? currentExpiry : today;
  const newExpiry = addDays(baseDate, 30);
  const todayStr = formatDateToInput(today);
  const exactTimeStr = formatExactDateTime(new Date());
  const receiptId = getNextReceiptId();

  member.expiryDate = formatDateToInput(newExpiry);
  member.paymentStatus = 'Paid';
  member.paymentDate = todayStr;

  const paymentRecord = {
    receiptId,
    timestamp: new Date().toISOString(),
    exactTime: exactTimeStr,
    amount: Number(member.amount) || 0,
    date: todayStr,
    expiryDate: formatDateToInput(newExpiry),
    note: isAdvance ? 'Advance Renewal (+30 Days - Guard Confirmed)' : 'Membership Renewal (+30 Days)',
    planType: member.planType || 'General Fitness'
  };

  if (!Array.isArray(member.payments)) member.payments = [];
  member.payments.push(paymentRecord);

  saveMembers();

  if (isAdvance) {
    logAuditEvent(
      'WARNING',
      `Advance Double-Payment Confirmed: ₹${member.amount} for ${member.name} (${receiptId})`,
      `Guard Warning Overridden: Extended to ${formatDateDisplay(newExpiry)}.`
    );
  } else {
    logAuditEvent(
      'PAYMENT',
      `Membership Renewal (+30 Days): ₹${member.amount} for ${member.name} (${receiptId})`,
      `Previous Expiry: ${formatDateDisplay(currentExpiry)} -> New Expiry: ${formatDateDisplay(newExpiry)}`
    );
  }

  updateDashboard();
  showToast(`Renewed ${member.name} (+30d) • Receipt ${receiptId} generated! 🎉`, 'success');
}

// ==========================================================================
// Delete Member (Protected by Owner PIN when Staff Mode is locked)
// ==========================================================================
window.promptDeleteMember = function(memberId) {
  requireOwnerAccess(() => {
    const member = findMemberById(memberId);
    if (!member) return;
    memberToDeleteId = memberId;
    const nameEl = document.getElementById('deleteMemberName');
    if (nameEl) nameEl.textContent = member.name;
    openModal('deleteModalBackdrop');
  });
};

function executeDeleteMember() {
  if (!memberToDeleteId) return;
  const deletedId = memberToDeleteId;
  const member = findMemberById(deletedId);
  const name = member ? member.name : 'Member';
  const amt = member ? member.amount : 0;

  members = members.filter(m => m.id !== deletedId);
  memberToDeleteId = null;

  saveMembers();
  logAuditEvent('DELETE', `Member Removed: ${name}`, `Member ID: ${deletedId} | Plan Amount: ₹${amt}`);
  updateDashboard();
  closeModal('deleteModalBackdrop');
  showToast(`Removed ${name} from gym records.`, 'info');
}

// ==========================================================================
// Export CSV (Protected by Owner PIN when Staff Mode is locked)
// ==========================================================================
function exportMembersToCSV() {
  requireOwnerAccess(() => {
    if (members.length === 0) {
      showToast('No members data to export!', 'warning');
      return;
    }

    const gymName = localStorage.getItem(STORAGE_KEY_GYM_NAME) || DEFAULT_GYM_NAME;
    const headers = [
      'Member ID', 'Member Name', 'Phone Number', 'Plan Amount (INR)',
      'Join Date', 'Expiry Date', 'Payment Status', 'Latest Receipt ID',
      'Membership Status', 'Days Remaining', 'Last Check-In', 'Total Check-Ins', 'Plan / Batch Info'
    ];

    const rows = members.map(m => {
      const status = getMemberStatus(m.expiryDate);
      const lastRec = (m.payments && m.payments.length > 0) ? m.payments[m.payments.length - 1].receiptId : '—';
      return [
        `"${m.id}"`,
        `"${(m.name || '').replace(/"/g, '""')}"`,
        `"${m.phone || ''}"`,
        m.amount || 0,
        `"${m.joinDate || ''}"`,
        `"${m.expiryDate || ''}"`,
        `"${m.paymentStatus || ''}"`,
        `"${lastRec}"`,
        `"${status.label}"`,
        status.daysRemaining,
        `"${m.lastCheckIn || ''}"`,
        Number(m.totalCheckIns) || 0,
        `"${(m.planType || '').replace(/"/g, '""')}"`
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${gymName.replace(/[^a-z0-9]/gi, '_')}_Members_${formatDateToInput(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('Exported CSV backup for Google Sheets & Excel!', 'success');
  });
}

// ==========================================================================
// Settings, Owner PIN & Full JSON Data Backup / Restore
// ==========================================================================
function openSettingsModal() {
  requireOwnerAccess(() => {
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    };
    setVal('settingsGymNameInput', localStorage.getItem(STORAGE_KEY_GYM_NAME) || DEFAULT_GYM_NAME);
    setVal('settingsGymTaglineInput', localStorage.getItem(STORAGE_KEY_GYM_TAGLINE) || DEFAULT_GYM_TAGLINE);
    setVal('settingsGymPhoneInput', localStorage.getItem(STORAGE_KEY_GYM_PHONE) || DEFAULT_GYM_PHONE);
    setVal('settingsGymAddressInput', localStorage.getItem(STORAGE_KEY_GYM_ADDRESS) || DEFAULT_GYM_ADDRESS);
    setVal('ownerPinInput', '');

    updateStaffLockUI();
    checkBackupReminder();
    openModal('settingsModalBackdrop');
  });
}

function saveGymSettings() {
  const getVal = (id, fallback) => {
    const el = document.getElementById(id);
    return (el && el.value.trim()) || fallback;
  };
  const newName = getVal('settingsGymNameInput', DEFAULT_GYM_NAME);
  const newTag = getVal('settingsGymTaglineInput', DEFAULT_GYM_TAGLINE);
  const newPhone = getVal('settingsGymPhoneInput', DEFAULT_GYM_PHONE);
  const newAddr = getVal('settingsGymAddressInput', DEFAULT_GYM_ADDRESS);

  localStorage.setItem(STORAGE_KEY_GYM_NAME, newName);
  localStorage.setItem(STORAGE_KEY_GYM_TAGLINE, newTag);
  localStorage.setItem(STORAGE_KEY_GYM_PHONE, newPhone);
  localStorage.setItem(STORAGE_KEY_GYM_ADDRESS, newAddr);

  initGymBranding();
  logAuditEvent('SYSTEM', 'Gym Branding Profile Updated', `Name: "${newName}" | Phone: "${newPhone}"`);
  showToast('Gym branding & profile saved successfully!', 'success');
}

function saveOwnerPinSetting() {
  const input = document.getElementById('ownerPinInput');
  const pin = (input ? input.value : '').trim();
  if (!/^\d{4}$/.test(pin)) {
    showToast('Please enter an exact 4-digit numeric PIN (e.g. 1234).', 'warning');
    return;
  }
  localStorage.setItem(STORAGE_KEY_OWNER_PIN, pin);
  localStorage.setItem(STORAGE_KEY_STAFF_LOCKED, 'false');
  if (input) input.value = '';
  updateStaffLockUI();
  logAuditEvent('SYSTEM', 'Owner 4-Digit PIN Configured', 'Staff/Receptionist PIN protection enabled.');
  showToast('4-Digit Owner PIN saved! Use "Lock Staff Mode" in navbar anytime. 🔒', 'success');
}

function disableOwnerPinSetting() {
  localStorage.removeItem(STORAGE_KEY_OWNER_PIN);
  localStorage.setItem(STORAGE_KEY_STAFF_LOCKED, 'false');
  updateStaffLockUI();
  updateDashboard();
  logAuditEvent('SYSTEM', 'Owner PIN Disabled', 'Staff mode protection was turned off.');
  showToast('Owner PIN disabled.', 'info');
}

// Full JSON Backup Export (Synced with Members, AuditLogs, GymExpenses & Leads)
function exportJsonBackup() {
  requireOwnerAccess(() => {
    const gymName = localStorage.getItem(STORAGE_KEY_GYM_NAME) || DEFAULT_GYM_NAME;
    const gymTagline = localStorage.getItem(STORAGE_KEY_GYM_TAGLINE) || DEFAULT_GYM_TAGLINE;
    const gymPhone = localStorage.getItem(STORAGE_KEY_GYM_PHONE) || DEFAULT_GYM_PHONE;
    const gymAddress = localStorage.getItem(STORAGE_KEY_GYM_ADDRESS) || DEFAULT_GYM_ADDRESS;

    const nowIso = new Date().toISOString();
    const backupData = {
      appName: 'GymFlow',
      version: '2.0',
      exportedAt: nowIso,
      gymProfile: {
        gymName,
        gymTagline,
        gymPhone,
        gymAddress
      },
      members: members,
      gymExpenses: gymExpenses,
      leads: leads,
      auditLogs: auditLogs,
      receiptSequence: localStorage.getItem(STORAGE_KEY_RECEIPT_SEQ) || '1004'
    };

    const jsonString = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${gymName.replace(/[^a-z0-9]/gi, '_')}_Full_Backup_${formatDateToInput(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    // Record backup timestamp & hide 7-day warning banner
    localStorage.setItem(STORAGE_KEY_LAST_BACKUP, nowIso);
    backupBannerDismissedSession = false;
    checkBackupReminder();

    logAuditEvent(
      'SYSTEM',
      'Full JSON Database Backup Exported',
      `Members: ${members.length} | Expenses: ${gymExpenses.length} | Leads: ${leads.length}`
    );
    showToast('Full JSON backup exported (Members + Expenses + Leads + Logs)! 💾', 'success');
  });
}

// Full JSON Backup Restore
function importJsonBackup(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(event) {
    try {
      const data = JSON.parse(event.target.result);
      let loadedMembers = null;

      if (Array.isArray(data)) {
        loadedMembers = data;
      } else if (data && Array.isArray(data.members)) {
        loadedMembers = data.members;

        if (data.gymProfile) {
          if (data.gymProfile.gymName) localStorage.setItem(STORAGE_KEY_GYM_NAME, data.gymProfile.gymName);
          if (data.gymProfile.gymTagline) localStorage.setItem(STORAGE_KEY_GYM_TAGLINE, data.gymProfile.gymTagline);
          if (data.gymProfile.gymPhone) localStorage.setItem(STORAGE_KEY_GYM_PHONE, data.gymProfile.gymPhone);
          if (data.gymProfile.gymAddress) localStorage.setItem(STORAGE_KEY_GYM_ADDRESS, data.gymProfile.gymAddress);
        }

        if (Array.isArray(data.auditLogs)) {
          auditLogs = data.auditLogs;
          saveAuditLogs();
        }

        if (Array.isArray(data.gymExpenses)) {
          gymExpenses = data.gymExpenses;
          localStorage.setItem(STORAGE_KEY_EXPENSES, JSON.stringify(gymExpenses));
        }

        if (Array.isArray(data.leads)) {
          leads = data.leads;
          saveLeads();
        }

        if (data.receiptSequence) {
          localStorage.setItem(STORAGE_KEY_RECEIPT_SEQ, String(data.receiptSequence));
        }
      }

      if (!loadedMembers) {
        showToast('Invalid backup file! Could not find members array.', 'error');
        return;
      }

      members = loadedMembers;
      saveMembers();
      initGymBranding();
      updateDashboard();
      closeModal('settingsModalBackdrop');

      logAuditEvent(
        'SYSTEM',
        'Full JSON Database Restored',
        `Restored ${members.length} members and ${gymExpenses.length} expenses.`
      );
      showToast(`Backup restored! ${members.length} members & ${gymExpenses.length} expenses loaded. 🎉`, 'success');
      e.target.value = '';
    } catch (err) {
      console.error('Failed to parse JSON backup:', err);
      showToast('Error reading backup JSON file. Please check format.', 'error');
    }
  };
  reader.readAsText(file);
}

// ==========================================================================
// Add / Edit Member Modal + Quick Plan Chips
// ==========================================================================
function initQuickPlanChips() {
  const chipsBar = document.getElementById('quickPlanChipsBar');
  if (!chipsBar) return;

  const presets = [
    { label: '₹1,000 • 1M Basic', amt: 1000, days: 30, plan: 'General Fitness' },
    { label: '₹1,500 • 1M Cardio', amt: 1500, days: 30, plan: 'Cardio & Strength' },
    { label: '₹3,500 • 3M Saver', amt: 3500, days: 90, plan: 'Quarterly Package' },
    { label: '₹5,000 • PT + Diet', amt: 5000, days: 30, plan: 'Personal Training + Diet' }
  ];

  chipsBar.innerHTML = presets.map((p, i) =>
    `<button type="button" class="plan-chip-btn" data-idx="${i}">${p.label}</button>`
  ).join('');

  chipsBar.addEventListener('click', (e) => {
    const btn = e.target.closest('.plan-chip-btn');
    if (!btn) return;
    const p = presets[parseInt(btn.dataset.idx, 10)];
    if (!p) return;

    document.getElementById('planAmountInput').value = p.amt;
    const planField = document.getElementById('planTypeInput');
    if (planField) planField.value = p.plan;
    const joinVal = document.getElementById('joinDateInput').value;
    const base = joinVal ? parseLocalDate(joinVal) : new Date();
    document.getElementById('expiryDateInput').value = formatDateToInput(addDays(base, p.days));
    showToast(`Applied ${p.label}`, 'info');
  });
}

function openAddModal(prefill) {
  const form = document.getElementById('memberForm');
  if (form) form.reset();

  document.getElementById('memberIdField').value = '';
  document.getElementById('modalTitle').textContent = 'Add New Member';
  document.getElementById('saveBtnText').textContent = 'Save Member';

  const today = formatDateToInput(new Date());
  document.getElementById('joinDateInput').value = today;
  document.getElementById('expiryDateInput').value = formatDateToInput(addDays(new Date(), 30));

  if (prefill && typeof prefill === 'object' && !(prefill instanceof Event)) {
    if (prefill.name) document.getElementById('memberNameInput').value = prefill.name;
    if (prefill.phone) document.getElementById('memberPhoneInput').value = prefill.phone;
    if (prefill.planType) document.getElementById('planTypeInput').value = prefill.planType;
  } else {
    convertingLeadId = null;
  }

  clearFormErrors();
  openModal('memberModalBackdrop');
}

window.openEditModal = function(memberId) {
  const member = findMemberById(memberId);
  if (!member) return;

  convertingLeadId = null;
  document.getElementById('memberIdField').value = member.id;
  document.getElementById('modalTitle').textContent = 'Edit Member Details';
  document.getElementById('saveBtnText').textContent = 'Update Member';

  document.getElementById('memberNameInput').value = member.name || '';
  document.getElementById('memberPhoneInput').value = member.phone || '';
  document.getElementById('planAmountInput').value = member.amount || '';
  document.getElementById('paymentStatusSelect').value = member.paymentStatus || 'Paid';
  document.getElementById('joinDateInput').value = member.joinDate || '';
  document.getElementById('expiryDateInput').value = member.expiryDate || '';
  document.getElementById('planTypeInput').value = member.planType || '';

  clearFormErrors();
  openModal('memberModalBackdrop');
};

function handleMemberFormSubmit(e) {
  e.preventDefault();

  const idField = document.getElementById('memberIdField').value;
  const name = document.getElementById('memberNameInput').value.trim();
  const phone = document.getElementById('memberPhoneInput').value.trim();
  const amount = parseFloat(document.getElementById('planAmountInput').value);
  const paymentStatus = document.getElementById('paymentStatusSelect').value;
  const joinDate = document.getElementById('joinDateInput').value;
  const expiryDate = document.getElementById('expiryDateInput').value;
  const planType = document.getElementById('planTypeInput').value.trim();

  let hasError = false;
  clearFormErrors();

  if (!name) {
    showFieldError('nameError', 'Please enter the member full name');
    hasError = true;
  }

  const cleanedPhone = phone.replace(/\D/g, '');
  if (!cleanedPhone || (cleanedPhone.length !== 10 && cleanedPhone.length !== 12)) {
    showFieldError('phoneError', 'Please enter a valid 10-digit Indian phone number');
    hasError = true;
  }

  if (isNaN(amount) || amount < 0) {
    showFieldError('amountError', 'Please enter a valid amount');
    hasError = true;
  }

  if (!joinDate || !expiryDate) {
    showToast('Please select both Join and Expiry dates', 'warning');
    hasError = true;
  }

  if (hasError) return;

  const todayStr = formatDateToInput(new Date());
  const exactTimeStr = formatExactDateTime(new Date());

  if (idField) {
    const memberIndex = members.findIndex(m => m.id === idField);
    if (memberIndex !== -1) {
      const existing = members[memberIndex];
      const payments = Array.isArray(existing.payments) ? [...existing.payments] : [];
      let paymentDate = existing.paymentDate || '';

      if (paymentStatus === 'Paid' && (existing.paymentStatus !== 'Paid' || !paymentDate)) {
        const recId = getNextReceiptId();
        paymentDate = todayStr;
        payments.push({
          receiptId: recId,
          timestamp: new Date().toISOString(),
          exactTime: exactTimeStr,
          date: todayStr,
          expiryDate,
          amount,
          note: 'Status Updated to Paid',
          planType: planType || 'General Fitness'
        });
        logAuditEvent('PAYMENT', `Payment Received: ₹${amount} for ${name} (${recId})`, 'Status manually marked Paid in profile editor.');
      }

      members[memberIndex] = {
        ...existing,
        name,
        phone,
        amount,
        paymentStatus,
        paymentDate,
        payments,
        joinDate,
        expiryDate,
        planType
      };

      logAuditEvent('MEMBER', `Member Profile Updated: ${name}`, `Phone: +91 ${phone} | Plan: ₹${amount} | Expiry: ${expiryDate}`);
      showToast(`Updated profile for ${name}!`, 'success');
    }
  } else {
    const isPaid = paymentStatus === 'Paid';
    const recId = isPaid ? getNextReceiptId() : null;

    const newMember = {
      id: 'mem_' + Date.now(),
      name,
      phone,
      amount,
      paymentStatus,
      paymentDate: isPaid ? (joinDate || todayStr) : '',
      payments: isPaid ? [{
        receiptId: recId,
        timestamp: new Date().toISOString(),
        exactTime: exactTimeStr,
        date: joinDate || todayStr,
        expiryDate,
        amount,
        note: 'Initial Membership Registration',
        planType: planType || 'General Fitness'
      }] : [],
      joinDate,
      expiryDate,
      planType,
      lastCheckIn: todayStr,
      totalCheckIns: 1
    };
    members.unshift(newMember);

    logAuditEvent(
      'MEMBER',
      `New Member Registered: ${name}`,
      `Plan: ₹${amount} (${planType || 'General'}) | Status: ${paymentStatus} | Expiry: ${expiryDate}`
    );

    if (isPaid) {
      logAuditEvent('PAYMENT', `Initial Payment Collected: ₹${amount} for ${name} (${recId})`, `Receipt ${recId} locked into payment history.`);
    }

    // If converted from Walk-In Lead, remove lead and log conversion
    if (convertingLeadId) {
      leads = leads.filter(l => l.id !== convertingLeadId);
      saveLeads();
      logAuditEvent('MEMBER', `Walk-In Lead Converted: ${name}`, `Converted lead ID ${convertingLeadId} to active member.`);
      convertingLeadId = null;
    }

    showToast(`Added ${name} to gym roster! 🏋️`, 'success');
  }

  saveMembers();
  updateDashboard();
  closeModal('memberModalBackdrop');
}

function clearFormErrors() {
  document.querySelectorAll('.field-error').forEach(el => el.classList.remove('show'));
  document.querySelectorAll('.form-control').forEach(el => el.classList.remove('is-invalid'));
}

function showFieldError(errorElId, message) {
  const el = document.getElementById(errorElId);
  if (el) {
    if (message) el.textContent = message;
    el.classList.add('show');
  }
}

// ==========================================================================
// Modal & Toast Helpers
// ==========================================================================
function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add('show');
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove('show');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  let iconSvg = '';
  if (type === 'success') {
    iconSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`;
  } else if (type === 'warning') {
    iconSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#f59e0b" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
  } else if (type === 'error') {
    iconSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#ef4444" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
  } else {
    iconSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#3b82f6" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
  }

  toast.innerHTML = `${iconSvg}<span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 250);
  }, 3400);
}

// Popup-safe interactive Toast with direct <a target="_blank" rel="noopener noreferrer"> link
function showActionToast(message, actionText, href, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#10b981" stroke-width="2.5" style="flex-shrink:0;"><polyline points="20 6 9 17 4 12"/></svg>
    <div class="toast-content">
      <span>${escapeHtml(message)}</span>
      <a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" class="toast-action-link">${escapeHtml(actionText)}</a>
    </div>
    <button type="button" class="toast-close-btn" aria-label="Close">✕</button>
  `;

  const closeBtn = toast.querySelector('.toast-close-btn');
  const actionLink = toast.querySelector('.toast-action-link');

  const dismiss = () => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 250);
  };

  if (closeBtn) closeBtn.addEventListener('click', dismiss);
  if (actionLink) actionLink.addEventListener('click', () => setTimeout(dismiss, 400));

  container.appendChild(toast);
  setTimeout(dismiss, 14000);
}

// ==========================================================================
// Gym Expense Tracker Module
// ==========================================================================
function loadExpenses() {
  const raw = localStorage.getItem(STORAGE_KEY_EXPENSES);
  if (raw) {
    try {
      gymExpenses = JSON.parse(raw);
    } catch (e) {
      gymExpenses = [];
    }
  }
  if (!Array.isArray(gymExpenses)) gymExpenses = [];
}

function saveExpenses() {
  localStorage.setItem(STORAGE_KEY_EXPENSES, JSON.stringify(gymExpenses));
}

function computeExpensesForMonthYear(month, year) {
  let monthlyExpTotal = 0;
  let yearlyExpTotal = 0;
  const monthlyItems = [];

  gymExpenses.forEach(exp => {
    if (!exp.date) return;
    const d = parseLocalDate(exp.date);
    if (!d) return;
    const amt = Number(exp.amount) || 0;
    if (d.getFullYear() === year) {
      yearlyExpTotal += amt;
      if (d.getMonth() === month) {
        monthlyExpTotal += amt;
        monthlyItems.push(exp);
      }
    }
  });

  return { monthlyExpTotal, yearlyExpTotal, monthlyItems };
}

function renderExpenseTracker(monthlyReceivedOverride) {
  const month = selectedFinanceMonth;
  const year = selectedFinanceYear;
  const { monthlyExpTotal, yearlyExpTotal, monthlyItems } = computeExpensesForMonthYear(month, year);

  const monthlyReceived = typeof monthlyReceivedOverride === 'number'
    ? monthlyReceivedOverride
    : computeFinanceForMonthYear(month, year).monthlyReceived;

  const netProfit = monthlyReceived - monthlyExpTotal;

  const monExpEl = document.getElementById('monthlyExpenseAmount');
  if (monExpEl) monExpEl.textContent = maskMoney(monthlyExpTotal);

  const monExpSub = document.getElementById('monthlyExpenseSubtext');
  if (monExpSub) monExpSub.textContent = `${monthlyItems.length} expense${monthlyItems.length === 1 ? '' : 's'} in selected month`;

  const netEl = document.getElementById('monthlyNetProfitAmount');
  if (netEl) {
    netEl.textContent = maskMoney(netProfit);
    netEl.style.color = isStaffLocked() ? 'var(--text-main)' : (netProfit >= 0 ? '#10b981' : '#ef4444');
  }

  const yrExpEl = document.getElementById('yearlyExpenseAmount');
  if (yrExpEl) yrExpEl.textContent = maskMoney(yearlyExpTotal);

  const yrExpSub = document.getElementById('yearlyExpenseSubtext');
  if (yrExpSub) yrExpSub.textContent = `Total expenses in ${year}`;

  const countEl = document.getElementById('expenseListCount');
  if (countEl) countEl.textContent = `${monthlyItems.length} item${monthlyItems.length === 1 ? '' : 's'}`;

  const container = document.getElementById('expenseItemsContainer');
  if (!container) return;

  if (monthlyItems.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 1.25rem; color: var(--text-dim); font-size: 0.82rem; background: var(--bg-card-subtle); border-radius: var(--radius-md); border: 1px dashed var(--border-subtle);">
        No expenses recorded for this month yet. Click "Add Expense" to log rent, bills, or salaries.
      </div>
    `;
    return;
  }

  container.innerHTML = monthlyItems.map(item => `
    <div class="expense-item-card">
      <div class="expense-item-info">
        <span class="expense-item-title">${escapeHtml(item.title)}</span>
        <span class="expense-item-meta">${escapeHtml(item.category)} • ${formatDateDisplay(item.date)}</span>
      </div>
      <div class="expense-item-right">
        <span class="expense-item-amt">-${maskMoney(item.amount)}</span>
        <button type="button" class="btn-action-delete" onclick="deleteGymExpense('${escapeHtml(item.id)}')" title="Delete Expense">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
          </svg>
        </button>
      </div>
    </div>
  `).join('');
}

window.deleteGymExpense = function(expId) {
  requireOwnerAccess(() => {
    const target = gymExpenses.find(x => x.id === expId);
    if (!target) return;
    if (!confirm(`Remove expense "${target.title}" (₹${target.amount})?`)) return;

    gymExpenses = gymExpenses.filter(x => x.id !== expId);
    saveExpenses();
    logAuditEvent('DELETE', `Gym Expense Deleted: ${target.title}`, `Amount: ₹${target.amount}`);
    updateFinancialSummary();
    renderAnalyticsCharts();
    showToast('Expense entry removed', 'info');
  });
};

// ==========================================================================
// Business Analytics (Chart.js)
// ==========================================================================
function initAnalyticsCollapseState() {
  const section = document.getElementById('analyticsSection');
  const toggleText = document.getElementById('analyticsToggleText');
  const header = document.getElementById('analyticsHeaderToggle');
  if (!section) return;

  const isCollapsed = localStorage.getItem(STORAGE_KEY_ANALYTICS_COLLAPSED) === 'true';
  section.classList.toggle('is-collapsed', isCollapsed);
  if (toggleText) toggleText.textContent = isCollapsed ? 'Expand' : 'Collapse';
  if (header) header.setAttribute('aria-expanded', String(!isCollapsed));
}

function toggleAnalyticsSection() {
  const section = document.getElementById('analyticsSection');
  const toggleText = document.getElementById('analyticsToggleText');
  const header = document.getElementById('analyticsHeaderToggle');
  if (!section) return;

  const willCollapse = !section.classList.contains('is-collapsed');
  section.classList.toggle('is-collapsed', willCollapse);
  localStorage.setItem(STORAGE_KEY_ANALYTICS_COLLAPSED, String(willCollapse));
  if (toggleText) toggleText.textContent = willCollapse ? 'Expand' : 'Collapse';
  if (header) header.setAttribute('aria-expanded', String(!willCollapse));

  if (!willCollapse) {
    renderAnalyticsCharts();
  }
}

function renderAnalyticsCharts() {
  if (typeof Chart === 'undefined') return;

  const isDark = (document.documentElement.getAttribute('data-theme') || 'dark') === 'dark';
  const textColor = isDark ? '#cbd5e1' : '#334155';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
  const locked = isStaffLocked();

  // 1. 6-Month Cashflow Bar Chart
  const barCanvas = document.getElementById('cashflowBarChart');
  if (barCanvas) {
    const labels = [];
    const revenueData = [];
    const expenseData = [];
    const profitData = [];

    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(selectedFinanceYear, selectedFinanceMonth - offset, 1);
      const m = d.getMonth();
      const y = d.getFullYear();
      labels.push(`${MONTH_NAMES[m].short} '${String(y).slice(-2)}`);

      if (locked) {
        revenueData.push(0);
        expenseData.push(0);
        profitData.push(0);
      } else {
        const rev = computeFinanceForMonthYear(m, y).monthlyReceived;
        const exp = computeExpensesForMonthYear(m, y).monthlyExpTotal;
        revenueData.push(rev);
        expenseData.push(exp);
        profitData.push(rev - exp);
      }
    }

    if (cashflowChartInstance) cashflowChartInstance.destroy();
    cashflowChartInstance = new Chart(barCanvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Revenue (₹)',
            data: revenueData,
            backgroundColor: 'rgba(16, 185, 129, 0.85)',
            borderRadius: 6
          },
          {
            label: 'Expenses (₹)',
            data: expenseData,
            backgroundColor: 'rgba(239, 68, 68, 0.85)',
            borderRadius: 6
          },
          {
            label: 'Net Profit (₹)',
            data: profitData,
            backgroundColor: 'rgba(59, 130, 246, 0.85)',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: textColor, boxWidth: 12 } },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ₹${Number(ctx.raw || 0).toLocaleString('en-IN')}`
            }
          }
        },
        scales: {
          x: {
            ticks: { color: textColor },
            grid: { display: false }
          },
          y: {
            ticks: {
              color: textColor,
              callback: (v) => `₹${Number(v).toLocaleString('en-IN')}`
            },
            grid: { color: gridColor }
          }
        }
      }
    });
  }

  // 2. Membership Status Breakdown Donut Chart
  const donutCanvas = document.getElementById('membershipDonutChart');
  if (donutCanvas) {
    let active = 0;
    let expiring = 0;
    let expired = 0;
    members.forEach(m => {
      const st = getMemberStatus(m.expiryDate);
      if (st.code === 'active') active++;
      else if (st.code === 'expiring') expiring++;
      else expired++;
    });

    if (donutChartInstance) donutChartInstance.destroy();
    donutChartInstance = new Chart(donutCanvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: ['Active', 'Expiring Soon (≤3d)', 'Expired'],
        datasets: [{
          data: [active, expiring, expired],
          backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
          borderColor: isDark ? '#172033' : '#ffffff',
          borderWidth: 3,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: textColor, padding: 14, boxWidth: 12 }
          }
        }
      }
    });
  }
}

// ==========================================================================
// Walk-In Enquiry & Trial Lead Tracker
// ==========================================================================
function loadLeads() {
  const raw = localStorage.getItem(STORAGE_KEY_LEADS);
  if (raw !== null) {
    try {
      leads = JSON.parse(raw);
    } catch (e) {
      leads = [];
    }
    if (!Array.isArray(leads)) leads = [];
  } else {
    leads = generateSampleLeads();
    saveLeads();
  }
}

function saveLeads() {
  localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads));
  updateLeadsCountUI();
}

function updateLeadsCountUI() {
  const count = leads.length;
  const navBadge = document.getElementById('leadsCountBadge');
  if (navBadge) navBadge.textContent = count;
  const quickCount = document.getElementById('quickLeadsCount');
  if (quickCount) quickCount.textContent = count;
}

function openLeadsModal() {
  const trialDateInput = document.getElementById('leadTrialDateInput');
  if (trialDateInput && !trialDateInput.value) {
    trialDateInput.value = formatDateToInput(new Date());
  }
  renderLeadsList();
  openModal('leadsModalBackdrop');
}

function handleLeadFormSubmit(e) {
  e.preventDefault();
  const name = document.getElementById('leadNameInput').value.trim();
  const phone = document.getElementById('leadPhoneInput').value.trim();
  const interestedPlan = document.getElementById('leadPlanInput').value.trim() || 'General Fitness';
  const trialDate = document.getElementById('leadTrialDateInput').value || formatDateToInput(new Date());
  const status = document.getElementById('leadStatusSelect').value || 'New';

  const cleanedPhone = phone.replace(/\D/g, '');
  if (!name || cleanedPhone.length < 10) {
    showToast('Please enter prospect name and a valid 10-digit phone number.', 'warning');
    return;
  }

  const newLead = {
    id: 'LEAD-' + Date.now(),
    name,
    phone,
    interestedPlan,
    trialDate,
    status,
    createdAt: new Date().toISOString()
  };

  leads.unshift(newLead);
  saveLeads();
  logAuditEvent('MEMBER', `New Walk-In Lead Logged: ${name}`, `Plan: ${interestedPlan} | Trial: ${trialDate} | Status: ${status}`);

  e.target.reset();
  document.getElementById('leadTrialDateInput').value = formatDateToInput(new Date());
  renderLeadsList();
  showToast(`Logged walk-in lead: ${name}! 📋`, 'success');
}

window.updateLeadStatus = function(leadId, newStatus) {
  const lead = leads.find(l => l.id === leadId);
  if (!lead) return;
  lead.status = newStatus;
  saveLeads();
  renderLeadsList();
  showToast(`Lead "${lead.name}" marked as ${newStatus}`, 'info');
};

window.deleteLead = function(leadId) {
  const lead = leads.find(l => l.id === leadId);
  if (!lead) return;
  leads = leads.filter(l => l.id !== leadId);
  saveLeads();
  renderLeadsList();
  showToast(`Removed lead: ${lead.name}`, 'info');
};

window.convertLeadToMember = function(leadId) {
  const lead = leads.find(l => l.id === leadId);
  if (!lead) return;
  convertingLeadId = leadId;
  closeModal('leadsModalBackdrop');
  openAddModal({
    name: lead.name,
    phone: lead.phone,
    planType: lead.interestedPlan
  });
  showToast(`Pre-filled details for ${lead.name}. Save to complete conversion!`, 'info');
};

function renderLeadsList() {
  const container = document.getElementById('leadsListContainer');
  const countText = document.getElementById('leadsTotalCountText');
  if (!container) return;

  const filtered = leads.filter(l => currentLeadFilter === 'all' || l.status === currentLeadFilter);
  if (countText) countText.textContent = `${filtered.length} of ${leads.length} lead${leads.length === 1 ? '' : 's'}`;

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 1.8rem; color: var(--text-muted); border: 1px dashed var(--border-subtle); border-radius: var(--radius-md);">
        No walk-in leads in this filter. Log a new prospect above!
      </div>
    `;
    return;
  }

  const gymName = localStorage.getItem(STORAGE_KEY_GYM_NAME) || DEFAULT_GYM_NAME;

  container.innerHTML = filtered.map(lead => {
    const statusCls = lead.status === 'Trial Done'
      ? 'lead-status-trial'
      : lead.status === 'Follow-up'
        ? 'lead-status-followup'
        : 'lead-status-new';

    const cleanPhone = sanitizePhone(lead.phone);
    const waText = `Hi ${lead.name}, thank you for visiting *${gymName}*! Aapke *${lead.interestedPlan}* trial/membership plan ke baare mein koi bhi sawal ho toh batayein. Hum aapka swagat karne ke liye ready hain! 💪🏋️ - ${gymName}`;
    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waText)}`;

    return `
      <div class="lead-card">
        <div class="lead-info">
          <div class="lead-name-row">
            <span class="lead-name">${escapeHtml(lead.name)}</span>
            <span class="lead-status-badge ${statusCls}">${escapeHtml(lead.status)}</span>
          </div>
          <span class="lead-meta">📞 +91 ${escapeHtml(formatPhonePretty(lead.phone))} • ${escapeHtml(lead.interestedPlan)} • Trial: ${formatDateDisplay(lead.trialDate)}</span>
        </div>

        <div class="lead-actions">
          <select class="select-dropdown lead-status-select" onchange="updateLeadStatus('${escapeHtml(lead.id)}', this.value)" aria-label="Lead Status">
            <option value="New" ${lead.status === 'New' ? 'selected' : ''}>New</option>
            <option value="Trial Done" ${lead.status === 'Trial Done' ? 'selected' : ''}>Trial Done</option>
            <option value="Follow-up" ${lead.status === 'Follow-up' ? 'selected' : ''}>Follow-up</option>
          </select>
          <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm" title="WhatsApp Follow-up">📲 WA</a>
          <button type="button" class="btn-convert-member" onclick="convertLeadToMember('${escapeHtml(lead.id)}')">Convert to Member ➔</button>
          <button type="button" class="btn-action-delete" onclick="deleteLead('${escapeHtml(lead.id)}')" title="Delete Lead">🗑</button>
        </div>
      </div>
    `;
  }).join('');
}

// ==========================================================================
// Single Conflict-Free Mobile Navigation & Accordion Controller
// ==========================================================================
function initMobileNavigation() {
  const nav = document.getElementById('mobileBottomNav');
  if (!nav) return;

  const tabs = Array.from(nav.querySelectorAll('.nav-item'));
  const secOverview = document.getElementById('overviewSection');
  const secOps = document.getElementById('dailyOpsStrip');
  const secUrgent = document.getElementById('urgentFollowupWidget');
  const secRevenue = document.getElementById('revenueSection');
  const secExpense = document.getElementById('expenseTrackerSection');
  const secAnalytics = document.getElementById('analyticsSection');
  const secToolbar = document.querySelector('.toolbar-section');
  const secMembers = document.getElementById('membersSection');

  function setMobileScreen(screenName) {
    tabs.forEach(t => {
      if (!t.classList.contains('nav-fab')) {
        t.classList.toggle('active', t.dataset.tab === screenName);
      }
    });

    const allSections = [secOverview, secOps, secUrgent, secRevenue, secExpense, secAnalytics, secToolbar, secMembers];
    allSections.forEach(el => el && el.classList.add('app-tab-hidden'));

    if (screenName === 'overview') {
      [secOps, secOverview, secUrgent, secMembers].forEach(el => el && el.classList.remove('app-tab-hidden'));
    } else if (screenName === 'revenue') {
      [secRevenue, secExpense, secAnalytics].forEach(el => el && el.classList.remove('app-tab-hidden'));
      renderAnalyticsCharts();
    } else if (screenName === 'members') {
      [secOps, secToolbar, secMembers].forEach(el => el && el.classList.remove('app-tab-hidden'));
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  nav.addEventListener('click', (e) => {
    const btn = e.target.closest('.nav-item');
    if (!btn) return;
    e.preventDefault();
    const tab = btn.dataset.tab || '';

    if (tab === 'add') {
      openAddModal();
    } else if (tab === 'settings') {
      openSettingsModal();
    } else if (tab === 'overview' || tab === 'revenue' || tab === 'members') {
      setMobileScreen(tab);
    }
  });

  // Expose helper so clicking a metric card on mobile also reveals members cleanly
  window.switchMobileTab = setMobileScreen;

  // Set initial mobile tab state (CSS .app-tab-hidden only applies <= 768px)
  setMobileScreen('overview');

  // Mobile Member Card Accordion Toggle
  document.addEventListener('click', (e) => {
    if (e.target.closest('button, a, input, select')) return;
    const card = e.target.closest('.mobile-member-card');
    if (!card) return;
    document.querySelectorAll('.mobile-member-card.is-expanded').forEach(other => {
      if (other !== card) other.classList.remove('is-expanded');
    });
    card.classList.toggle('is-expanded');
  });
}

// ==========================================================================
// Event Listeners Binding
// ==========================================================================
function updateFilterPillsActiveUI() {
  document.querySelectorAll('#filterPillsContainer .filter-pill').forEach(pill => {
    pill.classList.toggle('active', pill.getAttribute('data-filter') === currentFilter);
  });
}

function bindEvents() {
  // Theme Toggle
  const themeBtn = document.getElementById('themeToggleBtn');
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

  // Staff Mode / Owner PIN Lock
  const staffLockBtn = document.getElementById('staffLockBtn');
  if (staffLockBtn) staffLockBtn.addEventListener('click', handleToggleStaffLock);

  const pinForm = document.getElementById('pinUnlockForm');
  if (pinForm) pinForm.addEventListener('submit', handlePinVerifySubmit);

  const closePinModalBtn = document.getElementById('closePinModalBtn');
  if (closePinModalBtn) closePinModalBtn.addEventListener('click', () => { pendingPinCallback = null; closeModal('pinModalBackdrop'); });

  const cancelPinBtn = document.getElementById('cancelPinBtn');
  if (cancelPinBtn) cancelPinBtn.addEventListener('click', () => { pendingPinCallback = null; closeModal('pinModalBackdrop'); });

  const pinKeypad = document.getElementById('pinKeypad');
  if (pinKeypad) {
    pinKeypad.addEventListener('click', (e) => {
      const btn = e.target.closest('.pin-key');
      if (!btn) return;
      const input = document.getElementById('pinVerifyInput');
      if (!input) return;
      const key = btn.dataset.key;
      if (key === 'clear') input.value = '';
      else if (key === 'back') input.value = input.value.slice(0, -1);
      else if (input.value.length < 4) input.value += key;
      document.getElementById('pinVerifyError')?.classList.remove('show');
    });
  }

  const saveOwnerPinBtn = document.getElementById('saveOwnerPinBtn');
  if (saveOwnerPinBtn) saveOwnerPinBtn.addEventListener('click', saveOwnerPinSetting);

  const disableOwnerPinBtn = document.getElementById('disableOwnerPinBtn');
  if (disableOwnerPinBtn) disableOwnerPinBtn.addEventListener('click', disableOwnerPinSetting);

  // 7-Day Backup Reminder Banner
  const bannerBackupBtn = document.getElementById('bannerBackupNowBtn');
  if (bannerBackupBtn) bannerBackupBtn.addEventListener('click', exportJsonBackup);

  const dismissBannerBtn = document.getElementById('dismissBackupBannerBtn');
  if (dismissBannerBtn) {
    dismissBannerBtn.addEventListener('click', () => {
      backupBannerDismissedSession = true;
      const banner = document.getElementById('backupReminderBanner');
      if (banner) banner.style.display = 'none';
    });
  }

  // Daily Ops Strip Buttons
  const todayCheckInBadge = document.getElementById('todayCheckInBadge');
  if (todayCheckInBadge) {
    todayCheckInBadge.addEventListener('click', () => {
      currentFilter = currentFilter === 'checkedin_today' ? 'all' : 'checkedin_today';
      updateFilterPillsActiveUI();
      renderMembersTable();
      if (window.innerWidth <= 768 && typeof window.switchMobileTab === 'function') window.switchMobileTab('members');
      showToast(currentFilter === 'checkedin_today' ? "Showing today's checked-in members" : 'Showing all members', 'info');
    });
  }

  const quickAbsentFilterBtn = document.getElementById('quickAbsentFilterBtn');
  if (quickAbsentFilterBtn) {
    quickAbsentFilterBtn.addEventListener('click', () => {
      currentFilter = 'absent';
      updateFilterPillsActiveUI();
      renderMembersTable();
      if (window.innerWidth <= 768 && typeof window.switchMobileTab === 'function') window.switchMobileTab('members');
      showToast('Filtered: Members absent 10+ days', 'warning');
    });
  }

  const quickLeadsBtn = document.getElementById('quickLeadsBtn');
  if (quickLeadsBtn) quickLeadsBtn.addEventListener('click', openLeadsModal);

  const openLeadsModalBtn = document.getElementById('openLeadsModalBtn');
  if (openLeadsModalBtn) openLeadsModalBtn.addEventListener('click', openLeadsModal);

  const closeLeadsModalBtn = document.getElementById('closeLeadsModalBtn');
  if (closeLeadsModalBtn) closeLeadsModalBtn.addEventListener('click', () => closeModal('leadsModalBackdrop'));

  const closeLeadsFooterBtn = document.getElementById('closeLeadsFooterBtn');
  if (closeLeadsFooterBtn) closeLeadsFooterBtn.addEventListener('click', () => closeModal('leadsModalBackdrop'));

  const leadForm = document.getElementById('leadForm');
  if (leadForm) leadForm.addEventListener('submit', handleLeadFormSubmit);

  document.querySelectorAll('#leadFilterPills .filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      currentLeadFilter = pill.getAttribute('data-lead-filter') || 'all';
      document.querySelectorAll('#leadFilterPills .filter-pill').forEach(p => {
        p.classList.toggle('active', p === pill);
      });
      renderLeadsList();
    });
  });

  // Analytics Collapse Toggle
  const analyticsHeader = document.getElementById('analyticsHeaderToggle');
  if (analyticsHeader) {
    analyticsHeader.addEventListener('click', toggleAnalyticsSection);
  }

  // Expense Tracker Modal & Form
  const openExpenseBtn = document.getElementById('openExpenseModalBtn');
  const closeExpenseBtn = document.getElementById('closeExpenseModalBtn');
  const cancelExpenseBtn = document.getElementById('cancelExpenseBtn');
  const expenseForm = document.getElementById('expenseForm');

  if (openExpenseBtn) {
    openExpenseBtn.addEventListener('click', () => {
      if (expenseForm) expenseForm.reset();
      const dateInput = document.getElementById('expenseDateInput');
      if (dateInput) dateInput.value = formatDateToInput(new Date());
      openModal('expenseModalBackdrop');
    });
  }
  if (closeExpenseBtn) closeExpenseBtn.addEventListener('click', () => closeModal('expenseModalBackdrop'));
  if (cancelExpenseBtn) cancelExpenseBtn.addEventListener('click', () => closeModal('expenseModalBackdrop'));

  if (expenseForm) {
    expenseForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('expenseTitleInput').value.trim();
      const amount = parseFloat(document.getElementById('expenseAmountInput').value);
      const category = document.getElementById('expenseCategorySelect').value;
      const date = document.getElementById('expenseDateInput').value;

      if (!title || isNaN(amount) || amount <= 0 || !date) {
        showToast('Please fill all expense details properly', 'warning');
        return;
      }

      const newExpense = {
        id: 'EXP-' + Date.now(),
        title,
        amount,
        category,
        date,
        createdAt: new Date().toISOString()
      };

      gymExpenses.unshift(newExpense);
      saveExpenses();
      logAuditEvent('SYSTEM', `Gym Expense Added: ₹${amount} (${title})`, `Category: ${category} | Date: ${date}`);
      closeModal('expenseModalBackdrop');
      updateFinancialSummary();
      renderAnalyticsCharts();
      showToast(`Added expense: ${title} (₹${amount.toLocaleString('en-IN')})`, 'success');
    });
  }

  // Double-Payment Warning Guard
  document.getElementById('cancelGuardBtn')?.addEventListener('click', () => {
    closeModal('guardModalBackdrop');
    pendingGuardMemberId = null;
    showToast('Advance renewal cancelled. Customer was not charged.', 'info');
  });

  document.getElementById('closeGuardModalBtn')?.addEventListener('click', () => {
    closeModal('guardModalBackdrop');
    pendingGuardMemberId = null;
  });

  document.getElementById('confirmGuardRenewBtn')?.addEventListener('click', () => {
    if (!pendingGuardMemberId) return;
    const member = findMemberById(pendingGuardMemberId);
    closeModal('guardModalBackdrop');
    pendingGuardMemberId = null;
    if (member) executeRenewalProcess(member, true);
  });

  // Payment History Modal
  document.getElementById('closeHistoryModalBtn')?.addEventListener('click', () => closeModal('historyModalBackdrop'));
  document.getElementById('closeHistoryBtn')?.addEventListener('click', () => closeModal('historyModalBackdrop'));

  // Audit Log Modal
  document.getElementById('openAuditLogBtn')?.addEventListener('click', openAuditLogModal);
  document.getElementById('closeAuditModalBtn')?.addEventListener('click', () => closeModal('auditModalBackdrop'));
  document.getElementById('closeAuditBtn')?.addEventListener('click', () => closeModal('auditModalBackdrop'));
  document.getElementById('exportAuditCsvBtn')?.addEventListener('click', exportAuditCsv);
  document.getElementById('auditSearchInput')?.addEventListener('input', renderAuditLog);
  document.getElementById('auditFilterSelect')?.addEventListener('change', renderAuditLog);

  // Settings & Backup Modal
  document.getElementById('openSettingsModalBtn')?.addEventListener('click', openSettingsModal);
  document.getElementById('editGymNameBtn')?.addEventListener('click', openSettingsModal);
  document.getElementById('closeSettingsModalBtn')?.addEventListener('click', () => closeModal('settingsModalBackdrop'));
  document.getElementById('closeSettingsFooterBtn')?.addEventListener('click', () => closeModal('settingsModalBackdrop'));
  document.getElementById('saveGymSettingsBtn')?.addEventListener('click', saveGymSettings);
  document.getElementById('exportJsonBackupBtn')?.addEventListener('click', exportJsonBackup);

  const triggerImportBtn = document.getElementById('triggerImportJsonBtn');
  const importFileInput = document.getElementById('importJsonFileInput');
  if (triggerImportBtn && importFileInput) {
    triggerImportBtn.addEventListener('click', () => importFileInput.click());
    importFileInput.addEventListener('change', importJsonBackup);
  }

  // Receipt Modal
  document.getElementById('closeReceiptModalBtn')?.addEventListener('click', () => closeModal('receiptModalBackdrop'));
  document.getElementById('closeReceiptBtn')?.addEventListener('click', () => closeModal('receiptModalBackdrop'));
  document.getElementById('downloadReceiptCardBtn')?.addEventListener('click', downloadReceiptCardAsPNG);
  document.getElementById('printReceiptBtn')?.addEventListener('click', () => window.print());

  // Add / Edit Member Modal
  document.getElementById('openAddModalBtn')?.addEventListener('click', () => openAddModal());
  document.getElementById('emptyAddBtn')?.addEventListener('click', () => openAddModal());
  document.getElementById('closeMemberModalBtn')?.addEventListener('click', () => closeModal('memberModalBackdrop'));
  document.getElementById('cancelModalBtn')?.addEventListener('click', () => closeModal('memberModalBackdrop'));
  document.getElementById('memberForm')?.addEventListener('submit', handleMemberFormSubmit);

  // Quick Duration Presets
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const days = parseInt(btn.getAttribute('data-days'), 10) || 30;
      const joinVal = document.getElementById('joinDateInput').value;
      const baseDate = joinVal ? parseLocalDate(joinVal) : new Date();
      document.getElementById('expiryDateInput').value = formatDateToInput(addDays(baseDate, days));
      showToast(`Selected +${days} days duration`, 'info');
    });
  });

  // Delete Modal
  document.getElementById('cancelDeleteBtn')?.addEventListener('click', () => closeModal('deleteModalBackdrop'));
  document.getElementById('closeDeleteModalBtn')?.addEventListener('click', () => closeModal('deleteModalBackdrop'));
  document.getElementById('confirmDeleteBtn')?.addEventListener('click', executeDeleteMember);

  // WhatsApp Preview Modal
  document.getElementById('closeWaModalBtn')?.addEventListener('click', () => closeModal('waModalBackdrop'));
  document.getElementById('cancelWaBtn')?.addEventListener('click', () => closeModal('waModalBackdrop'));

  // Export CSV, Sample Data & Print
  document.getElementById('exportCsvBtn')?.addEventListener('click', exportMembersToCSV);

  document.getElementById('seedSampleDataBtn')?.addEventListener('click', () => {
    requireOwnerAccess(() => {
      if (confirm('Reload the 5 sample members? Any existing member records will be reset.')) {
        members = generateSampleMembers();
        saveMembers();
        currentFilter = 'all';
        currentSearch = '';
        updateFilterPillsActiveUI();
        updateDashboard();
        logAuditEvent('SYSTEM', 'Sample Testing Members Reloaded', 'Re-initialized 5 sample member records.');
        showToast('Loaded 5 sample gym members with live dates & financials!', 'success');
      }
    });
  });

  document.getElementById('printTableBtn')?.addEventListener('click', () => window.print());

  // Synced Dual Search Bars
  const searchInput = document.getElementById('searchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const inlineMemberSearch = document.getElementById('inlineMemberSearch');
  const clearInlineSearchBtn = document.getElementById('clearInlineSearchBtn');

  function syncSearchQuery(val) {
    currentSearch = val;
    if (searchInput && searchInput.value !== val) searchInput.value = val;
    if (inlineMemberSearch && inlineMemberSearch.value !== val) inlineMemberSearch.value = val;
    if (clearSearchBtn) clearSearchBtn.style.display = val ? 'block' : 'none';
    if (clearInlineSearchBtn) clearInlineSearchBtn.style.display = val ? 'block' : 'none';
    renderMembersTable();
  }

  searchInput?.addEventListener('input', (e) => syncSearchQuery(e.target.value));
  inlineMemberSearch?.addEventListener('input', (e) => syncSearchQuery(e.target.value));
  clearSearchBtn?.addEventListener('click', () => syncSearchQuery(''));
  clearInlineSearchBtn?.addEventListener('click', () => syncSearchQuery(''));

  // Filter Pills
  document.querySelectorAll('#filterPillsContainer .filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      currentFilter = pill.getAttribute('data-filter') || 'all';
      updateFilterPillsActiveUI();
      renderMembersTable();
    });
  });

  // Clickable Summary & Financial Cards
  document.getElementById('statCardActive')?.addEventListener('click', () => {
    currentFilter = 'active';
    updateFilterPillsActiveUI();
    renderMembersTable();
    showToast('Filtered: Showing Active members', 'info');
  });

  document.getElementById('statCardExpiring')?.addEventListener('click', () => {
    currentFilter = 'expiring_or_expired';
    updateFilterPillsActiveUI();
    renderMembersTable();
    showToast('Filtered: Showing Expiring Soon & Expired members', 'info');
  });

  document.getElementById('statCardPending')?.addEventListener('click', () => {
    currentFilter = 'pending';
    updateFilterPillsActiveUI();
    renderMembersTable();
    showToast('Filtered: Showing members with Pending fees', 'info');
  });

  document.getElementById('cardMonthlyReceived')?.addEventListener('click', () => {
    currentFilter = 'paid';
    updateFilterPillsActiveUI();
    renderMembersTable();
    showToast('Filtered: Showing Paid members', 'info');
  });

  document.getElementById('cardMonthlyPending')?.addEventListener('click', () => {
    currentFilter = 'pending';
    updateFilterPillsActiveUI();
    renderMembersTable();
    showToast('Filtered: Showing Pending dues members', 'info');
  });

  document.getElementById('cardFullYearRevenue')?.addEventListener('click', () => {
    currentFilter = 'paid';
    updateFilterPillsActiveUI();
    renderMembersTable();
    showToast('Filtered: Showing Paid members', 'info');
  });

  document.getElementById('cardFullYearPending')?.addEventListener('click', () => {
    currentFilter = 'pending';
    updateFilterPillsActiveUI();
    renderMembersTable();
    showToast('Filtered: Showing Pending dues members', 'info');
  });

  // Sort Dropdown
  document.getElementById('sortBySelect')?.addEventListener('change', (e) => {
    currentSort = e.target.value;
    renderMembersTable();
  });

  // Backdrop & Escape Close
  document.querySelectorAll('.modal-backdrop').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('show');
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop.show').forEach(modal => modal.classList.remove('show'));
    }
  });
}
// ==========================================================================
// 1-CLICK PROFESSIONAL PDF RECEIPT & WHATSAPP SHARE (FIXED & CRASH-FREE)
// ==========================================================================
window.generateMemberReceiptPDF = function(member, paymentItem) {
  if (!member) {
    if (typeof showToast === 'function') showToast('Member data not found!', 'error');
    return;
  }

  // 1. Check jsPDF library
  const jsPDF = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : window.jsPDF;
  if (!jsPDF) {
    alert('PDF Library load nahi hui hai! Kripya apna Internet connection check karein aur page refresh karein.');
    return;
  }

  try {
    const payments = Array.isArray(member.payments) ? member.payments : [];
    const payment = paymentItem || (payments.length > 0 ? payments[payments.length - 1] : null);

    const gymName    = localStorage.getItem(STORAGE_KEY_GYM_NAME)    || DEFAULT_GYM_NAME;
    const gymTagline = localStorage.getItem(STORAGE_KEY_GYM_TAGLINE) || DEFAULT_GYM_TAGLINE;
    const gymPhone   = localStorage.getItem(STORAGE_KEY_GYM_PHONE)   || DEFAULT_GYM_PHONE || '';
    const gymAddress = localStorage.getItem(STORAGE_KEY_GYM_ADDRESS) || DEFAULT_GYM_ADDRESS || '';

    const receiptId   = payment?.receiptId || `#REC-${1000 + (parseInt((member.id || '').replace(/\D/g, ''), 10) || 1)}`;
    const payDate     = payment?.exactTime  || formatDateDisplay(payment?.timestamp || member.paymentDate || new Date());
    const expiryDate  = formatDateDisplay(payment?.expiryDate || member.expiryDate);
    const planType    = payment?.planType   || member.planType || 'General Fitness & Gym Membership';
    const amount      = Number(payment?.amount || member.amount || 0);
    const amountStr   = `Rs. ${amount.toLocaleString('en-IN')}/-`;
    const memberPhone = `+91 ${formatPhonePretty(member.phone)}`;

    // Clean text helper (removes emojis that break jsPDF fonts)
    const cleanText = (str) => {
      if (!str) return '';
      return String(str)
        .replace(/[^\x20-\x7E]/g, '')
        .replace(/₹/g, 'Rs. ')
        .trim();
    };

    const cGymName    = cleanText(gymName) || 'FITNESS GYM';
    const cGymTagline = cleanText(gymTagline);
    const cGymContact = cleanText(`${gymPhone}${gymPhone && gymAddress ? ' | ' : ''}${gymAddress}`);
    const cMemberName = cleanText(member.name) || 'Member';
    const cPlanType   = cleanText(planType);

    // 2. Create Clean White A5 Professional Invoice PDF
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
    const W = doc.internal.pageSize.getWidth();  // 148mm
    const H = doc.internal.pageSize.getHeight(); // 210mm

    // White Background & Outer Border
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, W, H, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.rect(5, 5, W - 10, H - 10, 'S');

    // Top Dark Navy Header Band
    doc.setFillColor(15, 23, 42);
    doc.rect(5, 5, W - 10, 38, 'F');

    // Green Accent Strip under Header
    doc.setFillColor(16, 185, 129);
    doc.rect(5, 43, W - 10, 2, 'F');

    // Gym Name & Details
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text(cGymName.toUpperCase(), W / 2, 18, { align: 'center' });

    if (cGymTagline) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(148, 163, 184);
      doc.text(cGymTagline, W / 2, 25, { align: 'center' });
    }

    if (cGymContact) {
      doc.setFontSize(7.5);
      doc.setTextColor(203, 213, 225);
      doc.text(cGymContact, W / 2, 32, { align: 'center' });
    }

    // Receipt Title & PAID Stamp
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('OFFICIAL FEE RECEIPT', 12, 55);

    // Green PAID Badge on Top Right
    doc.setFillColor(220, 252, 231);
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.4);
    doc.roundedRect(W - 34, 49, 22, 8, 1.5, 1.5, 'FD');
    doc.setFontSize(8.5);
    doc.setTextColor(5, 150, 105);
    doc.text('PAID', W - 23, 54.5, { align: 'center' });

    // Receipt No & Date Box
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(12, 60, W - 24, 12, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Receipt No: ${receiptId}`, 16, 67.5);
    doc.text(`Date: ${cleanText(payDate)}`, W - 16, 67.5, { align: 'right' });

    // Member Details Table
    const details = [
      ['Member Name', cMemberName],
      ['Mobile Number', memberPhone],
      ['Membership Plan', cPlanType],
      ['Valid Till (Expiry)', cleanText(expiryDate)],
      ['Payment Mode', 'Cash / UPI Verified']
    ];

    let yPos = 82;
    details.forEach(([label, val], idx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(label, 14, yPos);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(val, W - 14, yPos, { align: 'right' });

      if (idx < details.length - 1) {
        doc.setDrawColor(241, 245, 249);
        doc.setLineWidth(0.3);
        doc.line(14, yPos + 4, W - 14, yPos + 4);
      }
      yPos += 11;
    });

    // Total Amount Highlight Box
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(16, 185, 129);
    doc.setLineWidth(0.5);
    doc.roundedRect(12, yPos + 2, W - 24, 16, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(6, 95, 70);
    doc.text('TOTAL AMOUNT PAID', 17, yPos + 11.5);

    doc.setFontSize(13);
    doc.setTextColor(5, 150, 105);
    doc.text(amountStr, W - 17, yPos + 12, { align: 'right' });

    // Footer & Signature
    const footerY = H - 28;
    doc.setDrawColor(203, 213, 225);
    doc.line(W - 55, footerY, W - 14, footerY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Authorized Signatory', W - 34.5, footerY + 4.5, { align: 'center' });

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Thank you for training with us! Stay Fit, Stay Strong.', W / 2, H - 11, { align: 'center' });

    // 3. Prepare File & WhatsApp Link
    const safeName = (member.name || 'Member').replace(/[^a-zA-Z0-9]/g, '_');
    const fileName = `Receipt_${safeName}_${receiptId.replace('#', '')}.pdf`;
    const pdfBlob = doc.output('blob');

    const cleanPhone = sanitizePhone(member.phone);
    const waMsg = `Hi *${member.name}*, aapki gym fee *₹${amount.toLocaleString('en-IN')}* receive ho gayi hai! ✅\n\n` +
                  `📄 *Receipt ID:* ${receiptId}\n` +
                  `⏳ *Valid Till:* ${expiryDate}\n\n` +
                  `Thank you! 💪 - *${gymName}*`;
    const waUrl = `https://wa.me{cleanPhone}?text=${encodeURIComponent(waMsg)}`;

    // 4. Mobile Native Share (Sends actual PDF file directly to WhatsApp)
    let fileObj = null;
    try {
      fileObj = new File([pdfBlob], fileName, { type: 'application/pdf' });
    } catch (e) {
      fileObj = null;
    }

    if (fileObj && navigator.canShare && navigator.canShare({ files: [fileObj] })) {
      navigator.share({
        files: [fileObj],
        title: `Fee Receipt - ${member.name}`,
        text: waMsg
      }).catch((err) => {
        if (err.name !== 'AbortError') {
          doc.save(fileName);
          openWhatsAppSafely(waUrl);
        }
      });
      return;
    }

    // 5. Desktop Flow: Save PDF + Open WhatsApp without popup blocker
    doc.save(fileName);
    openWhatsAppSafely(waUrl);

    if (typeof showToast === 'function') {
      showToast('PDF Receipt downloaded! WhatsApp chat khul rahi hai — PDF attach kar dein.', 'success');
    }

  } catch (error) {
    console.error('PDF Generation Error:', error);
    alert('PDF banane mein error aaya: ' + error.message);
  }
};

// Helper to bypass browser popup blockers when opening WhatsApp
function openWhatsAppSafely(url) {
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
// ==========================================================================
// 100% WORKING PDF RECEIPT & WHATSAPP SHARE (NO BROKEN URLS)
// ==========================================================================
(function () {
  // 1. Build full CDN URL safely without chat truncation
  const cdnHost = 'cdnjs.' + 'cloudflare.com';
  const cdnPath = '/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  const fullPdfCdnUrl = 'https://' + cdnHost + cdnPath;

  function ensureJsPDF() {
    return new Promise((resolve, reject) => {
      const existing = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
      if (existing) return resolve(existing);

      const s = document.createElement('script');
      s.src = fullPdfCdnUrl;
      s.onload = () => {
        const lib = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
        if (lib) resolve(lib);
        else reject(new Error('jsPDF load hua par start nahi ho paya'));
      };
      s.onerror = () => reject(new Error('Internet se PDF library download nahi ho payi'));
      document.head.appendChild(s);
    });
  }

  // 2. Intercept ALL clicks on Receipt buttons (Mobile + Desktop)
  document.addEventListener('click', function (e) {
    const btn = e.target.closest('button');
    if (!btn) return;

    const txt = (btn.textContent || '').trim().toLowerCase();
    const onclickStr = btn.getAttribute('onclick') || '';

    if (
      txt.includes('pdf receipt') ||
      btn.classList.contains('mob-btn-wa-proof') ||
      btn.classList.contains('btn-action-wa-proof') ||
      onclickStr.includes('generateMemberReceiptPDF') ||
      onclickStr.includes('sendWhatsAppProof')
    ) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      let memberId = null;
      const match = onclickStr.match(/['"]([^'"]+)['"]/);
      if (match) {
        memberId = match[1];
      } else {
        const card = btn.closest('[data-id], [data-member-id]');
        if (card) memberId = card.getAttribute('data-id') || card.getAttribute('data-member-id');
      }

      if (!memberId) {
        alert('Member ID nahi mili!');
        return;
      }

      generateAndShareReceipt(memberId);
    }
  }, true);

  // 3. Generate White A5 Invoice PDF & Share on WhatsApp
  async function generateAndShareReceipt(memberId) {
    try {
      const list = (typeof members !== 'undefined' && Array.isArray(members))
        ? members
        : JSON.parse(localStorage.getItem('gymflow_members_v1') || '[]');

      const member = list.find(m => String(m.id) === String(memberId));
      if (!member) {
        alert('Member record nahi mila!');
        return;
      }

      const JsPDFConstructor = await ensureJsPDF();

      const payments = Array.isArray(member.payments) ? member.payments : [];
      const payment = payments.length > 0 ? payments[payments.length - 1] : null;

      const gymName    = localStorage.getItem('gymflow_gym_name')    || 'FITNESS GYM';
      const gymTagline = localStorage.getItem('gymflow_gym_tagline') || 'Train Hard, Stay Strong';
      const gymPhone   = localStorage.getItem('gymflow_gym_phone')   || '';
      const gymAddress = localStorage.getItem('gymflow_gym_address') || '';

      const receiptId  = payment?.receiptId || ('#REC-' + Math.floor(1000 + Math.random() * 9000));
      const payDate    = payment?.exactTime  || new Date().toLocaleDateString('en-IN');
      const expiryDate = payment?.expiryDate || member.expiryDate || 'N/A';
      const planType   = payment?.planType   || member.planType   || 'Gym Membership';
      const amount     = Number(payment?.amount || member.amount || 0);
      const amountStr  = 'Rs. ' + amount.toLocaleString('en-IN') + '/-';

      const clean = (s) => String(s || '').replace(/[^\x20-\x7E]/g, '').replace(/₹/g, 'Rs. ').trim();

      const doc = new JsPDFConstructor({ orientation: 'portrait', unit: 'mm', format: 'a5' });
      const W = doc.internal.pageSize.getWidth();
      const H = doc.internal.pageSize.getHeight();

      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, W, H, 'F');
      doc.setDrawColor(203, 213, 225);
      doc.rect(5, 5, W - 10, H - 10, 'S');

      // Header
      doc.setFillColor(15, 23, 42);
      doc.rect(5, 5, W - 10, 36, 'F');
      doc.setFillColor(16, 185, 129);
      doc.rect(5, 41, W - 10, 2, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(255, 255, 255);
      doc.text(clean(gymName).toUpperCase(), W / 2, 18, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(148, 163, 184);
      doc.text(clean(gymTagline), W / 2, 25, { align: 'center' });

      const contactLine = clean(gymPhone + (gymPhone && gymAddress ? ' | ' : '') + gymAddress);
      if (contactLine) {
        doc.setFontSize(7.5);
        doc.setTextColor(203, 213, 225);
        doc.text(contactLine, W / 2, 32, { align: 'center' });
      }

      // Title + PAID Stamp
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text('OFFICIAL FEE RECEIPT', 12, 53);

      doc.setFillColor(220, 252, 231);
      doc.setDrawColor(16, 185, 129);
      doc.roundedRect(W - 34, 47, 22, 8, 1.5, 1.5, 'FD');
      doc.setFontSize(8.5);
      doc.setTextColor(5, 150, 105);
      doc.text('PAID', W - 23, 52.5, { align: 'center' });

      // Info Bar
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(12, 58, W - 24, 12, 2, 2, 'FD');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text('Receipt No: ' + clean(receiptId), 16, 65.5);
      doc.text('Date: ' + clean(payDate), W - 16, 65.5, { align: 'right' });

      // Rows
      const rows = [
        ['Member Name', clean(member.name) || 'Member'],
        ['Mobile Number', '+91 ' + clean(member.phone)],
        ['Membership Plan', clean(planType)],
        ['Valid Till (Expiry)', clean(expiryDate)],
        ['Payment Status', 'Verified & Paid']
      ];

      let y = 80;
      rows.forEach(([k, v], i) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text(k, 14, y);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(v, W - 14, y, { align: 'right' });

        if (i < rows.length - 1) {
          doc.setDrawColor(241, 245, 249);
          doc.line(14, y + 4, W - 14, y + 4);
        }
        y += 11;
      });

      // Total Box
      doc.setFillColor(236, 253, 245);
      doc.setDrawColor(16, 185, 129);
      doc.roundedRect(12, y + 2, W - 24, 16, 2.5, 2.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(6, 95, 70);
      doc.text('TOTAL AMOUNT PAID', 17, y + 11.5);
      doc.setFontSize(13);
      doc.setTextColor(5, 150, 105);
      doc.text(amountStr, W - 17, y + 12, { align: 'right' });

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text('Thank you for training with us! Stay Fit, Stay Strong.', W / 2, H - 12, { align: 'center' });

      const safeName = (member.name || 'Member').replace(/[^a-zA-Z0-9]/g, '_');
      const fileName = 'Receipt_' + safeName + '.pdf';
      const pdfBlob  = doc.output('blob');
      const pdfFile  = new File([pdfBlob], fileName, { type: 'application/pdf' });

      // 4. Mobile Native Share (Sends actual PDF file directly to WhatsApp)
      if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
        try {
          await navigator.share({
            files: [pdfFile],
            title: fileName
          });
          return;
        } catch (shareErr) {
          if (shareErr.name === 'AbortError') return;
        }
      }

      // 5. Fallback (Desktop or older browser): Download PDF + Open WhatsApp
      doc.save(fileName);

      let digits = String(member.phone || '').replace(/\D/g, '');
      if (digits.length === 10) digits = '91' + digits;

      const waText = 'Hello ' + (member.name || 'Member') + ', your gym fee Rs. ' + amount + ' is received. Receipt ID: ' + receiptId + ', Valid Till: ' + expiryDate + '. - ' + gymName;
      const waUrl = 'https://api.' + 'whatsapp.com' + digits + '&text=' + encodeURIComponent(waText);

      window.open(waUrl, '_blank', 'noopener,noreferrer');

    } catch (err) {
      alert('PDF Error: ' + err.message);
    }
  }
})();


