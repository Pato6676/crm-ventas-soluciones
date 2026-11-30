/* Componentes de interfaz: modales, confirmaciones, avisos (toast). */
(function (g) {
  'use strict';
  const CV = (g.CV = g.CV || {});
  const { el } = CV.util;

  const stack = [];

  function lock() { document.body.classList.toggle('no-scroll', stack.length > 0); }

  /** Abre un modal. body: Node. actions: [{label, kind, onClick}]. Devuelve {close}. */
  function modal({ title, body, actions, wide, onClose }) {
    const prevFocus = document.activeElement;
    const closeBtn = el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Cerrar' }, '✕');
    const box = el('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' },
      el('div', { class: 'modal-head' }, el('h2', { text: title }), closeBtn),
      el('div', { class: 'modal-body' }, body),
      actions && actions.length ? el('div', { class: 'modal-actions' }) : null);
    const overlay = el('div', { class: 'overlay' }, box);
    const api = { close };
    function close() {
      const i = stack.indexOf(api);
      if (i === -1) return;
      stack.splice(i, 1);
      overlay.remove();
      lock();
      if (prevFocus && prevFocus.focus) { try { prevFocus.focus(); } catch (e) { /* noop */ } }
      if (onClose) onClose();
    }
    api.el = box;
    if (actions) {
      const bar = box.querySelector('.modal-actions');
      actions.forEach((a) => bar.append(el('button', {
        type: 'button', class: 'btn ' + (a.kind || ''),
        onclick: () => { if (a.onClick) { if (a.onClick(api) === false) return; } if (a.close !== false) close(); },
      }, a.label)));
    }
    closeBtn.addEventListener('click', close);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
    stack.push(api);
    document.body.append(overlay);
    lock();
    box.focus();
    return api;
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && stack.length) stack[stack.length - 1].close();
  });

  /** Diálogo con botones personalizados (reemplaza confirm()). */
  function choice(title, text, buttons) {
    return modal({
      title,
      body: el('p', { class: 'pre', text }),
      actions: buttons,
    });
  }
  function confirmBox(title, text, okLabel, onOk, danger) {
    return choice(title, text, [
      { label: 'Cancelar', kind: 'ghost' },
      { label: okLabel, kind: danger ? 'danger' : 'primary', onClick: onOk },
    ]);
  }

  let toastTimer;
  function toast(msg, type) {
    const host = document.getElementById('toasts');
    host.replaceChildren();
    const t = el('div', { class: 'toast ' + (type || 'ok'), role: 'status', text: msg });
    host.append(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), type === 'error' ? 6000 : 3200);
  }

  CV.ui = { modal, choice, confirmBox, toast, hasModal: () => stack.length > 0 };
})(window);
