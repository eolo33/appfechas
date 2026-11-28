// Funciones compartidas entre la página (index.html) y el service worker (sw.js).

function fechaObjetivo(o) {
  const [y, m, d] = o.fecha.split('-').map(Number);
  const [hh, mm] = (o.hora || '00:00').split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

function diasHasta(o, ahora = new Date()) {
  const t = fechaObjetivo(o);
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const dia = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((dia - hoy) / 864e5);
}

function textoCuenta(o, ahora = new Date()) {
  const dias = diasHasta(o, ahora);
  const ms = fechaObjetivo(o) - ahora;
  if (dias < 0) return dias === -1 ? 'Fue ayer' : `Pasó hace ${-dias} días`;
  if (dias > 1) return `Quedan ${dias} días`;
  if (dias === 1) return 'Queda 1 día (es mañana)';
  // Es hoy
  if (!o.hora) return '¡Es hoy!';
  if (ms <= 0) return '¡Ha llegado el momento!';
  const h = Math.floor(ms / 36e5);
  const min = Math.ceil((ms % 36e5) / 6e4);
  return h > 0 ? `Quedan ${h} h ${min} min` : `Quedan ${min} min`;
}

function progreso(o) {
  const total = o.tareas.length;
  const hechas = o.tareas.filter(t => t.hecha).length;
  const pct = total ? Math.floor((hechas / total) * 100) : 0;
  return { total, hechas, pct };
}

function textoNotificacion(o, ahora = new Date()) {
  const p = progreso(o);
  const cuenta = textoCuenta(o, ahora);
  if (!p.total) return cuenta;
  if (p.pct === 100) return `${cuenta} · ¡100% hecho! (${p.hechas}/${p.total})`;
  return `${cuenta} · llevas ${p.pct}% hecho (${p.hechas}/${p.total})`;
}

async function mostrarNotificaciones(registration, objetivos) {
  const activos = objetivos.filter(o => o.notificar && diasHasta(o) >= 0);
  const ids = new Set(activos.map(o => o.id));
  for (const n of await registration.getNotifications()) {
    if (!ids.has(n.tag)) n.close();
  }
  for (const o of activos) {
    await registration.showNotification(o.titulo, {
      body: textoNotificacion(o),
      tag: o.id,
      renotify: false,        // se actualiza sin volver a sonar ni vibrar
      silent: true,
      requireInteraction: true, // no desaparece sola
      icon: 'icono.svg',
      badge: 'icono.svg',
      data: { id: o.id },
    });
  }
}
