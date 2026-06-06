/* ================================================================
   JB'S 100 SACCO — Firebase & Sync Engine
   ================================================================ */

window.FirebaseSync = (function() {
  let app = null;
  let db = null;
  let auth = null;
  let isSyncing = false;
  let syncInterval = null;
  let isFirebaseConfigured = false;

  // Placeholder Config - Should be updated in Settings
  const defaultFirebaseConfig = {
    apiKey: "AIzaSy_YOUR_API_KEY",
    authDomain: "jbs100-sacco.firebaseapp.com",
    projectId: "jbs100-sacco",
    storageBucket: "jbs100-sacco.appspot.com",
    messagingSenderId: "1234567890",
    appId: "1:1234567890:web:abcdef"
  };

  const isOnline = () => navigator.onLine;

  const init = async () => {
    try {
      // Try to load config from IndexedDB settings first
      let configObj = defaultFirebaseConfig;
      if (window.SaccoDB) {
        const savedConfigStr = await window.SaccoDB.getSetting('firebase_config');
        if (savedConfigStr) {
          try {
            configObj = JSON.parse(savedConfigStr);
          } catch(e) {}
        }
      }

      // Check if it's still the placeholder
      if (configObj.projectId === 'jbs100-sacco') {
        console.warn('Firebase is using placeholder config. Sync will be disabled until configured.');
        isFirebaseConfigured = false;
        updateSyncBadge();
        return false;
      }

      // Initialize Firebase (v9 compat)
      if (window.firebase) {
        app = firebase.initializeApp(configObj);
        db = firebase.firestore();
        auth = firebase.auth();
        isFirebaseConfigured = true;
        console.log("Firebase initialized successfully");
        
        startAutoSync();
        return true;
      }
    } catch (error) {
      console.error("Firebase init failed:", error);
      return false;
    }
  };

  const signIn = (email, password) => {
    if (!auth) return Promise.reject("Firebase not initialized");
    return auth.signInWithEmailAndPassword(email, password);
  };

  const signOut = () => {
    if (!auth) return Promise.resolve();
    return auth.signOut();
  };

  const triggerSync = async () => {
    if (!isFirebaseConfigured || !isOnline() || isSyncing || !db || !window.SaccoDB) {
      updateSyncBadge();
      return;
    }

    try {
      const pendingItems = await window.SaccoDB.getPendingSyncQueue();
      
      if (pendingItems.length === 0) {
        updateSyncBadge(0);
        return;
      }

      isSyncing = true;
      updateSyncBadge(pendingItems.length);
      console.log(`Starting sync for ${pendingItems.length} items`);

      let successCount = 0;

      // Process sequentially to maintain order and avoid rate limits
      for (const item of pendingItems) {
        try {
          const docRef = db.collection(item.storeName).doc(item.dataId);
          
          if (item.action === 'delete') {
            await docRef.delete();
          } else {
            // For add/update, ensure undefined fields are removed (Firestore doesn't like them)
            const cleanData = JSON.parse(JSON.stringify(item.data));
            await docRef.set(cleanData, { merge: true });
          }

          // Mark as synced locally
          await window.SaccoDB.markSynced(item.id);
          successCount++;
          updateSyncBadge(pendingItems.length - successCount);
        } catch (err) {
          console.error(`Failed to sync item ${item.id}:`, err);
        }
      }

      console.log(`Sync complete. Successfully synced ${successCount}/${pendingItems.length} items`);
      
      // Clean up synced items occasionally
      if (successCount > 0) {
        await window.SaccoDB.clearSynced();
      }

    } catch (error) {
      console.error("Sync error:", error);
    } finally {
      isSyncing = false;
      updateSyncBadge();
    }
  };

  const startAutoSync = () => {
    if (syncInterval) clearInterval(syncInterval);
    
    // Listen for online events
    window.addEventListener('online', () => {
      console.log('Browser went online. Triggering sync.');
      triggerSync();
    });
    
    window.addEventListener('offline', () => {
      console.log('Browser went offline.');
      updateSyncBadge();
    });

    // Also run periodically every 2 minutes as a fallback
    syncInterval = setInterval(triggerSync, 2 * 60 * 1000);
    
    // Initial sync attempt
    triggerSync();
  };

  const stopAutoSync = () => {
    if (syncInterval) {
      clearInterval(syncInterval);
      syncInterval = null;
    }
  };

  const updateSyncBadge = async (pendingOverride = null) => {
    const badge = document.getElementById('sync-badge');
    if (!badge) return;

    badge.className = 'sync-badge'; // Reset classes
    const label = badge.querySelector('.sync-label');

    if (!isFirebaseConfigured) {
      badge.classList.add('sync-offline');
      if(label) label.textContent = 'Not Configured';
      return;
    }

    if (!isOnline()) {
      badge.classList.add('sync-offline');
      if(label) label.textContent = 'Offline';
      return;
    }

    if (isSyncing) {
      badge.classList.add('sync-syncing');
      if(label) label.textContent = 'Syncing...';
      return;
    }

    // Get pending count
    let count = pendingOverride;
    if (count === null && window.SaccoDB) {
      try {
        const pending = await window.SaccoDB.getPendingSyncQueue();
        count = pending.length;
      } catch (e) {
        count = 0;
      }
    }

    if (count > 0) {
      badge.classList.add('sync-pending');
      if(label) label.textContent = `${count} Pending`;
    } else {
      badge.classList.add('sync-online');
      if(label) label.textContent = 'Synced';
    }
  };

  return {
    init,
    isOnline,
    signIn,
    signOut,
    triggerSync,
    startAutoSync,
    stopAutoSync,
    updateSyncBadge
  };
})();
