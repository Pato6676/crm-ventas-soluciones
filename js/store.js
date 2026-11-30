/* Datos: catálogos, validación, persistencia en localStorage, import/export. */
(function (g) {
  'use strict';
  const CV = (g.CV = g.CV || {});
  const U = CV.util;

  CV.ETAPAS = ['Nuevo contacto', 'Demo enviada', 'Cotizado', 'En personalización',
    'Entregado', 'Pagado', 'Sin interés'];
  CV.SOLUCIONES = ['Menú QR', 'Agenda de Citas', 'Catálogo Express', 'Landing/Web', 'Otro'];
  CV.CHECKLIST = [
    { key: 'datos', label: 'Datos del negocio cargados' },
    { key: 'logo', label: 'Logo y colores aplicados' },
    { key: 'qr', label: 'QR / enlace probado en celular' },
    { key: 'respaldo', label: 'Respaldo JSON guardado' },
    { key: 'entrega', label: 'Entrega realizada al cliente' },
  ];

  const KEY = 'cv_control_ventas_v1';
  const LIM = { negocio: 80, contacto: 80, telefono: 30, giro: 60, notas: 2000 };
  const MAX_MONTO = 100000000;

  let state = { version: 1, firma: '', prospectos: [] };
  let storageOk = true;

  const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);

  /** Valida un prospecto (formulario). Devuelve {errors, value}. */
  function validate(raw) {
    const errors = {};
    const v = {
      negocio: clean(raw.negocio, LIM.negocio),
      contacto: clean(raw.contacto, LIM.contacto),
      telefono: clean(raw.telefono, LIM.telefono),
      giro: clean(raw.giro, LIM.giro),
      solucion: CV.SOLUCIONES.includes(raw.solucion) ? raw.solucion : '',
      etapa: CV.ETAPAS.includes(raw.etapa) ? raw.etapa : '',
      monto: 0,
      seguimiento: clean(raw.seguimiento, 10),
      notas: clean(raw.notas, LIM.notas),
    };
    if (!v.negocio) errors.negocio = 'Escribe el nombre del negocio.';
    if (v.telefono) {
      if (!/^[0-9+()\-.\s]+$/.test(v.telefono)) errors.telefono = 'Solo números, espacios, + ( ) -';
      else if (U.digits(v.telefono).length < 10 || U.digits(v.telefono).length > 15)
        errors.telefono = 'Debe tener entre 10 y 15 dígitos.';
    }
    if (!v.solucion) errors.solucion = 'Elige una solución.';
    if (!v.etapa) errors.etapa = 'Elige una etapa.';
    const m = raw.monto === '' || raw.monto == null ? 0 : Number(raw.monto);
    if (!Number.isFinite(m) || m < 0 || m > MAX_MONTO) errors.monto = 'Monto inválido (0 a 100,000,000).';
    else v.monto = Math.round(m * 100) / 100;
    if (v.seguimiento && !U.isValidDate(v.seguimiento)) errors.seguimiento = 'Fecha inválida.';
    return { errors, value: v };
  }

  function normalizeChecklist(c) {
    const out = {};
    CV.CHECKLIST.forEach((i) => { out[i.key] = !!(c && c[i.key] === true); });
    return out;
  }

  /** Normaliza un registro importado; devuelve null si no es utilizable. */
  function normalize(r) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
    const { errors, value } = validate({
      ...r,
      solucion: CV.SOLUCIONES.includes(r.solucion) ? r.solucion : 'Otro',
      etapa: CV.ETAPAS.includes(r.etapa) ? r.etapa : 'Nuevo contacto',
      telefono: /^[0-9+()\-.\s]*$/.test(String(r.telefono || '')) ? r.telefono : '',
      seguimiento: U.isValidDate(r.seguimiento) ? r.seguimiento : '',
      monto: Number.isFinite(Number(r.monto)) && Number(r.monto) >= 0 && Number(r.monto) <= MAX_MONTO ? r.monto : 0,
    });
    if (errors.negocio || errors.telefono) {
      if (errors.negocio) return null;
      value.telefono = '';
    }
    const now = new Date().toISOString();
    return {
      id: typeof r.id === 'string' && /^[\w-]{1,40}$/.test(r.id) ? r.id : U.uid(),
      ...value,
      checklist: normalizeChecklist(r.checklist),
      creado: typeof r.creado === 'string' ? r.creado.slice(0, 40) : now,
      actualizado: typeof r.actualizado === 'string' ? r.actualizado.slice(0, 40) : now,
    };
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      storageOk = true;
    } catch (e) {
      storageOk = false;
    }
    return storageOk;
  }

  function load() {
    try {
      const txt = localStorage.getItem(KEY);
      if (txt) {
        const d = JSON.parse(txt);
        if (d && Array.isArray(d.prospectos)) {
          state = {
            version: 1,
            firma: clean(d.firma, 60),
            prospectos: d.prospectos.map(normalize).filter(Boolean),
          };
        }
      }
      storageOk = true;
    } catch (e) {
      storageOk = false;
    }
    return storageOk;
  }

  const store = {
    load,
    get ok() { return storageOk; },
    all: () => state.prospectos,
    get: (id) => state.prospectos.find((p) => p.id === id),
    get firma() { return state.firma; },
    setFirma(f) { state.firma = clean(f, 60); return persist(); },
    validate,
    add(value) {
      const now = new Date().toISOString();
      const p = { id: U.uid(), ...value, checklist: normalizeChecklist(), creado: now, actualizado: now };
      state.prospectos.unshift(p);
      return persist() ? p : null;
    },
    update(id, patch) {
      const p = store.get(id);
      if (!p) return false;
      Object.assign(p, patch, { actualizado: new Date().toISOString() });
      return persist();
    },
    toggleCheck(id, key, val) {
      const p = store.get(id);
      if (!p || !(key in p.checklist)) return false;
      p.checklist[key] = !!val;
      p.actualizado = new Date().toISOString();
      return persist();
    },
    remove(id) {
      state.prospectos = state.prospectos.filter((p) => p.id !== id);
      return persist();
    },
    clear() { state.prospectos = []; return persist(); },
    exportJSON() {
      return JSON.stringify({
        app: 'control-ventas-entregas', version: 1,
        exportado: new Date().toISOString(), firma: state.firma, prospectos: state.prospectos,
      }, null, 2);
    },
    /** modo: 'reemplazar' | 'combinar'. Lanza Error con mensaje claro si es inválido. */
    parseImport(text) {
      let d;
      try { d = JSON.parse(text); } catch (e) { throw new Error('El archivo no es un JSON válido.'); }
      const arr = Array.isArray(d) ? d : d && Array.isArray(d.prospectos) ? d.prospectos : null;
      if (!arr) throw new Error('El archivo no contiene una lista de prospectos.');
      if (arr.length > 5000) throw new Error('Demasiados registros (máximo 5,000).');
      const list = arr.map(normalize).filter(Boolean);
      if (!list.length && arr.length) throw new Error('Ningún registro tenía un nombre de negocio válido.');
      return { list, skipped: arr.length - list.length, firma: d && !Array.isArray(d) ? clean(d.firma, 60) : '' };
    },
    applyImport(parsed, modo) {
      if (modo === 'reemplazar') {
        state.prospectos = parsed.list;
        if (parsed.firma) state.firma = parsed.firma;
      } else {
        const ids = new Set(state.prospectos.map((p) => p.id));
        parsed.list.forEach((p) => {
          if (ids.has(p.id)) p.id = U.uid();
          state.prospectos.push(p);
        });
      }
      return persist();
    },
    loadSample() {
      const t = U.addDays;
      const mk = (negocio, contacto, telefono, giro, solucion, etapa, monto, seg, notas, done) => {
        const now = new Date().toISOString();
        const checklist = normalizeChecklist();
        (done || []).forEach((k) => { checklist[k] = true; });
        return { id: U.uid(), negocio, contacto, telefono, giro, solucion, etapa, monto,
          seguimiento: seg, notas, checklist, creado: now, actualizado: now };
      };
      const all = CV.CHECKLIST.map((c) => c.key);
      const s = [
        mk('Taquería El Güero', 'Luis Hernández', '5512345601', 'Restaurante', 'Menú QR', 'Nuevo contacto', 1500, t(1), 'Lo conocí en el mercado; pidió ver un ejemplo.'),
        mk('Barbería Don Chuy', 'Jesús Ramírez', '5512345602', 'Barbería', 'Agenda de Citas', 'Demo enviada', 2500, t(-2), 'Vio la demo, quedó de contestar.'),
        mk('Dulcería La Piñata', 'Carmen Soto', '5512345603', 'Tienda', 'Catálogo Express', 'Cotizado', 2000, t(0), 'Cotización enviada por WhatsApp.'),
        mk('Estética Bella', 'Mariana López', '5512345604', 'Salón de belleza', 'Agenda de Citas', 'En personalización', 3000, t(3), 'Falta logo y lista de precios.', ['datos']),
        mk('Cafetería Aroma', 'Pedro Martínez', '5512345605', 'Cafetería', 'Menú QR', 'Entregado', 1800, t(1), 'Entregado; pendiente el pago.', all.slice(0, 4)),
        mk('Taller Mecánico Ruiz', 'Roberto Ruiz', '5512345606', 'Taller', 'Landing/Web', 'Pagado', 4500, '', 'Pagó por transferencia.', all),
        mk('Florería Primavera', 'Ana Torres', '5512345607', 'Florería', 'Catálogo Express', 'Sin interés', 0, '', 'Prefiere seguir con Facebook.'),
        mk('Consultorio Dental Sonrisa', 'Dra. Patricia Vega', '5512345608', 'Salud', 'Landing/Web', 'Cotizado', 5500, t(-1), 'Pidió incluir mapa y botón de WhatsApp.'),
      ];
      state.prospectos = s.concat(state.prospectos);
      return persist();
    },
  };

  CV.store = store;
})(window);
