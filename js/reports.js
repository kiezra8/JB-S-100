/* ================================================================
   JB'S 100 SACCO — Reports Module
   ================================================================ */

window.ReportsModule = (function() {
  const containerId = 'reports-content';
  let dbData = {};

  const init = async () => {
    await fetchAllData();
    render();
  };

  const fetchAllData = async () => {
    if (!window.SaccoDB) return;
    App.showLoader();
    try {
      dbData = {
        members: await window.SaccoDB.getAll('members'),
        savingsAccounts: await window.SaccoDB.getAll('savings_accounts'),
        savingsTx: await window.SaccoDB.getAll('savings_transactions'),
        loans: await window.SaccoDB.getAll('loans'),
        loanRepayments: await window.SaccoDB.getAll('loan_repayments'),
        expenses: await window.SaccoDB.getAll('expenses'),
        auditLogs: await window.SaccoDB.getAll('audit_log')
      };
      // Sort audit logs desc
      dbData.auditLogs.sort((a,b) => new Date(b.date) - new Date(a.date));
    } catch (e) {
      console.error(e);
      App.showToast("Failed to load data for reports", "error");
    } finally {
      App.hideLoader();
    }
  };

  const render = () => {
    const container = document.getElementById(containerId);
    if (!container) return;

    let html = `
      <div class="module-header no-print">
        <div>
          <h2 class="module-title">Reports & Audit</h2>
          <p class="module-subtitle">Generate financial statements and system audit trails.</p>
        </div>
        <div class="module-actions" style="display:flex; gap:10px;">
          <div class="dropdown">
            <button class="btn btn-outline" onclick="document.getElementById('export-menu').classList.toggle('hidden')">
              <i data-lucide="download"></i> Export Options <i data-lucide="chevron-down"></i>
            </button>
            <div id="export-menu" class="dropdown-menu hidden" style="position:absolute; right:0; top:45px; z-index:100; min-width:200px;">
              <a class="dropdown-item" onclick="ReportsModule.exportPDF()"><i data-lucide="file-text"></i> Download PDF</a>
              <a class="dropdown-item" onclick="ReportsModule.exportExcel()"><i data-lucide="table"></i> Export to Excel</a>
              <div class="dropdown-divider"></div>
              <a class="dropdown-item" onclick="ReportsModule.shareReport()"><i data-lucide="share-2"></i> Share (WhatsApp/Email)</a>
            </div>
          </div>
          <button class="btn btn-primary" onclick="window.print()">
            <i data-lucide="printer"></i> Print
          </button>
        </div>
      </div>

      <div class="report-selector no-print">
        <div class="report-type-card active" onclick="ReportsModule.selectReport('comprehensive', this)">
          <i data-lucide="pie-chart"></i>
          <span>Comprehensive</span>
        </div>
        <div class="report-type-card" onclick="ReportsModule.selectReport('portfolio', this)">
          <i data-lucide="briefcase"></i>
          <span>Loan Portfolio</span>
        </div>
        <div class="report-type-card" onclick="ReportsModule.selectReport('income', this)">
          <i data-lucide="trending-up"></i>
          <span>Income / Expense</span>
        </div>
        <div class="report-type-card" onclick="ReportsModule.selectReport('members', this)">
          <i data-lucide="users"></i>
          <span>Member Stats</span>
        </div>
        <div class="report-type-card" onclick="ReportsModule.selectReport('audit', this)">
          <i data-lucide="shield"></i>
          <span>System Audit Log</span>
        </div>
      </div>

      <div class="card card-body print-friendly" id="report-view-container">
        <!-- Rendered dynamically via JS -->
      </div>
    `;

    container.innerHTML = html;
    if (window.lucide) lucide.createIcons({ root: container });

    // Initial render
    renderComprehensiveReport();
  };

  const selectReport = (type, el) => {
    document.querySelectorAll('.report-type-card').forEach(c => c.classList.remove('active'));
    el.classList.add('active');

    switch(type) {
      case 'comprehensive': renderComprehensiveReport(); break;
      case 'portfolio': renderPortfolioReport(); break;
      case 'income': renderIncomeReport(); break;
      case 'members': renderMembersReport(); break;
      case 'audit': renderAuditReport(); break;
    }
    // Close export menu if open
    document.getElementById('export-menu')?.classList.add('hidden');
  };

  const renderComprehensiveReport = () => {
    const rc = document.getElementById('report-view-container');
    
    const totalSavings = dbData.savingsAccounts.reduce((sum, a) => sum + (Number(a.balance)||0), 0);
    const activeLoans = dbData.loans.filter(l => ['Active','Overdue'].includes(l.status));
    const totalLoanBal = activeLoans.reduce((sum, l) => sum + (Number(l.balance)||0), 0);
    const totalDisbursed = dbData.loans.filter(l => !['Pending','Rejected'].includes(l.status)).reduce((sum, l) => sum + (Number(l.principal)||0), 0);
    const totalExpenses = dbData.expenses.reduce((sum, e) => sum + (Number(e.amount)||0), 0);
    const totalIncome = dbData.loanRepayments.reduce((sum, r) => sum + (Number(r.amount)||0), 0); // Simplified income = loan payments received for now

    rc.innerHTML = `
      <div class="print-header">
        <h1>${window.SACCOConfig.name}</h1>
        <p>Comprehensive Financial Summary - ${App.formatDate(new Date())}</p>
      </div>
      <h3 class="mb-4 text-center text-xl font-bold no-print">Comprehensive Financial Summary</h3>
      
      <div class="financial-grid">
        <div>
          <h4 class="report-section-title">Assets & Portfolio</h4>
          <table class="report-summary-table">
            <tbody>
              <tr><td>Cash & Bank (Estimated)</td><td class="text-right">${window.SACCOConfig.formatCurrency(totalSavings - totalDisbursed + totalIncome - totalExpenses)}</td></tr>
              <tr><td>Total Loan Portfolio (Outstanding)</td><td class="text-right">${window.SACCOConfig.formatCurrency(totalLoanBal)}</td></tr>
              <tr class="total-row"><td>Total Assets</td><td class="text-right text-cyan">${window.SACCOConfig.formatCurrency(totalSavings - totalDisbursed + totalIncome - totalExpenses + totalLoanBal)}</td></tr>
            </tbody>
          </table>
        </div>
        <div>
          <h4 class="report-section-title">Liabilities & Equity</h4>
          <table class="report-summary-table">
            <tbody>
              <tr><td>Members Savings Deposits</td><td class="text-right">${window.SACCOConfig.formatCurrency(totalSavings)}</td></tr>
              <tr><td>Retained Earnings / Surplus</td><td class="text-right">${window.SACCOConfig.formatCurrency(totalIncome - totalExpenses)}</td></tr>
              <tr class="total-row"><td>Total Liabilities & Equity</td><td class="text-right text-cyan">${window.SACCOConfig.formatCurrency(totalSavings + (totalIncome - totalExpenses))}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <h4 class="report-section-title mt-8">Key Performance Indicators</h4>
      <div class="mini-stats no-print" style="margin-bottom:0;">
        <div class="mini-stat"><div class="mini-stat-value">${dbData.members.filter(m=>m.status==='Active').length}</div><div class="mini-stat-label">Active Members</div></div>
        <div class="mini-stat"><div class="mini-stat-value">${activeLoans.length}</div><div class="mini-stat-label">Active Loans</div></div>
        <div class="mini-stat"><div class="mini-stat-value text-red">${dbData.loans.filter(l=>l.status==='Overdue').length}</div><div class="mini-stat-label">Loans in Arrears</div></div>
      </div>
    `;
  };

  const renderPortfolioReport = () => {
    const rc = document.getElementById('report-view-container');
    
    const active = dbData.loans.filter(l=>l.status==='Active');
    const overdue = dbData.loans.filter(l=>l.status==='Overdue');
    const closed = dbData.loans.filter(l=>l.status==='Closed');
    
    const activeBal = active.reduce((s,l)=>s+(Number(l.balance)||0), 0);
    const overdueBal = overdue.reduce((s,l)=>s+(Number(l.balance)||0), 0);
    
    const productStats = {};
    window.SACCOConfig.loanProducts.forEach(p => productStats[p] = { count:0, value:0 });
    dbData.loans.forEach(l => {
      if(!productStats[l.product]) productStats[l.product] = {count:0, value:0};
      productStats[l.product].count++;
      productStats[l.product].value += Number(l.principal)||0;
    });

    rc.innerHTML = `
      <div class="print-header">
        <h1>${window.SACCOConfig.name}</h1>
        <p>Loan Portfolio Report - ${App.formatDate(new Date())}</p>
      </div>
      <h3 class="mb-4 text-center text-xl font-bold no-print">Loan Portfolio Report</h3>

      <div class="grid" style="grid-template-columns: 1fr 1fr; gap: 30px;">
        <div>
          <h4 class="report-section-title">Portfolio Status</h4>
          <table class="report-summary-table">
            <thead><tr><th>Status</th><th>Count</th><th class="text-right">Outstanding Bal.</th></tr></thead>
            <tbody>
              <tr><td>Active (Performing)</td><td>${active.length}</td><td class="text-right text-green">${window.SACCOConfig.formatCurrency(activeBal)}</td></tr>
              <tr><td>Overdue (Non-Performing)</td><td>${overdue.length}</td><td class="text-right text-red">${window.SACCOConfig.formatCurrency(overdueBal)}</td></tr>
              <tr><td>Closed (Fully Paid)</td><td>${closed.length}</td><td class="text-right">-</td></tr>
              <tr class="total-row"><td>Total Portfolio</td><td>${active.length+overdue.length}</td><td class="text-right">${window.SACCOConfig.formatCurrency(activeBal+overdueBal)}</td></tr>
            </tbody>
          </table>
          <p class="mt-2 text-sm"><strong>NPL Ratio:</strong> ${active.length+overdue.length > 0 ? ((overdue.length / (active.length+overdue.length))*100).toFixed(1) : 0}%</p>
        </div>

        <div>
          <h4 class="report-section-title">Disbursement by Product (All Time)</h4>
          <table class="report-summary-table">
            <thead><tr><th>Product</th><th>Count</th><th class="text-right">Total Disbursed</th></tr></thead>
            <tbody>
              ${Object.keys(productStats).map(p => `
                <tr><td>${p}</td><td>${productStats[p].count}</td><td class="text-right">${window.SACCOConfig.formatCurrency(productStats[p].value)}</td></tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  };

  const renderIncomeReport = () => {
    const rc = document.getElementById('report-view-container');
    
    // Group expenses by category
    const expStats = {};
    window.SACCOConfig.expenseCategories.forEach(c => expStats[c] = 0);
    let totalExp = 0;
    dbData.expenses.forEach(e => {
      if(!expStats[e.category]) expStats[e.category] = 0;
      expStats[e.category] += Number(e.amount)||0;
      totalExp += Number(e.amount)||0;
    });

    const totalIncome = dbData.loanRepayments.reduce((sum, r) => sum + (Number(r.amount)||0), 0);

    rc.innerHTML = `
      <div class="print-header">
        <h1>${window.SACCOConfig.name}</h1>
        <p>Income & Expenditure Statement - All Time</p>
      </div>
      <h3 class="mb-4 text-center text-xl font-bold no-print">Income & Expenditure</h3>

      <div class="financial-grid">
        <div>
          <h4 class="report-section-title">Income Streams</h4>
          <table class="report-summary-table">
            <tbody>
              <tr><td>Loan Repayments Received</td><td class="text-right">${window.SACCOConfig.formatCurrency(totalIncome)}</td></tr>
              <tr><td>Fines & Penalties</td><td class="text-right">UGX 0</td></tr>
              <tr><td>Registration Fees</td><td class="text-right">UGX 0</td></tr>
              <tr class="total-row"><td>Total Gross Income</td><td class="text-right text-green">${window.SACCOConfig.formatCurrency(totalIncome)}</td></tr>
            </tbody>
          </table>
        </div>

        <div>
          <h4 class="report-section-title">Operating Expenses</h4>
          <table class="report-summary-table">
            <tbody>
              ${Object.keys(expStats).map(c => `
                <tr><td>${c}</td><td class="text-right">${window.SACCOConfig.formatCurrency(expStats[c])}</td></tr>
              `).join('')}
              <tr class="total-row"><td>Total Operating Expenses</td><td class="text-right text-red">${window.SACCOConfig.formatCurrency(totalExp)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      
      <div class="mt-8 text-center" style="background:var(--bg-secondary); padding:var(--sp-4); border-radius:var(--r-md); border:1px solid var(--border-color);">
        <h3 class="text-lg mb-2">Net Surplus / (Deficit)</h3>
        <div class="text-3xl font-bold ${totalIncome-totalExp >= 0 ? 'text-green' : 'text-red'}">
          ${window.SACCOConfig.formatCurrency(totalIncome - totalExp)}
        </div>
      </div>
    `;
  };

  const renderMembersReport = () => {
    const rc = document.getElementById('report-view-container');
    
    const total = dbData.members.length;
    const active = dbData.members.filter(m=>m.status==='Active').length;
    const inactive = dbData.members.filter(m=>m.status==='Inactive').length;
    const males = dbData.members.filter(m=>m.gender==='M').length;
    const females = dbData.members.filter(m=>m.gender==='F').length;

    rc.innerHTML = `
      <div class="print-header">
        <h1>${window.SACCOConfig.name}</h1>
        <p>Membership Statistics - ${App.formatDate(new Date())}</p>
      </div>
      <h3 class="mb-4 text-center text-xl font-bold no-print">Membership Statistics</h3>

      <div class="grid" style="grid-template-columns: 1fr 1fr; gap: 30px;">
        <table class="report-summary-table">
          <thead><tr><th colspan="2">Status Breakdown</th></tr></thead>
          <tbody>
            <tr><td>Active Members</td><td class="text-right">${active}</td></tr>
            <tr><td>Inactive Members</td><td class="text-right">${inactive}</td></tr>
            <tr class="total-row"><td>Total Registered</td><td class="text-right">${total}</td></tr>
          </tbody>
        </table>

        <table class="report-summary-table">
          <thead><tr><th colspan="2">Demographics</th></tr></thead>
          <tbody>
            <tr><td>Male</td><td class="text-right">${males}</td></tr>
            <tr><td>Female</td><td class="text-right">${females}</td></tr>
            <tr class="total-row"><td>Total</td><td class="text-right">${males+females}</td></tr>
          </tbody>
        </table>
      </div>
    `;
  };

  const renderAuditReport = () => {
    const rc = document.getElementById('report-view-container');
    const logs = dbData.auditLogs || [];

    rc.innerHTML = `
      <div class="print-header">
        <h1>${window.SACCOConfig.name}</h1>
        <p>System Audit Trail - ${App.formatDate(new Date())}</p>
      </div>
      <h3 class="mb-4 text-center text-xl font-bold no-print">System Audit Log</h3>

      <table class="data-table" id="audit-table">
        <thead>
          <tr>
            <th>Date & Time</th>
            <th>User</th>
            <th>Action</th>
            <th>Module</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          ${logs.length === 0 ? '<tr><td colspan="5" class="text-center">No audit logs found.</td></tr>' : ''}
          ${logs.map(log => `
            <tr>
              <td class="text-xs text-muted">${App.formatDateTime(log.date)}</td>
              <td class="font-medium">${log.user}</td>
              <td><span class="badge ${log.action === 'Deleted' ? 'badge-danger' : log.action === 'Updated' ? 'badge-warning' : 'badge-success'}">${log.action}</span></td>
              <td class="text-xs">${log.storeName}</td>
              <td class="text-sm">${log.details} <span class="text-muted text-xs">(${log.dataId})</span></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  };

  // --- Export Utilities ---

  const exportPDF = () => {
    if (!window.html2pdf) return App.showToast("PDF Library not loaded", "error");
    App.showLoader();
    const element = document.getElementById('report-view-container');
    const opt = {
      margin:       0.5,
      filename:     `JBS100_Report_${new Date().toISOString().split('T')[0]}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true },
      jsPDF:        { unit: 'in', format: 'letter', orientation: 'landscape' }
    };

    html2pdf().set(opt).from(element).save().then(() => {
      App.hideLoader();
      App.showToast("PDF Downloaded", "success");
    }).catch(e => {
      App.hideLoader();
      App.showToast("PDF Export failed", "error");
    });
  };

  const exportExcel = () => {
    if (!window.XLSX) return App.showToast("Excel Library not loaded", "error");
    App.showLoader();
    try {
      const tables = document.getElementById('report-view-container').querySelectorAll('table');
      if (tables.length === 0) {
        App.hideLoader();
        return App.showToast("No data to export", "warning");
      }

      const wb = XLSX.utils.book_new();
      
      tables.forEach((table, i) => {
        const ws = XLSX.utils.table_to_sheet(table);
        XLSX.utils.book_append_sheet(wb, ws, `Data_${i+1}`);
      });

      XLSX.writeFile(wb, `JBS100_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
      App.showToast("Excel Downloaded", "success");
    } catch(e) {
      console.error(e);
      App.showToast("Excel Export failed", "error");
    } finally {
      App.hideLoader();
    }
  };

  const shareReport = async () => {
    // We will generate the PDF as a Blob to share it natively
    if (!navigator.canShare || !navigator.share) {
      App.showToast("Your device doesn't support native sharing. Falling back to download.", "info");
      return exportPDF();
    }

    if (!window.html2pdf) return App.showToast("PDF Library not loaded", "error");

    App.showLoader();
    App.showToast("Preparing document for sharing...", "info");

    const element = document.getElementById('report-view-container');
    const opt = {
      margin:       0.5,
      filename:     `JBS100_Report_${new Date().toISOString().split('T')[0]}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2 },
      jsPDF:        { unit: 'in', format: 'letter', orientation: 'landscape' }
    };

    try {
      // Generate PDF as Blob
      const pdfBlob = await html2pdf().set(opt).from(element).output('blob');
      const file = new File([pdfBlob], opt.filename, { type: 'application/pdf' });

      App.hideLoader();

      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "JB'S 100 SACCO Report",
          text: "Here is the latest report from JB'S 100 SACCO system."
        });
      } else {
        App.showToast("File sharing not supported. Downloading instead.", "info");
        exportPDF();
      }
    } catch (error) {
      console.error("Sharing failed", error);
      App.hideLoader();
      if (error.name !== 'AbortError') { // User didn't just cancel the share sheet
        App.showToast("Failed to share file", "error");
      }
    }
  };

  // Close dropdown if clicking outside
  document.addEventListener('click', (e) => {
    const d = document.getElementById('export-menu');
    if (d && !d.classList.contains('hidden') && !e.target.closest('.dropdown')) {
      d.classList.add('hidden');
    }
  });

  return { init, selectReport, exportPDF, exportExcel, shareReport };
})();
