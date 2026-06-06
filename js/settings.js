/* ================================================================
   JB'S 100 SACCO — Settings Module
   ================================================================ */

window.SettingsModule = (function() {
  const containerId = 'settings-content';

  const init = async () => {
    // Load config from IndexedDB if it exists, otherwise use SACCOConfig default
    if (window.SaccoDB) {
      try {
        const confStr = await window.SaccoDB.getSetting('sacco_config');
        if (confStr) {
          const savedConf = JSON.parse(confStr);
          Object.assign(window.SACCOConfig, savedConf);
        }
      } catch (e) {
        console.error("Failed to load settings from DB");
      }
    }
    render();
  };

  const render = () => {
    const container = document.getElementById(containerId);
    if (!container) return;

    let html = `
      <div class="module-header">
        <div>
          <h2 class="module-title">Settings</h2>
          <p class="module-subtitle">Configure SACCO parameters, integrations, and preferences.</p>
        </div>
        <div class="module-actions">
          <button class="btn btn-primary" onclick="SettingsModule.saveAllSettings()">
            <i data-lucide="save"></i> Save Changes
          </button>
        </div>
      </div>

      <div class="settings-layout">
        <!-- Settings Nav -->
        <div class="settings-nav">
          <div class="settings-nav-item active" onclick="SettingsModule.switchTab('general', this)">
            <i data-lucide="sliders"></i> General
          </div>
          <div class="settings-nav-item" onclick="SettingsModule.switchTab('firebase', this)">
            <i data-lucide="cloud"></i> Firebase Sync
          </div>
          <div class="settings-nav-item" onclick="SettingsModule.switchTab('products', this)">
            <i data-lucide="layers"></i> Products & Categories
          </div>
          <div class="settings-nav-item" onclick="SettingsModule.switchTab('users', this)">
            <i data-lucide="users"></i> Manage Users
          </div>
        </div>

        <!-- Settings Content -->
        <div class="card card-body" style="min-height: 500px;">
          
          <!-- General Tab -->
          <div id="settings-general" class="settings-panel active">
            <h3 class="settings-section-title">General Preferences</h3>
            <div class="form-group">
              <label class="form-label">SACCO Name</label>
              <input type="text" id="set_name" class="form-input" value="${window.SACCOConfig.name}">
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Currency Code</label>
                <input type="text" id="set_currency" class="form-input" value="${window.SACCOConfig.currency}">
              </div>
              <div class="form-group">
                <label class="form-label">Currency Symbol</label>
                <input type="text" id="set_symbol" class="form-input" value="${window.SACCOConfig.currencySymbol}">
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Value Per Share (UGX)</label>
                <input type="number" id="set_shareprice" class="form-input" value="${window.SACCOConfig.sharePrice}">
              </div>
              <div class="form-group">
                <label class="form-label">Default Interest Method</label>
                <select id="set_intmethod" class="form-select">
                  <option value="flat" ${window.SACCOConfig.interestMethod === 'flat' ? 'selected' : ''}>Flat Rate</option>
                  <option value="reducing" ${window.SACCOConfig.interestMethod === 'reducing' ? 'selected' : ''}>Reducing Balance</option>
                </select>
              </div>
            </div>
          </div>

          <!-- Firebase Tab -->
          <div id="settings-firebase" class="settings-panel">
            <h3 class="settings-section-title">Firebase Cloud Sync Configuration</h3>
            <div class="alert alert-info mb-5">
              <i data-lucide="info"></i>
              <div>Provide your Firebase project configuration to enable offline-to-cloud synchronization. This ensures data is backed up securely.</div>
            </div>
            <div id="firebase-config-form">
              <!-- Will be populated by JS -->
            </div>
            <button class="btn btn-outline mt-4" onclick="SettingsModule.testFirebaseConnection()">
              <i data-lucide="wifi"></i> Test Connection & Trigger Sync
            </button>
          </div>

          <!-- Products Tab -->
          <div id="settings-products" class="settings-panel">
            <h3 class="settings-section-title">Loan Products (Comma separated)</h3>
            <div class="form-group">
              <textarea id="set_loanProducts" class="form-textarea" rows="3">${window.SACCOConfig.loanProducts.join(', ')}</textarea>
            </div>

            <h3 class="settings-section-title mt-6">Savings Types (Comma separated)</h3>
            <div class="form-group">
              <textarea id="set_savingsTypes" class="form-textarea" rows="3">${window.SACCOConfig.savingsTypes.join(', ')}</textarea>
            </div>

            <h3 class="settings-section-title mt-6">Expense Categories (Comma separated)</h3>
            <div class="form-group">
              <textarea id="set_expenseCats" class="form-textarea" rows="3">${window.SACCOConfig.expenseCategories.join(', ')}</textarea>
            </div>
          </div>

          <!-- Users Tab -->
          <div id="settings-users" class="settings-panel">
            <h3 class="settings-section-title">System Users</h3>
            <p class="text-muted text-sm mb-4">Manage users who can log into the system.</p>
            <div id="users-list-container">
               <!-- Will be populated by JS -->
            </div>
            <button class="btn btn-outline mt-4" onclick="App.showToast('User management requires admin role.', 'info')">
              <i data-lucide="user-plus"></i> Add User
            </button>
          </div>

        </div>
      </div>
    `;

    container.innerHTML = html;
    
    // Load Firebase Config into form
    loadFirebaseConfigForm();
    loadUsersList();

    if (window.lucide) lucide.createIcons({ root: container });
  };

  const loadFirebaseConfigForm = async () => {
    let configStr = '';
    if (window.SaccoDB) {
      configStr = await window.SaccoDB.getSetting('firebase_config');
    }
    
    let config = {
      apiKey: "", authDomain: "", projectId: "", storageBucket: "", messagingSenderId: "", appId: ""
    };

    if (configStr) {
      try { config = JSON.parse(configStr); } catch(e){}
    }

    const formHTML = `
      <div class="grid" style="grid-template-columns: 1fr 1fr; gap:15px;">
        <div class="form-group"><label class="form-label">API Key</label><input type="text" id="fb_apiKey" class="form-input" value="${config.apiKey}"></div>
        <div class="form-group"><label class="form-label">Project ID</label><input type="text" id="fb_projectId" class="form-input" value="${config.projectId}"></div>
        <div class="form-group"><label class="form-label">Auth Domain</label><input type="text" id="fb_authDomain" class="form-input" value="${config.authDomain}"></div>
        <div class="form-group"><label class="form-label">App ID</label><input type="text" id="fb_appId" class="form-input" value="${config.appId}"></div>
        <div class="form-group"><label class="form-label">Storage Bucket</label><input type="text" id="fb_storageBucket" class="form-input" value="${config.storageBucket}"></div>
        <div class="form-group"><label class="form-label">Messaging Sender ID</label><input type="text" id="fb_messagingSenderId" class="form-input" value="${config.messagingSenderId}"></div>
      </div>
    `;

    const el = document.getElementById('firebase-config-form');
    if (el) el.innerHTML = formHTML;
  };

  const loadUsersList = async () => {
    const c = document.getElementById('users-list-container');
    if (!c || !window.SaccoDB) return;
    
    try {
      const users = await window.SaccoDB.getAll('users');
      c.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Name</th><th>Username</th><th>Role</th></tr></thead>
          <tbody>
            ${users.map(u => `
              <tr>
                <td>${u.name}</td>
                <td>${u.username}</td>
                <td><span class="badge ${u.role==='admin'?'badge-danger':'badge-info'}">${u.role}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    } catch(e) {
      c.innerHTML = '<p class="text-muted">Error loading users.</p>';
    }
  };

  const switchTab = (tabId, el) => {
    document.querySelectorAll('.settings-nav-item').forEach(n => n.classList.remove('active'));
    el.classList.add('active');
    
    document.querySelectorAll('.settings-panel').forEach(p => p.classList.remove('active'));
    document.getElementById(`settings-${tabId}`).classList.add('active');
  };

  const saveAllSettings = async () => {
    App.showLoader();
    try {
      // General
      const newConfig = {
        name: document.getElementById('set_name').value,
        currency: document.getElementById('set_currency').value,
        currencySymbol: document.getElementById('set_symbol').value,
        sharePrice: parseFloat(document.getElementById('set_shareprice').value) || 100000,
        interestMethod: document.getElementById('set_intmethod').value,
        loanProducts: document.getElementById('set_loanProducts').value.split(',').map(s=>s.trim()).filter(Boolean),
        savingsTypes: document.getElementById('set_savingsTypes').value.split(',').map(s=>s.trim()).filter(Boolean),
        expenseCategories: document.getElementById('set_expenseCats').value.split(',').map(s=>s.trim()).filter(Boolean)
      };

      Object.assign(window.SACCOConfig, newConfig);
      
      // Save Firebase config
      const fbConfig = {
        apiKey: document.getElementById('fb_apiKey').value,
        projectId: document.getElementById('fb_projectId').value,
        authDomain: document.getElementById('fb_authDomain').value,
        appId: document.getElementById('fb_appId').value,
        storageBucket: document.getElementById('fb_storageBucket').value,
        messagingSenderId: document.getElementById('fb_messagingSenderId').value
      };

      if (window.SaccoDB) {
        await window.SaccoDB.saveSetting('sacco_config', JSON.stringify(newConfig));
        
        // Only save FB config if not empty
        if (fbConfig.apiKey && fbConfig.projectId) {
          await window.SaccoDB.saveSetting('firebase_config', JSON.stringify(fbConfig));
        }
      }

      App.showToast("Settings saved successfully", "success");
      
      // Update Topbar Title
      if (document.querySelector('.brand-text')) {
        document.querySelector('.brand-text').textContent = window.SACCOConfig.name;
      }

    } catch (e) {
      console.error(e);
      App.showToast("Failed to save settings", "error");
    } finally {
      App.hideLoader();
    }
  };

  const testFirebaseConnection = async () => {
    if (!window.FirebaseSync) return App.showToast("Sync module not loaded", "error");
    
    // Save current form values first
    await saveAllSettings();
    
    // Re-init firebase
    App.showLoader();
    const success = await window.FirebaseSync.init();
    App.hideLoader();
    
    if (success) {
      App.showToast("Firebase connected successfully!", "success");
      window.FirebaseSync.triggerSync();
    } else {
      App.showToast("Failed to connect to Firebase. Check configuration.", "error");
    }
  };

  return { init, switchTab, saveAllSettings, testFirebaseConnection };
})();
