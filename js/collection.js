/* ================================================================
   JB'S 100 SACCO — Collection Sheets Module
   ================================================================ */

window.CollectionModule = (function() {
  const containerId = 'collection-content';
  let membersList = [];
  let accountsList = [];
  let activeLoans = [];

  const init = async () => {
    await fetchData();
    render();
  };

  const fetchData = async () => {
    if (!window.SaccoDB) return;
    try {
      membersList = await window.SaccoDB.getAll('members');
      membersList = membersList.filter(m => m.status === 'Active');
      membersList.sort((a,b) => a.firstName.localeCompare(b.firstName));

      accountsList = await window.SaccoDB.getAll('savings_accounts');
      
      const allLoans = await window.SaccoDB.getAll('loans');
      activeLoans = allLoans.filter(l => l.status === 'Active' || l.status === 'Overdue');
    } catch (e) {
      console.error(e);
      App.showToast("Failed to load data for collection sheet", "error");
    }
  };

  const render = () => {
    const container = document.getElementById(containerId);
    if (!container) return;

    let html = `
      <div class="module-header no-print">
        <div>
          <h2 class="module-title">Collection Sheets</h2>
          <p class="module-subtitle">Generate sheets for group meetings or field collections.</p>
        </div>
        <div class="module-actions">
          <button class="btn btn-primary" onclick="window.print()">
            <i data-lucide="printer"></i> Print Sheet
          </button>
        </div>
      </div>

      <div class="card card-body no-print mb-5">
        <div class="flex gap-4 items-end">
          <div class="form-group" style="margin-bottom:0; flex:1;">
            <label class="form-label">Collection Date</label>
            <input type="date" id="sheet-date" class="form-input" value="${new Date().toISOString().split('T')[0]}">
          </div>
          <div class="form-group" style="margin-bottom:0; flex:1;">
            <label class="form-label">Collector / Officer</label>
            <input type="text" id="sheet-officer" class="form-input" value="${window.Auth ? window.Auth.getCurrentUser().name : ''}">
          </div>
          <button class="btn btn-secondary" onclick="CollectionModule.updateHeader()">Update Header</button>
        </div>
      </div>

      <div class="data-table-card print-friendly" id="printable-sheet">
        <div class="card-header no-print">
          <h3 class="card-title">Daily Collection Sheet</h3>
        </div>
        
        <div class="card-body">
          <div class="collection-sheet-header">
            <div>
              <h2 class="text-xl font-bold mb-1">${window.SACCOConfig.name}</h2>
              <p class="text-muted">Field Collection Register</p>
            </div>
            <div class="collection-sheet-meta text-right">
              <p><strong>Date:</strong> <span id="display-date">${App.formatDate(new Date().toISOString().split('T')[0])}</span></p>
              <p><strong>Officer:</strong> <span id="display-officer">${window.Auth ? window.Auth.getCurrentUser().name : '_________'}</span></p>
            </div>
          </div>

          <div class="table-container">
            <table class="data-table collection-table">
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Member Name</th>
                  <th>Account #</th>
                  <th>Expected Loan Pay</th>
                  <th>Savings Deposit</th>
                  <th>Loan Repayment</th>
                  <th>Total Collected</th>
                  <th>Signature</th>
                </tr>
              </thead>
              <tbody>
                ${renderSheetRows()}
              </tbody>
            </table>
          </div>
          
          <div class="mt-8 text-right" style="display:none;" id="print-totals">
            <p><strong>Total Savings:</strong> _________________</p>
            <p><strong>Total Loans:</strong> _________________</p>
            <p class="text-lg mt-2"><strong>GRAND TOTAL:</strong> _________________</p>
            <p class="mt-6"><strong>Officer Signature:</strong> _______________________</p>
          </div>
        </div>
      </div>
    `;

    container.innerHTML = html;
    
    // Add custom styles for printing this specific module
    const style = document.createElement('style');
    style.innerHTML = `
      @media print {
        @page { size: landscape; margin: 1cm; }
        body * { visibility: hidden; }
        #printable-sheet, #printable-sheet * { visibility: visible; }
        #printable-sheet { position: absolute; left: 0; top: 0; width: 100%; border: none; box-shadow: none; }
        .no-print { display: none !important; }
        #print-totals { display: block !important; }
        .collection-table th, .collection-table td { padding: 8px; font-size: 11px; border: 1px solid #ccc; }
        .collection-table input { border: none !important; background: transparent !important; pointer-events: none; }
      }
    `;
    document.head.appendChild(style);

    if (window.lucide) lucide.createIcons({ root: container });
  };

  const renderSheetRows = () => {
    if (membersList.length === 0) {
      return `<tr><td colspan="8" class="text-center py-6">No active members found.</td></tr>`;
    }

    let count = 1;
    return membersList.map(m => {
      // Find ordinary savings account
      const acc = accountsList.find(a => a.memberId === m.id && a.type === 'Ordinary Savings') 
               || accountsList.find(a => a.memberId === m.id);
      
      const accNum = acc ? acc.accountNumber : '-';

      // Find active loan
      const loan = activeLoans.find(l => l.memberId === m.id);
      let expectedPay = '-';
      if (loan) {
        if (loan.scheduleData && loan.scheduleData.length > 0) {
          // just taking the first installment amount as expected for demo
          expectedPay = window.SACCOConfig.formatCurrency(loan.scheduleData[0].installment);
        } else {
          expectedPay = window.SACCOConfig.formatCurrency(loan.balance); // if no schedule
        }
      }

      return `
        <tr>
          <td>${count++}</td>
          <td class="font-medium whitespace-nowrap">${m.firstName} ${m.lastName}</td>
          <td class="text-xs text-muted">${accNum}</td>
          <td class="text-right text-xs">${expectedPay}</td>
          <td class="p-1"><input type="number" placeholder="0"></td>
          <td class="p-1"><input type="number" placeholder="0"></td>
          <td class="p-1"><input type="number" placeholder="0"></td>
          <td class="signature-col"></td>
        </tr>
      `;
    }).join('');
  };

  const updateHeader = () => {
    const d = document.getElementById('sheet-date').value;
    const o = document.getElementById('sheet-officer').value;
    document.getElementById('display-date').textContent = App.formatDate(d);
    document.getElementById('display-officer').textContent = o || '_________';
  };

  return { init, render, updateHeader };
})();
