/* ================================================================
   JB'S 100 SACCO — Main App Routing & Utilities
   ================================================================ */

// Global Configuration
window.SACCOConfig = {
  name: "JB'S 100",
  currency: 'UGX',
  currencySymbol: 'UGX',
  formatCurrency: (amount) => {
    if (amount === undefined || amount === null) return 'UGX 0';
    return 'UGX ' + Number(amount).toLocaleString();
  },
  interestMethod: 'reducing', // 'flat' or 'reducing'
  loanProducts: ['Emergency Loan', 'Business Loan', 'School Fees Loan', 'Development Loan'],
  savingsTypes: ['Ordinary Savings', 'Fixed Deposit', 'Share Capital', 'Special Savings'],
  sharePrice: 100000,
  expenseCategories: ['Salaries', 'Rent', 'Utilities', 'Office Supplies', 'Transport', 'Marketing', 'Other'],
  collateralTypes: ['Land Title', 'Vehicle Logbook', 'Electronics', 'Household Items', 'Guarantor', 'Other']
};

window.App = (function() {
  const SECTIONS = ['dashboard', 'members', 'savings', 'loans', 'collateral', 'expenses', 'collection', 'reports', 'settings'];
  let currentSection = '';

  // DOM Elements
  const loaderEl = document.getElementById('global-loader');
  const toastContainer = document.getElementById('toast-container');
  const confirmModal = document.getElementById('confirm-modal');
  let confirmCallback = null;

  // --- UI Utilities ---

  const showLoader = () => loaderEl.classList.remove('hidden');
  const hideLoader = () => loaderEl.classList.add('hidden');

  const showModal = (id) => {
    const modal = document.getElementById(id);
    if (modal) {
      modal.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      // Re-initialize lucide icons inside the modal if new HTML was added
      if (window.lucide) lucide.createIcons({ root: modal });
    }
  };

  const hideModal = (id) => {
    const modal = document.getElementById(id);
    if (modal) {
      modal.classList.add('hidden');
      document.body.style.overflow = '';
    }
  };

  const toggleSidebar = () => {
    document.getElementById('sidebar').classList.toggle('open');
  };

  const toggleUserMenu = () => {
    const menu = document.getElementById('user-dropdown-menu');
    menu.classList.toggle('hidden');
  };

  // Close dropdowns when clicking outside
  document.addEventListener('click', (e) => {
    const userMenu = document.querySelector('.user-menu');
    if (userMenu && !userMenu.contains(e.target)) {
      document.getElementById('user-dropdown-menu')?.classList.add('hidden');
    }
  });

  const showToast = (message, type = 'info') => {
    if (!toastContainer) return;
    
    const icons = {
      success: 'check-circle',
      error: 'alert-circle',
      warning: 'alert-triangle',
      info: 'info'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <i data-lucide="${icons[type]}" class="toast-icon"></i>
      <span>${message}</span>
      <button class="toast-close"><i data-lucide="x"></i></button>
    `;

    toastContainer.appendChild(toast);
    if (window.lucide) lucide.createIcons({ root: toast });

    const closeBtn = toast.querySelector('.toast-close');
    
    const removeToast = () => {
      toast.classList.add('toast-out');
      setTimeout(() => toast.remove(), 300);
    };

    closeBtn.addEventListener('click', removeToast);
    setTimeout(removeToast, 4000);
  };

  const confirm = (message, onConfirm) => {
    if (!confirmModal) return;
    document.getElementById('confirm-message').textContent = message;
    confirmCallback = onConfirm;
    confirmModal.classList.remove('hidden');
  };

  const cancelConfirm = () => {
    if (confirmModal) confirmModal.classList.add('hidden');
    confirmCallback = null;
  };

  // Attach to confirm button
  document.addEventListener('DOMContentLoaded', () => {
    const okBtn = document.getElementById('confirm-ok-btn');
    if (okBtn) {
      okBtn.addEventListener('click', () => {
        if (confirmCallback) confirmCallback();
        cancelConfirm();
      });
    }
  });

  // --- Data Formatters & Generators ---

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return '-';
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute:'2-digit' });
  };

  const generateMemberId = async () => {
    if (!window.SaccoDB) return 'JB0001';
    const members = await window.SaccoDB.getAll('members');
    const count = members.length + 1;
    return `JB${count.toString().padStart(4, '0')}`;
  };

  const generateLoanNumber = async () => {
    if (!window.SaccoDB) return 'LN-001';
    const loans = await window.SaccoDB.getAll('loans');
    const year = new Date().getFullYear().toString().slice(2);
    const count = loans.length + 1;
    return `LN-${year}-${count.toString().padStart(4, '0')}`;
  };

  const generateAccountNumber = async () => {
    if (!window.SaccoDB) return 'SA-000001';
    const accs = await window.SaccoDB.getAll('savings_accounts');
    const count = accs.length + 1;
    return `SA-${count.toString().padStart(6, '0')}`;
  };

  // --- Navigation Router ---

  const navigate = (section) => {
    if (!SECTIONS.includes(section)) section = 'dashboard';
    
    // Update active nav link
    document.querySelectorAll('.nav-item').forEach(el => {
      if (el.dataset.section === section) {
        el.classList.add('active');
      } else {
        el.classList.remove('active');
      }
    });

    // Update Topbar title
    const activeNav = document.querySelector(`.nav-item[data-section="${section}"]`);
    const titleEl = document.getElementById('topbar-title');
    if (titleEl && activeNav) {
      titleEl.textContent = activeNav.querySelector('span').textContent;
    }

    // Hide all panels, show target
    SECTIONS.forEach(sec => {
      const el = document.getElementById(`section-${sec}`);
      if (el) {
        if (sec === section) {
          el.classList.add('active');
        } else {
          el.classList.remove('active');
        }
      }
    });

    // Close sidebar on mobile
    if (window.innerWidth <= 768) {
      document.getElementById('sidebar')?.classList.remove('open');
    }

    currentSection = section;
    window.location.hash = section;

    // Call module init/render functions dynamically
    loadModuleData(section);
  };

  const loadModuleData = (section) => {
    switch (section) {
      case 'dashboard':
        renderDashboard();
        break;
      case 'members':
        if (window.MembersModule) window.MembersModule.init();
        break;
      case 'savings':
        if (window.SavingsModule) window.SavingsModule.init();
        break;
      case 'loans':
        if (window.LoansModule) window.LoansModule.init();
        break;
      case 'collateral':
        if (window.CollateralModule) window.CollateralModule.init();
        break;
      case 'expenses':
        if (window.ExpensesModule) window.ExpensesModule.init();
        break;
      case 'collection':
        if (window.CollectionModule) window.CollectionModule.init();
        break;
      case 'reports':
        if (window.ReportsModule) window.ReportsModule.init();
        break;
      case 'settings':
        if (window.SettingsModule) window.SettingsModule.init();
        break;
    }
  };

  // --- Dashboard Rendering ---

  const renderDashboard = async () => {
    const container = document.getElementById('dashboard-content');
    if (!container) return;

    if (!window.SaccoDB) {
      container.innerHTML = `<div class="empty-state">Database not initialized yet.</div>`;
      return;
    }

    // Fetch data for stats
    try {
      const members = await window.SaccoDB.getAll('members');
      const accounts = await window.SaccoDB.getAll('savings_accounts');
      const loans = await window.SaccoDB.getAll('loans');
      const txs = await window.SaccoDB.getAll('savings_transactions');
      
      const activeMembers = members.filter(m => m.status === 'Active').length;
      
      const totalSavings = accounts.reduce((sum, acc) => sum + (Number(acc.balance) || 0), 0);
      
      const activeLoans = loans.filter(l => ['Active', 'Overdue'].includes(l.status));
      const totalDisbursed = loans.reduce((sum, l) => sum + (Number(l.principal) || 0), 0);
      
      // Calculate NPL (Non-performing loans - overdue)
      const overdueLoans = loans.filter(l => l.status === 'Overdue');
      const nplRatio = activeLoans.length > 0 ? ((overdueLoans.length / activeLoans.length) * 100).toFixed(1) : 0;

      // Render Dashboard HTML
      container.innerHTML = `
        <div class="stats-grid">
          <div class="stat-card cyan">
            <div class="stat-card-top">
              <div class="stat-icon cyan"><i data-lucide="users"></i></div>
              <div class="stat-trend up"><i data-lucide="trending-up"></i></div>
            </div>
            <div class="stat-value">${activeMembers}</div>
            <div class="stat-label">Active Members</div>
            <div class="stat-sub">Out of ${members.length} total</div>
          </div>
          
          <div class="stat-card purple">
            <div class="stat-card-top">
              <div class="stat-icon purple"><i data-lucide="piggy-bank"></i></div>
            </div>
            <div class="stat-value">${window.SACCOConfig.formatCurrency(totalSavings)}</div>
            <div class="stat-label">Total Savings Portfolio</div>
            <div class="stat-sub">${accounts.length} Accounts</div>
          </div>
          
          <div class="stat-card green">
            <div class="stat-card-top">
              <div class="stat-icon green"><i data-lucide="banknote"></i></div>
            </div>
            <div class="stat-value">${window.SACCOConfig.formatCurrency(totalDisbursed)}</div>
            <div class="stat-label">Total Disbursed Loans</div>
            <div class="stat-sub">${activeLoans.length} Active Loans</div>
          </div>
          
          <div class="stat-card red">
            <div class="stat-card-top">
              <div class="stat-icon red"><i data-lucide="alert-triangle"></i></div>
              ${nplRatio > 5 ? `<div class="stat-trend down"><i data-lucide="alert-circle"></i> High</div>` : ''}
            </div>
            <div class="stat-value">${nplRatio}%</div>
            <div class="stat-label">NPL Ratio (Overdue)</div>
            <div class="stat-sub">${overdueLoans.length} loans in arrears</div>
          </div>
        </div>

        <div class="charts-grid">
          <div class="chart-card">
            <div class="chart-card-header">
              <h3 class="chart-card-title">Loan Portfolio by Product</h3>
            </div>
            <div class="chart-card-body">
              <div class="chart-container">
                <canvas id="loanPortfolioChart"></canvas>
              </div>
            </div>
          </div>
          
          <div class="activity-feed-wrap">
            <div class="activity-feed-header">
              <h3 class="chart-card-title">Recent Transactions</h3>
              <button class="btn btn-ghost btn-sm" onclick="App.navigate('savings')">View All</button>
            </div>
            <ul class="activity-feed" id="recent-activity-list">
              <!-- Populated below -->
            </ul>
          </div>
        </div>
      `;

      if (window.lucide) lucide.createIcons({ root: container });

      // Populate Recent Activity
      const activityList = document.getElementById('recent-activity-list');
      
      // Combine savings txs and latest loans for activity feed
      const recentLoans = loans.map(l => ({
        id: l.id,
        date: l.disbursementDate || l.createdAt,
        type: 'loan',
        title: `Loan Disbursed: ${l.loanNumber}`,
        desc: `To Member: ${l.memberId}`,
        amount: l.principal
      }));
      
      const recentTxs = txs.map(t => ({
        id: t.id,
        date: t.date,
        type: t.type.toLowerCase(), // 'deposit' or 'withdrawal'
        title: `${t.type} via ${t.receivedBy || 'Cash'}`,
        desc: `Acc: ${t.accountId}`,
        amount: t.amount
      }));
      
      const allActivity = [...recentLoans, ...recentTxs]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 5);

      if (allActivity.length === 0) {
        activityList.innerHTML = `<li class="activity-item"><div class="activity-info"><div class="activity-title text-muted">No recent activity</div></div></li>`;
      } else {
        activityList.innerHTML = allActivity.map(act => {
          let iconClass = 'deposit';
          let iconSvg = '<i data-lucide="arrow-down-left"></i>';
          let amountClass = 'credit';
          let prefix = '+';
          
          if (act.type === 'withdrawal') {
            iconClass = 'withdraw';
            iconSvg = '<i data-lucide="arrow-up-right"></i>';
            amountClass = 'debit';
            prefix = '-';
          } else if (act.type === 'loan') {
            iconClass = 'loan';
            iconSvg = '<i data-lucide="banknote"></i>';
            amountClass = 'debit';
            prefix = '';
          }

          return `
            <li class="activity-item">
              <div class="activity-icon ${iconClass}">
                ${iconSvg}
              </div>
              <div class="activity-info">
                <div class="activity-title">${act.title}</div>
                <div class="activity-sub">${act.desc} &bull; ${formatDate(act.date)}</div>
              </div>
              <div class="activity-amount ${amountClass}">
                ${prefix}${window.SACCOConfig.formatCurrency(act.amount)}
              </div>
            </li>
          `;
        }).join('');
        if (window.lucide) lucide.createIcons({ root: activityList });
      }

      // Render Chart (if Chart.js is loaded)
      if (window.Chart) {
        // Group loans by product
        const productCounts = {};
        window.SACCOConfig.loanProducts.forEach(p => productCounts[p] = 0);
        loans.forEach(l => {
          if (productCounts[l.product] !== undefined) productCounts[l.product]++;
          else productCounts[l.product] = 1; // custom product
        });
        
        const labels = Object.keys(productCounts).filter(k => productCounts[k] > 0);
        const data = labels.map(k => productCounts[k]);
        
        if (data.length > 0) {
          const ctx = document.getElementById('loanPortfolioChart').getContext('2d');
          new Chart(ctx, {
            type: 'doughnut',
            data: {
              labels: labels,
              datasets: [{
                data: data,
                backgroundColor: ['#00d4ff', '#7c3aed', '#10b981', '#f59e0b', '#ef4444'],
                borderWidth: 0,
                hoverOffset: 4
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: { position: 'right', labels: { color: '#94a3b8', font: { family: 'Inter' } } }
              },
              cutout: '70%'
            }
          });
        }
      }

    } catch (error) {
      console.error("Dashboard render error:", error);
      container.innerHTML = `<div class="alert alert-error"><i data-lucide="alert-circle"></i> Failed to load dashboard data.</div>`;
    }
  };

  // --- Initialization ---

  const init = async () => {
    // 1. Check Auth (for app.html)
    if (window.location.pathname.endsWith('app.html')) {
      if (!window.Auth || !window.Auth.requireAuth()) return;
      
      // Update topbar date
      const dateEl = document.getElementById('topbar-date');
      if (dateEl) {
        dateEl.textContent = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
      }
    }

    // 2. Init DB
    if (window.SaccoDB) {
      try {
        await window.SaccoDB.init();
        if (window.Auth) await window.Auth.initUsersStore();
      } catch (e) {
        showToast('Database initialization failed', 'error');
        console.error(e);
      }
    }

    // 3. Init Firebase Sync
    if (window.FirebaseSync) {
      await window.FirebaseSync.init();
      // Listeners for sync badge are set inside FirebaseSync
    }

    // 4. Handle Routing
    if (window.location.pathname.endsWith('app.html')) {
      // Check hash
      const hash = window.location.hash.replace('#', '');
      if (hash && SECTIONS.includes(hash)) {
        navigate(hash);
      } else {
        navigate('dashboard');
      }

      // Listen for browser back/forward
      window.addEventListener('hashchange', () => {
        const hash = window.location.hash.replace('#', '');
        if (hash && hash !== currentSection && SECTIONS.includes(hash)) {
          navigate(hash);
        }
      });
    }

    // Replace icons
    if (window.lucide) lucide.createIcons();
  };

  // Run on load
  document.addEventListener('DOMContentLoaded', init);

  return {
    navigate,
    showModal,
    hideModal,
    toggleSidebar,
    toggleUserMenu,
    showToast,
    showLoader,
    hideLoader,
    confirm,
    cancelConfirm,
    formatDate,
    formatDateTime,
    generateMemberId,
    generateLoanNumber,
    generateAccountNumber
  };
})();
