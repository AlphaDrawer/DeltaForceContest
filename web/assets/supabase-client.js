/* ==========================================================================
   Delta Force Society, HKU — Zero-PII Supabase Auth & Event Loop Client
   - Uses ONLY public project URL & modern publishable key (sb_publishable_...)
   - NEVER include service_role or sb_secret_ keys in frontend code
   - Lazy-loads self-hosted @supabase/supabase-js@2.49.4 only when needed
   ========================================================================== */
(function () {
  'use strict';

  var SUPABASE_URL = 'https://himeqcmsnltmrhgvairp.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_xe235EsC4B099U9CWW0s4g_Aq01HhWl';
  var ASSET_VERSION = '20261229b';
  var PROFILE_COLUMNS = 'id,email,account_type,member_no,ext_no,verify_level,verify_method,is_admin,game_id,game_uid,uid_locked,created_at,updated_at';

  var site = window.DFS_SITE || { base: '', activePage: '' };
  var base = site.base || '';
  var activePage = site.activePage || (document.body && document.body.dataset && document.body.dataset.page) || '';

  var state = {
    sdkLoaded: false,
    client: null,
    session: null,
    user: null,
    profile: null,
    siteConfig: null,
    ready: false
  };

  var listeners = [];
  var sdkPromise = null;
  var initPromise = null;
  var configPromise = null;

  function emit() {
    var detail = {
      ready: state.ready,
      session: state.session,
      user: state.user,
      profile: state.profile
    };
    listeners.forEach(function (fn) {
      try { fn(detail); } catch (_) {}
    });
    try {
      window.dispatchEvent(new CustomEvent('dfs:auth-updated', { detail: detail }));
    } catch (_) {}
  }

  function hasStoredSession() {
    try {
      for (var i = 0; i < window.localStorage.length; i++) {
        var k = window.localStorage.key(i);
        if (k && k.indexOf('sb-himeqcmsnltmrhgvairp-') === 0 && k.indexOf('auth-token') !== -1) {
          var v = window.localStorage.getItem(k);
          if (v && v.length > 20) return true;
        }
      }
    } catch (_) {}
    return false;
  }

  function needsImmediateSdk() {
    if (activePage === 'account' || activePage === 'admin') return true;
    var path = (window.location && window.location.pathname) ? window.location.pathname : '';
    if (/\/(account|admin|newyear-2027)(\/|$)/.test(path)) return true;
    return hasStoredSession();
  }

  function loadSdk() {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      state.sdkLoaded = true;
      return Promise.resolve(window.supabase);
    }
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = base + 'assets/vendor/supabase.min.js?v=' + ASSET_VERSION;
      s.async = true;
      s.onload = function () {
        if (window.supabase && typeof window.supabase.createClient === 'function') {
          state.sdkLoaded = true;
          resolve(window.supabase);
        } else {
          reject(new Error('Supabase SDK failed to initialize'));
        }
      };
      s.onerror = function () {
        sdkPromise = null;
        reject(new Error('无法加载认证组件，请检查网络或刷新重试'));
      };
      document.head.appendChild(s);
    });
    return sdkPromise;
  }

  function getClient() {
    if (state.client) return Promise.resolve(state.client);
    return loadSdk().then(function (sb) {
      if (!state.client) {
        state.client = sb.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false
          }
        });
        state.client.auth.onAuthStateChange(function (_event, session) {
          state.session = session || null;
          state.user = (session && session.user) ? session.user : null;
          if (!state.user) {
            state.profile = null;
            emit();
            return;
          }
          // Defer DB lookup outside auth callback to avoid deadlocks
          window.setTimeout(function () {
            fetchMyProfileInternal().then(emit);
          }, 0);
        });
      }
      return state.client;
    });
  }

  function fetchMyProfileInternal() {
    if (!state.client || !state.user) {
      state.profile = null;
      return Promise.resolve(null);
    }
    return state.client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', state.user.id)
      .maybeSingle()
      .then(function (res) {
        if (!res.error) {
          state.profile = res.data || null;
        }
        return state.profile;
      })
      .catch(function () {
        return state.profile;
      });
  }

  function ensureInit() {
    if (initPromise) return initPromise;
    if (!needsImmediateSdk()) {
      state.ready = true;
      emit();
      initPromise = Promise.resolve(state);
      return initPromise;
    }
    initPromise = getClient()
      .then(function (client) {
        return client.auth.getSession();
      })
      .then(function (res) {
        var session = res && res.data ? res.data.session : null;
        state.session = session || null;
        state.user = (session && session.user) ? session.user : null;
        if (state.user) {
          return fetchMyProfileInternal();
        }
        return null;
      })
      .catch(function () {
        return null;
      })
      .then(function () {
        state.ready = true;
        emit();
        return state;
      });
    return initPromise;
  }

  function padNo(n) {
    return String(n).padStart(3, '0');
  }

  function formatMemberNo(profile) {
    if (!profile) return '—';
    if (profile.account_type === 'hku') {
      if (!profile.member_no) return '待确认发号';
      if (profile.member_no <= 100) return 'NO. ' + padNo(profile.member_no) + ' / 100';
      return 'NO. ' + profile.member_no;
    }
    if (!profile.ext_no) return 'EXT-待发号';
    return 'EXT-' + padNo(profile.ext_no);
  }

  function formatShortNo(profile) {
    if (!profile) return '';
    if (profile.account_type === 'hku') {
      return profile.member_no ? ('#' + padNo(profile.member_no)) : 'HKU';
    }
    return profile.ext_no ? ('EXT-' + padNo(profile.ext_no)) : 'EXT';
  }

  function getVerifyBadge(profile) {
    if (!profile) {
      return { level: 'unverified', label: '未登录', shortLabel: '未登录', cls: 'is-none' };
    }
    if (profile.verify_level === 'strong_verified') {
      return { level: 'strong_verified', label: '强认证 ✓', shortLabel: '强认证 ✓', cls: 'is-strong' };
    }
    if (profile.verify_level === 'weak_verified') {
      return { level: 'weak_verified', label: '弱认证', shortLabel: '弱认证', cls: 'is-weak' };
    }
    if (profile.account_type === 'external') {
      return { level: 'unverified', label: '校外队友', shortLabel: '校外队友', cls: 'is-external' };
    }
    return { level: 'unverified', label: '未认证', shortLabel: '未认证', cls: 'is-unverified' };
  }

  function getSiteConfig() {
    if (state.siteConfig) return Promise.resolve(state.siteConfig);
    if (configPromise) return configPromise;
    configPromise = fetch(base + 'data/site-config.json?v=' + ASSET_VERSION, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        state.siteConfig = data || {
          onboardingFormUrl: '',
          adminWechat: 'ThesniperX',
          adminQq: '3278724958'
        };
        return state.siteConfig;
      })
      .catch(function () {
        state.siteConfig = {
          onboardingFormUrl: '',
          adminWechat: 'ThesniperX',
          adminQq: '3278724958'
        };
        return state.siteConfig;
      });
    return configPromise;
  }

  // Public RPC via lightweight fetch so homepage/events don't need full SDK download
  function getEventStats(eventSlug) {
    var slug = String(eventSlug || '').trim().toLowerCase();
    return fetch(SUPABASE_URL + '/rest/v1/rpc/get_event_stats', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_PUBLISHABLE_KEY
      },
      body: JSON.stringify({ p_event_slug: slug })
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        return {
          event_slug: (data && data.event_slug) || slug,
          registered_count: Number((data && data.registered_count) || 0)
        };
      });
  }

  function sendOtp(email) {
    var clean = String(email || '').trim().toLowerCase();
    if (!clean || clean.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      return Promise.reject(new Error('请输入有效的邮箱地址'));
    }
    var parts = clean.split('@');
    if (parts.length === 2 && (parts[1] === 'connect.hku.hk' || parts[1] === 'hku.hk') && parts[0].indexOf('+') !== -1) {
      return Promise.reject(new Error('港大校邮请勿使用含 + 号的别名邮箱，请使用原始 @connect.hku.hk / @hku.hk 地址'));
    }
    return getClient().then(function (client) {
      return client.auth.signInWithOtp({
        email: clean,
        options: { shouldCreateUser: true }
      });
    }).then(function (res) {
      if (res.error) throw res.error;
      return true;
    });
  }

  function verifyOtp(email, token) {
    var cleanEmail = String(email || '').trim().toLowerCase();
    var cleanToken = String(token || '').replace(/\s+/g, '');
    if (!/^[0-9]{6,10}$/.test(cleanToken)) {
      return Promise.reject(new Error('请输入完整的数字验证码（6–8 位）'));
    }
    return getClient().then(function (client) {
      return client.auth.verifyOtp({
        email: cleanEmail,
        token: cleanToken,
        type: 'email'
      });
    }).then(function (res) {
      if (res.error) throw res.error;
      state.session = (res.data && res.data.session) || null;
      state.user = (res.data && res.data.user) || (state.session && state.session.user) || null;
      return fetchMyProfileInternal().then(function (profile) {
        emit();
        return { session: state.session, user: state.user, profile: profile };
      });
    });
  }

  function signOut() {
    return getClient().then(function (client) {
      return client.auth.signOut();
    }).then(function () {
      state.session = null;
      state.user = null;
      state.profile = null;
      emit();
    });
  }

  function getMyProfile(forceRefresh) {
    return ensureInit().then(function () {
      if (!state.user) return null;
      if (!forceRefresh && state.profile) return state.profile;
      return getClient().then(function () {
        return fetchMyProfileInternal().then(function (p) {
          emit();
          return p;
        });
      });
    });
  }

  function updateMyGameInfo(gameId, gameUid) {
    var cleanId = String(gameId || '').replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '').trim();
    var cleanUid = String(gameUid || '').trim();
    if (!cleanId || cleanId.length > 40) {
      return Promise.reject(new Error('请输入 1–40 字的游戏昵称'));
    }
    if (cleanUid && !/^[0-9]{8,25}$/.test(cleanUid)) {
      return Promise.reject(new Error('游戏数字 UID 须为 8–25 位纯数字'));
    }
    return getClient().then(function (client) {
      if (!state.user) throw new Error('请先登录后再保存');
      var payload = { game_id: cleanId };
      if (!state.profile || !state.profile.uid_locked) {
        payload.game_uid = cleanUid || null;
      }
      return client
        .from('profiles')
        .update(payload)
        .eq('id', state.user.id)
        .select(PROFILE_COLUMNS)
        .single();
    }).then(function (res) {
      if (res.error) throw res.error;
      state.profile = res.data;
      emit();
      return res.data;
    });
  }

  function getMyRegistration(eventSlug) {
    var slug = String(eventSlug || '').trim().toLowerCase();
    return ensureInit().then(function () {
      if (!state.user) return null;
      return getClient().then(function (client) {
        return client
          .from('event_registrations')
          .select('id,event_slug,user_id,status,created_at,updated_at')
          .eq('event_slug', slug)
          .eq('user_id', state.user.id)
          .maybeSingle();
      }).then(function (res) {
        if (res.error) throw res.error;
        return res.data || null;
      });
    });
  }

  function getAllMyRegistrations() {
    return ensureInit().then(function () {
      if (!state.user) return [];
      return getClient().then(function (client) {
        return client
          .from('event_registrations')
          .select('id,event_slug,status,created_at,updated_at')
          .eq('user_id', state.user.id)
          .order('created_at', { ascending: false });
      }).then(function (res) {
        if (res.error) throw res.error;
        return res.data || [];
      });
    });
  }

  function registerEvent(eventSlug) {
    var slug = String(eventSlug || '').trim().toLowerCase();
    return getClient().then(function (client) {
      if (!state.user) throw new Error('请先登录账号');
      return client
        .from('event_registrations')
        .upsert(
          { event_slug: slug, user_id: state.user.id, status: 'registered' },
          { onConflict: 'event_slug,user_id' }
        )
        .select('id,event_slug,user_id,status,created_at,updated_at')
        .single();
    }).then(function (res) {
      if (res.error) throw res.error;
      return res.data;
    });
  }

  function cancelRegistration(eventSlug) {
    var slug = String(eventSlug || '').trim().toLowerCase();
    return getClient().then(function (client) {
      if (!state.user) throw new Error('请先登录账号');
      return client
        .from('event_registrations')
        .update({ status: 'cancelled' })
        .eq('event_slug', slug)
        .eq('user_id', state.user.id)
        .select('id,event_slug,user_id,status,created_at,updated_at')
        .single();
    }).then(function (res) {
      if (res.error) throw res.error;
      return res.data;
    });
  }

  function adminListProfiles() {
    return getClient().then(function (client) {
      return client.rpc('admin_list_profiles');
    }).then(function (res) {
      if (res.error) throw res.error;
      return res.data || [];
    });
  }

  function adminUpdateProfile(params) {
    return getClient().then(function (client) {
      return client.rpc('admin_update_profile', {
        p_user_id: params.userId,
        p_verify_level: params.verifyLevel || null,
        p_verify_note: typeof params.verifyNote === 'string' ? params.verifyNote : null,
        p_member_no: (params.memberNo === '' || params.memberNo === null || typeof params.memberNo === 'undefined')
          ? null
          : Number(params.memberNo),
        p_unlock_uid: Boolean(params.unlockUid)
      });
    }).then(function (res) {
      if (res.error) throw res.error;
      return res.data;
    });
  }

  function adminListRegistrations(eventSlug) {
    var slug = String(eventSlug || '').trim().toLowerCase();
    return getClient().then(function (client) {
      return client.rpc('admin_list_registrations', { p_event_slug: slug });
    }).then(function (res) {
      if (res.error) throw res.error;
      return res.data || [];
    });
  }

  window.DFS_AUTH = {
    url: SUPABASE_URL,
    assetVersion: ASSET_VERSION,
    getState: function () { return state; },
    ready: ensureInit,
    onAuthChange: function (fn) {
      if (typeof fn !== 'function') return function () {};
      listeners.push(fn);
      if (state.ready) {
        try {
          fn({ ready: state.ready, session: state.session, user: state.user, profile: state.profile });
        } catch (_) {}
      }
      return function () {
        listeners = listeners.filter(function (x) { return x !== fn; });
      };
    },
    sendOtp: sendOtp,
    verifyOtp: verifyOtp,
    signOut: signOut,
    getMyProfile: getMyProfile,
    updateMyGameInfo: updateMyGameInfo,
    getEventStats: getEventStats,
    getMyRegistration: getMyRegistration,
    getAllMyRegistrations: getAllMyRegistrations,
    registerEvent: registerEvent,
    cancelRegistration: cancelRegistration,
    adminListProfiles: adminListProfiles,
    adminUpdateProfile: adminUpdateProfile,
    adminListRegistrations: adminListRegistrations,
    formatMemberNo: formatMemberNo,
    formatShortNo: formatShortNo,
    getVerifyBadge: getVerifyBadge,
    getSiteConfig: getSiteConfig
  };

  ensureInit();
})();
