/* ================================================================
   JB'S 100 SACCO — IndexedDB Wrapper (Offline Storage)
   ================================================================ */

window.SaccoDB = (function() {
  const DB_NAME = 'jbs100-sacco-db';
  const DB_VERSION = 1;
  let db = null;

  // Generate a UUID for local records
  const generateId = () => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  };

  const init = () => {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = (event) => {
        console.error("IndexedDB error:", event.target.error);
        reject(event.target.error);
      };

      request.onsuccess = (event) => {
        db = event.target.result;
        console.log("IndexedDB initialized successfully.");
        resolve(db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        console.log(`Upgrading IndexedDB to version ${DB_VERSION}`);

        // 1. Members
        if (!db.objectStoreNames.contains('members')) {
          const store = db.createObjectStore('members', { keyPath: 'id' });
          store.createIndex('memberId', 'memberId', { unique: true });
          store.createIndex('phone', 'phone', { unique: false });
          store.createIndex('name', 'lastName', { unique: false });
          store.createIndex('status', 'status', { unique: false });
        }

        // 2. Savings Accounts
        if (!db.objectStoreNames.contains('savings_accounts')) {
          const store = db.createObjectStore('savings_accounts', { keyPath: 'id' });
          store.createIndex('memberId', 'memberId', { unique: false });
          store.createIndex('accountNumber', 'accountNumber', { unique: true });
          store.createIndex('type', 'type', { unique: false });
        }

        // 3. Savings Transactions
        if (!db.objectStoreNames.contains('savings_transactions')) {
          const store = db.createObjectStore('savings_transactions', { keyPath: 'id' });
          store.createIndex('accountId', 'accountId', { unique: false });
          store.createIndex('memberId', 'memberId', { unique: false });
          store.createIndex('date', 'date', { unique: false });
          store.createIndex('type', 'type', { unique: false });
        }

        // 4. Loans
        if (!db.objectStoreNames.contains('loans')) {
          const store = db.createObjectStore('loans', { keyPath: 'id' });
          store.createIndex('memberId', 'memberId', { unique: false });
          store.createIndex('loanNumber', 'loanNumber', { unique: true });
          store.createIndex('status', 'status', { unique: false });
        }

        // 5. Loan Repayments
        if (!db.objectStoreNames.contains('loan_repayments')) {
          const store = db.createObjectStore('loan_repayments', { keyPath: 'id' });
          store.createIndex('loanId', 'loanId', { unique: false });
          store.createIndex('date', 'date', { unique: false });
        }

        // 6. Collateral
        if (!db.objectStoreNames.contains('collateral')) {
          const store = db.createObjectStore('collateral', { keyPath: 'id' });
          store.createIndex('loanId', 'loanId', { unique: false });
          store.createIndex('memberId', 'memberId', { unique: false });
        }

        // 7. Expenses
        if (!db.objectStoreNames.contains('expenses')) {
          const store = db.createObjectStore('expenses', { keyPath: 'id' });
          store.createIndex('date', 'date', { unique: false });
          store.createIndex('category', 'category', { unique: false });
        }

        // 8. Collection Sheets
        if (!db.objectStoreNames.contains('collection_sheets')) {
          const store = db.createObjectStore('collection_sheets', { keyPath: 'id' });
          store.createIndex('date', 'date', { unique: false });
          store.createIndex('groupId', 'groupId', { unique: false });
        }

        // 9. Sync Queue (for offline support to sync with Firebase)
        if (!db.objectStoreNames.contains('sync_queue')) {
          const store = db.createObjectStore('sync_queue', { keyPath: 'id' });
          store.createIndex('status', 'status', { unique: false }); // 'pending', 'synced'
          store.createIndex('timestamp', 'timestamp', { unique: false });
        }

        // 10. Settings
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }

        // 11. Users
        if (!db.objectStoreNames.contains('users')) {
          const store = db.createObjectStore('users', { keyPath: 'id' });
          store.createIndex('username', 'username', { unique: true });
        }
        
        // 12. Audit Logs
        if (!db.objectStoreNames.contains('audit_log')) {
          const store = db.createObjectStore('audit_log', { keyPath: 'id' });
          store.createIndex('date', 'date', { unique: false });
          store.createIndex('user', 'user', { unique: false });
        }
      };
    });
  };

  // Helper to run a transaction
  const runTransaction = (storeName, mode, callback) => {
    return new Promise((resolve, reject) => {
      if (!db) {
        reject(new Error("Database not initialized"));
        return;
      }
      const transaction = db.transaction([storeName], mode);
      const store = transaction.objectStore(storeName);
      let request;
      
      try {
        request = callback(store);
      } catch (e) {
        reject(e);
        return;
      }

      if (request) {
        request.onsuccess = (e) => resolve(e.target.result);
        request.onerror = (e) => reject(e.target.error);
      } else {
        transaction.oncomplete = () => resolve();
        transaction.onerror = (e) => reject(e.target.error);
      }
    });
  };

  // Add item to sync queue
  const addToSyncQueue = async (storeName, action, data) => {
    const syncRecord = {
      id: generateId(),
      storeName,
      action, // 'add', 'update', 'delete'
      dataId: data.id,
      data: data,
      status: 'pending',
      timestamp: Date.now()
    };
    
    return new Promise((resolve, reject) => {
      if (!db) return resolve();
      const transaction = db.transaction(['sync_queue'], 'readwrite');
      const store = transaction.objectStore('sync_queue');
      store.add(syncRecord);
      transaction.oncomplete = () => {
        // Trigger auto-sync if online and function exists
        if (window.FirebaseSync && typeof window.FirebaseSync.triggerSync === 'function') {
          window.FirebaseSync.triggerSync();
        }
        resolve();
      };
      transaction.onerror = (e) => reject(e.target.error);
    });
  };

  // Add an audit log entry
  const logAction = async (action, details, storeName, dataId) => {
    if (!db) return;
    const user = (window.Auth && window.Auth.getCurrentUser()) ? window.Auth.getCurrentUser().username : 'System';
    const logEntry = {
      id: generateId(),
      date: new Date().toISOString(),
      user: user,
      action: action,
      details: details,
      storeName: storeName,
      dataId: dataId
    };
    try {
      const transaction = db.transaction(['audit_log'], 'readwrite');
      transaction.objectStore('audit_log').add(logEntry);
    } catch (e) {
      console.error("Failed to write audit log:", e);
    }
  };

  // Main CRUD operations
  const add = async (storeName, data, skipLog = false) => {
    const timestamp = Date.now();
    const finalData = {
      ...data,
      id: data.id || generateId(),
      createdAt: data.createdAt || timestamp,
      updatedAt: timestamp,
      _deleted: false
    };

    const result = await runTransaction(storeName, 'readwrite', (store) => store.add(finalData));
    await addToSyncQueue(storeName, 'add', finalData);
    if (!skipLog && storeName !== 'audit_log' && storeName !== 'sync_queue') {
      await logAction('Created', `Added new record in ${storeName}`, storeName, finalData.id);
    }
    return result || finalData.id;
  };

  const update = async (storeName, data, skipLog = false) => {
    const timestamp = Date.now();
    const finalData = {
      ...data,
      updatedAt: timestamp
    };
    
    await runTransaction(storeName, 'readwrite', (store) => store.put(finalData));
    await addToSyncQueue(storeName, 'update', finalData);
    if (!skipLog && storeName !== 'audit_log' && storeName !== 'sync_queue') {
      await logAction('Updated', `Updated record in ${storeName}`, storeName, finalData.id);
    }
    return finalData;
  };

  const softDelete = async (storeName, id, skipLog = false) => {
    const item = await get(storeName, id);
    if (!item) return;
    
    item._deleted = true;
    item.updatedAt = Date.now();
    
    await runTransaction(storeName, 'readwrite', (store) => store.put(item));
    await addToSyncQueue(storeName, 'delete', item);
    if (!skipLog && storeName !== 'audit_log' && storeName !== 'sync_queue') {
      await logAction('Deleted', `Deleted record from ${storeName}`, storeName, id);
    }
    return true;
  };

  const get = (storeName, id) => {
    return runTransaction(storeName, 'readonly', (store) => store.get(id)).then(item => {
      return (item && !item._deleted) ? item : null;
    });
  };

  const getAll = (storeName, includeDeleted = false) => {
    return runTransaction(storeName, 'readonly', (store) => store.getAll()).then(items => {
      if (includeDeleted) return items || [];
      return (items || []).filter(item => !item._deleted);
    });
  };

  const getByIndex = (storeName, indexName, value) => {
    return runTransaction(storeName, 'readonly', (store) => {
      const index = store.index(indexName);
      return index.getAll(value);
    }).then(items => {
      return (items || []).filter(item => !item._deleted);
    });
  };

  const query = async (storeName, filterFn) => {
    const items = await getAll(storeName);
    return items.filter(filterFn);
  };

  // Sync Queue operations
  const getPendingSyncQueue = () => {
    return runTransaction('sync_queue', 'readonly', (store) => {
      const index = store.index('status');
      return index.getAll('pending');
    });
  };

  const markSynced = (syncId) => {
    return new Promise((resolve, reject) => {
      if (!db) return resolve();
      const transaction = db.transaction(['sync_queue'], 'readwrite');
      const store = transaction.objectStore('sync_queue');
      const request = store.get(syncId);
      
      request.onsuccess = (e) => {
        const item = e.target.result;
        if (item) {
          item.status = 'synced';
          store.put(item);
        }
      };
      
      transaction.oncomplete = () => resolve();
      transaction.onerror = (e) => reject(e.target.error);
    });
  };

  const clearSynced = () => {
    return new Promise((resolve, reject) => {
      if (!db) return resolve();
      const transaction = db.transaction(['sync_queue'], 'readwrite');
      const store = transaction.objectStore('sync_queue');
      const index = store.index('status');
      const request = index.openCursor('synced');
      
      request.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
          store.delete(cursor.primaryKey);
          cursor.continue();
        }
      };
      
      transaction.oncomplete = () => resolve();
      transaction.onerror = (e) => reject(e.target.error);
    });
  };

  // Settings helpers
  const saveSetting = async (key, value) => {
    const data = { key, value, updatedAt: Date.now() };
    await runTransaction('settings', 'readwrite', (store) => store.put(data));
    return data;
  };

  const getSetting = async (key, defaultValue = null) => {
    const item = await runTransaction('settings', 'readonly', (store) => store.get(key));
    return item ? item.value : defaultValue;
  };

  return {
    init,
    add,
    update,
    delete: softDelete,
    get,
    getAll,
    getByIndex,
    query,
    generateId,
    getPendingSyncQueue,
    markSynced,
    clearSynced,
    saveSetting,
    getSetting,
    logAction
  };
})();
