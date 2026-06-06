/* ================================================================
   JB'S 100 SACCO — Expenses Module
   ================================================================ */

window.ExpensesModule = (function() {
  const containerId = 'expenses-content';
  let expensesList = [];

  const init = async () => {
    await fetchData();
    render();
  };

  const fetchData = async () => {
    if (!window.SaccoDB) return;
    try {
      expensesList = await window.SaccoDB.getAll('expenses');
      expensesList.sort((a,b) => new Date(b.date) - new Date(a.date));
    } catch (e) {
      console.error(e);
      App.showToast("Failed to load expenses", "error");
    }
  };

  const render = () => {
    const container = document.getElementById(containerId);
    if (!container) return;

    // Calc totals for current month
    const now = new Date();
    const currentMonthStr = now.toISOString().slice(0, 7); // YYYY-MM
    let monthTotal = 0;
    let allTimeTotal = 0;
    
    // Category totals
    const catTotals = {};

    expensesList.forEach(e => {
      const amt = Number(e.amount) || 0;
      allTimeTotal += amt;
      if (e.date.startsWith(currentMonthStr)) monthTotal += amt;
      
      if (!catTotals[e.category]) catTotals[e.category] = 0;
      catTotals[e.category] += amt;
    });

    // Render category bars
    const maxCatTotal = Math.max(...Object.values(catTotals), 1);
    const catBarsHtml = Object.keys(catTotals).sort((a,b) => catTotals[b] - catTotals[a]).map(cat => {
      const pct = (catTotals[cat] / maxCatTotal) * 100;
      return `
        <div class="category-bar-item">
          <div class="category-bar-label">${cat}</div>
          <div class="category-bar-track">
            <div class="progress-bar" style="height:6px">
              <div class="progress-bar-fill" style="width: ${pct}%; background: var(--accent-amber)"></div>
            </div>
          </div>
          <div class="category-bar-value">${window.SACCOConfig.formatCurrency(catTotals[cat])}</div>
        </div>
      `;
    }).join('');

    let html = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Expenses</h2>
          <p class="module-subtitle">Track operational costs and expenditures.</p>
        </div>
        <div class="module-actions">
          <button class="btn btn-outline" onclick="ExpensesModule.exportCSV()">
            <i data-lucide="download"></i> Export
          </button>
          <button class="btn btn-primary" onclick="ExpensesModule.showForm()">
            <i data-lucide="plus"></i> Add Expense
          </button>
        </div>
      </div>

      <div class="grid" style="grid-template-columns: 2fr 1fr; gap: var(--sp-5); margin-bottom: var(--sp-6);">
        <!-- Summary Stats -->
        <div class="mini-stats" style="margin-bottom:0">
          <div class="mini-stat">
            <div class="mini-stat-value text-amber">${window.SACCOConfig.formatCurrency(monthTotal)}</div>
            <div class="mini-stat-label">This Month (${now.toLocaleString('default', { month: 'long' })})</div>
          </div>
          <div class="mini-stat">
            <div class="mini-stat-value">${window.SACCOConfig.formatCurrency(allTimeTotal)}</div>
            <div class="mini-stat-label">All-Time Total</div>
          </div>
          <div class="mini-stat">
            <div class="mini-stat-value text-cyan">${expensesList.length}</div>
            <div class="mini-stat-label">Total Records</div>
          </div>
        </div>

        <!-- Breakdown -->
        <div class="card card-body" style="height:100%">
          <h4 class="text-sm font-bold mb-3 text-muted">Expenses by Category</h4>
          <div style="max-height: 120px; overflow-y:auto; padding-right:10px;">
            ${catBarsHtml || '<div class="text-sm text-muted">No data yet</div>'}
          </div>
        </div>
      </div>

      <div class="data-table-card">
        <div class="card-header flex justify-between items-center">
          <h3 class="card-title">Expense History</h3>
          <div class="search-box">
            <i data-lucide="search" class="search-icon"></i>
            <input type="text" placeholder="Search..." oninput="ExpensesModule.search(this.value)">
          </div>
        </div>
        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Category</th>
                <th>Description</th>
                <th>Reference</th>
                <th class="text-right">Amount (UGX)</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody id="expenses-table-body">
              ${renderTableRows(expensesList)}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.innerHTML = html;
    if (window.lucide) lucide.createIcons({ root: container });
  };

  const renderTableRows = (list) => {
    if (list.length === 0) {
      return `<tr><td colspan="6" class="text-center text-muted py-6">No expenses recorded.</td></tr>`;
    }

    return list.map(e => `
      <tr>
        <td>${App.formatDate(e.date)}</td>
        <td><span class="badge badge-muted">${e.category}</span></td>
        <td>${e.description || '-'}</td>
        <td>${e.reference || '-'}</td>
        <td class="text-right font-medium text-amber">${window.SACCOConfig.formatCurrency(e.amount)}</td>
        <td class="text-right">
          <button class="btn btn-icon-sm btn-outline" onclick="ExpensesModule.showForm('${e.id}')" title="Edit">
            <i data-lucide="edit-2"></i>
          </button>
          <button class="btn btn-icon-sm btn-outline text-red" onclick="ExpensesModule.deleteItem('${e.id}')" title="Delete">
            <i data-lucide="trash-2"></i>
          </button>
        </td>
      </tr>
    `).join('');
  };

  const search = (query) => {
    query = query.toLowerCase();
    const filtered = expensesList.filter(e => 
      e.category.toLowerCase().includes(query) || 
      (e.description && e.description.toLowerCase().includes(query)) ||
      (e.reference && e.reference.toLowerCase().includes(query))
    );
    const tbody = document.getElementById('expenses-table-body');
    if (tbody) {
      tbody.innerHTML = renderTableRows(filtered);
      if (window.lucide) lucide.createIcons({ root: tbody });
    }
  };

  const showForm = (id = null) => {
    const titleEl = document.getElementById('expense-form-title');
    let eData = { category: '', amount: '', date: new Date().toISOString().split('T')[0], description: '', reference: '' };

    if (id) {
      const existing = expensesList.find(x => x.id === id);
      if (existing) eData = { ...existing };
      titleEl.textContent = 'Edit Expense';
    } else {
      titleEl.textContent = 'Record Expense';
    }

    const catOptions = window.SACCOConfig.expenseCategories.map(c => 
      `<option value="${c}" ${eData.category===c?'selected':''}>${c}</option>`
    ).join('');

    document.getElementById('expense-form-body').innerHTML = `
      <form onsubmit="ExpensesModule.saveForm(event, '${id || ''}')">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Category <span class="required">*</span></label>
            <select id="exp_category" class="form-select" required>
              ${catOptions}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Amount (UGX) <span class="required">*</span></label>
            <input type="number" id="exp_amount" class="form-input" value="${eData.amount}" min="1" required>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Date <span class="required">*</span></label>
            <input type="date" id="exp_date" class="form-input" value="${eData.date}" required>
          </div>
          <div class="form-group">
            <label class="form-label">Receipt / Reference</label>
            <input type="text" id="exp_ref" class="form-input" value="${eData.reference}">
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Description / Note <span class="required">*</span></label>
          <input type="text" id="exp_desc" class="form-input" value="${eData.description}" required>
        </div>

        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="App.hideModal('expense-form-modal')">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Expense</button>
        </div>
      </form>
    `;
    App.showModal('expense-form-modal');
  };

  const saveForm = async (e, id) => {
    e.preventDefault();
    App.showLoader();
    try {
      const data = {
        category: document.getElementById('exp_category').value,
        amount: parseFloat(document.getElementById('exp_amount').value) || 0,
        date: document.getElementById('exp_date').value,
        reference: document.getElementById('exp_ref').value,
        description: document.getElementById('exp_desc').value,
        recordedBy: window.Auth ? window.Auth.getCurrentUser().name : 'System'
      };

      if (id) {
        data.id = id;
        await window.SaccoDB.update('expenses', data);
        App.showToast("Expense updated", "success");
      } else {
        await window.SaccoDB.add('expenses', data);
        App.showToast("Expense recorded", "success");
      }

      App.hideModal('expense-form-modal');
      await init();
    } catch(err) {
      console.error(err);
      App.showToast("Failed to save expense", "error");
    } finally {
      App.hideLoader();
    }
  };

  const deleteItem = (id) => {
    App.confirm("Delete this expense record?", async () => {
      try {
        await window.SaccoDB.delete('expenses', id);
        App.showToast("Deleted successfully", "success");
        init();
      } catch(e) {
        App.showToast("Failed to delete", "error");
      }
    });
  };

  const exportCSV = () => {
    if (expensesList.length === 0) return App.showToast("No data to export", "warning");
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Date,Category,Description,Reference,Amount\n";
    
    expensesList.forEach(e => {
      let row = `"${e.date}","${e.category}","${e.description}","${e.reference}","${e.amount}"`;
      csvContent += row + "\n";
    });
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `JBS100_Expenses_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return { init, search, showForm, saveForm, deleteItem, exportCSV };
})();
