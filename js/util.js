/* Utilidades: creación segura de DOM, formato, fechas, teléfonos. */
(function (g) {
  'use strict';
  const CV = (g.CV = g.CV || {});

  /** Crea un elemento. Todo texto se inserta como nodo de texto (nunca HTML). */
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') n.className = v;
        else if (k === 'text') n.textContent = String(v);
        else if (k === 'dataset') Object.assign(n.dataset, v);
        else if (k.startsWith('on')) {
          if (typeof v === 'function') n.addEventListener(k.slice(2), v);
        } else if (v === true) n.setAttribute(k, '');
        else n.setAttribute(k, String(v));
      }
    }
    for (const c of kids.flat(Infinity)) {
      if (c == null || c === false) continue;
      n.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return n;
  }

  const money = new Intl.NumberFormat('es-MX', {
    style: 'currency', currency: 'MXN', maximumFractionDigits: 0,
  });
  const fmtMoney = (n) => money.format(Number(n) || 0);

  function pad(n) { return String(n).padStart(2, '0'); }
  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function addDays(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function isValidDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [y, m, d] = s.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }
  function fmtDate(s) {
    if (!isValidDate(s)) return '';
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('es-MX', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  }
  /** -1 vencido, 0 hoy, 1 futuro, null sin fecha */
  function dateState(s) {
    if (!isValidDate(s)) return null;
    const t = todayStr();
    return s < t ? -1 : s === t ? 0 : 1;
  }

  const digits = (s) => String(s || '').replace(/\D/g, '');
  /** Número para wa.me: 10 dígitos => México (+52). */
  function waNumber(phone) {
    let d = digits(phone);
    if (d.length === 10) d = '52' + d;
    return d.length >= 10 && d.length <= 15 ? d : '';
  }
  function waLink(phone, text) {
    const n = waNumber(phone);
    return 'https://wa.me/' + (n ? n : '') + '?text=' + encodeURIComponent(text || '');
  }

  function uid() {
    return 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* continúa con el respaldo */ }
    const ta = el('textarea', { 'aria-hidden': 'true', class: 'offscreen' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  CV.util = { el, fmtMoney, todayStr, addDays, isValidDate, fmtDate, dateState,
    digits, waNumber, waLink, uid, copyText };
})(window);
