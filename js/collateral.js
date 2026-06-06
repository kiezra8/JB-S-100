/* ================================================================
   JB'S 100 SACCO — Collateral Module
   ================================================================ */

window.CollateralModule = (function() {
  const containerId = 'collateral-content';
  let collateralList = [];
  let loansMap = {};
  let membersMap = {};

  const init = async () => {
    await fetchData();
    render();
  };

  const fetchData = async () => {
    if (!window.SaccoDB) return;
    try {
      const members = await window.SaccoDB.getAll('members');
      members.forEach(m => membersMap[m.id] = `${m.firstName} ${m.lastName}`);
      
      const loans = await window.SaccoDB.getAll('loans');
      loans.forEach(l => loansMap[l.id] = l);
      
      collateralList = await window.SaccoDB.getAll('collateral');
    } catch (e) {
      console.error(e);
      App.showToast("Failed to load collateral", "error");
    }
  };

  const render = () => {
    const container = document.getElementById(containerId);
    if (!container) return;

    let totalValue = collateralList.reduce((sum, c) => sum + (Number(c.value) || 0), 0);

    let html = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Collateral Registry</h2>
          <p class="module-subtitle">Manage assets tied to member loans.</p>
        </div>
        <div class="module-actions">
          <div class="search-box">
            <i data-lucide="search" class="search-icon"></i>
            <input type="text" placeholder="Search collateral..." oninput="CollateralModule.search(this.value)">
          </div>
          <button class="btn btn-primary" onclick="CollateralModule.showForm()">
            <i data-lucide="shield"></i> Register Collateral
          </button>
        </div>
      </div>

      <div class="mini-stats">
        <div class="mini-stat">
          <div class="mini-stat-value text-cyan">${collateralList.length}</div>
          <div class="mini-stat-label">Registered Items</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-value text-green">${window.SACCOConfig.formatCurrency(totalValue)}</div>
          <div class="mini-stat-label">Total Estimated Value</div>
        </div>
      </div>

      <div class="data-table-card">
        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>Item / Type</th>
                <th>Linked Loan</th>
                <th>Member</th>
                <th class="text-right">Est. Value (UGX)</th>
                <th>Status</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody id="collateral-table-body">
              ${renderTableRows(collateralList)}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.innerHTML = html;
    if (window.lucide) lucide.createIcons({ root: container });
  };

  const renderTableRows = (items) => {
    if (items.length === 0) {
      return `<tr><td colspan="6" class="text-center text-muted py-6">No collateral registered.</td></tr>`;
    }

    return items.map(c => {
      const loan = loansMap[c.loanId];
      const memberName = c.memberId ? (membersMap[c.memberId] || 'Unknown') : (loan ? membersMap[loan.memberId] : 'Unknown');
      const loanText = loan ? `${loan.loanNumber}` : 'Unlinked';
      const statusClass = c.status === 'Released' ? 'badge-success' : 'badge-warning';

      return `
        <tr>
          <td>
            <div class="font-medium">${c.name}</div>
            <div class="text-sm text-muted">${c.type}</div>
          </td>
          <td>${loanText}</td>
          <td>${memberName}</td>
          <td class="text-right font-medium">${window.SACCOConfig.formatCurrency(c.value)}</td>
          <td><span class="badge ${statusClass}">${c.status || 'Active'}</span></td>
          <td class="text-right">
            <button class="btn btn-icon-sm btn-outline" onclick="CollateralModule.showForm('${c.id}')" title="Edit">
              <i data-lucide="edit-2"></i>
            </button>
            <button class="btn btn-icon-sm btn-outline text-red" onclick="CollateralModule.deleteItem('${c.id}')" title="Delete">
              <i data-lucide="trash-2"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  };

  const search = (query) => {
    query = query.toLowerCase();
    const filtered = collateralList.filter(c => {
      const loan = loansMap[c.loanId];
      const memberName = (membersMap[c.memberId] || '').toLowerCase();
      const ln = (loan ? loan.loanNumber : '').toLowerCase();
      return c.name.toLowerCase().includes(query) || c.type.toLowerCase().includes(query) || memberName.includes(query) || ln.includes(query);
    });
    const tbody = document.getElementById('collateral-table-body');
    if (tbody) {
      tbody.innerHTML = renderTableRows(filtered);
      if (window.lucide) lucide.createIcons({ root: tbody });
    }
  };

  const showForm = (id = null) => {
    const titleEl = document.getElementById('collateral-form-title');
    let c = { loanId: '', memberId: '', name: '', type: '', value: '', description: '', status: 'Active' };

    if (id) {
      const existing = collateralList.find(x => x.id === id);
      if (existing) c = { ...existing };
      titleEl.textContent = 'Edit Collateral';
    } else {
      titleEl.textContent = 'Register Collateral';
    }

    const typeOptions = window.SACCOConfig.collateralTypes.map(t => `<option value="${t}" ${c.type===t?'selected':''}>${t}</option>`).join('');
    
    // Build loans options (Active and Pending loans)
    const activeLoans = Object.values(loansMap).filter(l => l.status === 'Active' || l.status === 'Pending' || l.status === 'Overdue');
    const loanOptions = activeLoans.map(l => 
      `<option value="${l.id}" ${c.loanId===l.id?'selected':''}>${l.loanNumber} - ${membersMap[l.memberId]}</option>`
    ).join('');

    document.getElementById('collateral-form-body').innerHTML = `
      <form onsubmit="CollateralModule.saveForm(event, '${id || ''}')">
        <div class="form-group">
          <label class="form-label">Link to Loan <span class="required">*</span></label>
          <select id="col_loan" class="form-select" required>
            <option value="" disabled ${!c.loanId ? 'selected' : ''}>Select active loan...</option>
            ${loanOptions}
          </select>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Collateral Type</label>
            <select id="col_type" class="form-select">
              ${typeOptions}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Estimated Value (UGX) <span class="required">*</span></label>
            <input type="number" id="col_value" class="form-input" value="${c.value}" min="0" required>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Item Name / Details <span class="required">*</span></label>
          <input type="text" id="col_name" class="form-input" value="${c.name}" placeholder="e.g. Toyota Premio UBA 123A" required>
        </div>

        <div class="form-group">
          <label class="form-label">Description / Location</label>
          <textarea id="col_desc" class="form-textarea" rows="2">${c.description || ''}</textarea>
        </div>

        ${id ? `
        <div class="form-group">
          <label class="form-label">Status</label>
          <select id="col_status" class="form-select">
            <option value="Active" ${c.status === 'Active' ? 'selected' : ''}>Active (Held)</option>
            <option value="Released" ${c.status === 'Released' ? 'selected' : ''}>Released (Returned)</option>
            <option value="Seized" ${c.status === 'Seized' ? 'selected' : ''}>Seized</option>
          </select>
        </div>
        ` : ''}

        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="App.hideModal('collateral-form-modal')">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Collateral</button>
        </div>
      </form>
    `;
    App.showModal('collateral-form-modal');
  };

  const saveForm = async (e, id) => {
    e.preventDefault();
    App.showLoader();
    try {
      const loanId = document.getElementById('col_loan').value;
      const loan = loansMap[loanId];

      const data = {
        loanId: loanId,
        memberId: loan ? loan.memberId : null,
        type: document.getElementById('col_type').value,
        value: parseFloat(document.getElementById('col_value').value) || 0,
        name: document.getElementById('col_name').value,
        description: document.getElementById('col_desc').value,
        status: id ? document.getElementById('col_status').value : 'Active'
      };

      if (id) {
        data.id = id;
        await window.SaccoDB.update('collateral', data);
        App.showToast("Collateral updated", "success");
      } else {
        await window.SaccoDB.add('collateral', data);
        App.showToast("Collateral registered", "success");
      }

      App.hideModal('collateral-form-modal');
      await init();
    } catch(err) {
      console.error(err);
      App.showToast("Failed to save collateral", "error");
    } finally {
      App.hideLoader();
    }
  };

  const deleteItem = (id) => {
    App.confirm("Delete this collateral record?", async () => {
      try {
        await window.SaccoDB.delete('collateral', id);
        App.showToast("Deleted successfully", "success");
        init();
      } catch(e) {
        App.showToast("Failed to delete", "error");
      }
    });
  };

  return { init, search, showForm, saveForm, deleteItem };
})();
