/* ============================================================
   COFONTA — Gestión del consentimiento de cookies
   Compartido por todas las páginas:
   - Banner de la página de inicio (#cookie-banner)
   - Centro de preferencias de la Política de Cookies (#consent-form)
   - Mapas de Google Maps que solo se cargan con consentimiento (.map-consent)
   ============================================================ */
(function () {
  'use strict';

  var CONSENT_NAME = 'cofonta_cookie_consent';
  var PREFERENCES_NAME = 'cofonta_user_preferences';
  var CONSENT_DAYS = 365;
  var PREFERENCES_DAYS = 180;

  var CookieManager = {
    set: function (name, value, days) {
      var cookie = encodeURIComponent(name) + '=' + encodeURIComponent(value);
      if (typeof days === 'number') {
        var expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
        cookie += '; expires=' + expires.toUTCString();
      }
      cookie += '; path=/; SameSite=Lax';
      if (window.location.protocol === 'https:') cookie += '; Secure';
      document.cookie = cookie;
    },
    get: function (name) {
      var prefix = encodeURIComponent(name) + '=';
      var cookies = document.cookie.split(';');
      for (var i = 0; i < cookies.length; i += 1) {
        var c = cookies[i].trim();
        if (c.indexOf(prefix) === 0) return decodeURIComponent(c.substring(prefix.length));
      }
      return null;
    },
    remove: function (name) {
      document.cookie = encodeURIComponent(name) + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax';
    }
  };

  /* Devuelve { preferencias, mapas } o null si el usuario aún no ha elegido. */
  function getConsent() {
    var raw = CookieManager.get(CONSENT_NAME);
    if (!raw) return null;
    // Formato anterior (solo aceptar / rechazar, sin categoría de mapas)
    if (raw === 'accepted') return { preferencias: true, mapas: false };
    if (raw === 'rejected') return { preferencias: false, mapas: false };
    try {
      var data = JSON.parse(raw);
      return { preferencias: data.preferencias === true, mapas: data.mapas === true };
    } catch (e) {
      return null;
    }
  }

  function applyConsent(consent) {
    if (consent.preferencias) {
      CookieManager.set(PREFERENCES_NAME, JSON.stringify({ savedAt: new Date().toISOString() }), PREFERENCES_DAYS);
    } else {
      CookieManager.remove(PREFERENCES_NAME);
    }
  }

  function saveConsent(consent) {
    var value = { v: 2, preferencias: !!consent.preferencias, mapas: !!consent.mapas };
    CookieManager.set(CONSENT_NAME, JSON.stringify(value), CONSENT_DAYS);
    applyConsent(value);
    document.dispatchEvent(new CustomEvent('cofonta:consent', { detail: value }));
    return value;
  }

  /* ---------- Banner (página de inicio) ---------- */
  function initBanner() {
    var banner = document.getElementById('cookie-banner');
    if (!banner) return;

    function show() { banner.classList.add('show'); }
    function hide() { banner.classList.remove('show'); }

    var accept = document.getElementById('btn-cookies-accept');
    var reject = document.getElementById('btn-cookies-reject');
    var reopen = document.getElementById('open-cookie-preferences');

    if (accept) accept.addEventListener('click', function () {
      saveConsent({ preferencias: true, mapas: true });
      hide();
    });
    if (reject) reject.addEventListener('click', function () {
      saveConsent({ preferencias: false, mapas: false });
      hide();
    });
    if (reopen) reopen.addEventListener('click', function (e) {
      e.preventDefault();
      show();
    });

    var consent = getConsent();
    if (consent) applyConsent(consent);
    else show();
  }

  /* ---------- Centro de preferencias (Política de Cookies) ---------- */
  function initPreferencesPanel() {
    var form = document.getElementById('consent-form');
    if (!form) return;

    var prefs = form.querySelector('[name="preferencias"]');
    var maps = form.querySelector('[name="mapas"]');
    var status = document.getElementById('consent-status');

    function render() {
      var consent = getConsent() || { preferencias: false, mapas: false };
      prefs.checked = consent.preferencias;
      maps.checked = consent.mapas;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      saveConsent({ preferencias: prefs.checked, mapas: maps.checked });
      if (status) {
        status.textContent = 'Preferencias guardadas.';
        setTimeout(function () { status.textContent = ''; }, 4000);
      }
    });

    render();
  }

  /* ---------- Mapas de Google Maps con consentimiento previo ---------- */
  function loadMap(placeholder) {
    if (placeholder.dataset.loaded) return;
    placeholder.dataset.loaded = 'true';
    var iframe = document.createElement('iframe');
    iframe.src = placeholder.dataset.mapSrc;
    iframe.title = placeholder.dataset.mapTitle || 'Mapa';
    iframe.loading = 'lazy';
    iframe.allowFullscreen = true;
    placeholder.replaceWith(iframe);
  }

  function initMaps() {
    var placeholders = document.querySelectorAll('.map-consent[data-map-src]');
    if (!placeholders.length) return;

    placeholders.forEach(function (placeholder) {
      var btn = placeholder.querySelector('.map-consent-btn');
      var remember = placeholder.querySelector('.map-consent-remember');
      if (btn) btn.addEventListener('click', function () {
        if (remember && remember.checked) {
          var current = getConsent() || { preferencias: false, mapas: false };
          saveConsent({ preferencias: current.preferencias, mapas: true });
        }
        loadMap(placeholder);
      });
    });

    var consent = getConsent();
    if (consent && consent.mapas) placeholders.forEach(loadMap);
  }

  window.CofontaConsent = { get: getConsent, save: saveConsent };

  initBanner();
  initPreferencesPanel();
  initMaps();
})();
