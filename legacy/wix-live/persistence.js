(() => {
  const SUPABASE_URL = 'https://qoaxheusmnizypafihfb.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_FAn3pf8wP3zzexbTnPXyTQ_HjlJux6n';
  const API_BASE = 'https://gram-saathi-gemini-api.onrender.com';
  const APP_STATE_KEY = 'gram-saathi-case-v1';
  const CHAT_STATE_KEY = 'gram-saathi-chat-v1';
  const BUNDLE_URL = '/assets/index-BfIyBlEu.js';
  const PUBLIC_SCAN_URL = '/api/public/scan-record';

  const originalFetch = window.fetch.bind(window);
  const originalSetItem = Storage.prototype.setItem;
  const originalRemoveItem = Storage.prototype.removeItem;
  let session = null;
  let remoteCaseId = null;
  let remoteMetadata = {};
  let syncTimer = null;
  let syncInFlight = false;
  let syncAgain = false;
  let storageInstalled = false;

  function readJson(key, fallback = null) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    originalSetItem.call(localStorage, key, JSON.stringify(value));
  }

  function currentState() {
    return readJson(APP_STATE_KEY, {}) || {};
  }

  function currentChat() {
    return readJson(CHAT_STATE_KEY, {}) || {};
  }

  function meaningfulState(state) {
    const c = state?.c;
    return Boolean(c && c.version === 1 && (
      c.applicant?.name ||
      Object.values(c.record || {}).some(field => field?.value) ||
      (c.docs || []).length ||
      (c.heirs || []).length
    ));
  }

  function stateName(state) {
    const applicant = state?.c?.applicant?.name;
    return applicant ? `${applicant}'s Gram Saathi case` : 'My Gram Saathi case';
  }

  function stateDescription(state) {
    const c = state?.c || {};
    const village = c.record?.village?.value || '';
    const district = c.record?.district?.value || '';
    const location = [village, district].filter(Boolean).join(', ');
    return location ? `Land and housing case for ${location}` : 'Land records, family documents, and housing planning.';
  }

  async function getSession() {
    if (!window.supabase?.createClient) return null;
    if (!window.__gramSaathiSupabase) {
      window.__gramSaathiSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    }
    const result = await window.__gramSaathiSupabase.auth.getSession();
    session = result?.data?.session || null;
    return session;
  }

  async function api(path, options = {}) {
    const active = await getSession();
    if (!active?.access_token) throw new Error('No active Supabase session');
    const headers = new Headers(options.headers || {});
    headers.set('Authorization', `Bearer ${active.access_token}`);
    headers.set('Content-Type', 'application/json');
    const response = await originalFetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Persistence request failed (${response.status})`);
    return data;
  }

  function metadataForState() {
    return {
      ...remoteMetadata,
      persistence_version: 1,
      app_state: currentState().c || null,
      chat_state: currentChat(),
      last_client_sync: new Date().toISOString()
    };
  }

  async function syncNow() {
    if (!session) return;
    if (!remoteCaseId) {
      try {
        const state = currentState();
        if (!state.c?.version) return;
        const created = await api('/api/cases', {
          method: 'POST',
          body: JSON.stringify({
            name: stateName(state),
            description: stateDescription(state),
            primary_language: state.lang || 'en',
            metadata: {
              persistence_version: 1,
              app_state: state.c,
              chat_state: currentChat(),
              migrated_from: APP_STATE_KEY
            }
          })
        });
        remoteCaseId = created.case?.id || null;
        remoteMetadata = created.case?.metadata || {};
        if (remoteCaseId) writeJson(APP_STATE_KEY, { ...state, c: { ...state.c, remoteCaseId } });
        window.__gramSaathiPersistence = { caseId: remoteCaseId, provider: 'supabase', syncNow };
      } catch (error) {
        console.warn('[Gram Saathi] could not create cloud case yet:', error.message);
        return;
      }
    }
    if (syncInFlight) {
      syncAgain = true;
      return;
    }
    syncInFlight = true;
    try {
      const state = currentState();
      const c = state.c || {};
      await api(`/api/cases/${encodeURIComponent(remoteCaseId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: stateName(state),
          description: stateDescription(state),
          primary_language: state.lang || 'en',
          metadata: metadataForState()
        })
      });
      if (c.applicant?.name || c.record?.village?.value || c.record?.district?.value) {
        await api('/api/me/profile', {
          method: 'PATCH',
          body: JSON.stringify({
            full_name: c.applicant?.name || undefined,
            preferred_language: state.lang || 'hi',
            village: c.record?.village?.value || undefined,
            district: c.record?.district?.value || undefined,
            state: c.jurisdiction || undefined
          })
        }).catch(() => {});
      }
    } catch (error) {
      console.warn('[Gram Saathi] cloud sync deferred:', error.message);
    } finally {
      syncInFlight = false;
      if (syncAgain) {
        syncAgain = false;
        scheduleSync();
      }
    }
  }

  function scheduleSync() {
    if (!remoteCaseId || !session) return;
    window.clearTimeout(syncTimer);
    syncTimer = window.setTimeout(syncNow, 700);
  }

  function installStorageSync() {
    if (storageInstalled) return;
    storageInstalled = true;
    Storage.prototype.setItem = function setItem(key, value) {
      const result = originalSetItem.call(this, key, value);
      if (this === localStorage && (key === APP_STATE_KEY || key === CHAT_STATE_KEY)) scheduleSync();
      return result;
    };
    Storage.prototype.removeItem = function removeItem(key) {
      const result = originalRemoveItem.call(this, key);
      if (this === localStorage && (key === APP_STATE_KEY || key === CHAT_STATE_KEY)) scheduleSync();
      return result;
    };
    window.addEventListener('pagehide', () => { void syncNow(); });
  }

  async function loadCloudState() {
    const active = await getSession();
    if (!active) return;

    const local = currentState();
    const response = await api('/api/cases');
    const cases = Array.isArray(response.cases) ? response.cases : [];
    const wantedId = local.c?.remoteCaseId;
    let remote = wantedId ? cases.find(item => item.id === wantedId) : null;
    if (!remote) remote = cases.find(item => item.metadata?.app_state?.version === 1) || null;

    if (!remote && meaningfulState(local)) {
      const created = await api('/api/cases', {
        method: 'POST',
        body: JSON.stringify({
          name: stateName(local),
          description: stateDescription(local),
          primary_language: local.lang || 'en',
          metadata: {
            persistence_version: 1,
            app_state: local.c,
            chat_state: currentChat(),
            migrated_from: APP_STATE_KEY
          }
        })
      });
      remote = created.case;
    }

    if (!remote && cases.length) remote = cases[0];
    installStorageSync();
    if (!remote) return;

    remoteCaseId = remote.id;
    remoteMetadata = remote.metadata && typeof remote.metadata === 'object' ? remote.metadata : {};
    const cloudState = remoteMetadata.app_state;
    if (cloudState?.version === 1) {
      writeJson(APP_STATE_KEY, {
        ...local,
        c: { ...cloudState, remoteCaseId },
        user: local.user || { name: active.user?.user_metadata?.full_name || active.user?.email?.split('@')[0] || 'Gram Saathi user', email: active.user?.email || '', method: 'email' }
      });
    } else if (local.c) {
      writeJson(APP_STATE_KEY, { ...local, c: { ...local.c, remoteCaseId } });
    }

    const cloudChat = remoteMetadata.chat_state;
    if (cloudChat && Array.isArray(cloudChat.msgs)) writeJson(CHAT_STATE_KEY, cloudChat);
    scheduleSync();
    window.__gramSaathiPersistence = { caseId: remoteCaseId, provider: 'supabase', syncNow };
  }

  async function persistScannedDocument(payload) {
    if (!remoteCaseId || !session || !payload?.file?.dataUrl) return;
    try {
      const file = payload.file;
      const comma = file.dataUrl.indexOf(',');
      if (comma < 0) return;
      const binary = atob(file.dataUrl.slice(comma + 1));
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      const blob = new Blob([bytes], { type: file.mime || 'application/octet-stream' });
      const upload = await api(`/api/cases/${encodeURIComponent(remoteCaseId)}/documents/upload-url`, {
        method: 'POST',
        body: JSON.stringify({ filename: file.name || 'document' })
      });
      const storage = window.__gramSaathiSupabase.storage.from('case-documents');
      const uploaded = await storage.uploadToSignedUrl(upload.path, upload.token, blob);
      if (uploaded.error) throw uploaded.error;
      await api(`/api/cases/${encodeURIComponent(remoteCaseId)}/documents`, {
        method: 'POST',
        body: JSON.stringify({
          title: file.name || 'Scanned document',
          document_type: 'other',
          storage_path: upload.path,
          mime_type: file.mime || 'application/octet-stream',
          byte_size: blob.size,
          metadata: { source: 'dashboard_scan', jurisdiction: payload.state || null }
        })
      });
    } catch (error) {
      console.warn('[Gram Saathi] document archive deferred:', error.message);
    }
  }

  function installDocumentArchive() {
    window.fetch = async function fetchWithArchive(input, init) {
      const url = typeof input === 'string' ? input : input?.url || '';
      if ((url === PUBLIC_SCAN_URL || url.endsWith(PUBLIC_SCAN_URL)) && init?.body && remoteCaseId && session) {
        try {
          const payload = JSON.parse(init.body);
          void persistScannedDocument(payload);
        } catch (_) {}
      }
      return originalFetch(input, init);
    };
  }

  function addAuthStyles() {
    if (document.getElementById('gram-saathi-auth-styles')) return;
    const style = document.createElement('style');
    style.id = 'gram-saathi-auth-styles';
    style.textContent = `
      .gs-auth-page { min-height:100vh; display:grid; grid-template-columns:minmax(0,1.05fr) minmax(420px,.95fr); background:var(--background,#f7f3ea); color:var(--foreground,#172c22); }
      .gs-auth-visual { min-height:100vh; padding:clamp(32px,6vw,88px); display:flex; flex-direction:column; justify-content:space-between; background:var(--forest,#0d3022); color:var(--forest-foreground,#f7f3ea); overflow:hidden; position:relative; }
      .gs-auth-visual:after { content:""; position:absolute; width:70vw; height:70vw; border:2px dashed rgba(183,239,74,.48); transform:rotate(-12deg); left:-40vw; bottom:-36vw; border-radius:32px; }
      .gs-auth-brand { position:relative; z-index:1; display:flex; align-items:center; gap:14px; font-size:24px; font-weight:700; }
      .gs-auth-mark { display:grid; place-items:center; width:54px; height:54px; border-radius:50%; background:var(--leaf,#b7ef4a); color:var(--leaf-foreground,#17351f); font-family:var(--font-deva,"Mukta",sans-serif); font-size:30px; }
      .gs-auth-kicker { position:relative; z-index:1; color:var(--leaf,#b7ef4a); font:500 13px/1.4 var(--font-mono,"IBM Plex Mono",monospace); letter-spacing:.18em; text-transform:uppercase; }
      .gs-auth-visual h1 { position:relative; z-index:1; max-width:760px; margin:20px 0 0; font-size:clamp(58px,7vw,116px); line-height:.9; letter-spacing:-.07em; font-weight:700; }
      .gs-auth-visual p { position:relative; z-index:1; max-width:620px; margin:28px 0 0; color:rgba(247,243,234,.78); font-size:clamp(18px,2vw,26px); line-height:1.35; }
      .gs-auth-panel { min-height:100vh; padding:clamp(24px,5vw,72px); display:grid; place-items:center; }
      .gs-auth-card { width:min(100%,560px); padding:clamp(28px,5vw,56px); background:var(--card,#fffdf8); border:1px solid var(--border,#e5e1d7); border-radius:28px; box-shadow:0 20px 60px rgba(31,52,40,.08); }
      .gs-auth-back { display:inline-flex; margin-bottom:60px; color:var(--muted-foreground,#5f7168); text-decoration:none; font-size:18px; }
      .gs-auth-card h2 { margin:0; font-size:clamp(42px,5vw,68px); line-height:.98; letter-spacing:-.06em; }
      .gs-auth-card .gs-auth-subtitle { margin:20px 0 34px; color:var(--muted-foreground,#5f7168); font-size:20px; line-height:1.4; }
      .gs-auth-form { display:grid; gap:16px; }
      .gs-auth-form label { display:grid; gap:8px; font-weight:700; font-size:16px; }
      .gs-auth-form input { width:100%; border:1px solid var(--border,#d9d4c8); border-radius:14px; padding:16px 17px; background:#fffef9; font:inherit; box-sizing:border-box; }
      .gs-auth-form input:focus { outline:2px solid var(--ring,#2d6b45); outline-offset:2px; }
      .gs-auth-submit { margin-top:8px; border:0; border-radius:999px; padding:17px 24px; background:var(--primary,#17613c); color:var(--primary-foreground,#fffdf8); font:700 17px/1.2 inherit; cursor:pointer; }
      .gs-auth-submit:disabled { opacity:.6; cursor:wait; }
      .gs-auth-switch { margin:24px 0 0; text-align:center; color:var(--muted-foreground,#5f7168); }
      .gs-auth-switch button { border:0; padding:0; background:none; color:var(--secondary-foreground,#17613c); font:700 inherit; cursor:pointer; }
      .gs-auth-message { min-height:24px; margin:18px 0 0; color:var(--muted-foreground,#5f7168); }
      .gs-auth-message[data-error="true"] { color:#a33c2f; }
      @media (max-width:900px) { .gs-auth-page { grid-template-columns:1fr; } .gs-auth-visual { min-height:auto; padding:32px 24px 48px; } .gs-auth-visual h1 { font-size:64px; } .gs-auth-visual p { font-size:18px; } .gs-auth-panel { min-height:auto; padding:24px; } .gs-auth-back { margin-bottom:36px; } }
    `;
    document.head.appendChild(style);
  }

  function renderOfficialLogin() {
    addAuthStyles();
    document.title = 'Sign in · Gram Saathi';
    const root = document.getElementById('root');
    root.innerHTML = `
      <main class="gs-auth-page">
        <section class="gs-auth-visual" aria-label="Gram Saathi">
          <div class="gs-auth-brand"><span class="gs-auth-mark">स</span><span>Gram Saathi</span></div>
          <div>
            <div class="gs-auth-kicker">Digital village assistant · land records · housing · India</div>
            <h1>Your land.<br>Your family.<br>Your home.</h1>
            <p>Sign in to your original Gram Saathi dashboard to scan records, organise family documents, check housing steps, and build a practical roadmap.</p>
          </div>
        </section>
        <section class="gs-auth-panel">
          <div class="gs-auth-card">
            <a class="gs-auth-back" href="/">← Back to Gram Saathi</a>
            <h2 id="gs-auth-title">Welcome back</h2>
            <p class="gs-auth-subtitle">Sign in to open your dashboard.</p>
            <form class="gs-auth-form" id="gs-auth-form">
              <label>Email<input id="gs-auth-email" type="email" autocomplete="email" required></label>
              <label>Password<input id="gs-auth-password" type="password" autocomplete="current-password" minlength="6" required></label>
              <button class="gs-auth-submit" id="gs-auth-submit" type="submit">Sign in →</button>
            </form>
            <p class="gs-auth-switch" id="gs-auth-switch">New to Gram Saathi? <button type="button">Create account</button></p>
            <p class="gs-auth-message" id="gs-auth-message" role="status"></p>
          </div>
        </section>
      </main>
    `;

    const form = document.getElementById('gs-auth-form');
    const title = document.getElementById('gs-auth-title');
    const subtitle = document.querySelector('.gs-auth-subtitle');
    const submit = document.getElementById('gs-auth-submit');
    const switcher = document.getElementById('gs-auth-switch');
    const message = document.getElementById('gs-auth-message');
    let mode = 'sign-in';

    function setMessage(text, error = false) {
      message.textContent = text || '';
      message.dataset.error = error ? 'true' : 'false';
    }

    function updateMode() {
      mode = mode === 'sign-in' ? 'sign-up' : 'sign-in';
      const signIn = mode === 'sign-in';
      title.textContent = signIn ? 'Welcome back' : 'Create your account';
      subtitle.textContent = signIn ? 'Sign in to open your dashboard.' : 'Create an account to save your case securely.';
      submit.textContent = signIn ? 'Sign in →' : 'Create account →';
      switcher.innerHTML = signIn ? 'New to Gram Saathi? <button type="button">Create account</button>' : 'Already have an account? <button type="button">Sign in</button>';
      switcher.querySelector('button').onclick = updateMode;
      setMessage('');
    }
    switcher.querySelector('button').onclick = updateMode;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = document.getElementById('gs-auth-email').value.trim();
      const password = document.getElementById('gs-auth-password').value;
      submit.disabled = true;
      setMessage(mode === 'sign-in' ? 'Signing you in…' : 'Creating your account…');
      try {
        const client = window.__gramSaathiSupabase;
        const result = mode === 'sign-in'
          ? await client.auth.signInWithPassword({ email, password })
          : await client.auth.signUp({ email, password });
        if (result.error) throw result.error;
        if (mode === 'sign-up' && !result.data?.session) {
          setMessage('Account created. Check your email to confirm it, then sign in.');
          submit.disabled = false;
          return;
        }
        window.location.assign('/?open=dashboard');
      } catch (error) {
        setMessage(error?.message || 'Authentication failed. Please try again.', true);
        submit.disabled = false;
      }
    });
  }

  function isAuthenticatedAppSurface() {
    const text = document.body?.innerText || '';
    const dashboard = /jamabandi|case progress/i.test(text) && /log out|sign out/i.test(text);
    const memberHome = /my case/i.test(text) && !/log in to open your case|try guest demo|your consent first/i.test(text);
    return Boolean(session || dashboard || memberHome);
  }

  function normalizeDashboardIdentity() {
    const text = document.body?.innerText || '';
    if (!/jamabandi|case progress/i.test(text) || !/log out|sign out/i.test(text)) return;
    const officialName = session?.user?.email || '';
    document.querySelectorAll('span, p, div').forEach((node) => {
      if (node.children.length || !/demo login/i.test(node.textContent || '')) return;
      const existingName = (node.textContent || '').replace(/\s*[·•]\s*demo login\s*/i, '').trim();
      node.textContent = officialName || existingName || 'Signed in';
    });
  }

  function replaceAssistantLabel(node) {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        child.nodeValue = child.nodeValue.replace(/ask saathi/gi, 'Sahayak');
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        replaceAssistantLabel(child);
      }
    });
  }

  function removeAssistantProviderLine() {
    document.querySelectorAll('p, span, div').forEach((node) => {
      if (node.children.length) return;
      if (/powered by gemini|gemini\s+primary|cloudflare\s+backup|primary ai model/i.test(node.textContent || '')) {
        node.hidden = true;
        node.setAttribute('aria-hidden', 'true');
      }
    });
  }

  function hideSahayakOnPublicGate() {
    const sync = () => {
      const authenticatedSurface = isAuthenticatedAppSurface();
      normalizeDashboardIdentity();
      removeAssistantProviderLine();
      document.querySelectorAll('button').forEach((button) => {
        if (!/ask saathi|sahayak/i.test(button.textContent || '') && !/ask saathi|sahayak/i.test(button.getAttribute('aria-label') || '')) return;
        if (authenticatedSurface) {
          button.hidden = false;
          button.removeAttribute('aria-hidden');
          button.style.removeProperty('display');
          replaceAssistantLabel(button);
          if (/ask saathi/i.test(button.getAttribute('aria-label') || '')) button.setAttribute('aria-label', 'Sahayak');
        } else {
          button.hidden = true;
          button.setAttribute('aria-hidden', 'true');
          button.style.display = 'none';
        }
      });
    };
    sync();
    if (!window.__gramSaathiPublicGateObserver && document.body) {
      window.__gramSaathiPublicGateObserver = new MutationObserver(sync);
      window.__gramSaathiPublicGateObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  let routeCheckTimer = null;
  function isLegacyDemoLogin() {
    if (document.querySelector('.gs-auth-page')) return false;
    const bodyText = (document.body?.innerText || '').toLowerCase();
    return bodyText.includes('demo login') && (bodyText.includes('send otp') || bodyText.includes('try guest demo'));
  }

  function scheduleRouteCheck() {
    window.clearTimeout(routeCheckTimer);
    routeCheckTimer = window.setTimeout(() => { void handleRouteChange(); }, 40);
  }

  function openDashboardAfterLogin() {
    if (window.__gramSaathiDashboardOpenTimer) window.clearInterval(window.__gramSaathiDashboardOpenTimer);
    let attempts = 0;
    const open = () => {
      const target = Array.from(document.querySelectorAll('a, button')).find((element) => {
        const href = element.getAttribute('href') || '';
        const label = (element.textContent || '').trim();
        return /\/app\?tab=overview(?:&|$)/.test(href) || /^my case$/i.test(label);
      });
      if (target) {
        window.clearInterval(window.__gramSaathiDashboardOpenTimer);
        window.__gramSaathiDashboardOpenTimer = null;
        target.click();
        return;
      }
      attempts += 1;
      if (attempts > 40) {
        window.clearInterval(window.__gramSaathiDashboardOpenTimer);
        window.__gramSaathiDashboardOpenTimer = null;
        history.pushState({}, '', '/app?tab=overview');
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    };
    open();
    window.__gramSaathiDashboardOpenTimer = window.setInterval(open, 100);
  }

  async function handleRouteChange() {
    const isGuestRoute = new URLSearchParams(window.location.search).has('guest');
    const isLoginRoute = window.location.pathname === '/login' && !isGuestRoute;
    const legacyDemoLogin = !isGuestRoute && isLegacyDemoLogin();
    if (isLoginRoute || legacyDemoLogin) {
      if (legacyDemoLogin && !document.querySelector('.gs-auth-page')) renderOfficialLogin();
      const active = await getSession();
      if (active) {
        window.location.assign('/?open=dashboard');
        return;
      }
      if (!document.querySelector('.gs-auth-page')) renderOfficialLogin();
      return;
    }
    hideSahayakOnPublicGate();
  }

  function installRouteGuard() {
    if (window.__gramSaathiRouteGuardInstalled) return;
    window.__gramSaathiRouteGuardInstalled = true;
    document.addEventListener('click', async (event) => {
      const control = event.target?.closest?.('button, a');
      if (control && /^(log out|sign out)$/i.test((control.textContent || '').trim())) {
        if (window.__gramSaathiSigningOut) return;
        window.__gramSaathiSigningOut = true;
        void (async () => {
          try {
            if (window.supabase?.createClient) {
              if (!window.__gramSaathiSupabase) {
                window.__gramSaathiSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
              }
              await window.__gramSaathiSupabase.auth.signOut();
            }
          } finally {
            session = null;
            window.__gramSaathiSigningOut = false;
            scheduleRouteCheck();
            window.setTimeout(() => {
              const text = document.body?.innerText || '';
              if (/jamabandi|case progress/i.test(text) && /log out|sign out/i.test(text)) window.location.assign('/');
            }, 700);
          }
        })();
        return;
      }
      const link = event.target?.closest?.('a[href*="/login"]');
      if (!link) return;
      const destination = new URL(link.href, window.location.origin);
      if (destination.searchParams.has('guest')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      history.pushState({}, '', '/login');
      void handleRouteChange();
    }, true);
    const originalPushState = history.pushState.bind(history);
    const originalReplaceState = history.replaceState.bind(history);
    history.pushState = function pushState(...args) {
      const result = originalPushState(...args);
      scheduleRouteCheck();
      return result;
    };
    history.replaceState = function replaceState(...args) {
      const result = originalReplaceState(...args);
      scheduleRouteCheck();
      return result;
    };
    window.addEventListener('popstate', scheduleRouteCheck);
    new MutationObserver(() => {
      const isGuestRoute = new URLSearchParams(window.location.search).has('guest');
      if (!isGuestRoute && (window.location.pathname === '/login' || isLegacyDemoLogin())) scheduleRouteCheck();
    }).observe(document.body, { childList: true, subtree: true });
    window.setInterval(() => {
      const isGuestRoute = new URLSearchParams(window.location.search).has('guest');
      if (!isGuestRoute && isLegacyDemoLogin()) void handleRouteChange();
    }, 250);
  }

  async function boot() {
    try {
      await loadCloudState();
    } catch (error) {
      console.warn('[Gram Saathi] cloud state unavailable; keeping local state:', error.message);
      installStorageSync();
    }
    installDocumentArchive();
    installRouteGuard();
    const isOfficialLogin = window.location.pathname === '/login' && !new URLSearchParams(window.location.search).has('guest');
    if (isOfficialLogin) {
      await handleRouteChange();
      return;
    }
    hideSahayakOnPublicGate();
    await import(BUNDLE_URL);
    if (!new URLSearchParams(window.location.search).has('guest') && new URLSearchParams(window.location.search).get('open') === 'dashboard') {
      openDashboardAfterLogin();
    }
    if (!new URLSearchParams(window.location.search).has('guest') && isLegacyDemoLogin()) {
      await handleRouteChange();
    }
  }

  boot();
})();
