/* ================================================================
   JB'S 100 SACCO — Authentication Module
   ================================================================ */

window.Auth = (function() {
  const SESSION_KEY = 'sacco_session';

  // Default hardcoded users for demo/initial setup
  const DEFAULT_USERS = [
    { username: 'admin', password: 'admin123', role: 'admin', name: 'Administrator' },
    { username: 'teller', password: 'teller123', role: 'teller', name: 'Teller' },
    { username: 'manager', password: 'manager123', role: 'manager', name: 'Manager' }
  ];

  const initUsersStore = async () => {
    if (!window.SaccoDB) return;
    
    try {
      const users = await window.SaccoDB.getAll('users');
      if (users.length === 0) {
        // Seed default users if DB is empty
        for (const user of DEFAULT_USERS) {
          await window.SaccoDB.add('users', user);
        }
        console.log("Seeded default users");
      }
    } catch (e) {
      console.error("Failed to seed users", e);
    }
  };

  const login = async (username, password) => {
    // Check IndexedDB first
    if (window.SaccoDB) {
      try {
        const users = await window.SaccoDB.getByIndex('users', 'username', username);
        if (users && users.length > 0) {
          const user = users[0];
          if (user.password === password) {
            _createSession(user);
            return true;
          }
        }
      } catch (e) {
        console.error("DB Login error", e);
      }
    }
    
    // Fallback to hardcoded defaults if DB check fails/empty
    const defaultUser = DEFAULT_USERS.find(u => u.username === username && u.password === password);
    if (defaultUser) {
      _createSession(defaultUser);
      return true;
    }

    return false;
  };

  const _createSession = (user) => {
    const sessionData = {
      id: user.id || 'default-' + user.username,
      username: user.username,
      role: user.role,
      name: user.name,
      loginTime: Date.now()
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
  };

  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    // Also sign out of Firebase if initialized
    if (window.FirebaseSync && window.FirebaseSync.signOut) {
      window.FirebaseSync.signOut();
    }
    window.location.href = 'index.html';
  };

  const getCurrentUser = () => {
    const session = localStorage.getItem(SESSION_KEY);
    if (!session) return null;
    try {
      return JSON.parse(session);
    } catch (e) {
      return null;
    }
  };

  const isLoggedIn = () => {
    return getCurrentUser() !== null;
  };

  const requireAuth = () => {
    if (!isLoggedIn()) {
      window.location.href = 'index.html';
      return false;
    }
    
    // Update UI with user info
    const user = getCurrentUser();
    const nameEl = document.getElementById('user-name');
    const roleEl = document.getElementById('user-role');
    const avatarEl = document.getElementById('user-avatar');
    
    if (nameEl) nameEl.textContent = user.name;
    if (roleEl) roleEl.textContent = user.role;
    if (avatarEl) {
      // Get initials
      const initials = user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
      avatarEl.textContent = initials;
    }
    
    return true;
  };

  const hasRole = (role) => {
    const user = getCurrentUser();
    if (!user) return false;
    if (user.role === 'admin') return true; // Admin has all roles
    return user.role === role;
  };

  return {
    initUsersStore,
    login,
    logout,
    getCurrentUser,
    isLoggedIn,
    requireAuth,
    hasRole
  };
})();
