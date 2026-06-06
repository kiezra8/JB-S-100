/* ================================================================
   JB'S 100 SACCO — Members Module
   ================================================================ */

window.MembersModule = (function() {
  const containerId = 'members-content';
  let membersList = [];

  const init = async () => {
    await fetchMembers();
    render();
  };

  const fetchMembers = async () => {
    if (!window.SaccoDB) return;
    try {
      membersList = await window.SaccoDB.getAll('members');
      // Sort by member ID
      membersList.sort((a, b) => {
        if (a.memberId < b.memberId) return -1;
        if (a.memberId > b.memberId) return 1;
        return 0;
      });
    } catch (e) {
      console.error("Failed to fetch members", e);
      App.showToast("Failed to load members", "error");
    }
  };

  const render = () => {
    const container = document.getElementById(containerId);
    if (!container) return;

    const activeCount = membersList.filter(m => m.status === 'Active').length;
    const inactiveCount = membersList.filter(m => m.status === 'Inactive').length;

    let html = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Members</h2>
          <p class="module-subtitle">Manage SACCO members and their profiles.</p>
        </div>
        <div class="module-actions">
          <div class="search-box">
            <i data-lucide="search" class="search-icon"></i>
            <input type="text" id="member-search" placeholder="Search by name, ID, phone..." oninput="MembersModule.search(this.value)">
          </div>
          <button class="btn btn-outline" onclick="MembersModule.exportCSV()">
            <i data-lucide="download"></i> Export
          </button>
          <button class="btn btn-primary" onclick="MembersModule.showForm()">
            <i data-lucide="user-plus"></i> Add Member
          </button>
        </div>
      </div>

      <div class="mini-stats">
        <div class="mini-stat">
          <div class="mini-stat-value">${membersList.length}</div>
          <div class="mini-stat-label">Total Members</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-value text-green">${activeCount}</div>
          <div class="mini-stat-label">Active</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-value text-muted">${inactiveCount}</div>
          <div class="mini-stat-label">Inactive</div>
        </div>
      </div>

      <div class="data-table-card">
        <div class="table-container">
          <table class="data-table" id="members-table">
            <thead>
              <tr>
                <th>Member ID</th>
                <th>Name</th>
                <th>Phone</th>
                <th>NIN</th>
                <th>Join Date</th>
                <th>Status</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody id="members-table-body">
              ${renderTableRows(membersList)}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.innerHTML = html;
    if (window.lucide) lucide.createIcons({ root: container });
  };

  const renderTableRows = (members) => {
    if (members.length === 0) {
      return `<tr><td colspan="7" class="text-center text-muted py-6">No members found. Add a member to get started.</td></tr>`;
    }

    return members.map(m => {
      const statusBadge = m.status === 'Active' 
        ? `<span class="badge badge-success">Active</span>`
        : `<span class="badge badge-muted">Inactive</span>`;
      
      const initials = (m.firstName[0] + (m.lastName ? m.lastName[0] : '')).toUpperCase();

      return `
        <tr>
          <td><span class="member-cell-id">${m.memberId}</span></td>
          <td>
            <div class="member-cell">
              ${m.photo ? `<img src="${m.photo}" class="member-avatar" alt="Avatar">` : `<div class="member-avatar">${initials}</div>`}
              <span class="member-cell-name">${m.firstName} ${m.lastName}</span>
            </div>
          </td>
          <td>${m.phone || '-'}</td>
          <td>${m.nin || '-'}</td>
          <td>${App.formatDate(m.joinDate)}</td>
          <td>${statusBadge}</td>
          <td class="text-right">
            <div class="actions-cell" style="justify-content: flex-end;">
              <button class="btn btn-icon-sm btn-cyan" onclick="MembersModule.viewMember('${m.id}')" title="View Profile">
                <i data-lucide="eye"></i>
              </button>
              <button class="btn btn-icon-sm btn-outline" onclick="MembersModule.showForm('${m.id}')" title="Edit">
                <i data-lucide="edit-2"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  };

  const search = (query) => {
    query = query.toLowerCase();
    const filtered = membersList.filter(m => 
      m.firstName.toLowerCase().includes(query) || 
      m.lastName.toLowerCase().includes(query) || 
      m.memberId.toLowerCase().includes(query) || 
      (m.phone && m.phone.includes(query)) ||
      (m.nin && m.nin.toLowerCase().includes(query))
    );
    const tbody = document.getElementById('members-table-body');
    if (tbody) {
      tbody.innerHTML = renderTableRows(filtered);
      if (window.lucide) lucide.createIcons({ root: tbody });
    }
  };

  const showForm = async (id = null) => {
    const titleEl = document.getElementById('member-form-title');
    const bodyEl = document.getElementById('member-form-body');
    
    let m = { 
      firstName: '', lastName: '', gender: 'M', dob: '', nin: '', 
      phone: '', altPhone: '', email: '', address: '', occupation: '',
      nokName: '', nokPhone: '', nokRel: '', joinDate: new Date().toISOString().split('T')[0], status: 'Active'
    };

    if (id) {
      const existing = membersList.find(mem => mem.id === id);
      if (existing) m = { ...existing };
      titleEl.textContent = 'Edit Member Profile';
    } else {
      titleEl.textContent = 'Add New Member';
      m.memberId = await App.generateMemberId();
    }

    bodyEl.innerHTML = `
      <form id="member-form" onsubmit="MembersModule.saveForm(event, '${id || ''}')">
        ${!id ? `
          <div class="alert alert-info mb-4">
            <i data-lucide="info"></i>
            <div>A new Ordinary Savings account will be automatically created for this member.</div>
          </div>
        ` : ''}

        <div style="display:flex; gap:20px; align-items:flex-start;">
          <!-- Photo Upload Section -->
          <div style="display:flex; flex-direction:column; align-items:center; gap:10px; width:120px;">
            ${m.photo ? `<img src="${m.photo}" id="photo-preview" style="width:100px; height:100px; border-radius:50%; object-fit:cover; border:2px solid var(--border-light)">` 
                      : `<div id="photo-preview-placeholder" style="width:100px; height:100px; border-radius:50%; background:var(--bg-input); display:flex; align-items:center; justify-content:center; border:2px solid var(--border-light);"><i data-lucide="camera" style="color:var(--text-muted)"></i></div>
                         <img src="" id="photo-preview" style="width:100px; height:100px; border-radius:50%; object-fit:cover; border:2px solid var(--border-light); display:none;">`}
            <input type="file" id="m_photo_input" accept="image/*" style="display:none;" onchange="MembersModule.handlePhotoUpload(event)">
            <input type="hidden" id="m_photo_b64" value="${m.photo || ''}">
            <button type="button" class="btn btn-sm btn-outline" onclick="document.getElementById('m_photo_input').click()">Upload Photo</button>
          </div>

          <div style="flex:1;">
            <h4 class="settings-section-title">Personal Details</h4>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">First Name <span class="required">*</span></label>
                <input type="text" id="m_firstName" class="form-input" value="${m.firstName}" required>
              </div>
              <div class="form-group">
                <label class="form-label">Last Name <span class="required">*</span></label>
                <input type="text" id="m_lastName" class="form-input" value="${m.lastName}" required>
              </div>
            </div>
          </div>
        </div>

        <div class="form-row-3 mt-4">
          <div class="form-group">
            <label class="form-label">Gender</label>
            <select id="m_gender" class="form-select">
              <option value="M" ${m.gender === 'M' ? 'selected' : ''}>Male</option>
              <option value="F" ${m.gender === 'F' ? 'selected' : ''}>Female</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Date of Birth</label>
            <input type="date" id="m_dob" class="form-input" value="${m.dob}">
          </div>
          <div class="form-group">
            <label class="form-label">NIN</label>
            <input type="text" id="m_nin" class="form-input" value="${m.nin}" placeholder="National ID Number">
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Phone <span class="required">*</span></label>
            <input type="tel" id="m_phone" class="form-input" value="${m.phone}" required>
          </div>
          <div class="form-group">
            <label class="form-label">Alt Phone</label>
            <input type="tel" id="m_altPhone" class="form-input" value="${m.altPhone}">
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Physical Address <span class="required">*</span></label>
          <input type="text" id="m_address" class="form-input" value="${m.address}" required>
        </div>

        <h4 class="settings-section-title mt-4">Next of Kin Details</h4>
        <div class="form-row-3">
          <div class="form-group">
            <label class="form-label">Name</label>
            <input type="text" id="m_nokName" class="form-input" value="${m.nokName}">
          </div>
          <div class="form-group">
            <label class="form-label">Phone</label>
            <input type="tel" id="m_nokPhone" class="form-input" value="${m.nokPhone}">
          </div>
          <div class="form-group">
            <label class="form-label">Relationship</label>
            <input type="text" id="m_nokRel" class="form-input" value="${m.nokRel}">
          </div>
        </div>

        <h4 class="settings-section-title mt-4">SACCO Details</h4>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Member ID</label>
            <input type="text" class="form-input" value="${m.memberId}" disabled>
          </div>
          <div class="form-group">
            <label class="form-label">Join Date <span class="required">*</span></label>
            <input type="date" id="m_joinDate" class="form-input" value="${m.joinDate}" required>
          </div>
        </div>

        ${id ? `
        <div class="form-group">
          <label class="form-label">Status</label>
          <select id="m_status" class="form-select">
            <option value="Active" ${m.status === 'Active' ? 'selected' : ''}>Active</option>
            <option value="Inactive" ${m.status === 'Inactive' ? 'selected' : ''}>Inactive</option>
          </select>
        </div>
        ` : ''}

        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="App.hideModal('member-form-modal')">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Member</button>
        </div>
      </form>
    `;

    App.showModal('member-form-modal');
  };

  const saveForm = async (e, id) => {
    e.preventDefault();
    App.showLoader();

    try {
      const data = {
        firstName: document.getElementById('m_firstName').value,
        lastName: document.getElementById('m_lastName').value,
        gender: document.getElementById('m_gender').value,
        dob: document.getElementById('m_dob').value,
        nin: document.getElementById('m_nin').value,
        phone: document.getElementById('m_phone').value,
        altPhone: document.getElementById('m_altPhone').value,
        address: document.getElementById('m_address').value,
        nokName: document.getElementById('m_nokName').value,
        nokPhone: document.getElementById('m_nokPhone').value,
        nokRel: document.getElementById('m_nokRel').value,
        joinDate: document.getElementById('m_joinDate').value,
        photo: document.getElementById('m_photo_b64').value,
        status: id ? document.getElementById('m_status').value : 'Active'
      };

      if (id) {
        data.id = id;
        const existing = membersList.find(mem => mem.id === id);
        data.memberId = existing.memberId;
        await window.SaccoDB.update('members', data);
        App.showToast("Member updated successfully", "success");
      } else {
        data.memberId = await App.generateMemberId();
        const savedId = await window.SaccoDB.add('members', data);
        
        // Auto-create Savings Account
        const accData = {
          memberId: savedId,
          accountNumber: await App.generateAccountNumber(),
          type: window.SACCOConfig.savingsTypes[0] || 'Ordinary Savings',
          balance: 0,
          dateOpened: data.joinDate,
          status: 'Active'
        };
        await window.SaccoDB.add('savings_accounts', accData);
        App.showToast("Member created with Savings Account", "success");
      }

      App.hideModal('member-form-modal');
      await init(); // re-render
    } catch (err) {
      console.error(err);
      App.showToast("Error saving member", "error");
    } finally {
      App.hideLoader();
    }
  };

  const viewMember = async (id) => {
    App.showLoader();
    try {
      const m = membersList.find(mem => mem.id === id);
      if (!m) throw new Error("Member not found");

      // Fetch member's accounts and loans
      const accounts = await window.SaccoDB.getByIndex('savings_accounts', 'memberId', id);
      const loans = await window.SaccoDB.getByIndex('loans', 'memberId', id);

      const totalSavings = accounts.reduce((sum, a) => sum + (Number(a.balance)||0), 0);
      const activeLoans = loans.filter(l => ['Active', 'Overdue'].includes(l.status));
      const totalLoanBal = activeLoans.reduce((sum, l) => sum + (Number(l.balance)||0), 0);

      // Calculate shares
      const shareCapitalAcc = accounts.find(a => a.type === 'Share Capital');
      const shareBal = shareCapitalAcc ? Number(shareCapitalAcc.balance) : 0;
      const sharePrice = window.SACCOConfig.sharePrice || 100000;
      const sharesOwned = Math.floor(shareBal / sharePrice);

      const bodyEl = document.getElementById('member-view-body');
      
      const initials = (m.firstName[0] + (m.lastName ? m.lastName[0] : '')).toUpperCase();

      bodyEl.innerHTML = `
        <div class="member-profile-header">
          ${m.photo ? `<img src="${m.photo}" class="member-profile-img">` : `<div class="member-avatar member-avatar-lg">${initials}</div>`}
          <div>
            <div class="member-profile-name">${m.firstName} ${m.lastName}</div>
            <div class="member-profile-id">${m.memberId} &bull; Joined ${App.formatDate(m.joinDate)}</div>
            <div class="mt-2">
              ${m.status === 'Active' ? `<span class="badge badge-success">Active</span>` : `<span class="badge badge-muted">Inactive</span>`}
            </div>
          </div>
          <div style="margin-left:auto; display:flex; gap:10px;">
             <button class="btn btn-outline" onclick="App.hideModal('member-view-modal'); MembersModule.showForm('${m.id}')">
               <i data-lucide="edit-2"></i> Edit
             </button>
             ${m.status === 'Active' ? `
             <button class="btn btn-outline text-red" onclick="MembersModule.deactivate('${m.id}')">
               Deactivate
             </button>
             ` : ''}
          </div>
        </div>

        <div class="grid" style="grid-template-columns: 1fr 1fr; gap: 20px;">
          <!-- Financial Summary -->
          <div>
            <h4 class="settings-section-title">Financial Summary</h4>
            <div class="mini-stats" style="margin-bottom:0;">
              <div class="mini-stat">
                <div class="mini-stat-value text-green">${window.SACCOConfig.formatCurrency(totalSavings)}</div>
                <div class="mini-stat-label">Total Savings</div>
              </div>
              <div class="mini-stat">
                <div class="mini-stat-value text-red">${window.SACCOConfig.formatCurrency(totalLoanBal)}</div>
                <div class="mini-stat-label">Loan Balance</div>
              </div>
            </div>

            <div class="card card-body mt-4" style="background: rgba(124,58,237,0.1); border-color: rgba(124,58,237,0.3);">
              <h4 class="text-sm font-bold text-purple mb-2">Shares Ownership</h4>
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                  <div class="text-2xl font-bold">${sharesOwned} Shares</div>
                  <div class="text-xs text-muted">@ ${window.SACCOConfig.formatCurrency(sharePrice)} each</div>
                </div>
                <div class="text-right">
                  <div class="text-sm font-bold">${window.SACCOConfig.formatCurrency(shareBal)}</div>
                  <div class="text-xs text-muted">Total Share Capital</div>
                </div>
              </div>
            </div>

            <h4 class="settings-section-title mt-4">Savings Accounts</h4>
            ${accounts.length > 0 ? `
              <table class="data-table">
                <thead><tr><th>Account #</th><th>Type</th><th class="text-right">Balance</th></tr></thead>
                <tbody>
                  ${accounts.map(a => `
                    <tr>
                      <td>${a.accountNumber}</td>
                      <td>${a.type}</td>
                      <td class="text-right font-bold">${window.SACCOConfig.formatCurrency(a.balance)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : `<p class="text-muted text-sm">No savings accounts found.</p>`}

            <h4 class="settings-section-title mt-4">Loans History</h4>
            ${loans.length > 0 ? `
              <table class="data-table">
                <thead><tr><th>Loan #</th><th>Product</th><th>Status</th></tr></thead>
                <tbody>
                  ${loans.map(l => `
                    <tr>
                      <td>${l.loanNumber}</td>
                      <td>${l.product}</td>
                      <td>
                        ${l.status === 'Active' ? '<span class="text-cyan">Active</span>' : 
                          l.status === 'Overdue' ? '<span class="text-red">Overdue</span>' : 
                          l.status === 'Closed' ? '<span class="text-green">Closed</span>' : 
                          '<span class="text-amber">Pending</span>'}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : `<p class="text-muted text-sm">No loans found.</p>`}
          </div>

          <!-- Personal Details -->
          <div>
            <h4 class="settings-section-title">Personal Details</h4>
            <div class="info-grid mb-4">
              <div class="info-row"><span class="info-label">Phone</span><span class="info-value">${m.phone || '-'}</span></div>
              <div class="info-row"><span class="info-label">Alt Phone</span><span class="info-value">${m.altPhone || '-'}</span></div>
              <div class="info-row"><span class="info-label">NIN</span><span class="info-value">${m.nin || '-'}</span></div>
              <div class="info-row"><span class="info-label">Gender</span><span class="info-value">${m.gender === 'M' ? 'Male' : 'Female'}</span></div>
              <div class="info-row"><span class="info-label">Date of Birth</span><span class="info-value">${App.formatDate(m.dob)}</span></div>
            </div>
            
            <div class="info-row" style="grid-column: 1 / -1;"><span class="info-label">Address</span><span class="info-value">${m.address || '-'}</span></div>

            <h4 class="settings-section-title mt-4">Next of Kin</h4>
            <div class="info-grid">
              <div class="info-row"><span class="info-label">Name</span><span class="info-value">${m.nokName || '-'}</span></div>
              <div class="info-row"><span class="info-label">Relationship</span><span class="info-value">${m.nokRel || '-'}</span></div>
              <div class="info-row"><span class="info-label">Phone</span><span class="info-value">${m.nokPhone || '-'}</span></div>
            </div>
          </div>
        </div>
      `;

      App.showModal('member-view-modal');
    } catch (e) {
      console.error(e);
      App.showToast("Failed to load member profile", "error");
    } finally {
      App.hideLoader();
    }
  };

  const deactivate = (id) => {
    App.confirm("Are you sure you want to deactivate this member?", async () => {
      App.showLoader();
      try {
        const m = membersList.find(mem => mem.id === id);
        if (m) {
          m.status = 'Inactive';
          await window.SaccoDB.update('members', m);
          App.hideModal('member-view-modal');
          App.showToast("Member deactivated", "success");
          init();
        }
      } catch (e) {
        App.showToast("Failed to deactivate member", "error");
      } finally {
        App.hideLoader();
      }
    });
  };

  const exportCSV = () => {
    if (membersList.length === 0) return App.showToast("No data to export", "warning");
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Member ID,First Name,Last Name,Phone,NIN,Status,Join Date\n";
    
    membersList.forEach(m => {
      let row = `"${m.memberId}","${m.firstName}","${m.lastName}","${m.phone}","${m.nin}","${m.status}","${m.joinDate}"`;
      csvContent += row + "\n";
    });
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `JBS100_Members_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      // Basic image compression using canvas
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 400;
        const MAX_HEIGHT = 400;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        document.getElementById('m_photo_b64').value = dataUrl;
        
        const preview = document.getElementById('photo-preview');
        const placeholder = document.getElementById('photo-preview-placeholder');
        if (placeholder) placeholder.style.display = 'none';
        preview.src = dataUrl;
        preview.style.display = 'block';
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  return {
    init,
    search,
    showForm,
    saveForm,
    viewMember,
    deactivate,
    exportCSV,
    handlePhotoUpload
  };
})();
