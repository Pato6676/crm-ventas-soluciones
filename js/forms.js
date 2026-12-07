/* Formulario de prospecto, detalle con checklist y mensajes de WhatsApp. */
(function (g) {
  'use strict';
  const CV = (g.CV = g.CV || {});
  const U = CV.util;
  const { el } = U;
  const refresh = () => CV.refresh && CV.refresh();

  function saveWarn(ok) {
    if (!ok) CV.ui.toast('No se pudo guardar en este navegador (¿modo privado o sin espacio?). Exporta un JSON para no perder datos.', 'error');
    return ok;
  }

  function checkProgress(p) {
    const done = CV.CHECKLIST.filter((c) => p.checklist[c.key]).length;
    return { done, total: CV.CHECKLIST.length };
  }

  /** Cambia de etapa; avisa si se marca Pagado con checklist incompleto. */
  function setStage(id, etapa) {
    const p = CV.store.get(id);
    if (!p || p.etapa === etapa || !CV.ETAPAS.includes(etapa)) return;
    const apply = () => {
      if (saveWarn(CV.store.update(id, { etapa }))) CV.ui.toast(`“${p.negocio}” → ${etapa}`);
      refresh();
    };
    const { done, total } = checkProgress(p);
    if (etapa === 'Pagado' && done < total) {
      CV.ui.choice('Checklist incompleto',
        `A “${p.negocio}” le faltan ${total - done} paso(s) de la checklist de entrega. ¿Marcar como Pagado de todos modos?`, [
          { label: 'Cancelar', kind: 'ghost', onClick: refresh },
          { label: 'Marcar Pagado', kind: 'primary', onClick: apply },
        ]);
    } else apply();
  }

  function field(label, control, name, hint) {
    return el('label', { class: 'field' },
      el('span', { class: 'lbl', text: label }),
      control,
      hint ? el('span', { class: 'hint', text: hint }) : null,
      el('span', { class: 'err', dataset: { err: name }, role: 'alert' }));
  }
  function select(name, options, value, placeholder) {
    const s = el('select', { name },
      placeholder ? el('option', { value: '', text: placeholder }) : null,
      options.map((o) => el('option', { value: o, text: o })));
    s.value = value || '';
    return s;
  }

  function openForm(id, onSaved) {
    const editing = id ? CV.store.get(id) : null;
    const p = editing || { negocio: '', contacto: '', telefono: '', giro: '', solucion: '',
      etapa: 'Nuevo contacto', monto: '', seguimiento: '', notas: '' };
    const inp = (name, type, extra) => {
      const i = el('input', { name, type, autocomplete: 'off', ...extra });
      i.value = p[name] == null ? '' : p[name];
      return i;
    };
    const notas = el('textarea', { name: 'notas', rows: '4', maxlength: '2000' });
    notas.value = p.notas || '';
    const form = el('form', { novalidate: true, class: 'form' },
      field('Nombre del negocio *', inp('negocio', 'text', { maxlength: '80', required: true }), 'negocio'),
      el('div', { class: 'row2' },
        field('Contacto', inp('contacto', 'text', { maxlength: '80' }), 'contacto'),
        field('WhatsApp / teléfono', inp('telefono', 'tel', { maxlength: '30', inputmode: 'tel', placeholder: '10 dígitos' }), 'telefono')),
      el('div', { class: 'row2' },
        field('Giro / categoría', inp('giro', 'text', { maxlength: '60', placeholder: 'Ej. Restaurante' }), 'giro'),
        field('Solución ofrecida *', select('solucion', CV.SOLUCIONES, p.solucion, 'Elegir…'), 'solucion')),
      el('div', { class: 'row2' },
        field('Etapa *', select('etapa', CV.ETAPAS, p.etapa), 'etapa'),
        field('Monto estimado / acordado (MXN)', inp('monto', 'number', { min: '0', step: '1', inputmode: 'decimal', placeholder: '0' }), 'monto')),
      field('Próximo seguimiento', inp('seguimiento', 'date'), 'seguimiento'),
      field('Notas', notas, 'notas'),
      el('button', { type: 'submit', class: 'offscreen', tabindex: '-1' }, 'Guardar'));

    function submit() {
      const raw = Object.fromEntries(new FormData(form).entries());
      const { errors, value } = CV.store.validate(raw);
      form.querySelectorAll('[data-err]').forEach((s) => { s.textContent = errors[s.dataset.err] || ''; });
      form.querySelectorAll('input,select,textarea').forEach((c) => c.classList.toggle('invalid', !!errors[c.name]));
      const keys = Object.keys(errors);
      if (keys.length) {
        CV.ui.toast('Revisa los campos marcados.', 'error');
        const first = form.querySelector('[name="' + keys[0] + '"]');
        if (first) first.focus();
        return false;
      }
      let ok;
      if (editing) {
        ok = CV.store.update(editing.id, value);
      } else {
        ok = !!CV.store.add(value);
      }
      saveWarn(ok);
      CV.ui.toast(editing ? 'Prospecto actualizado.' : 'Prospecto agregado.');
      refresh();
      if (onSaved) onSaved();
      return true;
    }
    form.addEventListener('submit', (e) => { e.preventDefault(); if (submit()) m.close(); });
    const m = CV.ui.modal({
      title: editing ? 'Editar prospecto' : 'Nuevo prospecto',
      body: form,
      actions: [
        { label: 'Cancelar', kind: 'ghost' },
        { label: 'Guardar', kind: 'primary', close: false, onClick: () => { form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true })); return false; } },
      ],
    });
    form.elements.negocio.focus();
  }

  function infoRow(k, v) {
    return el('div', { class: 'info' }, el('dt', { text: k }), el('dd', { text: v || '—' }));
  }

  function openDetail(id) {
    const p0 = CV.store.get(id);
    if (!p0) return;
    const body = el('div', { class: 'detail' });
    const render = () => {
      const p = CV.store.get(id);
      if (!p) return;
      const prog = checkProgress(p);
      const stageSel = select('etapa', CV.ETAPAS, p.etapa);
      stageSel.addEventListener('change', () => { setStage(id, stageSel.value); setTimeout(render, 0); });
      const bar = el('progress', { max: String(prog.total), value: String(prog.done) });
      const st = U.dateState(p.seguimiento);
      body.replaceChildren(
        el('div', { class: 'row2' },
          el('label', { class: 'field' }, el('span', { class: 'lbl', text: 'Etapa' }), stageSel),
          el('div', { class: 'field' }, el('span', { class: 'lbl', text: 'Monto' }), el('div', { class: 'big', text: U.fmtMoney(p.monto) }))),
        el('dl', { class: 'infos' },
          infoRow('Contacto', p.contacto),
          infoRow('WhatsApp / teléfono', p.telefono),
          infoRow('Giro', p.giro),
          infoRow('Solución', p.solucion),
          infoRow('Seguimiento', p.seguimiento ? U.fmtDate(p.seguimiento) + (st === -1 ? ' (vencido)' : st === 0 ? ' (hoy)' : '') : ''),
        ),
        p.notas ? el('div', { class: 'notes' }, el('span', { class: 'lbl', text: 'Notas' }), el('p', { class: 'pre', text: p.notas })) : null,
        el('div', { class: 'checklist' },
          el('div', { class: 'ck-head' },
            el('h3', { text: 'Checklist de entrega' }),
            el('span', { class: 'ck-count', text: `${prog.done}/${prog.total}` })),
          bar,
          CV.CHECKLIST.map((c) => {
            const cb = el('input', { type: 'checkbox' });
            cb.checked = !!p.checklist[c.key];
            cb.addEventListener('change', () => {
              saveWarn(CV.store.toggleCheck(id, c.key, cb.checked));
              render();
              refresh();
            });
            return el('label', { class: 'ck' + (cb.checked ? ' done' : '') }, cb, el('span', { text: c.label }));
          }),
          prog.done === prog.total ? el('p', { class: 'ok-note', text: '✔ Todo listo para cobrar.' }) : el('p', { class: 'muted', text: 'Completa todos los pasos antes de cobrar.' })));
    };
    render();
    const m = CV.ui.modal({
      title: p0.negocio,
      body,
      wide: true,
      actions: [
        { label: 'Eliminar', kind: 'danger-ghost', close: false, onClick: () => {
          const p = CV.store.get(id);
          CV.ui.confirmBox('Eliminar prospecto', `¿Eliminar “${p.negocio}”? Esta acción no se puede deshacer (a menos que tengas un respaldo JSON).`, 'Eliminar', () => {
            saveWarn(CV.store.remove(id));
            CV.ui.toast('Prospecto eliminado.');
            m.close(); refresh();
          }, true);
          return false;
        } },
        { label: 'Editar', kind: 'ghost', close: false, onClick: () => { m.close(); openForm(id); return false; } },
        { label: '💬 Mensaje WhatsApp', kind: 'primary', close: false, onClick: () => { m.close(); openMessage(id); return false; } },
      ],
    });
  }

  function openMessage(id) {
    const p = CV.store.get(id);
    if (!p) return;
    const firma = el('input', { type: 'text', maxlength: '60', placeholder: 'Ej. Bruno Valdez – Vldz Estudio', autocomplete: 'off' });
    firma.value = CV.store.firma;
    const tpl = select('tpl', CV.ETAPAS, p.etapa);
    const text = el('textarea', { rows: '9', maxlength: '1500', 'aria-label': 'Mensaje' });
    const gen = () => { text.value = CV.messages.build(tpl.value, p, firma.value.trim()); };
    tpl.addEventListener('change', gen);
    firma.addEventListener('change', () => saveWarn(CV.store.setFirma(firma.value)) && gen());
    gen();
    const hasPhone = !!U.waNumber(p.telefono);
    const body = el('div', { class: 'form' },
      el('div', { class: 'row2' },
        el('label', { class: 'field' }, el('span', { class: 'lbl', text: 'Plantilla' }), tpl),
        el('label', { class: 'field' }, el('span', { class: 'lbl', text: 'Tu firma (opcional)' }), firma)),
      el('label', { class: 'field' }, el('span', { class: 'lbl', text: 'Mensaje (editable)' }), text),
      hasPhone ? null : el('p', { class: 'warn-note', text: 'Este prospecto no tiene un WhatsApp válido: se abrirá WhatsApp para que elijas el contacto.' }));
    CV.ui.modal({
      title: 'Mensaje para ' + p.negocio,
      body,
      wide: true,
      actions: [
        { label: 'Cerrar', kind: 'ghost' },
        { label: '📋 Copiar', kind: '', close: false, onClick: async () => {
          const ok = await U.copyText(text.value);
          CV.ui.toast(ok ? 'Mensaje copiado.' : 'No se pudo copiar; selecciona el texto manualmente.', ok ? 'ok' : 'error');
          return false;
        } },
        { label: 'Abrir en WhatsApp', kind: 'primary', close: false, onClick: () => {
          if (!text.value.trim()) { CV.ui.toast('El mensaje está vacío.', 'error'); return false; }
          const w = window.open(U.waLink(p.telefono, text.value), '_blank', 'noopener');
          if (!w) CV.ui.toast('El navegador bloqueó la ventana. Usa “Copiar” y pégalo en WhatsApp.', 'error');
          return false;
        } },
      ],
    });
  }

  CV.forms = { openForm, openDetail, openMessage, setStage, checkProgress };
})(window);
