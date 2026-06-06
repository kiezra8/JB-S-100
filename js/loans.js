/* ================================================================
   JB'S 100 SACCO — Loans Module
   ================================================================ */

window.LoansModule = (function() {
  const containerId = 'loans-content';
  let loansList = [];
  let membersMap = {};

  const init = async () => {
    await checkOverdueLoans(); // Update status before rendering
    await fetchData();
    render();
  };

  const fetchData = async () => {
    if (!window.SaccoDB) return;
    try {
      const members = await window.SaccoDB.getAll('members');
      members.forEach(m => membersMap[m.id] = `${m.firstName} ${m.lastName}`);
      loansList = await window.SaccoDB.getAll('loans');
      loansList.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
    } catch (e) {
      console.error(e);
      App.showToast("Failed to load loans", "error");
    }
  };

  const checkOverdueLoans = async () => {
    if (!window.SaccoDB) return;
    try {
      const allLoans = await window.SaccoDB.getAll('loans');
      const today = new Date();
      let updated = false;

      for (const loan of allLoans) {
        if (loan.status === 'Active' && loan.dueDate) {
          const dueDate = new Date(loan.dueDate);
          if (dueDate < today && loan.balance > 0) {
            loan.status = 'Overdue';
            await window.SaccoDB.update('loans', loan);
            updated = true;
          }
        }
      }
      if(updated) console.log("Updated overdue loans status");
    } catch (e) { console.error("checkOverdueLoans error", e); }
  };

  const render = (filter = 'All') => {
    const container = document.getElementById(containerId);
    if (!container) return;

    let displayLoans = loansList;
    if (filter !== 'All') {
      displayLoans = loansList.filter(l => l.status === filter);
    }

    const activeCount = loansList.filter(l => l.status === 'Active').length;
    const overdueCount = loansList.filter(l => l.status === 'Overdue').length;
    const totalDisbursed = loansList.filter(l => l.status !== 'Pending' && l.status !== 'Rejected').reduce((sum, l) => sum + Number(l.principal), 0);
    const totalBalance = loansList.filter(l => l.status === 'Active' || l.status === 'Overdue').reduce((sum, l) => sum + Number(l.balance), 0);

    let html = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Loans</h2>
          <p class="module-subtitle">Manage loan applications, approvals, and repayments.</p>
        </div>
        <div class="module-actions">
          <button class="btn btn-primary" onclick="LoansModule.showApplicationForm()">
            <i data-lucide="plus"></i> New Application
          </button>
        </div>
      </div>

      <div class="mini-stats">
        <div class="mini-stat">
          <div class="mini-stat-value text-green">${window.SACCOConfig.formatCurrency(totalDisbursed)}</div>
          <div class="mini-stat-label">Total Disbursed</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-value text-amber">${window.SACCOConfig.formatCurrency(totalBalance)}</div>
          <div class="mini-stat-label">Outstanding Balance</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-value text-cyan">${activeCount}</div>
          <div class="mini-stat-label">Active Loans</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-value text-red">${overdueCount}</div>
          <div class="mini-stat-label">Overdue</div>
        </div>
      </div>

      <div class="data-table-card">
        <div class="card-header" style="flex-wrap:wrap; gap:10px;">
          <div class="tab-group">
            <button class="tab-btn ${filter==='All'?'active':''}" onclick="LoansModule.render('All')">All</button>
            <button class="tab-btn ${filter==='Pending'?'active':''}" onclick="LoansModule.render('Pending')">Pending</button>
            <button class="tab-btn ${filter==='Active'?'active':''}" onclick="LoansModule.render('Active')">Active</button>
            <button class="tab-btn ${filter==='Overdue'?'active':''}" onclick="LoansModule.render('Overdue')">Overdue</button>
            <button class="tab-btn ${filter==='Closed'?'active':''}" onclick="LoansModule.render('Closed')">Closed</button>
          </div>
          <div class="search-box">
            <i data-lucide="search" class="search-icon"></i>
            <input type="text" id="loans-search" placeholder="Search loans..." oninput="LoansModule.search(this.value)">
          </div>
        </div>
        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>Loan #</th>
                <th>Member</th>
                <th>Product</th>
                <th class="text-right">Principal</th>
                <th class="text-right">Balance</th>
                <th>Due Date</th>
                <th>Status</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody id="loans-table-body">
              ${renderTableRows(displayLoans)}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.innerHTML = html;
    if (window.lucide) lucide.createIcons({ root: container });
  };

  const renderTableRows = (loans) => {
    if (loans.length === 0) {
      return `<tr><td colspan="8" class="text-center text-muted py-6">No loans found.</td></tr>`;
    }

    return loans.map(l => {
      const memberName = membersMap[l.memberId] || 'Unknown Member';
      
      let statusBadge = '';
      let rowClass = '';
      if(l.status === 'Pending') statusBadge = `<span class="badge badge-warning">Pending</span>`;
      else if(l.status === 'Active') statusBadge = `<span class="badge badge-info">Active</span>`;
      else if(l.status === 'Closed') statusBadge = `<span class="badge badge-success">Closed</span>`;
      else if(l.status === 'Rejected') statusBadge = `<span class="badge badge-muted">Rejected</span>`;
      else if(l.status === 'Overdue') {
        statusBadge = `<span class="badge badge-danger">Overdue</span>`;
        rowClass = 'overdue-row';
      }

      return `
        <tr class="${rowClass}">
          <td class="font-medium">${l.loanNumber}</td>
          <td>${memberName}</td>
          <td>${l.product}</td>
          <td class="text-right">${window.SACCOConfig.formatCurrency(l.principal)}</td>
          <td class="text-right font-bold ${l.balance > 0 ? 'text-amber' : 'text-green'}">
            ${window.SACCOConfig.formatCurrency(l.balance || 0)}
          </td>
          <td>${l.dueDate ? App.formatDate(l.dueDate) : '-'}</td>
          <td>${statusBadge}</td>
          <td class="text-right">
            <div class="actions-cell" style="justify-content: flex-end;">
              <button class="btn btn-sm btn-outline" onclick="LoansModule.viewDetails('${l.id}')">
                <i data-lucide="eye"></i> Details
              </button>
              ${(l.status === 'Active' || l.status === 'Overdue') && l.balance > 0 ? `
              <button class="btn btn-sm btn-success" onclick="LoansModule.showRepaymentForm('${l.id}')">
                <i data-lucide="plus-circle"></i> Pay
              </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  };

  const search = (query) => {
    query = query.toLowerCase();
    const filtered = loansList.filter(l => {
      const memberName = (membersMap[l.memberId] || '').toLowerCase();
      return l.loanNumber.toLowerCase().includes(query) || memberName.includes(query);
    });
    const tbody = document.getElementById('loans-table-body');
    if (tbody) {
      tbody.innerHTML = renderTableRows(filtered);
      if (window.lucide) lucide.createIcons({ root: tbody });
    }
  };

  // --- Loan Application & Math ---

  const showApplicationForm = () => {
    const memberOptions = Object.keys(membersMap).map(id => `<option value="${id}">${membersMap[id]}</option>`).join('');
    const productOptions = window.SACCOConfig.loanProducts.map(p => `<option value="${p}">${p}</option>`).join('');
    
    document.getElementById('loan-form-body').innerHTML = `
      <form onsubmit="LoansModule.saveApplication(event)">
        <div class="grid" style="grid-template-columns: 1fr 1fr; gap: 30px;">
          
          <!-- Left Col -->
          <div>
            <h4 class="settings-section-title">Loan Details</h4>
            <div class="form-group">
              <label class="form-label">Applicant <span class="required">*</span></label>
              <select id="la_memberId" class="form-select" required>
                <option value="" disabled selected>Choose member...</option>
                ${memberOptions}
              </select>
            </div>
            
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Loan Product <span class="required">*</span></label>
                <select id="la_product" class="form-select" required>
                  ${productOptions}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Principal Amount (UGX) <span class="required">*</span></label>
                <input type="number" id="la_principal" class="form-input" min="1000" required>
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Interest Rate (%) <span class="required">*</span></label>
                <input type="number" id="la_rate" class="form-input" value="5" step="0.1" required>
              </div>
              <div class="form-group">
                <label class="form-label">Calculation Method</label>
                <select id="la_method" class="form-select">
                  <option value="flat">Flat Rate</option>
                  <option value="reducing" selected>Reducing Balance</option>
                </select>
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Loan Period (Months) <span class="required">*</span></label>
                <input type="number" id="la_period" class="form-input" value="6" min="1" required>
              </div>
              <div class="form-group">
                <label class="form-label">Repayment Frequency</label>
                <select id="la_frequency" class="form-select">
                  <option value="monthly" selected>Monthly</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Purpose of Loan</label>
              <input type="text" id="la_purpose" class="form-input">
            </div>
          </div>

          <!-- Right Col -->
          <div>
            <h4 class="settings-section-title">Guarantor & Schedule</h4>
            <div class="form-group">
              <label class="form-label">Guarantor (Optional)</label>
              <select id="la_guarantor" class="form-select">
                <option value="">None</option>
                ${memberOptions}
              </select>
            </div>
            
            <div class="form-group">
              <label class="form-label">Application Date</label>
              <input type="date" id="la_date" class="form-input" value="${new Date().toISOString().split('T')[0]}" required>
            </div>

            <div class="mt-6" style="background:var(--bg-secondary); padding:20px; border-radius:var(--r-md); border:1px solid var(--border-color);">
              <h4 class="mb-3">Calculate Schedule</h4>
              <p class="text-sm text-muted mb-4">Preview the repayment schedule before saving the application.</p>
              <button type="button" class="btn btn-outline w-full" onclick="LoansModule.previewSchedule()">
                <i data-lucide="calculator"></i> Preview Schedule
              </button>
            </div>
          </div>
        </div>

        <div class="form-actions mt-6">
          <button type="button" class="btn btn-outline" onclick="App.hideModal('loan-form-modal')">Cancel</button>
          <button type="submit" class="btn btn-primary">Submit Application</button>
        </div>
      </form>
    `;
    App.showModal('loan-form-modal');
  };

  const calculateScheduleData = (principal, ratePct, periodMonths, method, frequency) => {
    // Basic calculation logic
    let schedule = [];
    const r = (ratePct / 100);
    let totalInterest = 0;
    
    // Adjust period if weekly (approx 4 weeks per month)
    const n = frequency === 'weekly' ? periodMonths * 4 : periodMonths;
    // Adjust rate if weekly
    const ratePerPeriod = frequency === 'weekly' ? r / 4 : r;

    let balance = principal;

    if (method === 'flat') {
      totalInterest = principal * r * periodMonths; // Total flat interest
      const interestPerPeriod = totalInterest / n;
      const principalPerPeriod = principal / n;
      const installment = principalPerPeriod + interestPerPeriod;

      for (let i = 1; i <= n; i++) {
        balance -= principalPerPeriod;
        if(balance < 1) balance = 0; // handle rounding
        schedule.push({
          period: i,
          principal: principalPerPeriod,
          interest: interestPerPeriod,
          installment: installment,
          balance: balance
        });
      }
    } 
    else if (method === 'reducing') {
      // Amortization formula: A = P * (r(1+r)^n) / ((1+r)^n - 1)
      const installment = principal * (ratePerPeriod * Math.pow(1 + ratePerPeriod, n)) / (Math.pow(1 + ratePerPeriod, n) - 1);
      
      for (let i = 1; i <= n; i++) {
        const interest = balance * ratePerPeriod;
        const princ = installment - interest;
        balance -= princ;
        if(balance < 1) balance = 0;
        
        schedule.push({
          period: i,
          principal: princ,
          interest: interest,
          installment: installment,
          balance: balance
        });
      }
    }

    return schedule;
  };

  const previewSchedule = () => {
    const p = parseFloat(document.getElementById('la_principal').value);
    const r = parseFloat(document.getElementById('la_rate').value);
    const m = parseInt(document.getElementById('la_period').value);
    const method = document.getElementById('la_method').value;
    const freq = document.getElementById('la_frequency').value;

    if (!p || !r || !m) return App.showToast("Please fill principal, rate, and period", "warning");

    const schedule = calculateScheduleData(p, r, m, method, freq);
    const totalInst = schedule.reduce((sum, s) => sum + s.installment, 0);

    const html = `
      <div class="mb-4 flex justify-between">
        <div>
          <h4>Estimated Schedule (${method} - ${freq})</h4>
          <div class="text-sm text-muted">Total Payable: <strong class="text-green">${window.SACCOConfig.formatCurrency(totalInst)}</strong></div>
        </div>
      </div>
      <div class="table-container" style="max-height:400px; overflow-y:auto;">
        <table class="data-table schedule-table">
          <thead>
            <tr>
              <th>Period</th>
              <th class="text-right">Principal</th>
              <th class="text-right">Interest</th>
              <th class="text-right">Installment</th>
              <th class="text-right">Remaining Bal</th>
            </tr>
          </thead>
          <tbody>
            ${schedule.map(s => `
              <tr>
                <td>${s.period}</td>
                <td class="text-right">${window.SACCOConfig.formatCurrency(s.principal)}</td>
                <td class="text-right">${window.SACCOConfig.formatCurrency(s.interest)}</td>
                <td class="text-right font-bold text-cyan">${window.SACCOConfig.formatCurrency(s.installment)}</td>
                <td class="text-right">${window.SACCOConfig.formatCurrency(s.balance)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    
    document.getElementById('schedule-preview-body').innerHTML = html;
    App.showModal('schedule-preview-modal');
  };

  const saveApplication = async (e) => {
    e.preventDefault();
    App.showLoader();
    try {
      const p = parseFloat(document.getElementById('la_principal').value);
      const r = parseFloat(document.getElementById('la_rate').value);
      const m = parseInt(document.getElementById('la_period').value);
      const method = document.getElementById('la_method').value;
      const freq = document.getElementById('la_frequency').value;
      
      const schedule = calculateScheduleData(p, r, m, method, freq);
      const expectedTotal = schedule.reduce((sum, s) => sum + s.installment, 0);

      const data = {
        memberId: document.getElementById('la_memberId').value,
        product: document.getElementById('la_product').value,
        loanNumber: await App.generateLoanNumber(),
        principal: p,
        interestRate: r,
        interestMethod: method,
        periodMonths: m,
        frequency: freq,
        purpose: document.getElementById('la_purpose').value,
        guarantorId: document.getElementById('la_guarantor').value,
        applicationDate: document.getElementById('la_date').value,
        status: 'Pending',
        balance: expectedTotal, // initial balance is principal + all interest
        expectedTotal: expectedTotal,
        scheduleData: schedule // store initial schedule
      };

      await window.SaccoDB.add('loans', data);
      
      App.hideModal('loan-form-modal');
      App.showToast("Loan application submitted", "success");
      await init();
    } catch(err) {
      console.error(err);
      App.showToast("Failed to submit application", "error");
    } finally {
      App.hideLoader();
    }
  };

  // --- Loan Details & Actions ---

  const viewDetails = async (id) => {
    App.showLoader();
    try {
      const l = loansList.find(loan => loan.id === id);
      const memberName = membersMap[l.memberId];
      const reps = await window.SaccoDB.getByIndex('loan_repayments', 'loanId', id);

      let actionButtons = '';
      if (l.status === 'Pending') {
        actionButtons = `
          <button class="btn btn-success" onclick="LoansModule.approveLoan('${l.id}')"><i data-lucide="check"></i> Approve & Disburse</button>
          <button class="btn btn-danger" onclick="LoansModule.rejectLoan('${l.id}')"><i data-lucide="x"></i> Reject</button>
        `;
      } else if (l.status === 'Active' || l.status === 'Overdue') {
        actionButtons = `
          <button class="btn btn-success" onclick="LoansModule.showRepaymentForm('${l.id}')"><i data-lucide="plus-circle"></i> Record Payment</button>
        `;
      }

      const totalPaid = reps.reduce((sum, r) => sum + r.amount, 0);
      const progressPct = l.expectedTotal ? Math.min(100, Math.round((totalPaid / l.expectedTotal) * 100)) : 0;

      document.getElementById('loan-details-body').innerHTML = `
        <div class="print-header">
          <h1>${window.SACCOConfig.name}</h1>
          <p>Loan Profile: ${l.loanNumber}</p>
        </div>

        <div class="flex justify-between items-center mb-5 no-print">
          <div>
            <span class="badge ${l.status==='Active'?'badge-info':l.status==='Pending'?'badge-warning':l.status==='Closed'?'badge-success':'badge-danger'} text-lg px-4 py-2">
              Status: ${l.status}
            </span>
          </div>
          <div class="flex gap-2">
            ${actionButtons}
          </div>
        </div>

        <div class="grid" style="grid-template-columns: 1fr 1fr; gap: 20px;">
          <!-- Info -->
          <div class="card card-body">
            <h4 class="mb-4">Loan Information</h4>
            <div class="info-grid">
              <div class="info-row"><span class="info-label">Member</span><span class="info-value font-bold">${memberName}</span></div>
              <div class="info-row"><span class="info-label">Loan #</span><span class="info-value">${l.loanNumber}</span></div>
              <div class="info-row"><span class="info-label">Product</span><span class="info-value">${l.product}</span></div>
              <div class="info-row"><span class="info-label">Principal</span><span class="info-value text-cyan font-bold">${window.SACCOConfig.formatCurrency(l.principal)}</span></div>
              <div class="info-row"><span class="info-label">Interest</span><span class="info-value">${l.interestRate}% (${l.interestMethod})</span></div>
              <div class="info-row"><span class="info-label">Period</span><span class="info-value">${l.periodMonths} Months (${l.frequency})</span></div>
              <div class="info-row"><span class="info-label">Applied Date</span><span class="info-value">${App.formatDate(l.applicationDate)}</span></div>
              <div class="info-row"><span class="info-label">Due Date</span><span class="info-value">${l.dueDate ? App.formatDate(l.dueDate) : '-'}</span></div>
            </div>
          </div>

          <!-- Financials -->
          <div class="card card-body">
            <h4 class="mb-4">Repayment Progress</h4>
            <div class="mini-stats" style="margin-bottom:var(--sp-4)">
              <div class="mini-stat" style="padding:12px">
                <div class="mini-stat-value text-sm">${window.SACCOConfig.formatCurrency(l.expectedTotal)}</div>
                <div class="mini-stat-label">Total Expected</div>
              </div>
              <div class="mini-stat" style="padding:12px">
                <div class="mini-stat-value text-sm text-green">${window.SACCOConfig.formatCurrency(totalPaid)}</div>
                <div class="mini-stat-label">Total Paid</div>
              </div>
              <div class="mini-stat" style="padding:12px">
                <div class="mini-stat-value text-sm text-amber">${window.SACCOConfig.formatCurrency(l.balance)}</div>
                <div class="mini-stat-label">Current Balance</div>
              </div>
            </div>

            <div class="mb-2 flex justify-between text-sm">
              <span>Paid: ${progressPct}%</span>
              <span class="text-muted">Bal: ${100 - progressPct}%</span>
            </div>
            <div class="progress-bar mb-6" style="height:10px">
              <div class="progress-bar-fill success" style="width: ${progressPct}%"></div>
            </div>

            <h4 class="mb-3">Payment History</h4>
            ${reps.length > 0 ? `
              <table class="data-table" style="font-size:0.75rem">
                <thead><tr><th>Date</th><th>Ref</th><th class="text-right">Amount</th></tr></thead>
                <tbody>
                  ${reps.map(r => `
                    <tr>
                      <td>${App.formatDate(r.date)}</td>
                      <td>${r.reference||'-'}</td>
                      <td class="text-right text-green font-bold">+${window.SACCOConfig.formatCurrency(r.amount)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : `<p class="text-muted text-sm">No payments recorded yet.</p>`}
          </div>
        </div>
      `;
      
      App.showModal('loan-details-modal');
      if (window.lucide) lucide.createIcons({ root: document.getElementById('loan-details-modal') });
    } catch(e) {
      console.error(e);
      App.showToast("Error loading details", "error");
    } finally {
      App.hideLoader();
    }
  };

  const approveLoan = async (id) => {
    App.confirm("Approve and disburse this loan? This will set status to Active.", async () => {
      App.showLoader();
      try {
        const l = loansList.find(loan => loan.id === id);
        l.status = 'Active';
        l.disbursementDate = new Date().toISOString().split('T')[0];
        
        // Calculate due date based on period
        const d = new Date();
        d.setMonth(d.getMonth() + l.periodMonths);
        l.dueDate = d.toISOString().split('T')[0];

        await window.SaccoDB.update('loans', l);
        App.hideModal('loan-details-modal');
        App.showToast("Loan disbursed successfully!", "success");
        init();
      } catch(e) {
        App.showToast("Error approving loan", "error");
      } finally {
        App.hideLoader();
      }
    });
  };

  const rejectLoan = async (id) => {
    App.confirm("Are you sure you want to reject this application?", async () => {
      App.showLoader();
      try {
        const l = loansList.find(loan => loan.id === id);
        l.status = 'Rejected';
        await window.SaccoDB.update('loans', l);
        App.hideModal('loan-details-modal');
        App.showToast("Loan rejected", "info");
        init();
      } catch(e) {
        App.showToast("Error rejecting loan", "error");
      } finally {
        App.hideLoader();
      }
    });
  };

  // --- Repayments ---

  const showRepaymentForm = (id) => {
    const l = loansList.find(loan => loan.id === id);
    if (!l) return;

    // Suggest installment amount based on schedule if available
    let suggestAmt = l.balance; // default to full balance
    if (l.scheduleData && l.scheduleData.length > 0) {
      suggestAmt = Math.min(l.scheduleData[0].installment, l.balance);
    }

    document.getElementById('repayment-form-body').innerHTML = `
      <form onsubmit="LoansModule.processRepayment(event, '${id}')">
        <div class="alert alert-info mb-4">
          <i data-lucide="info"></i>
          <div>Outstanding Balance: <strong>${window.SACCOConfig.formatCurrency(l.balance)}</strong></div>
        </div>
        
        <div class="form-group">
          <label class="form-label">Payment Amount (UGX) <span class="required">*</span></label>
          <input type="number" id="rep_amount" class="form-input" min="1" max="${l.balance}" value="${Math.floor(suggestAmt)}" required autofocus>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Date</label>
            <input type="date" id="rep_date" class="form-input" value="${new Date().toISOString().split('T')[0]}" required>
          </div>
          <div class="form-group">
            <label class="form-label">Receipt / Reference</label>
            <input type="text" id="rep_ref" class="form-input">
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="App.hideModal('repayment-form-modal')">Cancel</button>
          <button type="submit" class="btn btn-success">Record Payment</button>
        </div>
      </form>
    `;
    App.showModal('repayment-form-modal');
  };

  const processRepayment = async (e, loanId) => {
    e.preventDefault();
    App.showLoader();
    try {
      const amount = parseFloat(document.getElementById('rep_amount').value);
      const l = await window.SaccoDB.get('loans', loanId);
      
      if (amount > l.balance) {
        App.hideLoader();
        return App.showToast("Amount exceeds outstanding balance", "error");
      }

      // Add repayment record
      await window.SaccoDB.add('loan_repayments', {
        loanId: loanId,
        memberId: l.memberId,
        amount: amount,
        date: document.getElementById('rep_date').value,
        reference: document.getElementById('rep_ref').value,
        collectedBy: window.Auth ? window.Auth.getCurrentUser().name : 'System'
      });

      // Update loan balance
      l.balance -= amount;
      
      // Check if fully paid
      if (l.balance <= 0) {
        l.balance = 0;
        l.status = 'Closed';
      }

      await window.SaccoDB.update('loans', l);

      App.hideModal('repayment-form-modal');
      // If details modal is open, refresh it
      if (!document.getElementById('loan-details-modal').classList.contains('hidden')) {
        viewDetails(loanId);
      }
      
      App.showToast("Repayment recorded successfully", "success");
      await init();
    } catch(err) {
      console.error(err);
      App.showToast("Failed to record payment", "error");
    } finally {
      App.hideLoader();
    }
  };

  return { 
    init, search, render,
    showApplicationForm, previewSchedule, saveApplication,
    viewDetails, approveLoan, rejectLoan,
    showRepaymentForm, processRepayment 
  };
})();
