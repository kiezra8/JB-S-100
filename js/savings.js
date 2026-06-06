/* ================================================================
   JB'S 100 SACCO — Savings Module
   ================================================================ */

window.SavingsModule = (function() {
  const containerId = 'savings-content';
  let accountsList = [];
  let membersMap = {}; // id -> name

  const init = async () => {
    await fetchData();
    render();
  };

  const fetchData = async () => {
    if (!window.SaccoDB) return;
    try {
      const members = await window.SaccoDB.getAll('members');
      members.forEach(m => membersMap[m.id] = `${m.firstName} ${m.lastName}`);
      
      accountsList = await window.SaccoDB.getAll('savings_accounts');
      // sort by account number
      accountsList.sort((a,b) => a.accountNumber.localeCompare(b.accountNumber));
    } catch (e) {
      console.error(e);
      App.showToast("Failed to load savings accounts", "error");
    }
  };

  const render = () => {
    const container = document.getElementById(containerId);
    if (!container) return;

    const totalPortfolio = accountsList.reduce((sum, acc) => sum + (Number(acc.balance) || 0), 0);

    let html = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Savings Accounts</h2>
          <p class="module-subtitle">Manage member savings, deposits, and withdrawals.</p>
        </div>
        <div class="module-actions">
          <div class="search-box">
            <i data-lucide="search" class="search-icon"></i>
            <input type="text" id="savings-search" placeholder="Search account..." oninput="SavingsModule.search(this.value)">
          </div>
          <button class="btn btn-outline" onclick="SavingsModule.showAccountForm()">
            <i data-lucide="folder-plus"></i> New Account
          </button>
          <button class="btn btn-success" onclick="SavingsModule.showTransactionForm('deposit')">
            <i data-lucide="arrow-down-left"></i> Deposit
          </button>
          <button class="btn btn-danger" onclick="SavingsModule.showTransactionForm('withdrawal')">
            <i data-lucide="arrow-up-right"></i> Withdraw
          </button>
        </div>
      </div>

      <div class="mini-stats">
        <div class="mini-stat">
          <div class="mini-stat-value text-cyan">${window.SACCOConfig.formatCurrency(totalPortfolio)}</div>
          <div class="mini-stat-label">Total Savings Portfolio</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-value">${accountsList.length}</div>
          <div class="mini-stat-label">Total Accounts</div>
        </div>
        <!-- Note: Real apps would calculate today's deposits dynamically -->
        <div class="mini-stat" style="cursor:pointer" onclick="SavingsModule.calculateInterest()">
          <div class="mini-stat-value text-purple"><i data-lucide="calculator" style="display:inline; width:24px; height:24px"></i></div>
          <div class="mini-stat-label" style="margin-top:8px">Post Interest</div>
        </div>
      </div>

      <div class="data-table-card">
        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>Account #</th>
                <th>Member</th>
                <th>Type</th>
                <th>Opened</th>
                <th class="text-right">Balance (UGX)</th>
                <th>Status</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody id="savings-table-body">
              ${renderTableRows(accountsList)}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.innerHTML = html;
    if (window.lucide) lucide.createIcons({ root: container });
  };

  const renderTableRows = (accounts) => {
    if (accounts.length === 0) {
      return `<tr><td colspan="7" class="text-center text-muted py-6">No savings accounts found.</td></tr>`;
    }

    return accounts.map(a => {
      const memberName = membersMap[a.memberId] || 'Unknown Member';
      const statusBadge = a.status === 'Active' ? `<span class="badge badge-success">Active</span>` : `<span class="badge badge-muted">${a.status}</span>`;
      
      return `
        <tr>
          <td class="font-medium">${a.accountNumber}</td>
          <td>${memberName}</td>
          <td>${a.type}</td>
          <td>${App.formatDate(a.dateOpened)}</td>
          <td class="text-right font-bold text-green">${window.SACCOConfig.formatCurrency(a.balance)}</td>
          <td>${statusBadge}</td>
          <td class="text-right">
            <div class="actions-cell" style="justify-content: flex-end;">
              <button class="btn btn-sm btn-outline" onclick="SavingsModule.viewStatement('${a.id}')">
                <i data-lucide="file-text"></i> Statement
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  };

  const search = (query) => {
    query = query.toLowerCase();
    const filtered = accountsList.filter(a => {
      const memberName = (membersMap[a.memberId] || '').toLowerCase();
      return a.accountNumber.toLowerCase().includes(query) || memberName.includes(query) || a.type.toLowerCase().includes(query);
    });
    const tbody = document.getElementById('savings-table-body');
    if (tbody) {
      tbody.innerHTML = renderTableRows(filtered);
      if (window.lucide) lucide.createIcons({ root: tbody });
    }
  };

  const showAccountForm = () => {
    // Generate member options
    const memberOptions = Object.keys(membersMap).map(id => `<option value="${id}">${membersMap[id]}</option>`).join('');
    const typeOptions = window.SACCOConfig.savingsTypes.map(t => `<option value="${t}">${t}</option>`).join('');
    
    document.getElementById('savings-form-body').innerHTML = `
      <form onsubmit="SavingsModule.saveAccount(event)">
        <div class="form-group">
          <label class="form-label">Select Member <span class="required">*</span></label>
          <select id="sa_memberId" class="form-select" required>
            <option value="" disabled selected>Choose member...</option>
            ${memberOptions}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Account Type <span class="required">*</span></label>
          <select id="sa_type" class="form-select" required>
            ${typeOptions}
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Date Opened</label>
            <input type="date" id="sa_date" class="form-input" value="${new Date().toISOString().split('T')[0]}" required>
          </div>
          <div class="form-group">
            <label class="form-label">Opening Balance</label>
            <input type="number" id="sa_balance" class="form-input" value="0" min="0" required>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="App.hideModal('savings-form-modal')">Cancel</button>
          <button type="submit" class="btn btn-primary">Create Account</button>
        </div>
      </form>
    `;
    App.showModal('savings-form-modal');
  };

  const saveAccount = async (e) => {
    e.preventDefault();
    App.showLoader();
    try {
      const data = {
        memberId: document.getElementById('sa_memberId').value,
        type: document.getElementById('sa_type').value,
        dateOpened: document.getElementById('sa_date').value,
        balance: parseFloat(document.getElementById('sa_balance').value) || 0,
        accountNumber: await App.generateAccountNumber(),
        status: 'Active'
      };

      const accountId = await window.SaccoDB.add('savings_accounts', data);
      
      // If opening balance > 0, record a transaction
      if (data.balance > 0) {
        await window.SaccoDB.add('savings_transactions', {
          accountId: accountId,
          memberId: data.memberId,
          type: 'Deposit',
          amount: data.balance,
          date: data.dateOpened,
          description: 'Opening Balance',
          receivedBy: window.Auth ? window.Auth.getCurrentUser().name : 'System'
        });
      }

      App.hideModal('savings-form-modal');
      App.showToast("Account created successfully", "success");
      await init();
    } catch (err) {
      console.error(err);
      App.showToast("Failed to create account", "error");
    } finally {
      App.hideLoader();
    }
  };

  const showTransactionForm = (type) => { // type = 'deposit' | 'withdrawal'
    const isDeposit = type === 'deposit';
    document.getElementById('transaction-form-title').textContent = isDeposit ? 'Record Deposit' : 'Record Withdrawal';
    
    const accountOptions = accountsList.map(a => 
      `<option value="${a.id}">${a.accountNumber} - ${membersMap[a.memberId]} (${window.SACCOConfig.formatCurrency(a.balance)})</option>`
    ).join('');

    document.getElementById('transaction-form-body').innerHTML = `
      <form onsubmit="SavingsModule.processTransaction(event, '${type}')">
        <div class="form-group">
          <label class="form-label">Select Account <span class="required">*</span></label>
          <select id="tx_accountId" class="form-select" required>
            <option value="" disabled selected>Choose account...</option>
            ${accountOptions}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Amount (UGX) <span class="required">*</span></label>
          <input type="number" id="tx_amount" class="form-input" min="1" required autofocus>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Date</label>
            <input type="date" id="tx_date" class="form-input" value="${new Date().toISOString().split('T')[0]}" required>
          </div>
          <div class="form-group">
            <label class="form-label">Reference / Receipt No.</label>
            <input type="text" id="tx_ref" class="form-input" placeholder="Optional">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Description</label>
          <input type="text" id="tx_desc" class="form-input" value="${isDeposit ? 'Cash Deposit' : 'Cash Withdrawal'}">
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="App.hideModal('transaction-form-modal')">Cancel</button>
          <button type="submit" class="btn ${isDeposit ? 'btn-success' : 'btn-danger'}">
            ${isDeposit ? 'Process Deposit' : 'Process Withdrawal'}
          </button>
        </div>
      </form>
    `;
    App.showModal('transaction-form-modal');
  };

  const processTransaction = async (e, type) => {
    e.preventDefault();
    App.showLoader();
    try {
      const accountId = document.getElementById('tx_accountId').value;
      const amount = parseFloat(document.getElementById('tx_amount').value);
      const isDeposit = type === 'deposit';

      const account = await window.SaccoDB.get('savings_accounts', accountId);
      if (!account) throw new Error("Account not found");

      if (!isDeposit && account.balance < amount) {
        App.hideLoader();
        return App.showToast("Insufficient funds for withdrawal", "error");
      }

      // Record transaction
      const tx = {
        accountId: account.id,
        memberId: account.memberId,
        type: isDeposit ? 'Deposit' : 'Withdrawal',
        amount: amount,
        date: document.getElementById('tx_date').value,
        reference: document.getElementById('tx_ref').value,
        description: document.getElementById('tx_desc').value,
        receivedBy: window.Auth ? window.Auth.getCurrentUser().name : 'System'
      };
      await window.SaccoDB.add('savings_transactions', tx);

      // Update account balance
      if (isDeposit) {
        account.balance += amount;
      } else {
        account.balance -= amount;
      }
      await window.SaccoDB.update('savings_accounts', account);

      App.hideModal('transaction-form-modal');
      App.showToast(`Successfully processed ${tx.type}`, "success");
      await init();
    } catch (err) {
      console.error(err);
      App.showToast("Transaction failed", "error");
    } finally {
      App.hideLoader();
    }
  };

  const viewStatement = async (accountId) => {
    App.showLoader();
    try {
      const account = accountsList.find(a => a.id === accountId);
      const txs = await window.SaccoDB.getByIndex('savings_transactions', 'accountId', accountId);
      
      // Sort by date desc
      txs.sort((a,b) => new Date(b.date) - new Date(a.date));

      const memberName = membersMap[account.memberId];

      document.getElementById('statement-body').innerHTML = `
        <div class="print-header">
          <h1>${window.SACCOConfig.name}</h1>
          <p>Savings Account Statement</p>
        </div>
        <div class="info-grid mb-5" style="background:var(--bg-secondary); padding:var(--sp-4); border-radius:var(--r-md); border:1px solid var(--border-color);">
          <div>
            <div class="info-label">Member Name</div>
            <div class="info-value text-lg">${memberName}</div>
          </div>
          <div>
            <div class="info-label">Account Number</div>
            <div class="info-value text-lg">${account.accountNumber}</div>
          </div>
          <div>
            <div class="info-label">Account Type</div>
            <div class="info-value">${account.type}</div>
          </div>
          <div>
            <div class="info-label">Current Balance</div>
            <div class="info-value text-lg text-green font-bold">${window.SACCOConfig.formatCurrency(account.balance)}</div>
          </div>
        </div>

        <table class="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Type</th>
              <th>Ref/Receipt</th>
              <th class="text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${txs.length === 0 ? '<tr><td colspan="5" class="text-center text-muted">No transactions found</td></tr>' : ''}
            ${txs.map(t => {
              const isDeposit = t.type === 'Deposit';
              return `
                <tr>
                  <td>${App.formatDate(t.date)}</td>
                  <td>${t.description}</td>
                  <td><span class="badge ${isDeposit ? 'badge-success' : 'badge-danger'}">${t.type}</span></td>
                  <td>${t.reference || '-'}</td>
                  <td class="text-right font-medium ${isDeposit ? 'text-green' : 'text-red'}">
                    ${isDeposit ? '+' : '-'}${window.SACCOConfig.formatCurrency(t.amount)}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      `;

      App.showModal('statement-modal');
    } catch(e) {
      console.error(e);
      App.showToast("Failed to load statement", "error");
    } finally {
      App.hideLoader();
    }
  };

  const calculateInterest = () => {
    App.confirm("This will calculate and post monthly interest (e.g. 1%) to all active savings accounts. Proceed?", async () => {
      App.showLoader();
      try {
        const rate = 0.01; // 1% per month hardcoded for demo
        let count = 0;
        let totalInterest = 0;
        
        for (const acc of accountsList) {
          if (acc.status === 'Active' && acc.balance > 0) {
            const interest = Math.floor(acc.balance * rate);
            
            // Add tx
            await window.SaccoDB.add('savings_transactions', {
              accountId: acc.id,
              memberId: acc.memberId,
              type: 'Deposit',
              amount: interest,
              date: new Date().toISOString().split('T')[0],
              description: 'Monthly Interest Earned',
              receivedBy: 'System'
            });
            
            // Update balance
            acc.balance += interest;
            await window.SaccoDB.update('savings_accounts', acc);
            count++;
            totalInterest += interest;
          }
        }
        
        App.showToast(`Posted ${window.SACCOConfig.formatCurrency(totalInterest)} interest to ${count} accounts.`, "success");
        await init();
      } catch(e) {
        console.error(e);
        App.showToast("Failed to post interest", "error");
      } finally {
        App.hideLoader();
      }
    });
  };

  return { init, search, showAccountForm, saveAccount, showTransactionForm, processTransaction, viewStatement, calculateInterest };
})();
