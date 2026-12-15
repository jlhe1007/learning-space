/**
 * auth.js - Einfacher clientseitiger Passwortschutz für statische Seiten.
 *
 * - Speichert die Sitzung in sessionStorage (beim Schließen von Tab/Browser
 *   wird automatisch ausgeloggt).
 * - Fügt einen „Abmelden“-Button in die Sidebar ein.
 * - Passwort wird als SHA-256-Hash geprüft (kein Klartext im Code).
 *
 * Passwort ändern (PowerShell):
 *   $b = [Text.Encoding]::UTF8.GetBytes('NeuesPasswort')
 *   ([Security.Cryptography.SHA256]::Create().ComputeHash($b) | % { $_.ToString('x2') }) -join ''
 */
(function () {
    'use strict';

    if (window.__learningSpaceAuthInit) return;
    window.__learningSpaceAuthInit = true;

    var STORAGE_KEY = 'learning_space_auth';
    var PASSWORD_HASH = 'b1e14c2167cc4041fe0e7a287638325728f8c1a454f8cf3396894bfa8cf77f04';

    // Gespeichertes Theme frühzeitig anwenden, damit auch der Login-Screen im richtigen Modus startet
    try {
        var savedTheme = localStorage.getItem('theme');
        if (!savedTheme && window.matchMedia) {
            savedTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        if (savedTheme) {
            document.documentElement.setAttribute('data-theme', savedTheme);
        }
    } catch (e) {
        // Ignorieren, falls localStorage blockiert ist
    }

    function readSession() {
        try {
            return sessionStorage.getItem(STORAGE_KEY);
        } catch (e) {
            return null;
        }
    }

    function writeSession(value) {
        try {
            sessionStorage.setItem(STORAGE_KEY, value);
        } catch (e) {
            // Falls sessionStorage blockiert ist, bleibt zumindest die aktuelle Seite entsperrt
        }
    }

    function clearSession() {
        try {
            sessionStorage.removeItem(STORAGE_KEY);
        } catch (e) {
            // Ignorieren
        }
    }

    function isAuthenticated() {
        return readSession() === PASSWORD_HASH;
    }

    // Reiner JS-SHA-256-Fallback (funktioniert auch über file:// oder http:// ohne crypto.subtle)
    function sha256Fallback(str) {
        var bytes;
        if (typeof TextEncoder !== 'undefined') {
            bytes = new TextEncoder().encode(str);
        } else {
            var encoded = unescape(encodeURIComponent(str));
            bytes = new Uint8Array(encoded.length);
            for (var i = 0; i < encoded.length; i++) {
                bytes[i] = encoded.charCodeAt(i);
            }
        }

        var K = [
            0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
            0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
            0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
            0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
            0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
            0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
            0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
            0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
        ];

        var H = [
            0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
            0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
        ];

        var bitLen = bytes.length * 8;
        var paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
        var padded = new Uint8Array(paddedLen);
        padded.set(bytes);
        padded[bytes.length] = 0x80;

        var view = new DataView(padded.buffer);
        view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
        view.setUint32(paddedLen - 4, bitLen >>> 0, false);

        var W = new Uint32Array(64);
        function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

        for (var offset = 0; offset < paddedLen; offset += 64) {
            for (var t = 0; t < 16; t++) {
                W[t] = view.getUint32(offset + t * 4, false);
            }
            for (var t2 = 16; t2 < 64; t2++) {
                var s0 = rotr(W[t2 - 15], 7) ^ rotr(W[t2 - 15], 18) ^ (W[t2 - 15] >>> 3);
                var s1 = rotr(W[t2 - 2], 17) ^ rotr(W[t2 - 2], 19) ^ (W[t2 - 2] >>> 10);
                W[t2] = (W[t2 - 16] + s0 + W[t2 - 7] + s1) >>> 0;
            }

            var a = H[0], b = H[1], c = H[2], d = H[3];
            var e = H[4], f = H[5], g = H[6], h = H[7];

            for (var j = 0; j < 64; j++) {
                var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
                var ch = (e & f) ^ ((~e) & g);
                var temp1 = (h + S1 + ch + K[j] + W[j]) >>> 0;
                var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
                var maj = (a & b) ^ (a & c) ^ (b & c);
                var temp2 = (S0 + maj) >>> 0;

                h = g; g = f; f = e;
                e = (d + temp1) >>> 0;
                d = c; c = b; b = a;
                a = (temp1 + temp2) >>> 0;
            }

            H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
            H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
            H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
            H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
        }

        var hex = '';
        for (var k = 0; k < 8; k++) {
            hex += ('00000000' + H[k].toString(16)).slice(-8);
        }
        return hex;
    }

    function hashPassword(password) {
        if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
            var data = new TextEncoder().encode(password);
            return window.crypto.subtle.digest('SHA-256', data).then(function (buf) {
                var arr = new Uint8Array(buf);
                var hex = '';
                for (var i = 0; i < arr.length; i++) {
                    hex += ('00' + arr[i].toString(16)).slice(-2);
                }
                return hex;
            }).catch(function () {
                return sha256Fallback(password);
            });
        }
        return Promise.resolve(sha256Fallback(password));
    }

    function unlock() {
        document.documentElement.setAttribute('data-auth', 'ok');
        var gate = document.getElementById('auth-gate');
        if (gate) gate.remove();
        injectLogoutButton();
    }

    function lock() {
        clearSession();
        document.documentElement.removeAttribute('data-auth');

        // Mobile-Menü schließen, falls geöffnet
        var nav = document.getElementById('sidebar-nav');
        var menuBtn = document.getElementById('mobile-menu-btn');
        if (nav) nav.classList.remove('active');
        if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');

        renderGate();
    }

    function renderGate() {
        if (document.getElementById('auth-gate')) return;

        var overlay = document.createElement('div');
        overlay.id = 'auth-gate';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-labelledby', 'auth-gate-title');

        overlay.innerHTML =
            '<div class="auth-card" id="auth-card">' +
                '<div class="auth-badge" aria-hidden="true">' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
                        '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>' +
                        '<path d="M7 11V7a5 5 0 0 1 10 0v4"></path>' +
                    '</svg>' +
                '</div>' +
                '<h1 class="auth-title" id="auth-gate-title">Lern-Hub gesperrt</h1>' +
                '<p class="auth-subtitle">Bitte gib das Passwort ein, um die Lerninhalte anzuzeigen.</p>' +
                '<form class="auth-form" id="auth-form" novalidate>' +
                    '<label class="auth-label" for="auth-password">Passwort</label>' +
                    '<div class="auth-input-wrap">' +
                        '<input class="auth-input" id="auth-password" name="password" type="password" autocomplete="current-password" placeholder="Passwort eingeben" required>' +
                        '<button class="auth-toggle-vis" id="auth-toggle-vis" type="button" aria-label="Passwort anzeigen" title="Passwort anzeigen">' +
                            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                                '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>' +
                                '<circle cx="12" cy="12" r="3"></circle>' +
                            '</svg>' +
                        '</button>' +
                    '</div>' +
                    '<p class="auth-error" id="auth-error" role="alert" aria-live="polite"></p>' +
                    '<button class="auth-submit" type="submit">Entsperren</button>' +
                '</form>' +
                '<p class="auth-hint">Die Anmeldung gilt bis zum Schließen dieses Browser-Tabs.</p>' +
            '</div>';

        document.body.appendChild(overlay);

        var card = document.getElementById('auth-card');
        var form = document.getElementById('auth-form');
        var input = document.getElementById('auth-password');
        var errorEl = document.getElementById('auth-error');
        var toggleBtn = document.getElementById('auth-toggle-vis');

        var EYE_OPEN =
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>' +
                '<circle cx="12" cy="12" r="3"></circle>' +
            '</svg>';
        var EYE_OFF =
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>' +
                '<line x1="1" y1="1" x2="23" y2="23"></line>' +
            '</svg>';

        if (toggleBtn && input) {
            toggleBtn.addEventListener('click', function () {
                var showing = input.type === 'text';
                input.type = showing ? 'password' : 'text';
                toggleBtn.innerHTML = showing ? EYE_OPEN : EYE_OFF;
                toggleBtn.setAttribute('aria-label', showing ? 'Passwort anzeigen' : 'Passwort verbergen');
                toggleBtn.setAttribute('title', showing ? 'Passwort anzeigen' : 'Passwort verbergen');
                input.focus();
            });
        }

        if (input) {
            input.addEventListener('input', function () {
                errorEl.textContent = '';
                input.removeAttribute('aria-invalid');
            });
            setTimeout(function () { input.focus(); }, 0);
        }

        if (form) {
            form.addEventListener('submit', function (e) {
                e.preventDefault();
                var value = input ? input.value : '';
                if (!value) {
                    errorEl.textContent = 'Bitte gib ein Passwort ein.';
                    input.setAttribute('aria-invalid', 'true');
                    input.focus();
                    return;
                }

                hashPassword(value).then(function (hash) {
                    if (hash === PASSWORD_HASH) {
                        writeSession(PASSWORD_HASH);
                        unlock();
                    } else {
                        errorEl.textContent = 'Falsches Passwort. Bitte erneut versuchen.';
                        input.setAttribute('aria-invalid', 'true');
                        input.select();
                        card.classList.remove('auth-shake');
                        void card.offsetWidth;
                        card.classList.add('auth-shake');
                    }
                });
            });
        }
    }

    function injectLogoutButton() {
        var sidebar = document.querySelector('.sidebar');
        if (!sidebar || sidebar.querySelector('.logout-btn')) return;

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'logout-btn';
        btn.setAttribute('aria-label', 'Abmelden und Seite sperren');
        btn.innerHTML =
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
                '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>' +
                '<polyline points="16 17 21 12 16 7"></polyline>' +
                '<line x1="21" y1="12" x2="9" y2="12"></line>' +
            '</svg>' +
            '<span>Abmelden</span>';

        btn.addEventListener('click', lock);

        var themeToggle = sidebar.querySelector('.theme-toggle');
        if (themeToggle && themeToggle.parentNode === sidebar) {
            themeToggle.insertAdjacentElement('afterend', btn);
        } else {
            sidebar.appendChild(btn);
        }
    }

    // Sofort im <head> prüfen, damit eingeloggte Nutzer kein Flackern sehen
    if (isAuthenticated()) {
        document.documentElement.setAttribute('data-auth', 'ok');
    }

    function onReady() {
        if (isAuthenticated()) {
            unlock();
        } else {
            renderGate();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', onReady);
    } else {
        onReady();
    }

    // Optionaler globaler Zugriff für eigene Buttons/Skripte
    window.learningSpaceLogout = lock;
})();
