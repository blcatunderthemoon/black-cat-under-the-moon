/**
 * public/js/auth-nav.js
 * Auth-aware nav for public static pages — cyberpunk flex badge.
 *
 * On questionnaire pages (match / mirror): injected into .progress-label header row.
 * On other pages: fixed top-right floating badge.
 */
(function () {
  'use strict';

  var NAV_ID = 'auth-nav-badge';
  var MOONLIGHT_PASSPORT_BRAND = 'Moonlight Passport';

  function isClassicSiteMode() {
    var mode = document.documentElement.getAttribute('data-site-mode');
    if (mode === 'classic') return true;
    if (mode === 'eros') return false;
    return true;
  }

  function getToken() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) {
          var v = JSON.parse(localStorage.getItem(k) || 'null');
          if (v && v.access_token) return v.access_token;
        }
      }
    } catch (e) {}
    return null;
  }

  function getStorageKey() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) return k;
      }
    } catch (e) {}
    return null;
  }

  function escHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var AUTH_NAV_CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff·]/u;

  function renderAuthNavNameHtml(text) {
    var raw = String(text || '');
    if (!raw) return '';
    return raw
      .split(/([\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff·]+)/u)
      .filter(Boolean)
      .map(function (part) {
        var cls = AUTH_NAV_CJK_RE.test(part) ? 'auth-nav-badge__zh' : 'auth-nav-badge__en';
        return '<span class="' + cls + '">' + escHtml(part) + '</span>';
      })
      .join('');
  }

  function setAuthNavName(el, text) {
    if (!el) return;
    el.innerHTML = renderAuthNavNameHtml(text);
  }

  function doLogout() {
    var sbKey = getStorageKey();
    if (sbKey) { try { localStorage.removeItem(sbKey); } catch (e) {} }
    clearMeCache();
    try { localStorage.removeItem('bcutm_mirror_card_cache'); } catch (e) {}
    window.location.href = 'index.html';
  }

  function getHeaderSlot() {
    return document.querySelector('.mode-top-bar__nav-slot')
      || document.querySelector('.progress-label');
  }

  function clearAuthNav() {
    var slot = getHeaderSlot();
    if (slot) {
      slot.querySelectorAll('#' + NAV_ID + ', .app-header-logout-btn, .auth-nav-badge__item--logout').forEach(function (el) {
        el.remove();
      });
      return;
    }
    var el = document.getElementById(NAV_ID);
    if (el) el.remove();
  }

  function shellStart() {
    return '<div class="auth-nav-badge__inner">';
  }

  function shellEnd() {
    return '</div>';
  }

  function sep() {
    return '<span class="auth-nav-badge__sep" aria-hidden="true"></span>';
  }

  function currentReturnPath() {
    var path = window.location.pathname || '';
    var search = window.location.search || '';
    if (!path || path === '/') return '/index.html';
    return path + search;
  }

  function loginHref() {
    return '/login?redirect=' + encodeURIComponent(currentReturnPath());
  }

  function signupHref() {
    return '/signup?redirect=' + encodeURIComponent(currentReturnPath());
  }

  function bindAuthNavClicks(wrap) {
    if (!wrap) return;
    wrap.querySelectorAll('a[href^="/login"], a[href^="/signup"]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var href = link.getAttribute('href');
        if (href) window.location.href = href;
      });
    });
  }

  function injectNav(innerHtml, logoutCb) {
    unmountIndexGreetingFromNav();
    clearAuthNav();
    var slot = getHeaderSlot();
    var wrap = document.createElement('div');
    wrap.id = NAV_ID;
    wrap.className = slot ? 'auth-nav-badge auth-nav-badge--in-header' : 'auth-nav-badge';
    wrap.innerHTML = innerHtml;
    bindAuthNavClicks(wrap);
    if (slot) {
      if (logoutCb) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'auth-nav-badge__item auth-nav-badge__item--logout app-header-logout-btn';
        btn.textContent = '登出';
        btn.addEventListener('click', logoutCb);
        slot.appendChild(wrap);
        slot.appendChild(btn);
      } else {
        slot.appendChild(wrap);
      }
    } else {
      if (logoutCb) {
        var logoutBtn = document.createElement('button');
        logoutBtn.type = 'button';
        logoutBtn.className = 'auth-nav-badge__item auth-nav-badge__item--logout app-header-logout-btn';
        logoutBtn.textContent = '登出';
        logoutBtn.addEventListener('click', logoutCb);
        wrap.querySelector('.auth-nav-badge__inner').appendChild(logoutBtn);
      }
      document.body.appendChild(wrap);
    }
  }

  /* 我的月光貓 — 唯一打卡入口（同 Next.js HeaderMyCatLink） */
  var CAT_GIF_PREFIX = { cat01: 'cat', cat02: 'cat02', cat03: 'cat03', cat04: 'cat04', cat05: 'cat05' };
  function myCatSpriteHtml(skinId) {
    // 預設小黑貓（cat05）用手繪 header icon；其他貓用 idle 動畫第一幀。
    if (!skinId || skinId === 'cat05' || !CAT_GIF_PREFIX[skinId]) {
      return '<span class="header-my-cat-link__sprite" aria-hidden="true"></span>';
    }
    var prefix = CAT_GIF_PREFIX[skinId];
    var url = '/catset_extra_assets/catset_extra_spritesheets/' + skinId + '_spritesheets/' + prefix + '_idle_slowblink_strip16.png';
    // Frame > box zooms into the cat so other skins read clearly (sync HeaderMyCatLink.js).
    var frameSize = 34, box = 28, frames = 16, catCx = 0.45, catCy = 0.55;
    var posX = box / 2 - catCx * frameSize, posY = box / 2 - catCy * frameSize;
    var style = "background-image:url('" + url + "');background-size:" + (frames * frameSize) + "px " + frameSize + "px;background-position:" + posX + "px " + posY + "px;background-repeat:no-repeat;";
    return '<span class="header-my-cat-link__sprite header-my-cat-link__sprite--strip" style="' + style + '" aria-hidden="true"></span>';
  }
  function myCatLinkHtml(meData) {
    var needsFeed = !!(meData && meData.my_cat && meData.my_cat.needs_feed_badge);
    var skinId = meData && meData.my_cat ? meData.my_cat.skin_id : null;
    var title = needsFeed ? '我的月光貓 · 今日未餵食打卡' : '我的月光貓';
    return '<a href="/my-cat" class="auth-nav-badge__item auth-nav-badge__item--icon header-my-cat-link' + (needsFeed ? ' header-my-cat-link--hungry' : '') + '" title="' + title + '" aria-label="我的月光貓">' +
      myCatSpriteHtml(skinId) +
      (needsFeed ? '<span class="header-my-cat-link__dot" aria-hidden="true"></span>' : '') +
    '</a>';
  }

  /* Keep SVG paths in sync with src/components/HeaderNavIcons.js / ForumIcons.js */
  var NAV_ICON = {
    calendar:
      '<svg class="header-nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
      + '<rect x="4" y="5.5" width="16" height="14" rx="1.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M4 10h16" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>'
      + '<path d="M9 3.5v3.5M15 3.5v3.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>'
      + '<path d="M8 14h2.5M13.5 14H16" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>'
      + '</svg>',
    mail:
      '<svg class="header-nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
      + '<rect x="3.5" y="6" width="17" height="12.5" rx="1.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M4.2 7.8 12 13.2 19.8 7.8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>'
      + '</svg>',
    settings:
      '<svg class="header-nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
      + '<circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.75"/>'
      + '<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>'
      + '</svg>',
    moon:
      '<svg class="header-nav-icon premium-moon-badge__icon" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
      + '<path d="M15.2 4.8A7.8 7.8 0 1 0 19.2 15 6.2 6.2 0 0 1 15.2 4.8z" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>'
      + '</svg>',
    wish:
      '<svg class="header-nav-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
      + '<path d="M6 4.5v15" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M6 5.5h10.5l-2 3.2 2 3.2H6" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M16.5 15.2l1.2 2.4 2.6.3-2 1.8.5 2.5-2.3-1.4-2.3 1.4.5-2.5-2-1.8 2.6-.3z" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>'
      + '</svg>',
  };

  function gatheringsLinkHtml() {
    return '<a href="/gatherings" class="auth-nav-badge__item auth-nav-badge__item--icon" title="月光聚會" aria-label="月光聚會">' +
      '<span class="auth-nav-badge__icon" aria-hidden="true">' + NAV_ICON.calendar + '</span>' +
    '</a>';
  }

  function wishesLinkHtml() {
    return '<a href="/wishes" class="auth-nav-badge__item auth-nav-badge__item--icon" title="月光心願" aria-label="月光心願">' +
      '<span class="auth-nav-badge__icon" aria-hidden="true">' + NAV_ICON.wish + '</span>' +
    '</a>';
  }

  function inboxLinkHtml(unreadCount) {
    if (unreadCount > 0) {
      var n = Number(unreadCount) > 99 ? '99+' : String(unreadCount);
      return '<a href="/inbox" class="auth-nav-badge__item auth-nav-badge__item--icon auth-nav-badge__item--inbox-unread" title="收件箱（' + n + '）未讀">' +
        '<span class="auth-nav-badge__icon" aria-hidden="true">' + NAV_ICON.mail + '</span>' +
        '<span data-unread class="auth-nav-badge__unread">' + n + '</span>' +
      '</a>';
    }
    return '<a href="/inbox" class="auth-nav-badge__item auth-nav-badge__item--icon" title="收件箱">' +
      '<span class="auth-nav-badge__icon" aria-hidden="true">' + NAV_ICON.mail + '</span>' +
    '</a>';
  }

  function settingsLinkHtml() {
    return '<a href="/account" class="auth-nav-badge__item auth-nav-badge__item--icon" title="設定">' +
      '<span class="auth-nav-badge__icon" aria-hidden="true">' + NAV_ICON.settings + '</span>' +
    '</a>';
  }

  var meCache = null;
  var activeUserId = null;

  var meCacheApi = window.BcutmMeCache || {};
  var ME_CACHE_KEY = meCacheApi.CACHE_KEY || 'bcutm_me_cache';
  var PROFILE_UPDATED_EVENT = meCacheApi.EVENT || 'bcutm:profile-updated';

  function readMeCache(userId) {
    if (meCacheApi.read) return meCacheApi.read(userId);
    if (!userId) return null;
    try {
      var raw = sessionStorage.getItem(ME_CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.userId !== userId || !parsed.data) return null;
      return parsed.data;
    } catch (e) {
      return null;
    }
  }

  function writeMeCache(userId, data) {
    if (meCacheApi.write) {
      meCacheApi.write(userId, data);
      return;
    }
    if (!userId || !data) return;
    try {
      sessionStorage.setItem(ME_CACHE_KEY, JSON.stringify({ v: 1, userId: userId, data: data, at: Date.now() }));
    } catch (e) {}
  }

  function clearMeCache() {
    if (meCacheApi.clear) {
      meCacheApi.clear();
      return;
    }
    try { sessionStorage.removeItem(ME_CACHE_KEY); } catch (e) {}
  }

  function applyMeData(data) {
    if (!data || !activeUserId) return;
    meCache = data;
    var serverName = data.profile && data.profile.display_name;
    showLoggedIn(
      serverName,
      data.unread_inbox_count || 0,
      !!(data.profile && data.profile.subscription_tier === 'premium'),
      data
    );
  }

  function bindProfileSync() {
    if (document.documentElement.dataset.authNavProfileSync) return;
    document.documentElement.dataset.authNavProfileSync = '1';

    window.addEventListener(PROFILE_UPDATED_EVENT, function (e) {
      var detail = e.detail || {};
      if (!detail.userId || detail.userId !== activeUserId || !detail.data) return;
      applyMeData(detail.data);
    });

    window.addEventListener('storage', function (e) {
      if (e.key !== ME_CACHE_KEY || !e.newValue || !activeUserId) return;
      try {
        var parsed = JSON.parse(e.newValue);
        if (parsed && parsed.userId === activeUserId && parsed.data) applyMeData(parsed.data);
      } catch (err) {}
    });
  }

  function getHongKongHour() {
    try {
      var parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Hong_Kong',
        hour: 'numeric',
        hour12: false,
      }).formatToParts(new Date());
      var hourPart = parts.find(function (p) { return p.type === 'hour'; });
      if (hourPart) return parseInt(hourPart.value, 10);
    } catch (e) {}
    return new Date().getHours();
  }

  function getWelcomeGreetingPrefix() {
    var h = getHongKongHour();
    if (h >= 6 && h < 18) return '早上好';
    return '晚上好';
  }

  function mountIndexGreetingInNav() {
    var greeting = document.getElementById('welcome-greeting');
    if (!greeting || greeting.hidden || !isIndexLandingPage()) return;
    var nav = document.getElementById(NAV_ID);
    if (!nav) return;
    var inner = nav.querySelector('.auth-nav-badge__inner');
    if (!inner) return;
    var nameGroup = inner.querySelector('.auth-nav-badge__name-group');
    if (nameGroup) {
      inner.insertBefore(greeting, nameGroup);
    } else {
      inner.insertBefore(greeting, inner.firstChild);
    }
    greeting.classList.add('welcome-greeting--in-nav');
  }

  function unmountIndexGreetingFromNav() {
    var greeting = document.getElementById('welcome-greeting');
    var headerEnd = document.querySelector('.mode-top-bar--index .mode-top-bar__header-end');
    var navSlot = document.querySelector('.mode-top-bar--index .mode-top-bar__nav-slot');
    if (!greeting || !headerEnd || !navSlot) return;
    if (greeting.parentNode !== headerEnd) {
      headerEnd.insertBefore(greeting, navSlot);
    }
    greeting.classList.remove('welcome-greeting--in-nav');
  }

  function syncGreetingTopBar(active) {
    var topBar = document.querySelector('.mode-top-bar--index');
    if (topBar) topBar.classList.toggle('mode-top-bar--greeting', !!active);
  }

  function fitWelcomeGreeting(el) {
    if (!el || el.hidden) return;
    el.style.fontSize = '';
    var size = parseFloat(window.getComputedStyle(el).fontSize);
    var min = 6;
    var guard = 0;
    while (el.scrollWidth > el.clientWidth && size > min && guard < 48) {
      size -= 0.5;
      el.style.fontSize = size + 'px';
      guard += 1;
    }
  }

  function updateWelcomeGreeting(displayName) {
    var el = document.getElementById('welcome-greeting');
    if (!el) return;
    var name = String(displayName || '').trim();
    if (!name) {
      el.hidden = true;
      el.textContent = '';
      el.style.fontSize = '';
      syncGreetingTopBar(false);
      return;
    }
    /* Name lives in the auth badge; greeting is time-of-day only. */
    el.textContent = getWelcomeGreetingPrefix() + '。';
    el.hidden = false;
    syncGreetingTopBar(true);
    requestAnimationFrame(function() {
      requestAnimationFrame(function() { fitWelcomeGreeting(el); });
    });
  }

  function getPremiumStatusMessage(data) {
    if (!data || !data.profile || data.profile.subscription_tier !== 'premium') return null;
    var end = data.subscription && data.subscription.current_period_end;
    if (!end) return MOONLIGHT_PASSPORT_BRAND + ' 會籍長期有效';
    var diff = new Date(end).getTime() - Date.now();
    if (diff <= 0) return MOONLIGHT_PASSPORT_BRAND + ' 會籍即將結束';
    var days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    if (days === 1) return MOONLIGHT_PASSPORT_BRAND + ' 尚餘 1 日';
    return MOONLIGHT_PASSPORT_BRAND + ' 尚餘 ' + days + ' 日';
  }

  function getActiveLetterQuotaLine(data) {
    if (!data || !data.profile || data.profile.subscription_tier !== 'premium') return null;
    var q = data.active_letter_quota;
    if (!q) return null;
    return '本月剩餘主動投信：' + q.remaining + '/' + q.limit;
  }

  function buildPopoverInnerHtml(data) {
    var statusLine = getPremiumStatusMessage(data) || MOONLIGHT_PASSPORT_BRAND + ' 會籍有效';
    var quotaLine = getActiveLetterQuotaLine(data);
    var quotaHtml = quotaLine
      ? '<p class="premium-moon-popover__line premium-moon-popover__line--quota">' + escHtml(quotaLine) + '</p>'
      : '';
    return (
      '<p class="premium-moon-popover__line premium-moon-popover__line--status">' +
        '<span class="premium-moon-popover__glyph" aria-hidden="true">' + NAV_ICON.moon + '</span> ' +
        escHtml(statusLine) +
      '</p>' +
      quotaHtml
    );
  }

  function premiumMoonHtml(data) {
    return (
      '<span class="header-premium-moon-wrap">' +
        '<button type="button" class="premium-moon-badge premium-moon-badge--interactive auth-nav-badge__moon" aria-label="' + MOONLIGHT_PASSPORT_BRAND + ' 狀態" title="' + MOONLIGHT_PASSPORT_BRAND + ' 狀態" aria-expanded="false">' + NAV_ICON.moon + '</button>' +
        '<div class="premium-moon-popover" role="tooltip">' +
          buildPopoverInnerHtml(data || null) +
        '</div>' +
      '</span>'
    );
  }

  function computePremiumMoonPopoverPosition(badgeRect, popoverW, popoverH, preferAbove) {
    var gap = 6;
    var pad = 8;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var safeW = Math.min(popoverW, vw - pad * 2);
    var top = preferAbove ? badgeRect.top - popoverH - gap : badgeRect.bottom + gap;
    if (!preferAbove && top + popoverH > vh - pad) {
      var aboveTop = badgeRect.top - popoverH - gap;
      if (aboveTop >= pad) top = aboveTop;
    }
    top = Math.max(pad, Math.min(top, vh - popoverH - pad));
    var badgeCenter = badgeRect.left + badgeRect.width / 2;
    var left = badgeCenter < vw / 2 ? badgeRect.left : badgeRect.right - safeW;
    left = Math.max(pad, Math.min(left, vw - safeW - pad));
    return { top: top, left: left, width: safeW };
  }

  function attachPremiumMoonPopoverPortal(wrap, popover) {
    if (!wrap || !popover || popover.parentNode === document.body) return;
    popover._premiumMoonHome = wrap;
    document.body.appendChild(popover);
    popover.classList.add('premium-moon-popover--portal');
  }

  function detachPremiumMoonPopoverPortal(popover) {
    if (!popover) return;
    var home = popover._premiumMoonHome;
    popover.classList.remove('premium-moon-popover--portal');
    popover.style.position = '';
    popover.style.top = '';
    popover.style.right = '';
    popover.style.left = '';
    popover.style.width = '';
    popover.style.zIndex = '';
    if (home && popover.parentNode === document.body) {
      home.appendChild(popover);
    }
    popover._premiumMoonHome = null;
  }

  function closeAllPremiumMoonPopovers() {
    document.querySelectorAll('.header-premium-moon-wrap--open').forEach(function(wrap) {
      wrap.classList.remove('header-premium-moon-wrap--open');
      var btn = wrap.querySelector('.premium-moon-badge--interactive');
      if (btn) btn.setAttribute('aria-expanded', 'false');
      var popover = document.querySelector('.premium-moon-popover--portal');
      if (popover && popover._premiumMoonHome === wrap) {
        detachPremiumMoonPopoverPortal(popover);
      }
    });
  }

  function getPremiumMoonPopover(wrap) {
    var inWrap = wrap.querySelector('.premium-moon-popover');
    if (inWrap) return inWrap;
    var portaled = document.querySelector('.premium-moon-popover--portal');
    if (portaled && portaled._premiumMoonHome === wrap) return portaled;
    return null;
  }

  function positionPremiumMoonPopover(wrap) {
    var badge = wrap.querySelector('.premium-moon-badge, .auth-nav-badge__moon');
    var popover = getPremiumMoonPopover(wrap);
    if (!badge || !popover) return;
    attachPremiumMoonPopoverPortal(wrap, popover);
    var rect = badge.getBoundingClientRect();
    var popoverW = popover.offsetWidth || 210;
    var popoverH = popover.offsetHeight || 72;
    var preferAbove = Boolean(wrap.closest('.auth-nav-badge--user-toolbar'));
    var pos = computePremiumMoonPopoverPosition(rect, popoverW, popoverH, preferAbove);
    popover.style.position = 'fixed';
    popover.style.top = pos.top + 'px';
    popover.style.left = pos.left + 'px';
    popover.style.width = pos.width + 'px';
    popover.style.right = 'auto';
    popover.style.zIndex = '10005';
  }

  function bindPremiumMoonInteractions() {
    if (document.documentElement.dataset.premiumMoonBound) return;
    /* Next.js pages use HeaderPremiumMoon React tap handler */
    if (document.getElementById('__next')) return;
    document.documentElement.dataset.premiumMoonBound = '1';

    document.addEventListener('click', function(e) {
      var btn = e.target.closest('.header-premium-moon-wrap .premium-moon-badge--interactive');
      if (btn) {
        e.preventDefault();
        e.stopPropagation();
        var wrap = btn.closest('.header-premium-moon-wrap');
        if (!wrap) return;
        var wasOpen = wrap.classList.contains('header-premium-moon-wrap--open');
        closeAllPremiumMoonPopovers();
        if (!wasOpen) {
          wrap.classList.add('header-premium-moon-wrap--open');
          btn.setAttribute('aria-expanded', 'true');
          positionPremiumMoonPopover(wrap);
          requestAnimationFrame(function() { positionPremiumMoonPopover(wrap); });
        }
        return;
      }
      if (!e.target.closest('.header-premium-moon-wrap')
        && !e.target.closest('.premium-moon-popover--portal')) {
        closeAllPremiumMoonPopovers();
      }
    }, true);

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') closeAllPremiumMoonPopovers();
    });

    window.addEventListener('resize', function() {
      document.querySelectorAll('.header-premium-moon-wrap--open').forEach(positionPremiumMoonPopover);
      var greeting = document.getElementById('welcome-greeting');
      if (greeting && !greeting.hidden) fitWelcomeGreeting(greeting);
    });
  }

  function updatePremiumMoonContent(data) {
    var popover = document.querySelector('#' + NAV_ID + ' .premium-moon-popover')
      || document.querySelector('.premium-moon-popover--portal');
    if (popover) popover.innerHTML = buildPopoverInnerHtml(data);
  }

  function ensurePremiumMoonButton(group, data) {
    if (!isClassicSiteMode()) return null;
    if (!group) return null;
    var existingWrap = group.querySelector('.header-premium-moon-wrap');
    if (existingWrap) {
      updatePremiumMoonContent(data || meCache);
      return existingWrap.querySelector('.auth-nav-badge__moon');
    }
    group.insertAdjacentHTML('beforeend', premiumMoonHtml(data || meCache));
    return group.querySelector('.auth-nav-badge__moon');
  }

  function updatePremiumMoon(isPremium, data) {
    if (!isClassicSiteMode()) return;
    var el = document.getElementById(NAV_ID);
    if (!el) return;
    var group = el.querySelector('.auth-nav-badge__name-group');
    if (!group) return;
    if (isPremium) {
      ensurePremiumMoonButton(group, data);
    } else {
      var existing = group.querySelector('.header-premium-moon-wrap');
      if (existing) existing.remove();
    }
    if (isIndexLandingPage()) {
      var name = (data && data.profile && data.profile.display_name)
        || (meCache && meCache.profile && meCache.profile.display_name)
        || '';
      if (name) {
        updateWelcomeGreeting(name, isPremium);
        mountIndexGreetingInNav();
      }
    }
  }

  function isIndexLandingPage() {
    var path = window.location.pathname || '';
    return path === '/' || /index\.html$/i.test(path);
  }

  // ── 每日餵貓打卡提示（index 首次進入當日一次） ──
  var FEED_REMINDER_KEY = 'bcutm_feed_reminder_date';

  function hkDateStr() {
    try {
      return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Hong_Kong' });
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function dismissFeedReminder(el) {
    if (!el) return;
    el.classList.add('bcutm-feed-reminder--out');
    setTimeout(function () {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }, 320);
  }

  function showFeedReminder() {
    if (document.getElementById('bcutm-feed-reminder')) return;
    var wrap = document.createElement('div');
    wrap.id = 'bcutm-feed-reminder';
    wrap.className = 'bcutm-feed-reminder';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', '每日餵貓提示');
    wrap.innerHTML =
      '<div class="bcutm-feed-reminder__card">' +
        '<button type="button" class="bcutm-feed-reminder__close" aria-label="關閉">\u00d7</button>' +
        '<div class="bcutm-feed-reminder__cat" aria-hidden="true">\ud83d\udc08\u200d\u2b1b</div>' +
        '<p class="bcutm-feed-reminder__title">今日仲未餵貓貓！</p>' +
        '<p class="bcutm-feed-reminder__text">餵食罐罐 = 每日打卡，仲有 <strong>+2 EXP</strong>。</p>' +
        '<a href="/my-cat" class="bcutm-feed-reminder__btn">\ud83e\udd6b 去餵貓打卡</a>' +
      '</div>';
    document.body.appendChild(wrap);

    var closeBtn = wrap.querySelector('.bcutm-feed-reminder__close');
    if (closeBtn) closeBtn.addEventListener('click', function () { dismissFeedReminder(wrap); });

    requestAnimationFrame(function () { wrap.classList.add('bcutm-feed-reminder--in'); });
    setTimeout(function () { dismissFeedReminder(wrap); }, 10000);
  }

  function maybeShowFeedReminder(meData) {
    if (!isClassicSiteMode()) return;
    if (!isIndexLandingPage()) return;
    if (!meData || !meData.my_cat || !meData.my_cat.needs_feed_badge) return;
    var today = hkDateStr();
    try {
      if (localStorage.getItem(FEED_REMINDER_KEY) === today) return;
      localStorage.setItem(FEED_REMINDER_KEY, today);
    } catch (e) {}
    showFeedReminder();
  }

  function showLoggedIn(displayName, unreadCount, isPremium, meData, options) {
    options = options || {};
    var profilePending = !!options.profilePending;
    var trimmed = String(displayName || '').trim();
    // Never invent a label from JWT signup metadata; wait for profile.display_name.
    var name = trimmed || (profilePending ? '' : '貓咪');
    var classicSite = isClassicSiteMode();
    var moon = classicSite && isPremium ? premiumMoonHtml(meData || meCache) : '';
    var showName = Boolean(trimmed) || (!profilePending && Boolean(name));
    /* Index keeps time greeting; show full name + icon rail (same as app header). */
    var nameBlock = showName
      ? (
        '<span class="auth-nav-badge__name-group">' +
          '<a href="' + (classicSite ? '/mirror-card/me' : '/account') + '" class="auth-nav-badge__item auth-nav-badge__item--name" title="' + escHtml(name) + '">' + renderAuthNavNameHtml(name) + '</a>' +
          moon +
        '</span>'
      )
      : (moon ? '<span class="auth-nav-badge__name-group">' + moon + '</span>' : '');
    var html =
      shellStart() +
      nameBlock +
      (showName || moon ? sep() : '') +
      '<span class="auth-nav-badge__icon-group">' +
        (classicSite ? gatheringsLinkHtml() + wishesLinkHtml() + inboxLinkHtml(unreadCount) : '') +
        settingsLinkHtml() +
        (classicSite ? myCatLinkHtml(meData || meCache) : '') +
      '</span>' +
      shellEnd();

    injectNav(html, doLogout);
    var greetingName = String(displayName || '').trim();
    if (greetingName) {
      updateWelcomeGreeting(greetingName, isPremium);
      mountIndexGreetingInNav();
    } else if (!profilePending) {
      updateWelcomeGreeting('', isPremium);
    }
  }

  function showLoggedOut() {
    unmountIndexGreetingFromNav();
    updateWelcomeGreeting('');
    var html =
      shellStart() +
      '<a href="' + loginHref() + '" class="auth-nav-badge__item auth-nav-badge__item--login">登入</a>' +
      sep() +
      '<a href="' + signupHref() + '" class="auth-nav-badge__item auth-nav-badge__item--signup">註冊</a>' +
      shellEnd();

    injectNav(html, null);
  }

  function decodeJwt(token) {
    try {
      var parts = token.split('.');
      if (parts.length !== 3) return null;
      var b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      var json = decodeURIComponent(
        atob(b64).split('').map(function (c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join('')
      );
      return JSON.parse(json);
    } catch (e) { return null; }
  }

  function updateUnread(count) {
    var el = document.getElementById(NAV_ID);
    if (!el) return;
    var inbox = el.querySelector('a[href="/inbox"]');
    if (!inbox) return;
    if (count > 0) {
      var n = Number(count) > 99 ? '99+' : String(count);
      inbox.className = 'auth-nav-badge__item auth-nav-badge__item--icon auth-nav-badge__item--inbox-unread';
      inbox.title = '收件箱（' + n + '）未讀';
      inbox.innerHTML = '<span class="auth-nav-badge__icon" aria-hidden="true">' + NAV_ICON.mail + '</span>' +
        '<span data-unread class="auth-nav-badge__unread">' + n + '</span>';
    } else {
      inbox.className = 'auth-nav-badge__item auth-nav-badge__item--icon';
      inbox.title = '收件箱';
      inbox.innerHTML = '<span class="auth-nav-badge__icon" aria-hidden="true">' + NAV_ICON.mail + '</span>';
    }
  }

  var meFetchInFlight = null;
  var meFetchTimer = null;

  function fetchMeAndPaint(options) {
    options = options || {};
    var loggedInOnly = document.body.hasAttribute('data-auth-nav-logged-in-only');
    var token = getToken();
    if (!token) {
      if (!loggedInOnly && !options.silent) showLoggedOut();
      return Promise.resolve(null);
    }
    var payload = decodeJwt(token);
    var userId = payload && payload.sub;
    var cached = userId ? readMeCache(userId) : null;
    var cachedName = (cached && cached.profile && cached.profile.display_name) || '';
    var unread = (cached && cached.unread_inbox_count) || 0;
    var isPremium = !!(cached && cached.profile && cached.profile.subscription_tier === 'premium');

    if (meFetchInFlight) return meFetchInFlight;

    meFetchInFlight = fetch('/api/me', {
      headers: { Authorization: 'Bearer ' + token },
      cache: 'no-store',
    })
      .then(function (r) {
        if (r.status === 401) {
          var sbKey = getStorageKey();
          if (sbKey) { try { localStorage.removeItem(sbKey); } catch (e) {} }
          clearMeCache();
          clearAuthNav();
          if (!loggedInOnly) showLoggedOut();
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then(function (data) {
        if (!data) {
          // Keep profile cache name only — never flash JWT signup / email name.
          if (!(meCacheApi.isFresh && meCacheApi.isFresh(userId))) {
            showLoggedIn(cachedName, unread, isPremium, cached, {
              profilePending: !cachedName,
            });
          }
          return null;
        }
        meCache = data;
        if (userId) writeMeCache(userId, data);
        var serverName = (data.profile && data.profile.display_name) || '';
        showLoggedIn(
          serverName,
          data.unread_inbox_count || 0,
          !!(data.profile && data.profile.subscription_tier === 'premium'),
          data
        );
        if (!options.skipFeedReminder) maybeShowFeedReminder(data);
        return data;
      })
      .catch(function () {
        if (!(meCacheApi.isFresh && meCacheApi.isFresh(userId))) {
          showLoggedIn(cachedName, unread, isPremium, cached, {
            profilePending: !cachedName,
          });
        }
        return null;
      })
      .then(function (data) {
        meFetchInFlight = null;
        return data;
      });

    return meFetchInFlight;
  }

  function scheduleMeRefresh() {
    if (meFetchTimer) clearTimeout(meFetchTimer);
    meFetchTimer = setTimeout(function () {
      meFetchTimer = null;
      fetchMeAndPaint({ silent: true, skipFeedReminder: true });
    }, 120);
  }

  function bindUnreadRefresh() {
    if (document.documentElement.dataset.authNavUnreadRefresh) return;
    document.documentElement.dataset.authNavUnreadRefresh = '1';
    window.addEventListener('focus', scheduleMeRefresh);
    window.addEventListener('pageshow', scheduleMeRefresh);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') scheduleMeRefresh();
    });
  }

  function init() {
    bindPremiumMoonInteractions();
    bindProfileSync();
    bindUnreadRefresh();
    if (document.body.hasAttribute('data-no-auth-nav')) return;
    if (document.querySelector('.mode-top-bar--legal')) return;
    var loggedInOnly = document.body.hasAttribute('data-auth-nav-logged-in-only');

    var token = getToken();
    if (!token) {
      if (!loggedInOnly) showLoggedOut();
      try {
        window.dispatchEvent(new CustomEvent('bcm:auth-ready', { detail: { loggedIn: false } }));
      } catch (e) {}
      return;
    }

    var payload = decodeJwt(token);
    var immediateExpiry = payload && payload.exp ? payload.exp * 1000 : 0;
    if (immediateExpiry && Date.now() > immediateExpiry) {
      var sbKey = getStorageKey();
      if (sbKey) { try { localStorage.removeItem(sbKey); } catch (e) {} }
      if (!loggedInOnly) showLoggedOut();
      try {
        window.dispatchEvent(new CustomEvent('bcm:auth-ready', { detail: { loggedIn: false } }));
      } catch (e) {}
      return;
    }
    var userId = payload && payload.sub;
    activeUserId = userId;
    var cached = userId ? readMeCache(userId) : null;
    if (cached) meCache = cached;
    // Only paint profile.display_name from /api/me cache — never JWT signup name / email
    // (those stale values flash before the latest profile arrives).
    var cachedName = (cached && cached.profile && cached.profile.display_name) || '';
    var isPremium = !!(cached && cached.profile && cached.profile.subscription_tier === 'premium');
    var unread = (cached && cached.unread_inbox_count) || 0;
    showLoggedIn(cachedName, unread, isPremium, cached, { profilePending: !cachedName });

    // Always revalidate /api/me so unread badges (e.g. 月光聚會) stay correct even when
    // the session cache is still "fresh". Instant UI comes from cache above.
    fetchMeAndPaint();
    try {
      window.dispatchEvent(new CustomEvent('bcm:auth-ready', { detail: { loggedIn: true } }));
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
