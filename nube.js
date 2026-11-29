// ===================================================================
// LA NUBE - el catalogo vive en un solo lugar y llega a todos lados
// ===================================================================
// El catalogo (productos, precios, colores) y las existencias se guardan en
// un archivo dentro del propio GitHub de Arthur:
// mi-tiendita-notas/precios-nube.json
//
// Ese archivo es PUBLICO (la pagina web lee de ahi los precios). Por eso los
// costos y los proveedores nunca van a la vista: viajan cerrados con una
// contrasena que Arthur escribe una sola vez en cada aparato. Sin ella, los
// costos se quedan nada mas en este aparato.
//
// Como funciona, en palabras normales:
//   - Sin internet la app trabaja igual que siempre, con lo del celular.
//   - En cuanto hay internet, la app BAJA lo de la nube y lo junta con lo
//     de aqui. Nunca pisa a ciegas: de cada producto se queda el cambio MAS
//     RECIENTE, comparando la hora en que se modifico.
//   - Lo que cambiaste aqui SUBE a la nube, para que se vea en la compu y
//     para que se pueda revisar y corregir desde la computadora.
//
// Para SUBIR hace falta una llave de GitHub, que se pega una sola vez en
// Ajustes. Esa llave se queda guardada NADA MAS en este aparato: nunca va
// dentro del programa publicado, porque entonces cualquiera podria borrar
// los datos (y GitHub la cancelaria al detectarla).
// Para BAJAR no hace falta ninguna llave.

const NUBE = {
  duenio: "ARTHUR-ARIAS-MARTINEZ",
  repo: "mi-tiendita-notas",
  archivo: "precios-nube.json",
  llaveToken: "mte_token_nube",
  llaveEstado: "mte_nube_estado",
  llaveClave: "mte_clave_costos",
  // Vueltas para convertir la contrasena en llave: entre mas, mas tarda quien
  // quiera adivinarla.
  vueltas: 600000,
  // Firma de las subidas, para que no quede un correo personal a la vista.
  firma: { name: "Mi Tiendita Expres",
           email: "ARTHUR-ARIAS-MARTINEZ@users.noreply.github.com" },
};

function nubeToken() {
  try { return (localStorage.getItem(NUBE.llaveToken) || "").trim(); } catch (e) { return ""; }
}
function nubeGuardarToken(t) {
  try { localStorage.setItem(NUBE.llaveToken, String(t || "").trim()); } catch (e) {}
}
function nubeEstado() {
  try { return JSON.parse(localStorage.getItem(NUBE.llaveEstado)) || {}; } catch (e) { return {}; }
}
function nubeGuardarEstado(e) {
  try { localStorage.setItem(NUBE.llaveEstado, JSON.stringify(e)); } catch (er) {}
}

function nubeClave() {
  try { return localStorage.getItem(NUBE.llaveClave) || ""; } catch (e) { return ""; }
}
function nubeGuardarClave(c) {
  try { localStorage.setItem(NUBE.llaveClave, String(c || "")); } catch (e) {}
}

// ---------- Costos bajo llave (AES-GCM) ----------
function aTexto64(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s);
}
function deTexto64(texto) {
  return Uint8Array.from(atob(texto), function (c) { return c.charCodeAt(0); });
}
async function nubeLlaveSecreta(clave, sal, vueltas) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave),
                                             "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: vueltas },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function nubeCerrar(datos, clave) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const llave = await nubeLlaveSecreta(clave, sal, NUBE.vueltas);
  const cerrado = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, llave,
    new TextEncoder().encode(JSON.stringify(datos)));
  return { v: 1, vueltas: NUBE.vueltas, sal: aTexto64(sal), iv: aTexto64(iv),
           datos: aTexto64(cerrado) };
}
// Devuelve lo guardado, o null si la contrasena no es la correcta.
async function nubeAbrir(caja, clave) {
  try {
    const llave = await nubeLlaveSecreta(clave, deTexto64(caja.sal), caja.vueltas);
    const abierto = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: deTexto64(caja.iv) }, llave, deTexto64(caja.datos));
    return JSON.parse(new TextDecoder().decode(abierto));
  } catch (e) { return null; }
}

// Reconoce el mismo producto aunque le hayan cambiado el nombre.
function nubeLlave(nombre) {
  const n = String(nombre || "");
  const p = n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const claves = ["hdmi", "tiraled", "earpods", "soporteuniversal", "gtide", "l22",
                  "bicicleta", "reloj", "plug35", "robusto"];
  for (const k of claves) if (p.indexOf(k) !== -1) return k;
  const m = n.toUpperCase().match(/\b[A-Z]{2,}-?\d{2,}\b/g);
  const c = m ? m[m.length - 1] : null;
  const equivalentes = { "CA252": "CAB252", "ST-216": "EZ-165" };
  return c ? (equivalentes[c] || c) : p;
}

const NUBE_API = "https://api.github.com/repos/" + NUBE.duenio + "/" + NUBE.repo +
                 "/contents/" + NUBE.archivo;

async function nubeBajar() {
  const cab = { "Accept": "application/vnd.github+json" };
  const t = nubeToken();
  if (t) cab["Authorization"] = "Bearer " + t;
  const r = await fetch(NUBE_API + "?t=" + Date.now(), { headers: cab, cache: "no-store" });
  if (!r.ok) throw new Error("no se pudo leer la nube (" + r.status + ")");
  const j = await r.json();
  const texto = decodeURIComponent(escape(atob(String(j.content).replace(/\n/g, ""))));
  return { datos: JSON.parse(texto), sha: j.sha };
}

async function nubeSubir(datos, sha) {
  const t = nubeToken();
  if (!t) throw new Error("falta la llave para subir");
  const contenido = btoa(unescape(encodeURIComponent(JSON.stringify(datos, null, 1))));
  const r = await fetch(NUBE_API, {
    method: "PUT",
    headers: { "Authorization": "Bearer " + t, "Accept": "application/vnd.github+json",
               "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Cambios desde la app", content: contenido, sha: sha,
                           author: NUBE.firma, committer: NUBE.firma }),
  });
  if (!r.ok) {
    if (r.status === 401 || r.status === 403) throw new Error("la llave no sirve o caduco");
    if (r.status === 409) throw new Error("alguien mas subio cambios, se reintenta");
    throw new Error("no se pudo subir (" + r.status + ")");
  }
  return true;
}

// Junta lo de la nube con lo de aqui. De cada producto se queda el cambio
// mas reciente. NUNCA se borra nada. "privados" son los costos y proveedores
// ya abiertos con la contrasena, o null si este aparato no puede verlos.
function nubeFusionar(deLaNube, privados) {
  let cambioLocal = false, cambioNube = false;
  const productosNube = Array.isArray(deLaNube.productos) ? deLaNube.productos : [];
  const porLlave = new Map();
  for (const p of productosNube) porLlave.set(nubeLlave(p.nombre), p);
  const hay = function (v) { return v !== null && v !== undefined && v !== ""; };

  for (const local of State.catalogo) {
    const k = nubeLlave(local.nombre);
    const remoto = porLlave.get(k);
    const secreto = (privados && privados[k]) || {};
    if (remoto) {
      const tLocal = Number(local.mod) || 0, tRemoto = Number(remoto.mod) || 0;
      if (tRemoto > tLocal) {
        local.nombre = remoto.nombre;
        local.precio = remoto.precio;
        local.precioUsuario = remoto.precioUsuario;
        if (hay(secreto.costo)) local.costo = secreto.costo;
        if (hay(secreto.proveedor)) local.proveedor = secreto.proveedor;
        if (Array.isArray(remoto.colores)) local.colores = remoto.colores.slice();
        local.mod = tRemoto;
        cambioLocal = true;
      } else if (tLocal > tRemoto) cambioNube = true;
      porLlave.delete(k);
    } else cambioNube = true;
    if (!privados) continue;
    // Lo que falte de un lado se completa con el otro.
    if (!hay(local.costo) && hay(secreto.costo)) { local.costo = secreto.costo; cambioLocal = true; }
    if (!hay(local.proveedor) && hay(secreto.proveedor)) { local.proveedor = secreto.proveedor; cambioLocal = true; }
    if ((hay(local.costo) && !hay(secreto.costo)) ||
        (hay(local.proveedor) && !hay(secreto.proveedor))) cambioNube = true;
  }
  porLlave.forEach(function (remoto, k) {
    const secreto = (privados && privados[k]) || {};
    State.catalogo.push({
      id: uid(), nombre: remoto.nombre, precio: remoto.precio,
      costo: hay(secreto.costo) ? secreto.costo : null,
      precioUsuario: remoto.precioUsuario, proveedor: secreto.proveedor || "",
      colores: Array.isArray(remoto.colores) ? remoto.colores.slice() : [],
      mod: Number(remoto.mod) || 0,
    });
    cambioLocal = true;
  });

  const exNube = deLaNube.existencias || {};
  const est = nubeEstado();
  const modLocal = est.stockMod || {};
  for (const clave of Object.keys(exNube)) {
    const info = exNube[clave];
    const corte = clave.lastIndexOf("|");
    const kProd = corte === -1 ? clave : clave.slice(0, corte);
    const color = corte === -1 ? "" : clave.slice(corte + 1);
    const p = State.catalogo.find(function (x) { return nubeLlave(x.nombre) === kProd; });
    if (!p) continue;
    const claveLocal = color ? p.id + "|" + color : p.id;
    const tRemoto = Number(info.mod) || 0, tLocal = Number(modLocal[claveLocal]) || 0;
    if (tRemoto > tLocal) {
      State.stock[claveLocal] = Number(info.piezas) || 0;
      modLocal[claveLocal] = tRemoto;
      cambioLocal = true;
    } else if (tLocal > tRemoto) cambioNube = true;
  }
  est.stockMod = modLocal;
  nubeGuardarEstado(est);
  return { cambioLocal: cambioLocal, cambioNube: cambioNube };
}

// Lo reservado que se va a guardar bajo llave: lo que ya estaba en la nube,
// actualizado con lo de este aparato.
function nubeReunirPrivados(anteriores) {
  const todo = Object.assign({}, anteriores || {});
  for (const p of State.catalogo) {
    const k = nubeLlave(p.nombre);
    const uno = Object.assign({}, todo[k] || {});
    if (p.costo !== null && p.costo !== undefined && p.costo !== "") uno.costo = p.costo;
    if (p.proveedor) uno.proveedor = p.proveedor;
    if (Object.keys(uno).length) todo[k] = uno;
  }
  return todo;
}

// Arma lo que se va a subir, con la hora de cada cambio. "caja" es lo reservado,
// ya cerrado: costos y proveedores jamas van sueltos.
function nubeArmarPaquete(caja) {
  const modLocal = nubeEstado().stockMod || {};
  const productos = State.catalogo.map(function (p) {
    const o = { nombre: p.nombre, precio: p.precio,
                precioUsuario: p.precioUsuario, mod: Number(p.mod) || 0 };
    if (Array.isArray(p.colores) && p.colores.length) o.colores = p.colores;
    return o;
  });
  const existencias = {};
  for (const clave of Object.keys(State.stock || {})) {
    const corte = clave.lastIndexOf("|");
    const id = corte === -1 ? clave : clave.slice(0, corte);
    const color = corte === -1 ? "" : clave.slice(corte + 1);
    const p = State.catalogo.find(function (x) { return x.id === id; });
    if (!p) continue;
    const k = nubeLlave(p.nombre) + (color ? "|" + color : "");
    existencias[k] = { piezas: Number(State.stock[clave]) || 0,
                       mod: Number(modLocal[clave]) || 0 };
  }
  const paquete = { version: 2, actualizado: new Date().toISOString(),
                    productos: productos, existencias: existencias };
  if (caja) paquete.privado = caja;
  return paquete;
}

// Se llama cada vez que cambias algo, para saber que es lo mas nuevo.
function nubeMarcarProducto(p) { if (p) p.mod = Date.now(); }
function nubeMarcarStock(clave) {
  const est = nubeEstado();
  est.stockMod = est.stockMod || {};
  est.stockMod[clave] = Date.now();
  est.pendiente = true;
  nubeGuardarEstado(est);
}

let nubeTrabajando = false;
async function nubeSincronizar(silencioso) {
  if (nubeTrabajando) return;
  if (!navigator.onLine) { nubePintarEstado(); return; }
  nubeTrabajando = true;
  nubePintarEstado("sincronizando");
  try {
    const bajado = await nubeBajar();
    const clave = nubeClave();
    const caja = bajado.datos.privado || null;
    const reemplazar = !!nubeEstado().reemplazarPrivado;
    let privados = null, claveMala = false;
    if (clave) {
      if (!caja || reemplazar) privados = {};
      else {
        privados = await nubeAbrir(caja, clave);
        claveMala = privados === null;
      }
    }
    const r = nubeFusionar(bajado.datos, privados);
    if (reemplazar) r.cambioNube = true;
    if (r.cambioLocal) {
      persistCatalogo();
      persistStock();
      if (typeof renderNota === "function") renderNota();
      if (typeof renderVitrina === "function") renderVitrina();
      const aj = document.getElementById("screen-ajustes");
      if (aj && aj.classList.contains("active") && typeof renderAjustes === "function") renderAjustes();
    }
    let subido = false;
    if (r.cambioNube && nubeToken()) {
      // Sin contrasena (o con una equivocada) lo reservado se deja como estaba.
      let nuevaCaja = caja;
      if (privados) {
        const reunidos = nubeReunirPrivados(privados);
        if (Object.keys(reunidos).length) nuevaCaja = await nubeCerrar(reunidos, clave);
      }
      await nubeSubir(nubeArmarPaquete(nuevaCaja), bajado.sha);
      subido = true;
    }
    const est = nubeEstado();
    est.ultima = Date.now();
    est.pendiente = r.cambioNube && !subido;
    if (subido) delete est.reemplazarPrivado;
    est.error = claveMala ? "la contraseña de costos no abre lo guardado en la nube" : "";
    nubeGuardarEstado(est);
    if (!silencioso && typeof toast === "function") {
      const partes = [];
      if (r.cambioLocal) partes.push("bajaron cambios");
      if (subido) partes.push("subieron cambios");
      toast(partes.length ? "Nube al dia: " + partes.join(" y ") : "Ya estaba todo al dia.");
    }
  } catch (e) {
    const est = nubeEstado();
    est.error = e.message;
    nubeGuardarEstado(est);
    if (!silencioso && typeof toast === "function") toast("Nube: " + e.message);
  }
  nubeTrabajando = false;
  nubePintarEstado();
}

function nubePintarEstado(trabajando) {
  const caja = document.getElementById("estado-nube");
  if (!caja) return;
  caja.classList.remove("listo", "falta");
  if (trabajando === "sincronizando") { caja.textContent = "Sincronizando..."; return; }
  const est = nubeEstado();
  const partes = [];
  if (!navigator.onLine) {
    partes.push("Sin internet. La app funciona igual; en cuanto haya senal se sincroniza sola.");
    caja.classList.add("falta");
  } else if (est.error) {
    partes.push("No se pudo sincronizar: " + est.error);
    caja.classList.add("falta");
  } else if (est.ultima) {
    const min = Math.round((Date.now() - est.ultima) / 60000);
    partes.push("Al dia" + (min < 1 ? " (hace unos segundos)" : " (hace " + min + " min)") + ".");
    caja.classList.add("listo");
  } else {
    partes.push("Todavia no se ha sincronizado.");
  }
  if (!nubeToken()) partes.push("Falta la llave: puede BAJAR cambios, pero no subirlos.");
  else if (est.pendiente) partes.push("Hay cambios de aqui esperando a subir.");
  if (!nubeClave()) partes.push("Falta la contraseña de costos: tus costos se quedan solo en este aparato.");
  caja.textContent = partes.join(" ");
}

// Se sincroniza sola: al abrir, al recuperar internet y cada 10 minutos.
function nubeArrancar() {
  nubePintarEstado();
  if (navigator.onLine) setTimeout(function () { nubeSincronizar(true); }, 2500);
  window.addEventListener("online", function () {
    nubePintarEstado();
    setTimeout(function () { nubeSincronizar(true); }, 1500);
  });
  window.addEventListener("offline", function () { nubePintarEstado(); });
  setInterval(function () { if (navigator.onLine) nubeSincronizar(true); }, 600000);
}

// Se escribe una sola vez en cada aparato (las dos apps la comparten).
async function nubePedirClaveCostos() {
  const t = prompt(
    "Contraseña para proteger tus costos.\n\nUsa por lo menos 10 letras o números " +
    "(una frase corta es lo mejor) y apúntala. Se guarda solo en este aparato.", nubeClave());
  if (t === null) return;
  const clave = t.trim();
  if (!clave) {
    nubeGuardarClave("");
    nubePintarEstado();
    return;
  }
  if (clave.length < 10) { alert("Es muy corta: usa por lo menos 10 letras o números."); return; }
  let caja = null;
  try { caja = (await nubeBajar()).datos.privado || null; } catch (e) {}
  let reemplazar = false;
  if (caja && !(await nubeAbrir(caja, clave))) {
    if (!confirm("Esa contraseña NO abre los costos que ya están en la nube.\n\n" +
                 "¿La usas como nueva y subes los costos de ESTE aparato?")) return;
    reemplazar = true;
  } else if (!caja) {
    const otra = prompt("Escríbela otra vez para confirmar.");
    if (otra === null) return;
    if (otra.trim() !== clave) { alert("No son iguales. No se guardó."); return; }
  }
  const est = nubeEstado();
  est.reemplazarPrivado = reemplazar;
  nubeGuardarEstado(est);
  nubeGuardarClave(clave);
  nubePintarEstado();
  nubeSincronizar(false);
}
