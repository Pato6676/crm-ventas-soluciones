/* Aplicación principal: métricas, tablero, lista, filtros, datos y arranque. */
(function (g) {
  'use strict';
  const CV = (g.CV = g.CV || {});
  const U = CV.util;
  const { el } = U;

  const PREF_KEY = 'cv_prefs_v1';
  const S = { view: 'board', q: '', etapa: '', solucion: '', vencidos: false, sort: 'seguimiento' };

  try {
    const pr = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    if (pr.view === 'board' || pr.view === 'list') S.view = pr.view;
  } catch (e) { /* sin preferencias */ }
  function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify({ view: S.view })); } catch (e) { /* noop */ } }

  const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-');
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function filtered() {
    const q = norm(S.q.trim());
    const list = CV.store.all().filter((p) => {
      if (S.etapa && p.etapa !== S.etapa) return false;
      if (S.solucion && p.solucion !== S.solucion) return false;
      if (S.vencidos) {
        const st = U.dateState(p.seguimiento);
        if (!(st !== null && st <= 0) || p.etapa === 'Pagado' || p.etapa === 'Sin interés') return false;
      }
      if (q && !norm([p.negocio, p.contacto, p.telefono, p.giro, p.solucion, p.notas].join(' ')).includes(q)) return false;
      return true;
    });
    const by = {
      seguimiento: (a, b) => (a.seguimiento || '9999').localeCompare(b.seguimiento || '9999'),
      reciente: (a, b) => b.actualizado.localeCompare(a.actualizado),
      monto: (a, b) => b.monto - a.monto,
      negocio: (a, b) => a.negocio.localeCompare(b.negocio, 'es'),
    }[S.sort];
    return list.slice().sort(by);
  }

  /* ---------- Métricas ---------- */
  function metrics() {
    const all = CV.store.all();
    const sum = (arr) => arr.reduce((t, p) => t + (p.monto || 0), 0);
    const cot = all.filter((p) => p.etapa === 'Cotizado');
    const pers = all.filter((p) => p.etapa === 'En personalización');
    const ent = all.filter((p) => p.etapa === 'Entregado');
    const pag = all.filter((p) => p.etapa === 'Pagado');
    const abiertos = all.filter((p) => !['Pagado', 'Sin interés'].includes(p.etapa));
    const card = (label, value, sub, cls) => el('div', { class: 'metric ' + (cls || '') },
      el('span', { class: 'm-label', text: label }),
      el('strong', { class: 'm-value', text: value }),
      el('span', { class: 'm-sub', text: sub }));
    return [
      card('Total de prospectos', String(all.length), `${abiertos.length} abiertos`),
      card('Cotizaciones activas', String(cot.length), U.fmtMoney(sum(cot)) + ' en juego'),
      card('Entregas pendientes', String(pers.length), `${ent.length} entregada(s) por cobrar`),
      card('Cobrado', U.fmtMoney(sum(pag)), 'Por cobrar/estimado: ' + U.fmtMoney(sum(abiertos)), 'accent'),
    ];
  }

  /* ---------- Piezas compartidas ---------- */
  function followBadge(p) {
    if (!p.seguimiento) return null;
    const closed = p.etapa === 'Pagado' || p.etapa === 'Sin interés';
    const st = closed ? 1 : U.dateState(p.seguimiento);
    const cls = st === -1 ? 'late' : st === 0 ? 'today' : '';
    return el('span', { class: 'badge ' + cls, text: '📅 ' + U.fmtDate(p.seguimiento) + (st === -1 ? ' · vencido' : st === 0 ? ' · hoy' : '') });
  }
  function waBtn(p) {
    return el('button', { type: 'button', class: 'mini wa', title: 'Mensaje de WhatsApp', 'aria-label': 'Mensaje de WhatsApp para ' + p.negocio,
      onclick: (e) => { e.stopPropagation(); CV.forms.openMessage(p.id); } }, '💬');
  }
  function progressBadge(p) {
    const { done, total } = CV.forms.checkProgress(p);
    return el('span', { class: 'badge' + (done === total ? ' ok' : ''), title: 'Checklist de entrega', text: `☑ ${done}/${total}` });
  }

  /* ---------- Tablero ---------- */
  function card(p) {
    const idx = CV.ETAPAS.indexOf(p.etapa);
    const move = (d) => (e) => { e.stopPropagation(); CV.forms.setStage(p.id, CV.ETAPAS[idx + d]); };
    const c = el('article', { class: 'card', draggable: 'true', tabindex: '0', role: 'button', 'aria-label': 'Abrir ' + p.negocio, dataset: { id: p.id },
      onclick: () => CV.forms.openDetail(p.id),
      onkeydown: (e) => { if (e.key === 'Enter' && e.target === c) CV.forms.openDetail(p.id); } },
      el('h3', { text: p.negocio }),
      el('p', { class: 'sub', text: [p.contacto, p.giro].filter(Boolean).join(' · ') || ' ' }),
      el('div', { class: 'tags' },
        el('span', { class: 'badge sol', text: p.solucion }),
        el('span', { class: 'badge money', text: U.fmtMoney(p.monto) }),
        followBadge(p), progressBadge(p)),
      el('div', { class: 'card-actions' },
        el('button', { type: 'button', class: 'mini', 'aria-label': 'Etapa anterior', disabled: idx <= 0, onclick: move(-1) }, '◀'),
        el('button', { type: 'button', class: 'mini', 'aria-label': 'Etapa siguiente', disabled: idx >= CV.ETAPAS.length - 1, onclick: move(1) }, '▶'),
        waBtn(p)));
    c.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', p.id);
      e.dataTransfer.effectAllowed = 'move';
      c.classList.add('dragging');
    });
    c.addEventListener('dragend', () => c.classList.remove('dragging'));
    return c;
  }

  function board(list) {
    const wrap = el('div', { class: 'board' });
    CV.ETAPAS.forEach((et) => {
      const items = list.filter((p) => p.etapa === et);
      const total = items.reduce((t, p) => t + p.monto, 0);
      const col = el('section', { class: 'col stage-' + slug(et), 'aria-label': et },
        el('header', {}, el('h2', { text: et }), el('span', { class: 'count', text: String(items.length) }),
          el('span', { class: 'col-sum', text: U.fmtMoney(total) })),
        el('div', { class: 'col-body' }, items.length ? items.map(card) : el('p', { class: 'empty-col', text: 'Sin prospectos' })));
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); });
      col.addEventListener('drop', (e) => {
        e.preventDefault(); col.classList.remove('over');
        const id = e.dataTransfer.getData('text/plain');
        if (CV.store.get(id)) CV.forms.setStage(id, et);
      });
      wrap.append(col);
    });
    return wrap;
  }

  /* ---------- Lista ---------- */
  function list(items) {
    const cols = ['Negocio', 'Contacto', 'Solución', 'Etapa', 'Monto', 'Seguimiento', ''];
    const tbody = el('tbody', {}, items.map((p) => el('tr', { tabindex: '0', onclick: () => CV.forms.openDetail(p.id),
      onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) CV.forms.openDetail(p.id); } },
      el('td', { class: 'td-main', dataset: { label: 'Negocio' } }, el('strong', { text: p.negocio }), el('small', { text: p.giro })),
      el('td', { dataset: { label: 'Contacto' } }, p.contacto || '—', p.telefono ? el('small', { text: p.telefono }) : null),
      el('td', { dataset: { label: 'Solución' } }, p.solucion),
      el('td', { dataset: { label: 'Etapa' } }, el('span', { class: 'pill stage-' + slug(p.etapa), text: p.etapa })),
      el('td', { class: 'num', dataset: { label: 'Monto' } }, U.fmtMoney(p.monto)),
      el('td', { dataset: { label: 'Seguimiento' } }, followBadge(p) || '—'),
      el('td', { class: 'td-act' }, progressBadge(p), waBtn(p)))));
    return el('div', { class: 'table-wrap' },
      el('table', { class: 'tbl' }, el('thead', {}, el('tr', {}, cols.map((c) => el('th', { scope: 'col', text: c })))), tbody));
  }

  /* ---------- Render principal ---------- */
  function render() {
    const mt = document.getElementById('metrics');
    mt.replaceChildren(...metrics());
    const out = document.getElementById('content');
    const all = CV.store.all();
    const items = filtered();
    document.getElementById('result-count').textContent =
      items.length === all.length ? `${all.length} prospecto(s)` : `${items.length} de ${all.length} prospecto(s)`;
    document.querySelectorAll('[data-view]').forEach((b) => {
      const on = b.dataset.view === S.view;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    if (!all.length) {
      out.replaceChildren(el('div', { class: 'empty' },
        el('h2', { text: 'Aún no hay prospectos' }),
        el('p', { text: 'Agrega tu primer prospecto o carga datos de ejemplo para probar el tablero.' }),
        el('div', { class: 'empty-actions' },
          el('button', { type: 'button', class: 'btn primary', onclick: () => CV.forms.openForm() }, '+ Nuevo prospecto'),
          el('button', { type: 'button', class: 'btn', onclick: loadSample }, 'Cargar datos de ejemplo'))));
      return;
    }
    if (!items.length) {
      out.replaceChildren(el('div', { class: 'empty' }, el('h2', { text: 'Sin resultados' }), el('p', { text: 'Ningún prospecto coincide con los filtros.' }),
        el('button', { type: 'button', class: 'btn', onclick: clearFilters }, 'Limpiar filtros')));
      return;
    }
    out.replaceChildren(S.view === 'board' ? board(items) : list(items));
  }
  CV.refresh = render;

  function clearFilters() {
    S.q = ''; S.etapa = ''; S.solucion = ''; S.vencidos = false;
    document.getElementById('f-q').value = '';
    document.getElementById('f-etapa').value = '';
    document.getElementById('f-sol').value = '';
    document.getElementById('f-venc').checked = false;
    render();
  }

  /* ---------- Datos ---------- */
  function loadSample() {
    if (CV.store.loadSample()) CV.ui.toast('Datos de ejemplo cargados.');
    else CV.ui.toast('Se cargaron, pero no se pudieron guardar en el navegador.', 'error');
    render();
  }

  function exportJSON() {
    const blob = new Blob([CV.store.exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: 'control-ventas-' + U.todayStr() + '.json', class: 'offscreen' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    CV.ui.toast('Respaldo JSON exportado.');
  }

  function importJSON(file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { CV.ui.toast('El archivo es demasiado grande (máx. 10 MB).', 'error'); return; }
    const fr = new FileReader();
    fr.onerror = () => CV.ui.toast('No se pudo leer el archivo.', 'error');
    fr.onload = () => {
      let parsed;
      try { parsed = CV.store.parseImport(String(fr.result)); } catch (e) { CV.ui.toast(e.message, 'error'); return; }
      const skip = parsed.skipped ? ` (${parsed.skipped} registro(s) inválido(s) se omitirán)` : '';
      const done = (modo) => () => {
        if (!CV.store.applyImport(parsed, modo)) CV.ui.toast('Importado, pero no se pudo guardar en el navegador.', 'error');
        else CV.ui.toast(`Importación lista: ${parsed.list.length} prospecto(s).`);
        render();
      };
      CV.ui.choice('Importar JSON', `El archivo trae ${parsed.list.length} prospecto(s)${skip}.\n\n• Combinar: los agrega a los que ya tienes.\n• Reemplazar: borra los actuales y deja solo los del archivo.`, [
        { label: 'Cancelar', kind: 'ghost' },
        { label: 'Combinar', onClick: done('combinar') },
        { label: 'Reemplazar', kind: 'danger', onClick: done('reemplazar') },
      ]);
    };
    fr.readAsText(file);
  }

  function clearAll() {
    CV.ui.confirmBox('Borrar todos los datos', 'Se eliminarán todos los prospectos de este dispositivo. Te recomendamos exportar un JSON antes.', 'Borrar todo', () => {
      CV.store.clear(); CV.ui.toast('Datos borrados.'); render();
    }, true);
  }

  function dataMenu() {
    const file = el('input', { type: 'file', accept: 'application/json,.json', class: 'offscreen', tabindex: '-1', onchange: (e) => { importJSON(e.target.files[0]); e.target.value = ''; } });
    document.body.append(file);
    const btn = (label, fn, kind) => ({ label, kind, close: true, onClick: fn });
    const dm = CV.ui.modal({
      title: 'Datos y respaldo',
      body: el('div', {},
        el('p', { class: 'muted', text: 'Tus datos viven solo en este navegador. Exporta un JSON para respaldarlos o moverlos a otro dispositivo.' }),
        el('div', { class: 'menu-list' },
          el('button', { type: 'button', class: 'btn', onclick: () => { dm.close(); exportJSON(); } }, '⬇ Exportar JSON'),
          el('button', { type: 'button', class: 'btn', onclick: () => { dm.close(); file.click(); } }, '⬆ Importar JSON'),
          el('button', { type: 'button', class: 'btn', onclick: () => { dm.close(); loadSample(); } }, '✨ Cargar datos de ejemplo'),
          el('button', { type: 'button', class: 'btn danger-ghost', onclick: () => { dm.close(); clearAll(); } }, '🗑 Borrar todo'))),
      actions: [btn('Cerrar', null, 'ghost')],
    });
  }

  /* ---------- Arranque ---------- */
  function init() {
    const loaded = CV.store.load();
    const fe = document.getElementById('f-etapa');
    CV.ETAPAS.forEach((e) => fe.append(el('option', { value: e, text: e })));
    const fs = document.getElementById('f-sol');
    CV.SOLUCIONES.forEach((e) => fs.append(el('option', { value: e, text: e })));

    let t;
    document.getElementById('f-q').addEventListener('input', (e) => { S.q = e.target.value; clearTimeout(t); t = setTimeout(render, 120); });
    fe.addEventListener('change', (e) => { S.etapa = e.target.value; render(); });
    fs.addEventListener('change', (e) => { S.solucion = e.target.value; render(); });
    document.getElementById('f-venc').addEventListener('change', (e) => { S.vencidos = e.target.checked; render(); });
    document.getElementById('f-sort').addEventListener('change', (e) => { S.sort = e.target.value; render(); });
    document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { S.view = b.dataset.view; savePrefs(); render(); }));
    document.getElementById('btn-new').addEventListener('click', () => CV.forms.openForm());
    document.getElementById('btn-data').addEventListener('click', dataMenu);

    if (!loaded) CV.ui.toast('No se pudo leer el almacenamiento local. Los cambios podrían no guardarse.', 'error');
    render();

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
      navigator.serviceWorker.register('sw.js').catch(() => { /* sin modo offline */ });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
