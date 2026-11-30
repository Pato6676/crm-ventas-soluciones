/* Plantillas de mensajes de WhatsApp por etapa. Texto plano; el usuario puede editarlo. */
(function (g) {
  'use strict';
  const CV = (g.CV = g.CV || {});
  const U = CV.util;

  const NOMBRE_SOL = {
    'Menú QR': 'menú digital con código QR',
    'Agenda de Citas': 'agenda de citas en línea',
    'Catálogo Express': 'catálogo digital de productos',
    'Landing/Web': 'página web',
    'Otro': 'solución digital',
  };

  function ctx(p, firma) {
    const first = (p.contacto || '').split(/\s+/)[0] || '';
    return {
      saludo: first ? 'Hola ' + first + ', ¿cómo estás?' : 'Hola, ¿cómo estás?',
      neg: p.negocio,
      sol: NOMBRE_SOL[p.solucion] || NOMBRE_SOL.Otro,
      monto: p.monto > 0 ? U.fmtMoney(p.monto) + ' MXN' : '',
      firma: firma ? '\n\n' + firma : '',
    };
  }

  const T = {
    'Nuevo contacto': (c) => `${c.saludo} 👋\nTe escribo porque vi que ${c.neg} podría aprovechar un ${c.sol}. Armé un ejemplo para que lo veas en tu celular y sin compromiso.\n¿Te lo envío por aquí?${c.firma}`,
    'Demo enviada': (c) => `${c.saludo}\nTe paso la demo del ${c.sol} para ${c.neg}. Ábrela desde tu celular y dime qué te parece. Con gusto la adaptamos con tu logo, colores y productos o servicios.${c.firma}`,
    'Cotizado': (c) => `${c.saludo}\nSolo quería dar seguimiento a la cotización del ${c.sol} para ${c.neg}${c.monto ? ' (' + c.monto + ')' : ''}. ¿Tuviste oportunidad de revisarla? Si tienes dudas o quieres ajustar algo, con gusto lo vemos. 🙂${c.firma}`,
    'En personalización': (c) => `${c.saludo}\nPara dejar listo el ${c.sol} de ${c.neg} necesito que me envíes por este medio:\n• Tu logo (imagen o PDF)\n• Lista de precios o servicios\n• Fotos de tu negocio o productos\n• Horarios, dirección y redes sociales\nApenas lo tenga, te muestro tu versión. ¡Gracias!${c.firma}`,
    'Entregado': (c) => `${c.saludo}\n¡Ya quedó listo el ${c.sol} de ${c.neg}! ✅ Lo probamos en celular y funciona correctamente. Confírmame por favor que lo recibiste y que todo está en orden${c.monto ? '. El total acordado es ' + c.monto : ''}, y te comparto los datos para el pago.${c.firma}`,
    'Pagado': (c) => `${c.saludo}\n¡Muchas gracias por tu pago y por confiar en nosotros para ${c.neg}! 🙌 Cualquier ajuste o duda con tu ${c.sol}, aquí estoy. Y si conoces a otro negocio al que le sirva, con gusto lo atiendo.${c.firma}`,
    'Sin interés': (c) => `${c.saludo}\nEntiendo, gracias por tu tiempo y por revisar la propuesta para ${c.neg}. Si más adelante te interesa un ${c.sol}, aquí estaré con gusto. ¡Mucho éxito!${c.firma}`,
  };

  CV.messages = {
    build(etapa, p, firma) {
      const fn = T[etapa] || T['Nuevo contacto'];
      return fn(ctx(p, firma));
    },
  };
})(window);
