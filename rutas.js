// ===================================================================
// Ubicaciones y rutas
// ===================================================================
// Cada nota y cada visita sin venta guardan dónde estabas. Con eso se arma
// sola la ruta de cada día ("Semana 1 · Martes") y se manda a RutaMex.
// Todo vive en este celular: nada de esto va a la nube de precios.

const RUTAMEX_URL = "https://rutamex-1c559.web.app/";
const NOMBRES_DIA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const NOMBRE_VISITA = { nocompro: "No compró", prospecto: "Prospecto" };

// ---------- GPS ----------

const PRECISION_BUENA = 30;    // metros: con esto ya no se espera más
const PRECISION_MAXIMA = 150;  // peor que esto no sirve para volver a la tienda
const OPCIONES_GPS = { enableHighAccuracy: true, maximumAge: 5000, timeout: 25000 };

let permisoAvisado = false;

// Lee dónde estás en este momento. Nunca truena: da {lat,lng,precision,hora} o
// null. Con una lectura fina contesta al instante; a los 8 segundos se conforma
// con una que sirva y a los 25 se rinde.
function buscarUbicacion() {
  return new Promise((resolver) => {
    if (!navigator.geolocation) { resolver(null); return; }
    let mejor = null, listo = false;
    const sirve = () => mejor && mejor.precision <= PRECISION_MAXIMA;
    const terminar = () => {
      if (listo) return;
      listo = true;
      navigator.geolocation.clearWatch(vigia);
      resolver(sirve() ? mejor : null);
    };
    const vigia = navigator.geolocation.watchPosition(
      (p) => {
        const u = {
          lat: Number(p.coords.latitude.toFixed(6)),
          lng: Number(p.coords.longitude.toFixed(6)),
          precision: Math.round(p.coords.accuracy),
          hora: new Date().toISOString(),
        };
        if (!mejor || u.precision <= mejor.precision) mejor = u;
        if (mejor.precision <= PRECISION_BUENA) terminar();
      },
      (err) => {
        if (err.code !== 1) return; // sin señal todavía: se sigue esperando
        if (!permisoAvisado) toast("Activa el permiso de ubicación para guardar dónde estás.");
        permisoAvisado = true;
        terminar();
      },
      OPCIONES_GPS);
    setTimeout(() => { if (sirve()) terminar(); }, 8000);
    setTimeout(terminar, 25000);
  });
}

// El GPS se va "calentando" desde que empieza la venta, para que al guardar
// conteste rápido. Lo que lee mientras tanto no se usa: al guardar se vuelve a
// leer, para que nunca se pegue el lugar de la tienda anterior.
let gpsCaliente = null;

function prepararUbicacion() {
  if (gpsCaliente !== null || !navigator.geolocation) return;
  gpsCaliente = navigator.geolocation.watchPosition(() => {}, () => {}, OPCIONES_GPS);
  setTimeout(soltarUbicacion, 120000);
}
function soltarUbicacion() {
  if (gpsCaliente === null) return;
  navigator.geolocation.clearWatch(gpsCaliente);
  gpsCaliente = null;
}

function metrosEntre(a, b) {
  const rad = (g) => g * Math.PI / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

// La tiendita se queda con su ubicación; solo se afina si la nueva lectura es
// mejor y es el mismo lugar. Para cambiarla de lugar está su botón 📍.
function ubicarCliente(clienteId, u, forzar) {
  const c = State.clientes.find(x => x.id === clienteId);
  if (!c) return;
  const antes = c.ubicacion;
  if (forzar || !antes || (u.precision < antes.precision && metrosEntre(antes, u) < 100)) {
    c.ubicacion = u;
    persistClientes();
  }
}

function persistVisitas() {
  guardarSeguro(STORE_KEYS.visitas, State.visitas);
  respaldoAutomatico(STORE_KEYS.visitas, State.visitas);
}

// ---------- Notas ----------

let notaEsperandoUbicacion = null; // la que se muestra en el cierre de venta

function pintarUbicacion(estado, ticket) {
  document.querySelectorAll("[data-ubic]").forEach(el => {
    if (!estado) el.innerHTML = "";
    else if (estado === "buscando") el.textContent = "📍 Buscando tu ubicación…";
    else if (estado === "ok") el.textContent = "📍 Ubicación guardada (±" + ticket.ubicacion.precision + " m)";
    else el.innerHTML = `⚠️ Nota sin ubicación <button class="btn btn-secondary btn-sm" onclick="ponerUbicacion('nota','${ticket.id}')">📍 Ponerla ahora</button>`;
  });
}

// No se espera a nadie: la nota ya está guardada y la impresión sigue sola.
function ubicarNota(ticket) {
  notaEsperandoUbicacion = ticket.id;
  pintarUbicacion("buscando");
  buscarUbicacion().then(u => {
    soltarUbicacion();
    const t = State.tickets.find(x => x.id === ticket.id);
    if (!t) return;
    if (u && t.ubicacion === null) {
      t.ubicacion = u;
      persistTickets();
      ubicarCliente(t.clienteId, u);
    }
    if (notaEsperandoUbicacion === t.id) pintarUbicacion(t.ubicacion ? "ok" : "no", t);
    repintarHistorialSiSeVe();
  });
}

function repintarHistorialSiSeVe() {
  if (document.getElementById("screen-historial").classList.contains("active")) renderHistorial();
}

// ---------- Visitas sin venta ----------

function marcarVisita(tipo) {
  const sel = State.clientes.find(c => c.id === State.clienteSeleccionado);
  const nombre = sel ? sel.nombre : State.clienteNombreLibre.trim();
  const pregunta = "¿Guardar visita sin venta?\n\n" + NOMBRE_VISITA[tipo] + (nombre ? " · " + nombre : "");
  if (!confirm(pregunta)) return;
  const visita = {
    id: uid(), fecha: new Date().toISOString(), tipo,
    clienteId: sel ? sel.id : null, cliente: nombre, ubicacion: null,
  };
  State.visitas.unshift(visita);
  persistVisitas();
  const ubicacion = buscarUbicacion();
  limpiarNota();
  toast("Visita guardada. Buscando ubicación…");
  preguntarSemanaSiFalta(visita.fecha);
  ubicacion.then(u => {
    const v = State.visitas.find(x => x.id === visita.id);
    if (!v) return;
    if (u && v.ubicacion === null) {
      v.ubicacion = u;
      persistVisitas();
      ubicarCliente(v.clienteId, u);
    }
    toast(u ? "📍 Visita guardada con su ubicación." : "Visita sin ubicación. Pónsela en Historial.");
    repintarHistorialSiSeVe();
  });
}

function borrarVisita(id) {
  if (!confirm("¿Borrar esta visita?")) return;
  State.visitas = State.visitas.filter(v => v.id !== id);
  persistVisitas();
  renderHistorial();
}

// ---------- Corregir una ubicación ----------
// ubicacion de una nota o visita: null = el GPS no contestó, false = la quitaste
// a propósito, sin la llave = es de antes de que existieran las ubicaciones.

function buscarCosa(tipo, id) {
  const lista = tipo === "nota" ? State.tickets : tipo === "visita" ? State.visitas : State.clientes;
  return lista.find(x => x.id === id);
}
function guardarCosa(tipo) {
  if (tipo === "nota") persistTickets();
  else if (tipo === "visita") persistVisitas();
  else persistClientes();
}
const mismoPunto = (a, b) => !!a && !!b && a.lat === b.lat && a.lng === b.lng;

function refrescarUbicacion(tipo, cosa) {
  if (tipo === "nota" && notaEsperandoUbicacion === cosa.id) pintarUbicacion(cosa.ubicacion ? "ok" : null, cosa);
  if (tipo === "nota" && !document.getElementById("modal-ticket").classList.contains("hidden")) verTicket(cosa.id);
  if (document.getElementById("screen-clientes").classList.contains("active")) renderClientes();
  repintarHistorialSiSeVe();
}

// Lo que se ve en el detalle de una nota
function lineaUbicacion(tipo, cosa) {
  if (cosa.ubicacion === undefined) return "";
  const texto = cosa.ubicacion ? "📍 Con ubicación" : cosa.ubicacion === null ? "⚠️ Sin ubicación" : "Sin ubicación (la quitaste)";
  return `<div class="ubic-estado"><span>${texto}</span><button class="btn btn-secondary btn-sm" onclick="abrirUbicacion('${tipo}','${cosa.id}')">📍 Ubicación</button></div>`;
}

function abrirUbicacion(tipo, id) {
  const cosa = buscarCosa(tipo, id);
  if (!cosa) return;
  const u = cosa.ubicacion;
  document.getElementById("mu-cuerpo").innerHTML = `
    <div class="form-hint">${u ? "Guardada el " + new Date(u.hora).toLocaleString("es-MX") + " (±" + u.precision + " m)" : "No tiene ubicación."}</div>
    <div class="form-hint">Si la tomó lejos de la tienda, quítala o cámbiala estando en la tienda. ${tipo === "cliente" ? "" : "La " + (tipo === "nota" ? "nota" : "visita") + " no se borra."}</div>
    <div class="modal-actions">
      <button class="btn btn-accent" onclick="ponerUbicacion('${tipo}','${id}')">📍 ${u ? "Cambiar a donde estoy" : "Poner donde estoy"}</button>
      ${u ? `<button class="btn btn-danger" onclick="quitarUbicacion('${tipo}','${id}')">🗑️ Quitar ubicación</button>` : ""}
    </div>`;
  document.getElementById("modal-ubicacion").classList.remove("hidden");
}
function cerrarModalUbicacion() { document.getElementById("modal-ubicacion").classList.add("hidden"); }

// Para lo que quedó sin ubicación o se tomó en otro lugar.
async function ponerUbicacion(tipo, id) {
  const cosa = buscarCosa(tipo, id);
  if (!cosa) return;
  if (!confirm("¿Estás en la tienda?\n\nSe guarda el lugar donde estás ahora.")) return;
  cerrarModalUbicacion();
  toast("Buscando tu ubicación…");
  const u = await buscarUbicacion();
  if (!u) { toast("No se pudo. Sal a la calle e inténtalo otra vez."); return; }
  if (tipo === "cliente") {
    ubicarCliente(id, u, true);
  } else {
    const anterior = cosa.ubicacion;
    cosa.ubicacion = u;
    guardarCosa(tipo);
    // Si la tiendita se había quedado con ese lugar equivocado, se corrige también
    const c = State.clientes.find(x => x.id === cosa.clienteId);
    ubicarCliente(cosa.clienteId, u, !!c && (!c.ubicacion || mismoPunto(c.ubicacion, anterior)));
    preguntarSemanaSiFalta(cosa.fecha);
  }
  refrescarUbicacion(tipo, cosa);
  toast("📍 Ubicación guardada.");
}

function quitarUbicacion(tipo, id) {
  const cosa = buscarCosa(tipo, id);
  if (!cosa || !cosa.ubicacion) return;
  const que = tipo === "cliente" ? "de esta tiendita" : tipo === "nota" ? "de esta nota" : "de esta visita";
  if (!confirm("¿Quitar la ubicación " + que + "?\n\nDeja de salir en tus rutas. No se borra nada más.")) return;
  const anterior = cosa.ubicacion;
  if (tipo === "cliente") delete cosa.ubicacion;
  else {
    cosa.ubicacion = false;
    const c = State.clientes.find(x => x.id === cosa.clienteId);
    if (c && mismoPunto(c.ubicacion, anterior)) { delete c.ubicacion; persistClientes(); }
  }
  guardarCosa(tipo);
  cerrarModalUbicacion();
  refrescarUbicacion(tipo, cosa);
  toast("Ubicación quitada.");
}

// ---------- Semana 1 o Semana 2 ----------
// Se pregunta una vez por semana del calendario. El ciclo son cinco semanas:
// la 1, la 2 y tres de descanso.

function claveSemana(fechaISO) {
  return dayKeyFromDate(lunesDeSemana(new Date(fechaISO)));
}

function semanaSugerida(clave) {
  const conocidas = Object.keys(State.semanas).filter(k => k !== clave && State.semanas[k] !== "x").sort();
  const ultima = conocidas[conocidas.length - 1];
  if (!ultima) return null;
  const semanas = Math.round((new Date(clave + "T12:00") - new Date(ultima + "T12:00")) / (7 * 86400000));
  const lugar = (((State.semanas[ultima] === "2" ? 1 : 0) + semanas) % 5 + 5) % 5;
  return lugar === 0 ? "1" : lugar === 1 ? "2" : null;
}

function preguntarSemana(clave) {
  const modal = document.getElementById("modal-semana");
  const actual = State.semanas[clave] || semanaSugerida(clave);
  document.getElementById("ms-texto").textContent =
    formatSemanaLabel(new Date(clave + "T12:00")) + ". Con esto se nombran tus rutas.";
  modal.querySelectorAll("[data-semana]").forEach(b => {
    b.classList.toggle("btn-accent", b.dataset.semana === actual);
    b.classList.toggle("btn-secondary", b.dataset.semana !== actual);
    b.onclick = () => {
      State.semanas[clave] = b.dataset.semana;
      guardarSeguro(STORE_KEYS.semanas, State.semanas);
      cerrarModalSemana();
      repintarHistorialSiSeVe();
    };
  });
  modal.classList.remove("hidden");
}
function preguntarSemanaSiFalta(fechaISO) {
  const clave = claveSemana(fechaISO);
  if (!State.semanas[clave]) preguntarSemana(clave);
}
function cerrarModalSemana() { document.getElementById("modal-semana").classList.add("hidden"); }

// ---------- Las rutas ----------

function nombreDeRuta(fechaISO) {
  const semana = State.semanas[claveSemana(fechaISO)];
  if (!semana) return null;
  return (semana === "x" ? "Extra" : "Semana " + semana) + " · " + NOMBRES_DIA[new Date(fechaISO).getDay()];
}

function capturasConUbicacion() {
  const notas = State.tickets.filter(t => t.ubicacion).map(t =>
    ({ id: t.id, fecha: t.fecha, clienteId: t.clienteId, nombre: t.cliente || "", ubicacion: t.ubicacion, tipo: "venta" }));
  const visitas = State.visitas.filter(v => v.ubicacion).map(v =>
    ({ id: v.id, fecha: v.fecha, clienteId: v.clienteId, nombre: v.cliente || "", ubicacion: v.ubicacion, tipo: v.tipo }));
  return notas.concat(visitas).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

// A 10 metros o menos es la misma tienda (por ejemplo, una nota repetida por error).
function mismaTienda(a, b) {
  const m = metrosEntre(a.ubicacion, b.ubicacion);
  if (m <= 10) return true;
  if (a.clienteId && b.clienteId) return a.clienteId === b.clienteId;
  const na = normalizarTexto(a.nombre).trim(), nb = normalizarTexto(b.nombre).trim();
  if (na && nb) return na === nb && m < 150;
  return m < 25;
}

// [{ nombre, paradas }] — las paradas van en el orden en que las capturaste y
// la misma tienda no se repite.
function armarRutas() {
  const rutas = new Map();
  for (const captura of capturasConUbicacion()) {
    const nombre = nombreDeRuta(captura.fecha);
    if (!nombre) continue;
    if (!rutas.has(nombre)) rutas.set(nombre, { nombre, paradas: [] });
    const paradas = rutas.get(nombre).paradas;
    const ya = paradas.find(p => mismaTienda(p, captura));
    if (ya) {
      if (!ya.nombre) ya.nombre = captura.nombre;
      if (!ya.clienteId) ya.clienteId = captura.clienteId;
      ya.tipo = captura.tipo;
    } else paradas.push({ ...captura });
  }
  const orden = (n) => (n.startsWith("Extra") ? "9" : n.charAt(7)) + NOMBRES_DIA.indexOf(n.split(" · ")[1]);
  return [...rutas.values()].sort((a, b) => orden(a.nombre).localeCompare(orden(b.nombre)));
}

// El mismo formato que el respaldo de RutaMex.
function rutaParaRutaMex(ruta) {
  return {
    id: "nv-ruta-" + soloAlfanumerico(normalizarTexto(ruta.nombre)),
    name: ruta.nombre,
    stops: ruta.paradas.map((p, i) => {
      const c = State.clientes.find(x => x.id === p.clienteId);
      const parada = {
        id: "nv-" + p.id,
        type: "visit",
        name: p.nombre || (p.tipo === "prospecto" ? "Prospecto " : "Tienda ") + (i + 1),
        address: (c && c.direccion) || "",
        coords: { lat: p.ubicacion.lat, lng: p.ubicacion.lng },
        notes: NOMBRE_VISITA[p.tipo] || "Cliente",
        completed: false,
      };
      if (!parada.address) parada.needsAddress = true; // RutaMex pone la calle al tener internet
      return parada;
    }),
  };
}

// La ruta viaja en el enlace después del #: esa parte no sale del celular hacia
// ningún servidor. RutaMex la abre aunque no haya internet.
function mandarARutaMex(nombre) {
  const ruta = armarRutas().find(r => r.nombre === nombre);
  if (!ruta) return;
  const bytes = new TextEncoder().encode(JSON.stringify([rutaParaRutaMex(ruta)]));
  let letras = "";
  bytes.forEach(b => { letras += String.fromCharCode(b); });
  const codigo = btoa(letras).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  window.open(RUTAMEX_URL + "#nv=" + codigo, "_blank");
}

function descargarRutas() {
  const rutas = armarRutas().map(rutaParaRutaMex);
  if (!rutas.length) { toast("Todavía no hay rutas con ubicación."); return; }
  const url = URL.createObjectURL(new Blob([JSON.stringify(rutas, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "Rutas-de-notas-" + dayKeyFromDate(new Date()) + ".json";
  a.click();
  URL.revokeObjectURL(url);
  toast(rutas.length + " ruta(s) descargadas.");
}

// La tarjeta "Mis rutas" que va arriba del Historial.
function renderRutas() {
  const caja = document.getElementById("rutas-card");
  const rutas = armarRutas();
  const sinSemana = [...new Set(capturasConUbicacion().map(c => claveSemana(c.fecha)))]
    .filter(k => !State.semanas[k]);
  const deHoy = nombreDeRuta(new Date().toISOString());
  rutas.sort((a, b) => (b.nombre === deHoy) - (a.nombre === deHoy));

  let html = `<h3>🗺️ Mis rutas</h3>`;
  html += sinSemana.map(k => `
    <button class="btn btn-accent btn-block ruta-semana" onclick="preguntarSemana('${k}')">
      ¿Qué semana fue la del ${new Date(k + "T12:00").toLocaleDateString("es-MX", { day: "numeric", month: "short" })}?
    </button>`).join("");
  if (!rutas.length && !sinSemana.length) {
    html += `<div class="form-hint">Aquí salen solas cuando guardes notas o visitas con ubicación.</div>`;
  }
  html += rutas.map(r => `
    <div class="ruta-fila">
      <div>
        <div class="ruta-nombre">${escapeHtml(r.nombre)}${r.nombre === deHoy ? " · hoy" : ""}</div>
        <div class="ruta-sub">${r.paradas.length} tienda(s)</div>
      </div>
      <button class="btn btn-accent btn-sm" onclick="mandarARutaMex('${r.nombre}')">Mandar a RutaMex</button>
    </div>`).join("");
  if (rutas.length) {
    html += `<button class="btn btn-secondary btn-block" onclick="descargarRutas()">⬇️ Descargar todas las rutas</button>`;
  }
  caja.innerHTML = html;
}
