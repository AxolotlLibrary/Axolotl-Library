import {
  supabase,
  obtenerLibros,
  guardarLibro,
  eliminarLibroPorSerial,
  obtenerCombos,
  guardarCombo,
  loginConCorreoPassword,
  registrarConCorreoPassword,
  enviarRecuperacionContrasena,
  actualizarContrasenaActual,
  buscarApodoPorCorreo,
  loginConProveedor,
  cerrarSesionSupabase
} from "./supabase-client.js";

const NUMERO_WHATSAPP = "+5492214760778";
const ADMINS_PERMITIDOS = ["foxylibrary1@gmail.com"];

const PREMIO_BIENVENIDA = 500;
const PREMIO_COMENTARIO = 100;
const PREMIO_ENCUESTA = 150;
const PREMIO_APORTE_LIBRO = 250;
const PREMIO_COMPRA_LIBRO = 700;
const COSTO_CARAMELOS_LIBRO = 2000;
const COSTO_CARAMELOS_COMBO = 4000;

const POR_PAGINA = 24;
const PORTADA_POR_DEFECTO = "portadas/sin-portada.webp";

const K_CARRITO = "axolotl_v6_carrito";
const K_USUARIOS = "axolotl_v6_usuarios";
const K_NOTIFS = "axolotl_v6_notifs";
const K_MOVIMIENTOS = "axolotl_v6_movimientos";
const K_COMPRAS_MANUALES = "axolotl_v6_compras_manuales";
const K_BUSQUEDAS = "axolotl_v6_busquedas";
const K_PRECIOS_CARAMELOS = "axolotl_v6_precios_caramelos";
const K_DESEADOS = "axolotl_v6_deseados";

const REGLAS_MEL = {
  nombre: "Mel",
  canal: "Solo en la página web (sin respuestas automáticas en WhatsApp)",
  tienda: "Axolotl Library",
  formatos: "PDF",
  moneda: "Pesos argentinos (ARS)",
  pagos: "Cualquier billetera virtual",
  entrega: "Se entregan lo más rápido posible todos los pedidos",
  disponibilidad: "No mencionar stock ni disponibilidad; siempre hay stock en libros digitales",
  reembolsos: "Sin reembolsos automáticos sin revisión ni pruebas; se tramitan con el encargado",
  comercial: "No indicar precios ni caramelos; no crear combos ni ofrecer descuentos",
  garantiaReenvio: "Garantía de reenvío gratuito antes de las 3 semanas; después de las 3 semanas no hay garantía",
  tono: "Español neutral, formal pero con mucho afecto, calidez, paciencia y serenidad"
};

let librosBase = [];
let combosBase = [];
let novedades = [];
let librosFiltrados = [];
let seccionCatalogoActual = "libros";
let limiteVisible = POR_PAGINA;
let usuarioSupabase = null;
let onboardingBloqueado = false;
let categoriasLibroSeleccionadas = [];

let carrito = leerJson(K_CARRITO, []);
let usuarios = leerJson(K_USUARIOS, []);
let notificaciones = leerJson(K_NOTIFS, []);
let movimientos = leerJson(K_MOVIMIENTOS, []);
let comprasManuales = leerJson(K_COMPRAS_MANUALES, []);
let busquedas = leerJson(K_BUSQUEDAS, []);
let preciosCaramelos = leerJson(K_PRECIOS_CARAMELOS, {});
let deseadosPorUsuario = leerJson(K_DESEADOS, {});

let comentariosRemotos = [];
let respuestasRemotas = [];
let encuestasRemotas = [];
let respuestasEncuestasRemotas = [];
let aportesRemotos = [];
let errorAportesSupabase = "";

const $ = (id) => document.getElementById(id);
const on = (elOrId, ev, fn) => {
  const el = typeof elOrId === "string" ? $(elOrId) : elOrId;
  if (el && typeof el.addEventListener === "function") el.addEventListener(ev, fn);
};
const setTexto = (id, t) => { const el = $(id); if (el) el.textContent = t; };
const setHtml = (id, h) => { const el = $(id); if (el) el.innerHTML = h; };
const setOculto = (id, o) => { const el = $(id); if (el) el.hidden = Boolean(o); };
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const formatearPrecio = (m) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(Number(m) || 0);

function iconoCarameloSvg(claseExtra = "") {
  return `<svg class="icono-caramelo ${claseExtra}" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 8 7 12 3 16"></polygon><polygon points="21 8 17 12 21 16"></polygon><circle cx="12" cy="12" r="5"></circle></svg>`;
}

function leerJson(k, fb) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; } }
function guardarJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }

function avatarPorDefecto(nombre = "A") {
  const inicial = String(nombre || "A").trim().charAt(0).toUpperCase() || "A";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="#27272a"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#f4f4f5" font-family="system-ui,sans-serif" font-size="34" font-weight="700">${inicial}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function mostrarToast(texto) {
  const existente = document.querySelector(".toast-aviso");
  if (existente) existente.remove();
  const div = document.createElement("div");
  div.className = "toast-aviso";
  div.textContent = texto;
  document.body.appendChild(div);
  setTimeout(() => div.remove(), 2200);
}

function tiempoRelativo(iso) {
  const ts = Date.parse(iso);
  if (!ts) return "";
  const seg = Math.floor((Date.now() - ts) / 1000);
  if (seg < 60) return "hace unos segundos";
  const min = Math.floor(seg / 60);
  if (min < 60) return `hace ${min} min`;
  const hs = Math.floor(min / 60);
  if (hs < 24) return `hace ${hs} h`;
  const dias = Math.floor(hs / 24);
  return `hace ${dias} día${dias === 1 ? "" : "s"}`;
}

function archivoADataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function buscarPerfilPorKey(itemOrKey = {}) {
  const key = typeof itemOrKey === "string"
    ? itemOrKey.trim().toLowerCase()
    : String(itemOrKey.usuario_key || itemOrKey.usuarioKey || itemOrKey.key || "").trim().toLowerCase();
  if (!key) return null;
  return usuarios.find((u) =>
    String(u.key || "").toLowerCase() === key ||
    String(u.email || "").toLowerCase() === key ||
    String(u.id || "").toLowerCase() === key
  ) || null;
}

function resolverNombreUsuario(item = {}) {
  const perfil = buscarPerfilPorKey(item);
  const key = String(item.usuario_key || item.usuarioKey || item.key || "").trim().toLowerCase();
  const candidato =
    item.nombre ||
    perfil?.nombre ||
    item.usuario ||
    item.autor_nombre ||
    item.usuario_nombre ||
    item.email ||
    perfil?.email ||
    (key === "invitado" ? "Invitado" : key);

  const limpio = String(candidato || "Invitado").trim();
  if (limpio.includes("@")) return limpio.split("@")[0] || "Usuario";
  return limpio || "Invitado";
}

function resolverFotoUsuario(item = {}) {
  const perfil = buscarPerfilPorKey(item);
  const nombre = resolverNombreUsuario(item);
  return item.foto || perfil?.foto || avatarPorDefecto(nombre);
}

function obtenerRankingOrdenado() { return [...usuarios].sort((a, b) => (Number(b.caramelos) || 0) - (Number(a.caramelos) || 0)); }
function clasesTop(puesto) {
  if (puesto === 1) return { aro: "aro-top-1", nombre: "nombre-top-1" };
  if (puesto === 2) return { aro: "aro-top-2", nombre: "nombre-top-2" };
  if (puesto === 3) return { aro: "aro-top-3", nombre: "nombre-top-3" };
  return { aro: "", nombre: "" };
}

function clasesRankingUsuario(itemOrKey) {
  const perfil = buscarPerfilPorKey(itemOrKey);
  const key = perfil?.key || (typeof itemOrKey === "string" ? itemOrKey.trim().toLowerCase() : String(itemOrKey?.usuario_key || itemOrKey?.key || "").trim().toLowerCase());
  const ordenados = obtenerRankingOrdenado();
  const idx = ordenados.findIndex((u) => u.key === key);
  if (idx === -1) return { aro: "", nombre: "" };
  return clasesTop(idx + 1);
}

function formatearRespuestaEncuesta(raw) {
  if (Array.isArray(raw)) return raw.length ? raw.join(", ") : "Sin respuesta";
  if (raw && typeof raw === "object") {
    const partes = Object.entries(raw).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`);
    return partes.length ? partes.join(" | ") : "Sin respuesta";
  }
  const str = String(raw ?? "").trim();
  return str || "Sin respuesta";
}

function agruparItemsCarrito(items = []) {
  const mapa = new Map();
  for (const it of items) {
    const tipo = it.tipo === "combo" ? "combo" : "libro";
    const titulo = String(it.titulo || "Sin título").trim();
    const clave = `${tipo}:${titulo.toLowerCase()}`;
    const precio = Number(it.precio) || 0;
    const costoCar = obtenerPrecioCaramelos(it, tipo);
    if (!mapa.has(clave)) {
      mapa.set(clave, { tipo, titulo, cantidad: 1, precioTotal: precio, caramelosTotal: costoCar });
    } else {
      const actual = mapa.get(clave);
      actual.cantidad += 1;
      actual.precioTotal += precio;
      actual.caramelosTotal += costoCar;
    }
  }
  return [...mapa.values()];
}

function descargarArchivoAporte(aporte = {}) {
  const data = String(aporte.archivo_data || aporte.archivo_url || "").trim();
  if (!data) return alert("Este aporte no tiene un archivo adjunto guardado.");
  const baseNombre = String(aporte.titulo || "aporte").trim().replace(/[\\/:*?"<>|]+/g, "_");
  const nombreArchivo = String(aporte.archivo_nombre || "").trim() || `${baseNombre}.pdf`;

  if (data.startsWith("data:")) {
    const partes = data.split(",");
    if (partes.length === 2) {
      const mimeMatch = partes[0].match(/data:([^;]+);base64/i);
      const mime = mimeMatch ? mimeMatch[1] : "application/pdf";
      const bin = atob(partes[1]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nombreArchivo;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      return;
    }
  }

  const a = document.createElement("a");
  a.href = data;
  a.download = nombreArchivo;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function esInvitado() { return !usuarioSupabase; }
function claveUsuarioActual() { return usuarioSupabase ? (usuarioSupabase.email || usuarioSupabase.id).toLowerCase() : "invitado"; }
function obtenerPerfilActual() { return usuarioSupabase ? usuarios.find((u) => u.key === claveUsuarioActual()) || null : null; }

function obtenerDeseadosUsuario(key = claveUsuarioActual()) {
  const arr = deseadosPorUsuario[key];
  return Array.isArray(arr) ? arr : [];
}

function esDeseado(serial) {
  const s = String(serial || "").trim().toUpperCase();
  if (!s) return false;
  return obtenerDeseadosUsuario().some((x) => String(x).toUpperCase() === s);
}

function alternarDeseado(libro) {
  const s = String(libro?.serial || libro?.titulo || "").trim().toUpperCase();
  if (!s) return;
  const key = claveUsuarioActual();
  const actual = new Set(obtenerDeseadosUsuario(key).map((x) => String(x).toUpperCase()));
  if (actual.has(s)) {
    actual.delete(s);
    mostrarToast("Quitado de tu lista de deseados");
  } else {
    actual.add(s);
    mostrarToast("Agregado a tu lista de deseados");
  }
  deseadosPorUsuario[key] = [...actual];
  guardarJson(K_DESEADOS, deseadosPorUsuario);
  renderizarGrilla();
  renderizarDeseadosPerfil();
}

function esAdminActual() {
  const correo = (usuarioSupabase?.email || "").toLowerCase();
  const perfil = obtenerPerfilActual();
  const rol = String(perfil?.rol || "").toLowerCase();
  if (rol === "admin" || rol === "developer") return true;
  if (correo && ADMINS_PERMITIDOS.map((c) => c.toLowerCase()).includes(correo)) return true;
  return false;
}

function actualizarLayoutAdminMobile() {
  document.body.classList.toggle("admin-mobile-layout", Boolean(esAdminActual()));
}

function normalizarClavePrecio(tipo, serial) { return `${tipo === "combo" ? "combo" : "libro"}:${String(serial || "").trim().toUpperCase()}`; }
function obtenerPrecioCaramelos(item, tipoFallback = "libro") {
  const tipo = item?.tipo === "combo" || tipoFallback === "combo" ? "combo" : "libro";
  const defecto = tipo === "combo" ? COSTO_CARAMELOS_COMBO : COSTO_CARAMELOS_LIBRO;
  const guardado = Number(preciosCaramelos[normalizarClavePrecio(tipo, item?.serial)]);
  return Number.isFinite(guardado) && guardado > 0 ? guardado : defecto;
}
function guardarPrecioCaramelos(tipo, serial, precio) {
  const s = String(serial || "").trim().toUpperCase();
  if (!s) return;
  const clave = normalizarClavePrecio(tipo, s);
  if (Number(precio) > 0) preciosCaramelos[clave] = Number(precio);
  else delete preciosCaramelos[clave];
  guardarJson(K_PRECIOS_CARAMELOS, preciosCaramelos);
}

function parsearGeneros(raw) {
  if (Array.isArray(raw)) return [...new Set(raw.map((x) => String(x || "").trim()).filter(Boolean))];
  return [...new Set(String(raw || "").split(/[;,|]/).map((x) => x.trim()).filter(Boolean))];
}

function obtenerGenerosDisponibles() {
  const set = new Set();
  for (const l of librosBase) {
    for (const g of parsearGeneros(l.categoria)) set.add(g);
  }
  return [...set].sort((a, b) => a.localeCompare(b, "es"));
}

function apodoYaExiste(apodo) {
  const q = String(apodo || "").trim().toLowerCase();
  if (!q) return false;
  const actualKey = claveUsuarioActual();
  return usuarios.some((u) => u.key !== actualKey && String(u.nombre || "").trim().toLowerCase() === q);
}

function cambiarPestanaPerfil(pestana = "datos") {
  $("tabPerfilDatos")?.classList.toggle("activa", pestana === "datos");
  $("tabPerfilDeseados")?.classList.toggle("activa", pestana === "deseados");
  $("tabPerfilComentarios")?.classList.toggle("activa", pestana === "comentarios");
  setOculto("panelPerfilDatos", pestana !== "datos");
  setOculto("panelPerfilDeseados", pestana !== "deseados");
  setOculto("panelPerfilComentarios", pestana !== "comentarios");
}

on("tabPerfilDatos", "click", () => cambiarPestanaPerfil("datos"));
on("tabPerfilDeseados", "click", () => { renderizarDeseadosPerfil(); cambiarPestanaPerfil("deseados"); });
on("tabPerfilComentarios", "click", () => { renderizarHistorialComentariosPerfil(); cambiarPestanaPerfil("comentarios"); });

async function cargarDatosSupabase() {
  const consultarConFallback = async (tabla, columnasConFecha, columnasBase) => {
    let res = await supabase.from(tabla).select(columnasConFecha).order("created_at", { ascending: false });
    if (res.error) res = await supabase.from(tabla).select(columnasBase);
    return res;
  };

  try {
    const [perfs, coms, encs, respEnc, aps, movsDb] = await Promise.all([
      supabase.from("perfiles").select("id,email,nombre,foto,bio,gustos,caramelos,rol,onboarding_completado,bono_bienvenida_otorgado"),
      consultarConFallback("comentarios", "id,serial,serial_libro,usuario_key,usuario,autor_nombre,texto,premio,estado,created_at", "*"),
      consultarConFallback("encuestas", "id,pregunta,opciones,tipo,premio,created_at", "*"),
      supabase.from("respuestas_encuestas").select("*"),
      consultarConFallback("aportes", "*", "*"),
      supabase.from("movimientos").select("*").order("created_at", { ascending: false }).limit(200)
    ]);

    if (!perfs.error && Array.isArray(perfs.data)) {
      usuarios = perfs.data.map((row) => ({
        key: (row.email || row.id || "").toLowerCase(),
        id: row.id,
        email: row.email || "",
        nombre: row.nombre || "",
        foto: row.foto || "",
        bio: row.bio || "",
        gustos: Array.isArray(row.gustos) ? row.gustos : [],
        caramelos: Number(row.caramelos) || 0,
        rol: row.rol || "cliente",
        onboarding_completado: Boolean(row.onboarding_completado),
        bono_bienvenida_otorgado: Boolean(row.bono_bienvenida_otorgado)
      }));
      guardarJson(K_USUARIOS, usuarios);
    }

    if (!movsDb.error && Array.isArray(movsDb.data) && movsDb.data.length) {
      const remotos = movsDb.data.map((m) => ({
        id: m.id,
        key: m.usuario_key,
        nombre: m.nombre,
        cantidad: Number(m.cantidad) || 0,
        motivo: m.motivo,
        iso: m.created_at,
        fecha: new Date(m.created_at).toLocaleString("es-AR")
      }));
      const idsRemotos = new Set(remotos.map((x) => String(x.id)));
      const localesExtra = movimientos.filter((x) => !idsRemotos.has(String(x.id)));
      movimientos = [...localesExtra, ...remotos].slice(0, 500);
      guardarJson(K_MOVIMIENTOS, movimientos);
    }

    if (!coms.error && Array.isArray(coms.data)) comentariosRemotos = coms.data;
    if (!encs.error && Array.isArray(encs.data)) encuestasRemotas = encs.data;
    if (!respEnc.error && Array.isArray(respEnc.data)) respuestasEncuestasRemotas = respEnc.data;

    if (aps.error) errorAportesSupabase = aps.error.message || "Error al leer aportes";
    else {
      errorAportesSupabase = "";
      if (Array.isArray(aps.data)) aportesRemotos = aps.data;
    }
  } catch (err) {
    console.warn("Sincronización parcial con Supabase:", err);
  }
}

async function persistirPerfilSupabase(perfil, onboardingCompleto = false) {
  if (!usuarioSupabase?.id || !perfil) return;
  try {
    await supabase.from("perfiles").upsert(
      {
        id: usuarioSupabase.id,
        email: usuarioSupabase.email || perfil.email || "",
        nombre: perfil.nombre,
        foto: perfil.foto || "",
        bio: perfil.bio || "",
        gustos: perfil.gustos || [],
        caramelos: Number(perfil.caramelos) || 0,
        onboarding_completado: onboardingCompleto || Boolean(perfil.onboarding_completado),
        bono_bienvenida_otorgado: Boolean(perfil.bono_bienvenida_otorgado),
        updated_at: new Date().toISOString()
      },
      { onConflict: "id" }
    );
  } catch {}
}

function asegurarPerfilDesdeSupabase(user) {
  const key = (user.email || user.id).toLowerCase();
  let u = usuarios.find((x) => x.key === key);
  const meta = user.user_metadata || {};
  const apodoMeta = String(meta.full_name || meta.name || "").trim();
  const base = apodoMeta && !apodoMeta.includes("@") ? apodoMeta : (user.email ? user.email.split("@")[0] : "Lector");
  const foto = meta.avatar_url || meta.picture || "";

  if (!u) {
    u = {
      key,
      id: user.id,
      email: user.email || "",
      nombre: base,
      foto,
      bio: "",
      gustos: [],
      caramelos: 0,
      rol: "cliente",
      onboarding_completado: false,
      bono_bienvenida_otorgado: false
    };
    usuarios.push(u);
  } else {
    u.id = user.id;
    if (!u.foto && foto) u.foto = foto;
  }
  guardarJson(K_USUARIOS, usuarios);
  persistirPerfilSupabase(u, Boolean(u.onboarding_completado));
  return u;
}

function crearNotificacion(key, texto, cantidad = 0) {
  notificaciones.unshift({ id: Date.now() + "-" + Math.random().toString(16).slice(2), key, cantidad: Number(cantidad) || 0, motivo: texto, leida: false, fecha: new Date().toLocaleString("es-AR") });
  guardarJson(K_NOTIFS, notificaciones);
  renderizarNotificaciones();
}

async function registrarMovimiento(u, delta, motivo) {
  const ahora = new Date();
  const cambio = Number(delta) || 0;
  const movLocal = { id: Date.now() + "-" + Math.random().toString(16).slice(2), key: u.key, nombre: u.nombre || u.key, cantidad: cambio, motivo, iso: ahora.toISOString(), fecha: ahora.toLocaleString("es-AR") };
  movimientos.unshift(movLocal);
  if (movimientos.length > 500) movimientos = movimientos.slice(0, 500);
  guardarJson(K_MOVIMIENTOS, movimientos);
  try {
    await supabase.from("movimientos").insert({
      usuario_key: u.key,
      nombre: u.nombre || u.key,
      cantidad: cambio,
      motivo
    });
  } catch {}
}

async function ajustarCaramelos(targetOrKey, delta, motivo) {
  const q = String(targetOrKey || "").trim().toLowerCase();
  if (!q || q === "invitado" || !esAdminActual()) return false;
  const u = usuarios.find((x) => x.key === q || String(x.nombre || "").trim().toLowerCase() === q);
  if (!u) return false;
  const cambio = Number(delta) || 0;

  const { data: nuevoSaldo, error } = await supabase.rpc("admin_ajustar_caramelos", {
    p_usuario_key: u.email || u.id || u.key,
    p_delta: cambio,
    p_motivo: motivo
  });

  if (error) {
    u.caramelos = Math.max(0, (Number(u.caramelos) || 0) + cambio);
  } else {
    u.caramelos = Number(nuevoSaldo) ?? Math.max(0, (Number(u.caramelos) || 0) + cambio);
  }

  guardarJson(K_USUARIOS, usuarios);
  await registrarMovimiento(u, cambio, motivo);
  crearNotificacion(u.key, cambio < 0 ? `Se te descontó ${Math.abs(cambio)} caramelos por tu compra` : motivo, cambio);
  actualizarCabeceraUsuario();
  renderizarRanking();
  renderizarCarrito();
  renderizarMovimientosGenerales();
  return true;
}

function renderizarGrillaGenerosPerfil(perfil) {
  const cont = $("grillaGenerosPerfil");
  if (!cont) return;
  const generos = obtenerGenerosDisponibles();
  const seleccionados = new Set((perfil?.gustos || []).map((g) => g.toLowerCase()));
  if (!generos.length) {
    cont.innerHTML = `<p class="texto-gris">Todavía no hay géneros cargados en el catálogo.</p>`;
    return;
  }
  cont.innerHTML = generos.map((g) => {
    const checked = seleccionados.has(g.toLowerCase()) ? "checked" : "";
    return `<label class="chip-genero"><input type="checkbox" name="gustoPerfil" value="${esc(g)}" ${checked} /><span>${esc(g)}</span></label>`;
  }).join("");
}

function renderizarHistorialComentariosPerfil() {
  const cont = $("historialComentariosPerfil");
  if (!cont) return;
  if (esInvitado()) {
    cont.innerHTML = `<p class="texto-gris">Iniciá sesión para ver el historial de tus comentarios aprobados.</p>`;
    return;
  }
  const key = claveUsuarioActual();
  const aprobados = comentariosRemotos.filter((c) => String(c.usuario_key || "").toLowerCase() === key && c.estado === "aprobado");
  if (!aprobados.length) {
    cont.innerHTML = `<p class="texto-gris">Todavía no tenés comentarios aprobados.</p>`;
    return;
  }
  cont.innerHTML = aprobados.map((c) => `<div class="item-lista"><div>${esc(c.texto)}</div></div>`).join("");
}

function renderizarDeseadosPerfil() {
  const cont = $("listaDeseadosPerfil");
  if (!cont) return;
  const ids = obtenerDeseadosUsuario();
  if (!ids.length) {
    cont.innerHTML = `<p class="texto-gris">Tu lista de deseados está vacía.</p>`;
    return;
  }
  const items = ids.map((id) => librosBase.find((l) => String(l.serial || l.titulo || "").trim().toUpperCase() === String(id).toUpperCase())).filter(Boolean);
  if (!items.length) {
    cont.innerHTML = `<p class="texto-gris">Tu lista de deseados está vacía.</p>`;
    return;
  }
  cont.innerHTML = items.map((l) => `
    <div class="item-lista">
      <div><strong>${esc(l.titulo || "Sin título")}</strong> <span class="texto-gris">· ${esc(l.autor || "Autor")}</span></div>
      <div class="fila-botones">
        <button class="btn-mini" type="button" data-abrir-deseado="${esc(l.serial || l.titulo)}">Ver</button>
        <button class="btn-mini" type="button" data-quitar-deseado="${esc(l.serial || l.titulo)}">♥</button>
      </div>
    </div>
  `).join("");
  cont.querySelectorAll("[data-abrir-deseado]").forEach((btn) => on(btn, "click", () => {
    const ref = String(btn.dataset.abrirDeseado).toUpperCase();
    const libro = librosBase.find((l) => String(l.serial || l.titulo || "").trim().toUpperCase() === ref);
    if (libro) abrirDetalleLibro(libro);
  }));
  cont.querySelectorAll("[data-quitar-deseado]").forEach((btn) => on(btn, "click", () => {
    const ref = String(btn.dataset.quitarDeseado).toUpperCase();
    const libro = librosBase.find((l) => String(l.serial || l.titulo || "").trim().toUpperCase() === ref);
    if (libro) alternarDeseado(libro);
  }));
}

function actualizarCabeceraUsuario() {
  const perfil = obtenerPerfilActual();
  const avatar = $("avatarHeader");
  const esAdmin = esAdminActual();
  actualizarLayoutAdminMobile();

  if (usuarioSupabase && perfil) {
    setOculto("bloqueCaramelos", false);
    setTexto("saldoCaramelos", String(perfil.caramelos || 0));
    setTexto("textoBtnUsuario", perfil.nombre || "Mi perfil");
    const srcFoto = perfil.foto || avatarPorDefecto(perfil.nombre || perfil.email);
    if (avatar) { avatar.src = srcFoto; avatar.hidden = false; }
    if ($("btnIrAdmin")) $("btnIrAdmin").hidden = !esAdmin;
    setTexto("perfilNombreMostrar", perfil.nombre || "");
    setTexto("perfilGustosMostrar", perfil.gustos?.length ? `Gustos: ${perfil.gustos.join(", ")}` : "Sin gustos seleccionados");
    if ($("perfilNombreInput")) $("perfilNombreInput").value = perfil.nombre || "";
    const img = $("perfilAvatarImg");
    if (img) { img.src = srcFoto; img.hidden = false; }
    if ($("perfilBio")) $("perfilBio").value = perfil.bio || "";
    setTexto("btnGuardarPerfil", perfil.onboarding_completado ? "Guardar perfil" : `Completar perfil (+${PREMIO_BIENVENIDA} caramelos)`);
    renderizarGrillaGenerosPerfil(perfil);
    renderizarHistorialComentariosPerfil();
    renderizarDeseadosPerfil();
  } else {
    setOculto("bloqueCaramelos", true);
    setTexto("textoBtnUsuario", "Invitado · Iniciar sesión");
    if (avatar) avatar.hidden = true;
    if ($("btnIrAdmin")) $("btnIrAdmin").hidden = true;
    renderizarHistorialComentariosPerfil();
    renderizarDeseadosPerfil();
  }
}

on("perfilNombreInput", "input", () => {
  const n = ($("perfilNombreInput")?.value || "").trim() || "Tu usuario";
  setTexto("perfilNombreMostrar", n);
  const perfil = obtenerPerfilActual();
  if (!perfil?.foto && !$("perfilArchivoFoto")?.files?.[0] && $("perfilAvatarImg")) {
    $("perfilAvatarImg").src = avatarPorDefecto(n);
  }
});
on("perfilArchivoFoto", "change", async () => {
  const file = $("perfilArchivoFoto")?.files?.[0];
  const img = $("perfilAvatarImg");
  if (!file || !img) return;
  img.src = await archivoADataUrl(file);
  img.hidden = false;
});
document.addEventListener("change", (e) => {
  if (e.target && e.target.name === "gustoPerfil") {
    const sel = [...document.querySelectorAll('input[name="gustoPerfil"]:checked')].map((x) => x.value);
    setTexto("perfilGustosMostrar", sel.length ? `Gustos: ${sel.join(", ")}` : "Sin gustos seleccionados");
  }
});

on("formPerfil", "submit", async (e) => {
  e.preventDefault();
  const perfil = obtenerPerfilActual();
  if (!perfil) return;

  const nuevoNombre = ($("perfilNombreInput")?.value || "").trim();
  if (!nuevoNombre || nuevoNombre.includes("@")) {
    return alert("Elegí un nombre de usuario válido (sin @).");
  }
  if (apodoYaExiste(nuevoNombre)) {
    return alert("Ese nombre de usuario ya está en uso. Elegí otro.");
  }

  perfil.nombre = nuevoNombre;
  try { await supabase.auth.updateUser({ data: { full_name: nuevoNombre, name: nuevoNombre } }); } catch {}

  const file = $("perfilArchivoFoto")?.files?.[0];
  if (file) perfil.foto = await archivoADataUrl(file);
  perfil.bio = ($("perfilBio")?.value || "").trim();
  perfil.gustos = [...document.querySelectorAll('input[name="gustoPerfil"]:checked')].map((x) => x.value);

  const esPrimeraVez = !perfil.onboarding_completado;
  perfil.onboarding_completado = true;
  onboardingBloqueado = false;

  if (esPrimeraVez && !perfil.bono_bienvenida_otorgado) {
    perfil.bono_bienvenida_otorgado = true;
    perfil.caramelos = (Number(perfil.caramelos) || 0) + PREMIO_BIENVENIDA;
    await registrarMovimiento(perfil, PREMIO_BIENVENIDA, "Bono de bienvenida por completar perfil");
    crearNotificacion(perfil.key, "Bono de bienvenida por completar tu perfil", PREMIO_BIENVENIDA);
    mostrarToast(`¡Perfil completado! Ganaste +${PREMIO_BIENVENIDA} caramelos`);
  } else {
    mostrarToast("Perfil guardado");
  }

  guardarJson(K_USUARIOS, usuarios);
  await persistirPerfilSupabase(perfil, true);

  setOculto("subtituloOnboardingPerfil", true);
  setTexto("tituloModalPerfil", "Mi perfil");
  actualizarCabeceraUsuario();
  renderizarRanking();
  aplicarFiltros();
  cerrarTodosModales();
});

async function sincronizarSesionSupabase(session) {
  const prevKey = claveUsuarioActual();
  usuarioSupabase = session?.user || null;
  const nextKey = claveUsuarioActual();

  if (prevKey !== nextKey) {
    carrito = [];
    guardarJson(K_CARRITO, carrito);
  }

  if (!librosBase.length) {
    try {
      const [libros, combos] = await Promise.all([obtenerLibros(), obtenerCombos()]);
      librosBase = libros;
      combosBase = combos;
    } catch {}
  }

  await cargarDatosSupabase();
  let perfil = usuarioSupabase ? asegurarPerfilDesdeSupabase(usuarioSupabase) : null;

  actualizarCabeceraUsuario();
  renderizarTodo();

  if (usuarioSupabase && perfil && !perfil.onboarding_completado) {
    onboardingBloqueado = true;
    cambiarPestanaPerfil("datos");
    setTexto("tituloModalPerfil", "Completar perfil");
    setTexto("btnGuardarPerfil", `Completar perfil (+${PREMIO_BIENVENIDA} caramelos)`);
    setOculto("subtituloOnboardingPerfil", false);
    forzarCerrarTodosModales();
    setOculto("backdropGeneral", false);
    setOculto("modalPerfil", false);
  } else {
    onboardingBloqueado = false;
    setOculto("subtituloOnboardingPerfil", true);
    setTexto("tituloModalPerfil", "Mi perfil");
    setTexto("btnGuardarPerfil", "Guardar perfil");
  }
}

function renderizarTodo() {
  renderizarNovedades();
  renderizarCombosAdmin();
  llenarCategorias();
  aplicarFiltros();
  renderizarCarrito();
  renderizarEncuestas();
  renderizarRanking();
  renderizarNotificaciones();
  renderizarModeracionDev();
  renderizarMovimientosGenerales();
  renderizarPerfilesAdmin();
  renderizarResultadosDevLibros();
  renderizarAportesSupabase();
  renderizarHistorialComentariosPerfil();
  renderizarDeseadosPerfil();
}

async function iniciar() {
  await cargarDatosSupabase();
  try {
    const [libros, combos] = await Promise.all([obtenerLibros(), obtenerCombos()]);
    librosBase = libros;
    combosBase = combos;
  } catch (err) {
    console.error("Error cargando catálogo:", err);
    librosBase = [];
    combosBase = [];
  }
  renderizarTodo();
}

function cambiarVista(nombreVista) {
  if (nombreVista === "dev" && !esAdminActual()) nombreVista = "catalogo";
  document.querySelectorAll(".vista").forEach((v) => { v.hidden = v.id !== `vista-${nombreVista}`; });
  setOculto("filtrosCatalogo", nombreVista !== "catalogo");
  setOculto("barraCortinaSecciones", nombreVista !== "catalogo");
  if (nombreVista === "comunidad") { renderizarRanking(); renderizarEncuestas(); }
  if (nombreVista === "dev") renderizarTodo();
}

function cambiarSeccionCatalogo(seccion) {
  seccionCatalogoActual = seccion === "combos" ? "combos" : "libros";
  $("btnPestanaCatalogo")?.classList.toggle("activa", seccionCatalogoActual === "libros");
  $("btnPestanaCombos")?.classList.toggle("activa", seccionCatalogoActual === "combos");
  setTexto("tituloSeccionCatalogo", seccionCatalogoActual === "combos" ? "Packs y Combos" : "Catálogo");
  setOculto("filtroCategoria", seccionCatalogoActual === "combos");
  limiteVisible = POR_PAGINA;
  cambiarVista("catalogo");
  aplicarFiltros();
}

on("btnPestanaCatalogo", "click", () => cambiarSeccionCatalogo("libros"));
on("btnPestanaCombos", "click", () => cambiarSeccionCatalogo("combos"));

on("bloqueCaramelos", "click", () => cambiarVista("comunidad"));
on("btnInfoCaramelos", "click", (e) => { e.stopPropagation(); abrirModal($("modalCaramelos")); });
on("btnVolverCatalogo", "click", () => cambiarVista("catalogo"));
on("btnVolverCatalogoAdmin", "click", () => cambiarVista("catalogo"));
on("btnIrAdmin", "click", () => cambiarVista("dev"));
document.querySelector(".marca")?.addEventListener("click", () => cambiarSeccionCatalogo("libros"));

function renderizarNovedades() {
  setOculto("seccionNovedades", !novedades.length || seccionCatalogoActual === "combos");
  if (!novedades.length) return;
  setHtml("carruselTrack", novedades.map((i) => `<div class="slide-novedad"><img src="${esc(i.imagen || PORTADA_POR_DEFECTO)}" alt="${esc(i.titulo || "Novedad")}" loading="lazy" /></div>`).join(""));
}

function abrirDetalleCombo(combo) {
  if (!combo) return;
  const seriales = String(combo.descripcion || "")
    .split(/[\s,;|]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  const incluidos = seriales
    .map((s) => librosBase.find((l) => String(l.serial || "").trim().toUpperCase() === s))
    .filter(Boolean);

  const costoCar = obtenerPrecioCaramelos(combo, "combo");

  const listaHtml = incluidos.length
    ? incluidos.map((l) => `
        <div class="item-lista">
          <div style="display:flex;align-items:center;gap:10px">
            <img src="${esc(l.portada || PORTADA_POR_DEFECTO)}" alt="${esc(l.titulo)}" style="width:42px;height:56px;object-fit:cover;border-radius:5px" />
            <div>
              <div class="libro-titulo">${esc(l.titulo)}</div>
              <div class="libro-autor">${esc(l.autor || "Autor")} · ${formatearPrecio(l.precio)}</div>
            </div>
          </div>
          <button class="btn-mini" type="button" data-abrir-libro-combo="${esc(l.serial)}">Ver libro</button>
        </div>
      `).join("")
    : `<p class="texto-gris">${esc(combo.descripcion || "Consultanos por los títulos incluidos en este pack.")}</p>`;

  setHtml("contenidoCombo", `
    <div class="detalle-grid">
      <img src="${esc(combo.portada || PORTADA_POR_DEFECTO)}" alt="${esc(combo.titulo || "Pack")}" />
      <div style="display:flex;flex-direction:column;gap:8px">
        <span class="serial">PACK DIGITAL</span>
        <h2 class="subtitulo" style="margin:0">${esc(combo.titulo || "Pack")}</h2>
        <div class="libro-precio" style="font-size:19px">${formatearPrecio(combo.precio)} · ${iconoCarameloSvg()} ${costoCar}</div>
        <button id="btnComboAddModal" class="btn-blanco" type="button">Agregar pack al carrito</button>
      </div>
    </div>
    <div class="card-panel" style="margin-top:14px">
      <h3 class="subtitulo" style="font-size:16px">Libros incluidos</h3>
      <div class="lista-tarjetas">${listaHtml}</div>
    </div>
  `);

  on("btnComboAddModal", "click", () => {
    agregarAlCarrito({ tipo: "combo", serial: combo.serial || "PACK", titulo: combo.titulo, autor: "Pack digital", precio: Number(combo.precio) || 0, costoCaramelos: costoCar });
    cerrarTodosModales();
  });

  $("contenidoCombo")?.querySelectorAll("[data-abrir-libro-combo]").forEach((btn) => {
    on(btn, "click", () => {
      const libro = librosBase.find((l) => String(l.serial || "").trim().toUpperCase() === String(btn.dataset.abrirLibroCombo).toUpperCase());
      if (libro) abrirDetalleLibro(libro);
    });
  });

  abrirModal($("modalCombo"));
}

function llenarCategorias() {
  const sel = $("filtroCategoria");
  if (!sel) return;
  const cats = obtenerGenerosDisponibles();
  sel.innerHTML = `<option value="">Todas las categorías</option><option value="__SUGERENCIAS__">Sugerencias para vos</option>` + cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
}

function aplicarFiltros() {
  const q = ($("buscador")?.value || "").trim().toLowerCase();
  if (seccionCatalogoActual === "combos") {
    librosFiltrados = combosBase.filter((p) => {
      if (!q) return true;
      return [p.serial, p.titulo, p.descripcion, p.precio].join(" ").toLowerCase().includes(q);
    });
    limiteVisible = POR_PAGINA;
    renderizarNovedades();
    renderizarGrilla();
    return;
  }

  const cat = $("filtroCategoria")?.value || "";
  if (q.length >= 2) { busquedas = [q, ...busquedas.filter((x) => x !== q)].slice(0, 20); guardarJson(K_BUSQUEDAS, busquedas); }
  const perfil = obtenerPerfilActual();
  const gustos = (perfil?.gustos || []).map((g) => g.toLowerCase());
  librosFiltrados = librosBase.filter((l) => {
    const generosLibro = parsearGeneros(l.categoria).map((g) => g.toLowerCase());
    if (cat === "__SUGERENCIAS__") {
      if (gustos.length) return generosLibro.some((g) => gustos.includes(g));
      if (busquedas.length) return busquedas.some((f) => `${l.titulo || ""} ${l.autor || ""} ${l.categoria || ""}`.toLowerCase().includes(f));
      return true;
    } else if (cat && !generosLibro.includes(cat.toLowerCase())) return false;
    if (!q) return true;
    return [l.serial, l.titulo, l.autor, l.categoria, l.formato, l.precio].join(" ").toLowerCase().includes(q);
  });
  limiteVisible = POR_PAGINA;
  renderizarNovedades();
  renderizarGrilla();
}
on("buscador", "input", aplicarFiltros);
on("filtroCategoria", "change", aplicarFiltros);

function renderizarGrilla() {
  const esCombos = seccionCatalogoActual === "combos";
  const total = librosFiltrados.length;
  limiteVisible = Math.min(
    Math.max(POR_PAGINA, limiteVisible),
    Math.max(POR_PAGINA, total)
  );
  const visibles = librosFiltrados.slice(0, limiteVisible);

  setTexto(
    "contadorResultados",
    `Mostrando ${visibles.length} de ${total} ${esCombos ? "combos" : "libros"}`
  );

  const grilla = $("grillaLibros");
  const pag = $("paginacion");

  if (!visibles.length) {
    if (grilla) {
      grilla.innerHTML = `<p class="texto-gris">${esCombos ? "No se encontraron combos." : "No se encontraron libros."}</p>`;
    }
    if (pag) pag.innerHTML = "";
    return;
  }

  if (grilla) {
    if (esCombos) {
      grilla.innerHTML = visibles.map((p, idx) => {
        const costoCar = obtenerPrecioCaramelos(p, "combo");
        return `
          <article class="tarjeta-combo">
            <div class="zona-clic" data-det-combo="${idx}">
              <img src="${esc(p.portada || PORTADA_POR_DEFECTO)}" alt="${esc(p.titulo || "Pack")}" loading="lazy" />
              <div class="libro-titulo">${esc(p.titulo || "Pack")}</div>
              <p class="texto-gris">Tocá para ver los libros incluidos</p>
            </div>
            <div class="libro-precio">${formatearPrecio(p.precio)} · ${iconoCarameloSvg()} ${costoCar}</div>
            <button class="btn-blanco btn-tarjeta-add" type="button" data-add-combo="${idx}">Agregar pack</button>
          </article>
        `;
      }).join("");
      grilla.querySelectorAll("[data-det-combo]").forEach((el) =>
        on(el, "click", () => abrirDetalleCombo(visibles[Number(el.dataset.detCombo)]))
      );
      grilla.querySelectorAll("[data-add-combo]").forEach((btn) =>
        on(btn, "click", () => {
          const p = visibles[Number(btn.dataset.addCombo)];
          if (p) {
            agregarAlCarrito(
              {
                tipo: "combo",
                serial: p.serial || "PACK",
                titulo: p.titulo,
                autor: "Pack digital",
                precio: Number(p.precio) || 0,
                costoCaramelos: obtenerPrecioCaramelos(p, "combo")
              },
              btn
            );
          }
        })
      );
    } else {
      grilla.innerHTML = visibles.map((l, idx) => {
        const costoCar = obtenerPrecioCaramelos(l, "libro");
        const marcado = esDeseado(l.serial || l.titulo);
        return `
          <article class="tarjeta">
            <div class="zona-clic" data-det="${idx}">
              <img src="${esc(l.portada || PORTADA_POR_DEFECTO)}" alt="${esc(l.titulo || "libro")}" loading="lazy" />
              ${l.serial ? `<span class="serial">Serial: ${esc(l.serial)}</span>` : ""}
              <div class="libro-titulo">${esc(l.titulo || "Sin título")}</div>
              <div class="libro-autor">${esc(l.autor || "Autor no especificado")}</div>
            </div>
            <div class="libro-precio">${formatearPrecio(l.precio)} · ${iconoCarameloSvg()} ${costoCar}</div>
            <div class="fila-botones fila-tarjeta-acciones">
              <button class="btn-blanco btn-tarjeta-add" type="button" data-add="${idx}">Agregar al carrito</button>
              <button class="btn-gris btn-deseado ${marcado ? "activo" : ""}" type="button" data-fav="${idx}" aria-label="Lista de deseados" title="Lista de deseados">${marcado ? "♥" : "♡"}</button>
            </div>
          </article>
        `;
      }).join("");
      grilla.querySelectorAll("[data-det]").forEach((el) =>
        on(el, "click", () => abrirDetalleLibro(visibles[Number(el.dataset.det)]))
      );
      grilla.querySelectorAll("[data-add]").forEach((btn) =>
        on(btn, "click", () => {
          const l = visibles[Number(btn.dataset.add)];
          if (l) agregarAlCarrito({ ...l, tipo: "libro", costoCaramelos: obtenerPrecioCaramelos(l, "libro") }, btn);
        })
      );
      grilla.querySelectorAll("[data-fav]").forEach((btn) =>
        on(btn, "click", (e) => {
          e.stopPropagation();
          const l = visibles[Number(btn.dataset.fav)];
          if (l) alternarDeseado(l);
        })
      );
    }
  }

  if (pag) {
    pag.innerHTML = "";
    const restantes = total - visibles.length;

    if (restantes > 0) {
      const btnVerMas = document.createElement("button");
      btnVerMas.type = "button";
      btnVerMas.className = "btn-ver-mas";
      const suma = Math.min(POR_PAGINA, restantes);
      btnVerMas.textContent = `Ver más (+${suma} · ${restantes} restantes)`;
      on(btnVerMas, "click", () => {
        limiteVisible += POR_PAGINA;
        renderizarGrilla();
      });
      pag.appendChild(btnVerMas);
    }

    if (visibles.length > POR_PAGINA) {
      const btnMenos = document.createElement("button");
      btnMenos.type = "button";
      btnMenos.className = "btn-ver-menos";
      btnMenos.textContent = "Mostrar menos";
      on(btnMenos, "click", () => {
        limiteVisible = POR_PAGINA;
        renderizarGrilla();
        $("tituloSeccionCatalogo")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      pag.appendChild(btnMenos);
    }
  }
}

function actualizarEstadoCarritoEnBody() {
  const carritoAbierto = !$("panelCarrito")?.hidden;
  document.body.classList.toggle("carrito-abierto", Boolean(carritoAbierto));
}

function forzarCerrarTodosModales() {
  ["backdropGeneral", "modalDetalle", "modalCombo", "modalLogin", "modalPerfil", "modalRecuperarCuenta", "modalNuevaPassword", "modalReporteProblema", "modalInspeccionPerfil", "modalCaramelos", "panelCarrito"].forEach((id) => setOculto(id, true));
  actualizarEstadoCarritoEnBody();
}
function abrirModal(modalEl) { if (!modalEl || onboardingBloqueado) return; forzarCerrarTodosModales(); setOculto("backdropGeneral", false); modalEl.hidden = false; actualizarEstadoCarritoEnBody(); }
function cerrarTodosModales() { if (!onboardingBloqueado) forzarCerrarTodosModales(); }

function alternarVistaAuth(modo = "registro") {
  const esRegistro = modo === "registro";
  setOculto("vistaRegistroAuth", !esRegistro);
  setOculto("vistaLoginAuth", esRegistro);
  setTexto("estadoAuth", "");
}

function evaluarRequisitosPassword(pass = "") {
  const checks = {
    mayus: /[A-ZÁÉÍÓÚÑ]/.test(pass),
    largo: pass.length >= 8,
    numero: /\d/.test(pass),
    simbolo: /[^A-Za-z0-9ÁÉÍÓÚáéíóúÑñ]/.test(pass)
  };

  const pintar = (id, ok, texto) => {
    const el = $(id);
    if (!el) return;
    el.classList.toggle("ok", ok);
    el.innerHTML = `<span class="req-check">${ok ? "✓" : "○"}</span> ${texto}`;
  };

  pintar("reqMayus", checks.mayus, "Al menos una mayúscula");
  pintar("reqLargo", checks.largo, "Mínimo 8 caracteres");
  pintar("reqNumero", checks.numero, "Al menos un número");
  pintar("reqSimbolo", checks.simbolo, "Al menos un símbolo");

  return checks.mayus && checks.largo && checks.numero && checks.simbolo;
}

on("regPassword", "input", (e) => evaluarRequisitosPassword(e.target.value));
on("btnIrIniciarSesion", "click", () => alternarVistaAuth("login"));
on("btnIrRegistro", "click", () => alternarVistaAuth("registro"));

on("backdropGeneral", "click", cerrarTodosModales);
on("btnAbrirLogin", "click", () => {
  if (usuarioSupabase) {
    cambiarPestanaPerfil("datos");
    renderizarHistorialComentariosPerfil();
    renderizarDeseadosPerfil();
    return abrirModal($("modalPerfil"));
  }
  alternarVistaAuth("registro");
  evaluarRequisitosPassword($("regPassword")?.value || "");
  abrirModal($("modalLogin"));
});
on("btnAbrirCarrito", "click", () => { renderizarCarrito(); abrirModal($("panelCarrito")); });
on("btnReportarProblema", "click", () => { setTexto("estadoReporte", ""); abrirModal($("modalReporteProblema")); });
document.querySelectorAll(".btn-cerrar").forEach((b) => on(b, "click", cerrarTodosModales));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarTodosModales(); });

document.addEventListener("click", (e) => {
  const dd = $("dropdownNotif");
  const wrap = $("menuNotifWrap");
  if (!dd || dd.hidden) return;
  if (wrap && !wrap.contains(e.target)) dd.hidden = true;
});

on("formReporteProblema", "submit", (e) => {
  e.preventDefault();
  const asunto = ($("reporteAsunto")?.value || "").trim();
  const detalle = ($("reporteDetalle")?.value || "").trim();
  if (!asunto || !detalle) return;
  const usuario = esInvitado() ? "Invitado" : (obtenerPerfilActual()?.nombre || "Usuario");
  const correo = usuarioSupabase?.email || "Sin correo";
  const msg = ["REPORTE DE PROBLEMA — AXOLOTL LIBRARY", `Usuario: ${usuario} (${correo})`, `Asunto: ${asunto}`, "", detalle].join("\n");
  window.open(`https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  $("formReporteProblema")?.reset();
  setTexto("estadoReporte", "Reporte enviado. Nuestro equipo te va a atender y resolver el inconveniente de inmediato.");
});

function abrirDetalleLibro(libro) {
  if (!libro) return;
  const serial = libro.serial || "SIN-SERIAL";
  const costoCar = obtenerPrecioCaramelos(libro, "libro");
  const marcado = esDeseado(libro.serial || libro.titulo);
  const aprobados = comentariosRemotos.filter((c) => (c.serial || c.serial_libro) === serial && c.estado === "aprobado");
  const listaHtml = aprobados.length ? aprobados.map((c) => {
    const rankC = clasesRankingUsuario(c);
    const nombreC = resolverNombreUsuario(c);
    const fotoC = resolverFotoUsuario(c);
    const fbC = avatarPorDefecto(nombreC);
    const resps = respuestasRemotas.filter((r) => r.comentario_id === c.id && r.estado === "aprobado");
    return `
      <div class="comentario-card">
        <div class="comentario-header">
          <img class="avatar-comentario ${rankC.aro}" src="${esc(fotoC)}" alt="${esc(nombreC)}" onerror="this.onerror=null;this.src='${esc(fbC)}';" />
          <strong class="${rankC.nombre}">${esc(nombreC)}</strong>
        </div>
        <p class="texto-gris" style="color:var(--g-100)">${esc(c.texto)}</p>
        <div class="comentario-respuestas">
          ${resps.map((r) => {
            const rankR = clasesRankingUsuario(r);
            const nombreR = resolverNombreUsuario(r);
            const fotoR = resolverFotoUsuario(r);
            const fbR = avatarPorDefecto(nombreR);
            return `
              <div class="comentario-card">
                <div class="comentario-header">
                  <img class="avatar-comentario ${rankR.aro}" src="${esc(fotoR)}" alt="${esc(nombreR)}" onerror="this.onerror=null;this.src='${esc(fbR)}';" />
                  <strong class="${rankR.nombre}">${esc(nombreR)}</strong>
                </div>
                <p class="texto-gris" style="color:var(--g-100)">${esc(r.texto)}</p>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }).join("") : `<p class="texto-gris">Sin comentarios aprobados todavía.</p>`;

  setHtml("contenidoDetalle", `
    <div class="detalle-grid">
      <img src="${esc(libro.portada || PORTADA_POR_DEFECTO)}" alt="${esc(libro.titulo || "libro")}" />
      <div style="display:flex;flex-direction:column;gap:8px">
        ${libro.serial ? `<span class="serial">Serial: ${esc(libro.serial)}</span>` : ""}
        <h2 class="subtitulo" style="margin:0">${esc(libro.titulo || "Sin título")}</h2>
        <div class="libro-autor"><strong>Autor:</strong> ${esc(libro.autor || "No especificado")}</div>
        <div class="libro-autor"><strong>Géneros:</strong> ${esc(parsearGeneros(libro.categoria).join(", ") || "General")}</div>
        <p class="texto-gris">${esc(libro.sinopsis || "Libro digital disponible.")}</p>
        <div class="libro-precio" style="font-size:19px">${formatearPrecio(libro.precio)} · ${iconoCarameloSvg()} ${costoCar}</div>
        <div class="fila-botones">
          <button id="btnDetAdd" class="btn-blanco btn-tarjeta-add" type="button" style="flex:1">Agregar al carrito</button>
          <button id="btnDetFav" class="btn-gris btn-deseado ${marcado ? "activo" : ""}" type="button" aria-label="Lista de deseados">${marcado ? "♥ En deseados" : "♡ Deseados"}</button>
        </div>
      </div>
    </div>
    <div class="card-panel" style="margin-top:16px">
      <h3 class="subtitulo" style="font-size:16px">Comentarios y reseñas</h3>
      <form id="formComentario" class="form-panel">
        <textarea id="textoComentario" rows="2" placeholder="Escribí tu comentario..." required></textarea>
        <button class="btn-gris" type="submit">Enviar comentario a revisión</button>
      </form>
      <p id="estadoComentario" class="texto-gris"></p>
      <div class="lista-tarjetas" style="margin-top:10px">${listaHtml}</div>
    </div>
  `);

  on("btnDetAdd", "click", () => { agregarAlCarrito({ ...libro, tipo: "libro", costoCaramelos: costoCar }); cerrarTodosModales(); });
  on("btnDetFav", "click", () => {
    alternarDeseado(libro);
    abrirDetalleLibro(libro);
  });
  on("formComentario", "submit", async (e) => {
    e.preventDefault();
    const txt = ($("textoComentario")?.value || "").trim();
    if (!txt) return;
    const invitado = esInvitado();
    const perfil = obtenerPerfilActual();
    const key = claveUsuarioActual();
    const nombreAutor = invitado ? "Invitado" : (perfil?.nombre || "Lector");
    const id = Date.now() + "-" + Math.random().toString(16).slice(2);
    const registro = { id, serial, serial_libro: serial, usuario_key: key, usuario: nombreAutor, autor_nombre: nombreAutor, foto: perfil?.foto || "", texto: txt, premio: invitado ? 0 : PREMIO_COMENTARIO, estado: "pendiente" };

    const { error } = await supabase.from("comentarios").insert(registro);
    if (error) return setTexto("estadoComentario", `No se pudo guardar en Supabase: ${error.message}`);
    comentariosRemotos.unshift(registro);
    $("formComentario")?.reset();
    setTexto("estadoComentario", invitado ? "Comentario enviado para revisión. Como entraste como invitado, no vas a tener recompensa." : "Comentario enviado a revisión.");
    renderizarModeracionDev();
  });
  abrirModal($("modalDetalle"));
}

on("formRegistroAuth", "submit", async (e) => {
  e.preventDefault();
  const email = ($("regEmail")?.value || "").trim().toLowerCase();
  const password = $("regPassword")?.value || "";
  if (!email || !email.includes("@")) return setTexto("estadoAuth", "Ingresá un correo válido.");
  if (!evaluarRequisitosPassword(password)) {
    return setTexto("estadoAuth", "La contraseña debe cumplir los 4 requisitos en verde.");
  }
  try {
    await registrarConCorreoPassword(email, password, "");
    setTexto("estadoAuth", `Cuenta creada. Revisá tu correo para confirmarla y completá tu perfil para ganar ${PREMIO_BIENVENIDA} caramelos.`);
  } catch (err) {
    setTexto("estadoAuth", err?.message || "No se pudo crear la cuenta.");
  }
});

on("formLoginAuth", "submit", async (e) => {
  e.preventDefault();
  const entrada = ($("loginUsuarioOCorreo")?.value || "").trim();
  const password = $("loginPassword")?.value || "";
  if (!entrada || !password) return setTexto("estadoAuth", "Completá tu usuario/correo y contraseña.");

  let email = entrada.toLowerCase();
  if (!email.includes("@")) {
    const localMatch = usuarios.find((u) => String(u.nombre || "").trim().toLowerCase() === email && u.email);
    if (localMatch?.email) {
      email = localMatch.email.toLowerCase();
    } else {
      const { data: perf } = await supabase
        .from("perfiles")
        .select("email")
        .ilike("nombre", entrada)
        .maybeSingle();
      if (perf?.email) email = perf.email.toLowerCase();
      else return setTexto("estadoAuth", "No encontramos ese nombre de usuario. Probá con tu correo.");
    }
  }

  try {
    await loginConCorreoPassword(email, password);
    setTexto("estadoAuth", "");
    cerrarTodosModales();
  } catch (err) {
    setTexto("estadoAuth", err?.message || "Usuario o contraseña incorrectos.");
  }
});

on("btnAbrirRecuperar", "click", () => {
  const prefill = ($("loginUsuarioOCorreo")?.value || "").trim().toLowerCase();
  if ($("recuperarEmail")) $("recuperarEmail").value = prefill.includes("@") ? prefill : "";
  setTexto("estadoRecuperar", "");
  abrirModal($("modalRecuperarCuenta"));
});

on("formRecuperarCuenta", "submit", async (e) => {
  e.preventDefault();
  const email = ($("recuperarEmail")?.value || "").trim().toLowerCase();
  try {
    await enviarRecuperacionContrasena(email);
    setTexto("estadoRecuperar", "Te enviamos un enlace a tu correo para restablecer la contraseña.");
  } catch (err) {
    setTexto("estadoRecuperar", err?.message || "No se pudo enviar el correo de recuperación.");
  }
});

on("btnRecordarUsuario", "click", async () => {
  const email = ($("recuperarEmail")?.value || "").trim().toLowerCase();
  if (!email) return setTexto("estadoRecuperar", "Ingresá tu correo primero.");
  const apodo = await buscarApodoPorCorreo(email);
  setTexto("estadoRecuperar", apodo ? `El usuario asociado a ese correo es: ${apodo}` : "Si el correo está registrado, revisá tu bandeja o solicitá el enlace de recuperación.");
});

on("formNuevaPassword", "submit", async (e) => {
  e.preventDefault();
  const nueva = $("nuevaPasswordInput")?.value || "";
  if (nueva.length < 6) return setTexto("estadoNuevaPassword", "Mínimo 6 caracteres.");
  try {
    await actualizarContrasenaActual(nueva);
    setTexto("estadoNuevaPassword", "Contraseña actualizada. Ya podés usar tu cuenta.");
    setTimeout(() => cerrarTodosModales(), 1200);
  } catch (err) {
    setTexto("estadoNuevaPassword", err?.message || "No se pudo actualizar la contraseña.");
  }
});

on("btnAuthGoogle", "click", async () => {
  try { await loginConProveedor("google"); }
  catch (err) { setTexto("estadoAuth", err?.message || "Error."); }
});
on("btnCerrarSesionPerfil", "click", async () => { carrito = []; guardarJson(K_CARRITO, carrito); await cerrarSesionSupabase(); cambiarVista("catalogo"); forzarCerrarTodosModales(); });

function agregarAlCarrito(item, btnEl = null) {
  const tipo = item.tipo === "combo" ? "combo" : "libro";
  const costoCaramelos = obtenerPrecioCaramelos(item, tipo);
  carrito.push({ tipo, serial: item.serial || "SIN-SERIAL", titulo: item.titulo || "Sin título", autor: item.autor || "", precio: Number(item.precio) || 0, costoCaramelos });
  guardarJson(K_CARRITO, carrito);
  renderizarCarrito();

  const btnCar = $("btnAbrirCarrito");
  if (btnCar) {
    btnCar.classList.remove("carrito-pulso");
    void btnCar.offsetWidth;
    btnCar.classList.add("carrito-pulso");
  }
  mostrarToast(`✓ Agregado al carrito: ${item.titulo}`);

  if (btnEl) {
    const original = btnEl.textContent;
    btnEl.textContent = "✓ ¡Agregado!";
    btnEl.classList.add("btn-agregado");
    setTimeout(() => {
      btnEl.textContent = original;
      btnEl.classList.remove("btn-agregado");
    }, 1200);
  }
}

function renderizarCarrito() {
  setTexto("contadorCarrito", String(carrito.length));
  const lista = $("listaCarrito");
  const btnNormal = $("btnEnviarWhatsapp");
  const btnCaramelos = $("btnComprarCaramelos");
  const perfil = obtenerPerfilActual();
  const saldo = Number(perfil?.caramelos) || 0;

  if (!carrito.length) {
    if (lista) lista.innerHTML = `<p class="texto-gris">El carrito está vacío.</p>`;
    setTexto("totalCarrito", formatearPrecio(0));
    setTexto("totalCarritoCaramelos", "0");
    setTexto("estadoSaldoCarrito", "");
    if (btnNormal) btnNormal.disabled = true;
    if (btnCaramelos) btnCaramelos.disabled = true;
    return;
  }

  let subtotalPesos = 0;
  let subtotalCaramelos = 0;
  if (lista) {
    lista.innerHTML = carrito.map((it, i) => {
      const costo = obtenerPrecioCaramelos(it, it.tipo);
      subtotalPesos += Number(it.precio) || 0;
      subtotalCaramelos += costo;
      return `<div class="item-lista"><div><div class="libro-titulo">${esc(it.titulo)}</div><div class="libro-autor">${formatearPrecio(it.precio)} · ${iconoCarameloSvg()} ${costo}</div></div><button class="btn-mini" type="button" data-del-item="${i}">Quitar</button></div>`;
    }).join("");
    lista.querySelectorAll("[data-del-item]").forEach((b) => on(b, "click", () => { carrito.splice(Number(b.dataset.delItem), 1); guardarJson(K_CARRITO, carrito); renderizarCarrito(); }));
  }

  setTexto("totalCarrito", formatearPrecio(subtotalPesos));
  setTexto("totalCarritoCaramelos", String(subtotalCaramelos));

  if (esInvitado()) {
    setTexto("estadoSaldoCarrito", "Modo invitado: podés pedir por WhatsApp, pero no podés canjear ni acumular caramelos.");
    if (btnNormal) btnNormal.disabled = false;
    if (btnCaramelos) btnCaramelos.disabled = true;
    return;
  }

  if (btnNormal) btnNormal.disabled = false;
  if (saldo < subtotalCaramelos) {
    setTexto("estadoSaldoCarrito", `Te faltan ${subtotalCaramelos - saldo} caramelos (tenés ${saldo}).`);
    if (btnCaramelos) btnCaramelos.disabled = true;
  } else {
    setTexto("estadoSaldoCarrito", `Tenés ${saldo} caramelos disponibles.`);
    if (btnCaramelos) btnCaramelos.disabled = false;
  }
}

on("btnVaciarCarrito", "click", () => { carrito = []; guardarJson(K_CARRITO, carrito); renderizarCarrito(); });
on("btnEnviarWhatsapp", "click", () => {
  if (!carrito.length) return;
  const usuario = esInvitado() ? "Invitado" : (obtenerPerfilActual()?.nombre || "Lector");
  const agrupados = agruparItemsCarrito(carrito);
  const total = carrito.reduce((a, b) => a + (Number(b.precio) || 0), 0);
  const cantidadLibros = carrito.filter((it) => it.tipo !== "combo").length;
  const premioEstimado = esInvitado() ? 0 : cantidadLibros * PREMIO_COMPRA_LIBRO;
  const lineas = agrupados.map((g, i) => {
    const cantTxt = g.cantidad > 1 ? ` (x${g.cantidad})` : "";
    return `${i + 1}. ${g.titulo}${cantTxt} (${formatearPrecio(g.precioTotal)})`;
  });
  const msg = ["Hola! Quiero hacer este pedido en AXOLOTL LIBRARY:", `Usuario: ${usuario}`, "", ...lineas, "", `Total: ${formatearPrecio(total)}`, premioEstimado ? `Premio compra: +${premioEstimado} caramelos (${cantidadLibros} libro/s x ${PREMIO_COMPRA_LIBRO})` : ""].filter(Boolean).join("\n");
  window.open(`https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
});
on("btnComprarCaramelos", "click", () => {
  if (!carrito.length || esInvitado()) return;
  const usuario = obtenerPerfilActual()?.nombre || "Lector";
  const agrupados = agruparItemsCarrito(carrito);
  const totalCaramelos = carrito.reduce((a, b) => a + obtenerPrecioCaramelos(b, b.tipo), 0);
  const lineas = agrupados.map((g, i) => {
    const cantTxt = g.cantidad > 1 ? ` (x${g.cantidad})` : "";
    return `${i + 1}. ${g.titulo}${cantTxt} (${g.caramelosTotal} caramelos)`;
  });
  const msg = ["Hola! Quiero comprar con CARAMELOS en AXOLOTL LIBRARY:", `Usuario: ${usuario}`, "", ...lineas, "", `Total: ${totalCaramelos} caramelos`].join("\n");
  window.open(`https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
});

function renderizarEncuestas() {
  const key = claveUsuarioActual();
  const invitado = esInvitado();
  if (!encuestasRemotas.length) return setHtml("contenedorEncuestas", `<p class="texto-gris">No hay encuestas activas por ahora.</p>`);
  setHtml("contenedorEncuestas", encuestasRemotas.map((enc) => {
    const opciones = Array.isArray(enc.opciones) ? enc.opciones : [];
    const resp = respuestasEncuestasRemotas.find((r) => r.usuario_key === key && r.encuesta_id === enc.id);
    let controlHtml = "";
    if (resp) controlHtml = `<p class="texto-gris">Respondiste: <strong>${esc(formatearRespuestaEncuesta(resp.respuesta))}</strong> · ${resp.estado === "aprobado" ? "Aprobada." : "En revisión."}</p>`;
    else if (enc.tipo === "libre") controlHtml = `<form class="form-panel form-resp-libre" data-enc="${esc(enc.id)}"><input type="text" placeholder="Escribí tu respuesta..." required /><button class="btn-gris" type="submit">Enviar respuesta</button></form>`;
    else if (enc.tipo === "multiple") controlHtml = `<div class="fila-botones" style="flex-wrap:wrap;margin-top:8px">${opciones.map((op) => `<label class="chip-genero"><input type="checkbox" data-enc-chk="${esc(enc.id)}" value="${esc(op)}" /><span>${esc(op)}</span></label>`).join("")}</div><button class="btn-gris" type="button" data-enviar-multi="${esc(enc.id)}" style="margin-top:8px">Enviar selección</button>`;
    else controlHtml = `<div class="fila-botones" style="flex-wrap:wrap;margin-top:8px">${opciones.map((op) => `<button class="btn-gris" type="button" data-enc-unica="${esc(enc.id)}" data-op="${esc(op)}">${esc(op)}</button>`).join("")}</div>`;
    return `<div class="card-panel"><div class="libro-titulo">${esc(enc.pregunta)}</div>${controlHtml}</div>`;
  }).join(""));

  const guardarResp = async (encId, respuesta) => {
    const enc = encuestasRemotas.find((x) => x.id === encId);
    const perfil = obtenerPerfilActual();
    const registro = { id: Date.now() + "-" + Math.random().toString(16).slice(2), encuesta_id: encId, usuario_key: key, usuario_nombre: invitado ? "Invitado" : (perfil?.nombre || "Lector"), respuesta, premio: invitado ? 0 : (Number(enc?.premio) || PREMIO_ENCUESTA), estado: "pendiente" };
    const { error } = await supabase.from("respuestas_encuestas").insert(registro);
    if (error) return alert(`Error al guardar respuesta: ${error.message}`);
    respuestasEncuestasRemotas.unshift(registro);
    if (invitado) alert("Respuesta enviada. Como entraste como invitado, no vas a tener recompensa.");
    renderizarEncuestas();
    renderizarModeracionDev();
  };

  $("contenedorEncuestas")?.querySelectorAll("[data-enc-unica]").forEach((btn) => on(btn, "click", () => guardarResp(btn.dataset.encUnica, btn.dataset.op)));
  $("contenedorEncuestas")?.querySelectorAll("[data-enviar-multi]").forEach((btn) => on(btn, "click", () => {
    const encId = btn.dataset.enviarMulti;
    const ops = [...document.querySelectorAll(`input[data-enc-chk="${encId}"]:checked`)].map((x) => x.value);
    if (!ops.length) return alert("Elegí al menos una opción.");
    guardarResp(encId, ops);
  }));
  $("contenedorEncuestas")?.querySelectorAll(".form-resp-libre").forEach((form) => on(form, "submit", (e) => {
    e.preventDefault();
    const txt = (form.querySelector("input")?.value || "").trim();
    if (txt) guardarResp(form.dataset.enc, txt);
  }));
}

on("formAdminCrearEncuesta", "submit", async (e) => {
  e.preventDefault();
  if (!esAdminActual()) return;
  const pregunta = ($("adminEncPregunta")?.value || "").trim();
  const tipo = $("adminEncTipo")?.value || "multiple";
  const opciones = ($("adminEncOpciones")?.value || "").split(",").map((x) => x.trim()).filter(Boolean);
  const premio = Math.max(1, Number($("adminEncPremio")?.value) || PREMIO_ENCUESTA);
  if (!pregunta) return;
  if (tipo !== "libre" && opciones.length < 2) return setTexto("estadoEncuestaAdmin", "Ingresá al menos 2 opciones separadas por coma.");
  const enc = { id: "enc-" + Date.now(), pregunta, tipo, opciones, premio };
  const { error } = await supabase.from("encuestas").insert(enc);
  if (error) return setTexto("estadoEncuestaAdmin", `Error al publicar en Supabase: ${error.message}`);
  encuestasRemotas.unshift(enc);
  $("formAdminCrearEncuesta")?.reset();
  setTexto("estadoEncuestaAdmin", "Encuesta publicada correctamente.");
  renderizarEncuestas();
  renderizarModeracionDev();
});

on("formAporteLibro", "submit", async (e) => {
  e.preventDefault();
  const file = $("aporteArchivo")?.files?.[0];
  let archivoData = "";
  if (file) {
    if (file.size > 3_500_000) return setTexto("estadoAporte", "El archivo supera los 3.5 MB para guardado directo. Subilo a un enlace o reducí su tamaño.");
    try { archivoData = await archivoADataUrl(file); } catch {}
  }
  const invitado = esInvitado();
  const perfil = obtenerPerfilActual();
  const registro = { id: Date.now() + "-" + Math.random().toString(16).slice(2), usuario_key: claveUsuarioActual(), usuario_nombre: invitado ? "Invitado" : (perfil?.nombre || "Lector"), titulo: $("aporteTitulo")?.value.trim() || "", autor: $("aporteAutor")?.value.trim() || "", formato: $("aporteFormato")?.value.trim() || "", enlace: $("aporteEnlace")?.value.trim() || "", archivo_nombre: file?.name || "", archivo_data: archivoData, premio: invitado ? 0 : PREMIO_APORTE_LIBRO, estado: "pendiente" };
  const { error } = await supabase.from("aportes").insert(registro);
  if (error) return setTexto("estadoAporte", `Error al enviar: ${error.message}`);
  aportesRemotos.unshift(registro);
  $("formAporteLibro")?.reset();
  setTexto("estadoAporte", invitado ? "Aporte enviado. Como sos invitado, no vas a tener recompensa." : "Aporte enviado. El admin lo revisará y descargará.");
  renderizarAportesSupabase();
});

function renderizarAportesSupabase() {
  const cont = $("listaAportesSupabase");
  if (!cont) return;
  if (errorAportesSupabase) {
    cont.innerHTML = `<p class="texto-gris">Error al leer aportes de Supabase: ${esc(errorAportesSupabase)}</p><button class="btn-mini" type="button" id="btnRecargarAportes">Reintentar</button>`;
    on("btnRecargarAportes", "click", async () => { await cargarDatosSupabase(); renderizarAportesSupabase(); });
    return;
  }
  if (!aportesRemotos.length) {
    cont.innerHTML = `<p class="texto-gris">No hay aportes pendientes en Supabase.</p><button class="btn-mini" type="button" id="btnRecargarAportes">Actualizar lista</button>`;
    on("btnRecargarAportes", "click", async () => { await cargarDatosSupabase(); renderizarAportesSupabase(); });
    return;
  }
  cont.innerHTML = `<div class="fila-botones" style="margin-bottom:8px"><button class="btn-mini" type="button" id="btnRecargarAportes">Actualizar lista</button></div>` + aportesRemotos.map((a) => {
    const premio = Number(a.premio) || PREMIO_APORTE_LIBRO;
    const estado = a.estado || "pendiente";
    return `<div class="item-lista"><div><strong>${esc(a.titulo)}</strong> · <span class="texto-gris">${esc(a.autor)} (${esc(a.formato)}) · ${esc(estado)}</span><div class="texto-gris">Por: ${esc(resolverNombreUsuario(a))} ${a.enlace ? `· ${esc(a.enlace)}` : ""} ${a.archivo_nombre ? `· Archivo: ${esc(a.archivo_nombre)}` : ""}</div></div><div class="fila-botones">${a.archivo_data ? `<button class="btn-mini" type="button" data-descargar-aporte="${esc(a.id)}">Descargar</button>` : `<span class="texto-gris">Sin archivo</span>`}${estado !== "aprobado" && a.usuario_key !== "invitado" ? `<button class="btn-mini" type="button" data-aprobar-aporte="${esc(a.id)}">Aprobar (+${premio})</button>` : ""}<button class="btn-mini" type="button" data-cargar-aporte="${esc(a.id)}">Cargar a libros</button><button class="btn-mini" type="button" data-borrar-aporte="${esc(a.id)}">Eliminar</button></div></div>`;
  }).join("");
  on("btnRecargarAportes", "click", async () => { await cargarDatosSupabase(); renderizarAportesSupabase(); });
  cont.querySelectorAll("[data-descargar-aporte]").forEach((btn) => on(btn, "click", () => { const a = aportesRemotos.find((x) => String(x.id) === String(btn.dataset.descargarAporte)); if (a) descargarArchivoAporte(a); }));
  cont.querySelectorAll("[data-aprobar-aporte]").forEach((btn) => on(btn, "click", async () => {
    if (!esAdminActual()) return;
    const id = btn.dataset.aprobarAporte;
    const a = aportesRemotos.find((x) => String(x.id) === String(id));
    if (!a) return;
    const { error } = await supabase.from("aportes").update({ estado: "aprobado" }).eq("id", id);
    if (error) return alert(`No se pudo aprobar el aporte: ${error.message}`);
    a.estado = "aprobado";
    if (a.usuario_key !== "invitado") await ajustarCaramelos(a.usuario_key, Number(a.premio) || PREMIO_APORTE_LIBRO, `Aporte aprobado: ${a.titulo}`);
    renderizarAportesSupabase();
  }));
  cont.querySelectorAll("[data-cargar-aporte]").forEach((btn) => on(btn, "click", () => {
    const a = aportesRemotos.find((x) => String(x.id) === String(btn.dataset.cargarAporte));
    if (!a) return;
    setTexto("tituloFormLibro", `Completar aporte: ${a.titulo}`);
    if ($("devTitulo")) $("devTitulo").value = a.titulo || "";
    if ($("devAutor")) $("devAutor").value = a.autor || "";
    if ($("devFormato")) $("devFormato").value = a.formato || "";
    if ($("devSinopsis")) $("devSinopsis").value = a.enlace || "";
    $("formDevLibro")?.scrollIntoView({ behavior: "smooth" });
  }));
  cont.querySelectorAll("[data-borrar-aporte]").forEach((btn) => on(btn, "click", async () => {
    if (!esAdminActual()) return;
    const id = btn.dataset.borrarAporte;
    const { error } = await supabase.from("aportes").delete().eq("id", id);
    if (error) return alert(`No se pudo eliminar: ${error.message}`);
    aportesRemotos = aportesRemotos.filter((x) => String(x.id) !== String(id));
    renderizarAportesSupabase();
  }));
}

function renderizarChipsGenerosLibro() {
  const cont = $("listaCategoriasLibro");
  if ($("devCategoria")) $("devCategoria").value = categoriasLibroSeleccionadas.join(", ");
  if (!cont) return;
  cont.innerHTML = categoriasLibroSeleccionadas.map((g) => `<button class="btn-mini" type="button" data-quitar-gen="${esc(g)}">${esc(g)} ✕</button>`).join("");
  cont.querySelectorAll("[data-quitar-gen]").forEach((b) => on(b, "click", () => { categoriasLibroSeleccionadas = categoriasLibroSeleccionadas.filter((x) => x !== b.dataset.quitarGen); renderizarChipsGenerosLibro(); }));
}
on("btnAgregarCategoriaLibro", "click", () => {
  const g = ($("devCategoriaInput")?.value || "").trim();
  if (!g) return;
  if (!categoriasLibroSeleccionadas.some((x) => x.toLowerCase() === g.toLowerCase())) categoriasLibroSeleccionadas.push(g);
  if ($("devCategoriaInput")) $("devCategoriaInput").value = "";
  renderizarChipsGenerosLibro();
});

on("btnAdjuntarPortadaMobile", "click", () => {
  if (!esAdminActual()) return;
  $("devPortadaArchivo")?.click();
});

on("devPortadaArchivo", "change", async () => {
  const file = $("devPortadaArchivo")?.files?.[0];
  if (!file) return;
  if (file.size > 2_500_000) {
    mostrarToast("Elegí una imagen de menos de 2.5 MB");
    return;
  }
  try {
    const dataUrl = await archivoADataUrl(file);
    if ($("devPortada")) $("devPortada").value = dataUrl;
    const span = $("nombrePortadaAdjunta");
    if (span) {
      span.textContent = `Portada adjunta: ${file.name}`;
      span.hidden = false;
    }
    mostrarToast("Portada adjuntada");
  } catch {
    mostrarToast("No se pudo leer la imagen");
  }
});

function renderizarCombosAdmin() {
  const cont = $("listaCombosAdmin");
  if (!cont) return;
  cont.innerHTML = combosBase.length ? combosBase.map((p) => `<div class="item-lista"><div><strong>[${esc(p.serial)}]</strong> ${esc(p.titulo)} · <span class="texto-gris">${formatearPrecio(p.precio)}</span></div><button class="btn-mini" type="button" data-edit-combo="${esc(p.serial)}">Editar</button></div>`).join("") : `<p class="texto-gris">Sin combos todavía.</p>`;
  cont.querySelectorAll("[data-edit-combo]").forEach((btn) => on(btn, "click", () => {
    const p = combosBase.find((x) => x.serial === btn.dataset.editCombo);
    if (!p) return;
    setTexto("tituloFormCombo", `Editando pack: ${p.serial}`);
    if ($("comboSerial")) $("comboSerial").value = p.serial || "";
    if ($("comboTitulo")) $("comboTitulo").value = p.titulo || "";
    if ($("comboSeriales")) $("comboSeriales").value = p.descripcion || "";
    if ($("comboPortada")) $("comboPortada").value = p.portada || "";
    if ($("comboPrecio")) $("comboPrecio").value = p.precio ?? "";
    if ($("comboCaramelos")) $("comboCaramelos").value = obtenerPrecioCaramelos(p, "combo");
  }));
}
on("btnLimpiarCombo", "click", () => { $("formDevCombo")?.reset(); setTexto("tituloFormCombo", "Nuevo pack"); });
on("btnEliminarCombo", "click", async () => {
  if (!esAdminActual()) return;
  const s = ($("comboSerial")?.value || "").trim();
  if (!s) return;
  await supabase.from("combos").delete().eq("serial", s);
  combosBase = await obtenerCombos();
  renderizarCombosAdmin();
  aplicarFiltros();
  $("formDevCombo")?.reset();
});

function renderizarRanking() {
  const ordenados = obtenerRankingOrdenado();
  setHtml("listaRanking", ordenados.length ? ordenados.map((u, i) => {
    const puesto = i + 1;
    const { aro, nombre } = clasesTop(puesto);
    const display = resolverNombreUsuario(u);
    const foto = u.foto || avatarPorDefecto(display);
    const fallback = avatarPorDefecto(display);
    return `<div class="ranking-fila"><div class="ranking-izq"><strong>#${puesto}</strong><img class="avatar-comentario ${aro}" src="${esc(foto)}" alt="${esc(display)}" onerror="this.onerror=null;this.src='${esc(fallback)}';" /><span class="${nombre}">${esc(display)}</span></div><strong>${Number(u.caramelos) || 0}</strong></div>`;
  }).join("") : `<p class="texto-gris">Todavía no hay usuarios en el ranking.</p>`);
}

function renderizarNotificaciones() {
  const key = claveUsuarioActual();
  const lista = key ? notificaciones.filter((n) => n.key === key) : [];
  setOculto("dotNotif", !lista.some((n) => !n.leida));
  setHtml("listaNotifDropdown", lista.length ? lista.map((n) => `<div class="item-lista"><div>${n.cantidad > 0 ? `<strong>+${n.cantidad} caramelos</strong> · ` : ""}${esc(n.motivo)}</div></div>`).join("") : `<p class="texto-gris">Sin notificaciones.</p>`);
}
on("btnToggleNotif", "click", (e) => {
  e.stopPropagation();
  const dd = $("dropdownNotif"); if (!dd) return;
  const abrir = dd.hidden; dd.hidden = !abrir;
  if (abrir) { const key = claveUsuarioActual(); notificaciones.forEach((n) => { if (n.key === key) n.leida = true; }); guardarJson(K_NOTIFS, notificaciones); renderizarNotificaciones(); }
});
on("btnLimpiarNotif", "click", () => { notificaciones = []; guardarJson(K_NOTIFS, notificaciones); renderizarNotificaciones(); });

function renderizarMovimientosGenerales() {
  const cont = $("listaMovimientosGenerales");
  if (!cont) return;
  const q = ($("filtroMovimientosAdmin")?.value || "").trim().toLowerCase();
  const filtrados = movimientos.filter((m) => !q || `${m.nombre} ${m.key} ${m.motivo}`.toLowerCase().includes(q));
  cont.innerHTML = filtrados.length ? filtrados.map((m) => `<div class="item-lista"><div><strong>${esc(resolverNombreUsuario(m))}</strong> (${m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}) · ${esc(m.motivo)}<div class="texto-gris">${esc(m.fecha)} (${esc(tiempoRelativo(m.iso))})</div></div><button class="btn-mini" type="button" data-ver-perfil="${esc(m.key)}">Ver perfil</button></div>`).join("") : `<p class="texto-gris">Sin movimientos.</p>`;
  cont.querySelectorAll("[data-ver-perfil]").forEach((btn) => on(btn, "click", () => abrirInspeccionPerfil(btn.dataset.verPerfil)));
}
on("filtroMovimientosAdmin", "input", renderizarMovimientosGenerales);
on("btnLimpiarMovimientosGenerales", "click", () => {
  if (!confirm("¿Seguro que querés limpiar todos los movimientos generales guardados?")) return;
  movimientos = [];
  guardarJson(K_MOVIMIENTOS, movimientos);
  renderizarMovimientosGenerales();
});

function filtrarUsuariosSimilares(texto) {
  const q = String(texto || "").trim().toLowerCase();
  if (!q) return [];
  return usuarios.filter((u) => `${u.nombre || ""} ${u.email || ""} ${u.key || ""}`.toLowerCase().includes(q));
}
function sincronizarRolEnSelect(valorUsuario) {
  const sel = $("adminRolTarget");
  if (!sel) return;
  const q = String(valorUsuario || "").trim().toLowerCase();
  const u = usuarios.find((x) => x.key === q || String(x.nombre || "").trim().toLowerCase() === q || String(x.email || "").trim().toLowerCase() === q);
  if (u) {
    const rolActual = String(u.rol || "cliente").toLowerCase();
    sel.value = rolActual === "admin" ? "admin" : "cliente";
  }
}
function renderizarSugerenciasCaramelos() {
  const input = $("adminUsuarioTarget"); const cont = $("sugerenciasCaramelosAdmin");
  if (!input || !cont) return;
  const matches = filtrarUsuariosSimilares(input.value);
  if (!matches.length) { cont.hidden = true; cont.innerHTML = ""; return; }
  cont.hidden = false;
  cont.innerHTML = matches.map((u) => `<div class="item-lista" style="cursor:pointer" data-pick-caramelos="${esc(u.nombre || u.key)}"><div><strong>${esc(resolverNombreUsuario(u))}</strong> <span class="texto-gris">(${esc(u.rol || "cliente")})</span></div><span>${Number(u.caramelos) || 0} car.</span></div>`).join("");
  cont.querySelectorAll("[data-pick-caramelos]").forEach((el) => on(el, "click", () => {
    input.value = el.dataset.pickCaramelos;
    sincronizarRolEnSelect(input.value);
    cont.hidden = true;
  }));
}
function renderizarSugerenciasPerfil() {
  const input = $("devBuscarPerfil"); const cont = $("sugerenciasPerfilAdmin");
  if (!input || !cont) return;
  const matches = filtrarUsuariosSimilares(input.value);
  if (!matches.length) { cont.hidden = true; cont.innerHTML = ""; return; }
  cont.hidden = false;
  cont.innerHTML = matches.map((u) => `<div class="item-lista" style="cursor:pointer" data-pick-perfil="${esc(u.key)}"><div><strong>${esc(resolverNombreUsuario(u))}</strong></div><button class="btn-mini" type="button">Abrir</button></div>`).join("");
  cont.querySelectorAll("[data-pick-perfil]").forEach((el) => on(el, "click", () => { cont.hidden = true; abrirInspeccionPerfil(el.dataset.pickPerfil); }));
}
on("adminUsuarioTarget", "input", () => { renderizarSugerenciasCaramelos(); sincronizarRolEnSelect($("adminUsuarioTarget")?.value); });
on("adminUsuarioTarget", "focus", () => { renderizarSugerenciasCaramelos(); sincronizarRolEnSelect($("adminUsuarioTarget")?.value); });

function renderizarPerfilesAdmin() {
  const cont = $("listaPerfilesAdmin"); if (!cont) return;
  const q = ($("devBuscarPerfil")?.value || "").trim().toLowerCase();
  const filtrados = usuarios.filter((u) => !q || `${u.nombre} ${u.email} ${u.key}`.toLowerCase().includes(q));
  cont.innerHTML = filtrados.length ? filtrados.map((u) => `<div class="item-lista"><div><strong>${esc(resolverNombreUsuario(u))}</strong><div class="texto-gris">Rol: ${esc(u.rol || "cliente")} · Caramelos: ${Number(u.caramelos) || 0}</div></div><button class="btn-gris" type="button" data-inspeccionar="${esc(u.key)}">Ver actividad</button></div>`).join("") : `<p class="texto-gris">Sin usuarios.</p>`;
  cont.querySelectorAll("[data-inspeccionar]").forEach((btn) => on(btn, "click", () => abrirInspeccionPerfil(btn.dataset.inspeccionar)));
}
on("devBuscarPerfil", "input", () => { renderizarPerfilesAdmin(); renderizarSugerenciasPerfil(); });
on("devBuscarPerfil", "focus", renderizarSugerenciasPerfil);

function abrirInspeccionPerfil(key) {
  const u = usuarios.find((x) => x.key === key); if (!u) return;
  const coms = comentariosRemotos.filter((c) => c.usuario_key === key && c.estado === "aprobado");
  const encs = respuestasEncuestasRemotas.filter((r) => r.usuario_key === key);
  const movs = movimientos.filter((m) => m.key === key);
  const comps = comprasManuales.filter((c) => c.key === key);
  const encMap = new Map(encuestasRemotas.map((e) => [String(e.id), e]));

  setHtml("contenidoInspeccionPerfil", `
    <h2 class="subtitulo">${esc(resolverNombreUsuario(u))}</h2>
    <p class="texto-gris">${Number(u.caramelos) || 0} caramelos</p>

    <div class="card-panel" style="margin-top:8px">
      <h3>Compras (${comps.length})</h3>
      ${comps.map((c) => `<div class="item-lista"><div><strong>${esc(c.libro)}</strong><div class="texto-gris">${esc(c.fecha)}</div></div><strong>+${Number(c.caramelos) || 0} car.</strong></div>`).join("") || `<p class="texto-gris">Sin compras registradas.</p>`}
      ${esAdminActual() ? `
        <form id="formAgregarCompraPerfil" class="form-panel" style="margin-top:8px">
          <input id="compraLibroInput" type="text" placeholder="Libro que compró (ej: La soledad)" required />
          <input id="compraCaramelosInput" type="number" value="${PREMIO_COMPRA_LIBRO}" placeholder="Caramelos sumados (ej: 700)" required />
          <button class="btn-blanco" type="submit">Agregar compra y sumar caramelos</button>
        </form>
      ` : ""}
    </div>

    <div class="card-panel" style="margin-top:8px"><h3>Movimientos (${movs.length})</h3>${movs.map((m) => `<div class="item-lista">${m.cantidad} · ${esc(m.motivo)}</div>`).join("") || `<p class="texto-gris">Sin movimientos.</p>`}</div>
    <div class="card-panel" style="margin-top:8px"><h3>Comentarios (${coms.length})</h3>${coms.map((c) => `<div class="item-lista">${esc(c.texto)}</div>`).join("") || `<p class="texto-gris">Sin comentarios.</p>`}</div>
    <div class="card-panel" style="margin-top:8px"><h3>Encuestas (${encs.length})</h3>${encs.map((r) => { const enc = encMap.get(String(r.encuesta_id)); return `<div class="item-lista"><div><strong>${esc(enc?.pregunta || `Encuesta #${r.encuesta_id}`)}</strong><div class="texto-gris">Respuesta: ${esc(formatearRespuestaEncuesta(r.respuesta))} (${esc(r.estado)})</div></div></div>`; }).join("") || `<p class="texto-gris">Sin encuestas.</p>`}</div>
  `);

  on("formAgregarCompraPerfil", "submit", async (e) => {
    e.preventDefault();
    if (!esAdminActual()) return;
    const libro = ($("compraLibroInput")?.value || "").trim();
    const cant = Number($("compraCaramelosInput")?.value) || 0;
    if (!libro) return;
    comprasManuales.unshift({
      id: Date.now() + "-" + Math.random().toString(16).slice(2),
      key: u.key,
      libro,
      caramelos: cant,
      fecha: new Date().toLocaleString("es-AR")
    });
    guardarJson(K_COMPRAS_MANUALES, comprasManuales);
    await ajustarCaramelos(u.key, cant, `Compra manual: ${libro}`);
    abrirInspeccionPerfil(u.key);
  });

  abrirModal($("modalInspeccionPerfil"));
}

function renderizarResultadosDevLibros() {
  const cont = $("resultadosDevLibros"); if (!cont) return;
  const q = ($("devBuscarLibro")?.value || "").trim().toLowerCase();
  const filtrados = librosBase.filter((l) => !q || `${l.serial} ${l.titulo} ${l.autor}`.toLowerCase().includes(q));
  cont.innerHTML = filtrados.length ? filtrados.map((l) => `<div class="item-lista"><div><strong>[${esc(l.serial)}]</strong> ${esc(l.titulo)} — <span class="texto-gris">${esc(l.autor)} (${formatearPrecio(l.precio)} · ${obtenerPrecioCaramelos(l, "libro")} car.)</span></div><button class="btn-mini" type="button" data-editar-libro="${esc(l.serial)}">Editar</button></div>`).join("") : `<p class="texto-gris">No se encontraron libros.</p>`;
  cont.querySelectorAll("[data-editar-libro]").forEach((btn) => on(btn, "click", () => {
    const l = librosBase.find((x) => x.serial === btn.dataset.editarLibro); if (!l) return;
    setTexto("tituloFormLibro", `Editando: ${l.serial}`);
    if ($("devSerial")) $("devSerial").value = l.serial || "";
    if ($("devTitulo")) $("devTitulo").value = l.titulo || "";
    if ($("devAutor")) $("devAutor").value = l.autor || "";
    categoriasLibroSeleccionadas = parsearGeneros(l.categoria);
    renderizarChipsGenerosLibro();
    if ($("devFormato")) $("devFormato").value = l.formato || "";
    if ($("devPrecio")) $("devPrecio").value = l.precio ?? "";
    if ($("devCaramelos")) $("devCaramelos").value = obtenerPrecioCaramelos(l, "libro");
    if ($("devPortada")) $("devPortada").value = l.portada || "";
    if ($("nombrePortadaAdjunta")) { $("nombrePortadaAdjunta").textContent = ""; $("nombrePortadaAdjunta").hidden = true; }
    if ($("devSinopsis")) $("devSinopsis").value = l.sinopsis || "";
  }));
}
on("devBuscarLibro", "input", renderizarResultadosDevLibros);
on("btnLimpiarFormLibro", "click", () => {
  $("formDevLibro")?.reset();
  categoriasLibroSeleccionadas = [];
  renderizarChipsGenerosLibro();
  if ($("nombrePortadaAdjunta")) { $("nombrePortadaAdjunta").textContent = ""; $("nombrePortadaAdjunta").hidden = true; }
  setTexto("tituloFormLibro", "Añadir libro nuevo");
});

on("formDevLibro", "submit", async (e) => {
  e.preventDefault();
  if (!esAdminActual()) return;
  const pendienteInput = ($("devCategoriaInput")?.value || "").trim();
  if (pendienteInput && !categoriasLibroSeleccionadas.some((x) => x.toLowerCase() === pendienteInput.toLowerCase())) categoriasLibroSeleccionadas.push(pendienteInput);
  const serial = $("devSerial")?.value.trim() || "";
  await guardarLibro({ serial, titulo: $("devTitulo")?.value.trim() || "", autor: $("devAutor")?.value.trim() || "", categoria: categoriasLibroSeleccionadas.join(", ") || "General", formato: $("devFormato")?.value.trim() || "PDF", precio: Number($("devPrecio")?.value) || 0, portada: $("devPortada")?.value.trim() || PORTADA_POR_DEFECTO, sinopsis: $("devSinopsis")?.value.trim() || "" });
  guardarPrecioCaramelos("libro", serial, Number($("devCaramelos")?.value) || 0);
  librosBase = await obtenerLibros();
  categoriasLibroSeleccionadas = [];
  renderizarChipsGenerosLibro();
  llenarCategorias();
  aplicarFiltros();
  renderizarResultadosDevLibros();
  $("formDevLibro")?.reset();
  if ($("nombrePortadaAdjunta")) { $("nombrePortadaAdjunta").textContent = ""; $("nombrePortadaAdjunta").hidden = true; }
  setTexto("tituloFormLibro", "Añadir libro nuevo");
});

on("btnEliminarLibroDev", "click", async () => {
  if (!esAdminActual()) return;
  const s = ($("devSerial")?.value || "").trim(); if (!s) return;
  await eliminarLibroPorSerial(s);
  guardarPrecioCaramelos("libro", s, 0);
  librosBase = await obtenerLibros();
  llenarCategorias();
  aplicarFiltros();
  renderizarResultadosDevLibros();
});

on("formDevCombo", "submit", async (e) => {
  e.preventDefault();
  if (!esAdminActual()) return;
  const serial = ($("comboSerial")?.value || "").trim();
  await guardarCombo({ serial, titulo: ($("comboTitulo")?.value || "").trim(), descripcion: ($("comboSeriales")?.value || "").trim(), portada: ($("comboPortada")?.value || "").trim() || PORTADA_POR_DEFECTO, precio: Number($("comboPrecio")?.value) || 0 });
  guardarPrecioCaramelos("combo", serial, Number($("comboCaramelos")?.value) || 0);
  combosBase = await obtenerCombos();
  renderizarCombosAdmin();
  aplicarFiltros();
  $("formDevCombo")?.reset();
  setTexto("tituloFormCombo", "Nuevo pack");
});

on("formAdminCaramelos", "submit", async (e) => {
  e.preventDefault();
  if (!esAdminActual()) return;
  const target = ($("adminUsuarioTarget")?.value || "").trim().toLowerCase();
  const cant = Number($("adminCaramelosCant")?.value) || 0;
  const motivo = ($("adminMotivo")?.value || "").trim() || "Ajuste";
  const u = usuarios.find((x) => x.key === target || String(x.nombre || "").trim().toLowerCase() === target || String(x.email || "").trim().toLowerCase() === target);
  const rol = $("adminRolTarget")?.value || u?.rol || "cliente";
  if (u?.id) {
    try { await supabase.from("perfiles").update({ rol }).eq("id", u.id); } catch {}
    u.rol = rol;
    guardarJson(K_USUARIOS, usuarios);
  }
  await ajustarCaramelos(target, cant, motivo);
  setOculto("sugerenciasCaramelosAdmin", true);
  renderizarPerfilesAdmin();
  $("formAdminCaramelos")?.reset();
});

function renderizarModeracionDev() {
  const listaEnc = $("listaEncuestasAdmin");
  if (listaEnc) {
    listaEnc.innerHTML = encuestasRemotas.length ? encuestasRemotas.map((enc) => `<div class="item-lista"><div><strong>${esc(enc.pregunta)}</strong> <span class="texto-gris">(${esc(enc.tipo || "multiple")})</span></div><button class="btn-gris" type="button" data-del-enc="${esc(enc.id)}">Eliminar</button></div>`).join("") : `<p class="texto-gris">Sin encuestas publicadas.</p>`;
    listaEnc.querySelectorAll("[data-del-enc]").forEach((btn) => on(btn, "click", async () => {
      if (!esAdminActual()) return;
      const id = btn.dataset.delEnc;
      await supabase.from("encuestas").delete().eq("id", id);
      encuestasRemotas = encuestasRemotas.filter((x) => x.id !== id);
      renderizarEncuestas();
      renderizarModeracionDev();
    }));
  }

  const cola = $("colaModeracionAdmin"); if (!cola) return;
  const encMap = new Map(encuestasRemotas.map((e) => [String(e.id), e]));
  const pendCom = comentariosRemotos.filter((c) => c.estado === "pendiente").map((c) => ({ tipo: "com", id: c.id, key: c.usuario_key, premio: Number(c.premio) || 0, titulo: `Comentario (${c.serial || c.serial_libro || "SIN-SERIAL"}) · ${resolverNombreUsuario(c)}`, detalle: c.texto }));
  const pendResp = respuestasEncuestasRemotas.filter((r) => r.estado === "pendiente").map((r) => { const enc = encMap.get(String(r.encuesta_id)); return { tipo: "enc", id: r.id, key: r.usuario_key, premio: Number(r.premio) || 0, titulo: `Encuesta: ${enc?.pregunta || `#${r.encuesta_id}`} · ${resolverNombreUsuario(r)}`, detalle: `Respuesta: ${formatearRespuestaEncuesta(r.respuesta)}` }; });
  const todos = [...pendCom, ...pendResp];
  cola.innerHTML = todos.length ? todos.map((t) => `<div class="item-lista"><div><strong>${esc(t.titulo)}</strong><div class="texto-gris">${esc(t.detalle)}</div></div><div class="fila-botones"><button class="btn-blanco" type="button" data-aprobar="${t.tipo}:${esc(t.id)}">Autorizar${t.premio ? ` (+${t.premio})` : ""}</button><button class="btn-gris" type="button" data-rechazar="${t.tipo}:${esc(t.id)}">Rechazar</button></div></div>`).join("") : `<p class="texto-gris">Sin pendientes.</p>`;

  const resolver = async (tag, aprobar) => {
    if (!esAdminActual()) return;
    const [tipo, id] = tag.split(":");
    const estado = aprobar ? "aprobado" : "rechazado";
    if (tipo === "com") {
      const it = comentariosRemotos.find((x) => String(x.id) === String(id)); if (!it) return;
      const { error } = await supabase.from("comentarios").update({ estado }).eq("id", id);
      if (error) return alert(`No se pudo actualizar comentario: ${error.message}`);
      it.estado = estado;
      if (aprobar && it.usuario_key !== "invitado" && Number(it.premio) > 0) await ajustarCaramelos(it.usuario_key, it.premio, `Comentario aprobado (${it.serial || it.serial_libro || "SIN-SERIAL"})`);
      renderizarHistorialComentariosPerfil();
    } else if (tipo === "enc") {
      const it = respuestasEncuestasRemotas.find((x) => String(x.id) === String(id)); if (!it) return;
      const { error } = await supabase.from("respuestas_encuestas").update({ estado }).eq("id", id);
      if (error) return alert(`No se pudo actualizar encuesta: ${error.message}`);
      it.estado = estado;
      if (aprobar && it.usuario_key !== "invitado" && Number(it.premio) > 0) await ajustarCaramelos(it.usuario_key, it.premio, "Encuesta aprobada");
    }
    renderizarEncuestas();
    renderizarModeracionDev();
  };
  cola.querySelectorAll("[data-aprobar]").forEach((btn) => on(btn, "click", () => resolver(btn.dataset.aprobar, true)));
  cola.querySelectorAll("[data-rechazar]").forEach((btn) => on(btn, "click", () => resolver(btn.dataset.rechazar, false)));
}

function requiereBotonWhatsappEncargado(texto = "") {
  return /(persona real|humano|empleado|encargado|dueñ|atenci[oó]n humana|hablar con alguien|asesor|reembolso|devoluci[oó]n|queja|probar|prueba|corrupto|combo|pack|descuento)/i.test(texto);
}

function construirUrlWhatsappEncargado(consulta = "") {
  const texto = `Hola, vengo de Axolotl Library en la web y deseo consultar con el encargado: ${consulta}`;
  return `https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(texto)}`;
}

function limpiarRespuestaMel(texto = "") {
  return String(texto || "")
    .replace(/\bserial\s*:?\s*[A-Z0-9_-]+\b/gi, "")
    .replace(/\[\s*[A-Z]{1,6}[-_ ]?\d+[A-Z0-9_-]*\s*\]/gi, "")
    .replace(/\(\s*[A-Z]{1,6}[-_ ]?\d+[A-Z0-9_-]*\s*\)/gi, "")
    .replace(/\bAX[-_ ]?\d+\b/gi, "")
    .replace(/\s*\|\s*\d+\s*car(?:amelos)?\.?/gi, "")
    .replace(/\b\d+\s*caracteres\b/gi, "")
    .replace(/\$\s*[\d.,]+/g, "")
    .replace(/\b(consultar|consultá|consulte)\s+(disponibilidad|existencia|stock)[^.?!]*[.?!]?/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function escaparRegex(str = "") {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function enlazarTitulosLibrosEnRespuestaMel(texto = "") {
  const limpio = limpiarRespuestaMel(texto);
  const candidatos = librosBase
    .filter((l) => String(l?.titulo || "").trim().length >= 3)
    .sort((a, b) => String(b.titulo).length - String(a.titulo).length);

  if (!candidatos.length) return esc(limpio);

  const mapaTitulos = new Map();
  for (const l of candidatos) {
    const titulo = String(l.titulo).trim();
    const key = titulo.toLowerCase();
    if (!mapaTitulos.has(key)) mapaTitulos.set(key, l);
  }

  const patrones = [...mapaTitulos.keys()].slice(0, 120).map((t) => escaparRegex(t));
  if (!patrones.length) return esc(limpio);

  const regex = new RegExp(`(?<![\\p{L}\\p{N}])(${patrones.join("|")})(?![\\p{L}\\p{N}])`, "giu");

  let resultado = "";
  let ultimoIndice = 0;

  for (const match of limpio.matchAll(regex)) {
    const inicio = match.index ?? 0;
    const encontrado = match[0] || "";
    const libro = mapaTitulos.get(encontrado.toLowerCase());

    resultado += esc(limpio.slice(ultimoIndice, inicio));
    if (libro) {
      resultado += `<button type="button" class="link-auth-inline" data-mel-libro="${esc(libro.serial || libro.titulo)}">${esc(encontrado)}</button>`;
    } else {
      resultado += esc(encontrado);
    }
    ultimoIndice = inicio + encontrado.length;
  }

  resultado += esc(limpio.slice(ultimoIndice));
  return resultado;
}

function construirContextoCatalogoParaMel(consulta = "") {
  const q = consulta.toLowerCase();
  const coincidencias = librosBase
    .filter((l) => `${l.titulo || ""} ${l.autor || ""} ${l.categoria || ""}`.toLowerCase().includes(q))
    .slice(0, 12);
  const baseLibros = (coincidencias.length ? coincidencias : librosBase.slice(0, 20))
    .map((l) => `${l.titulo || "Sin título"} - ${l.autor || "Autor"}`);
  const baseCombos = combosBase.slice(0, 10)
    .map((c) => `PACK ${c.titulo || "Pack"}`);
  return [...baseLibros, ...baseCombos].join(" | ");
}

on("chatIALista", "click", (e) => {
  const btn = e.target.closest("[data-mel-libro]");
  if (!btn) return;
  const ref = String(btn.dataset.melLibro || "").trim().toLowerCase();
  const libro = librosBase.find(
    (l) =>
      String(l.serial || "").trim().toLowerCase() === ref ||
      String(l.titulo || "").trim().toLowerCase() === ref
  );
  if (!libro) return;
  cambiarSeccionCatalogo("libros");
  setOculto("panelIA", true);
  abrirDetalleLibro(libro);
});

on("btnAbrirIA", "click", () => setOculto("panelIA", !$("panelIA").hidden));
on("btnCerrarIA", "click", () => setOculto("panelIA", true));
on("formIA", "submit", async (e) => {
  e.preventDefault();
  const q = ($("inputIA")?.value || "").trim();
  const lista = $("chatIALista");
  if (!q || !lista) return;
  lista.innerHTML += `<div style="text-align:right"><strong>Usted:</strong> ${esc(q)}</div>`;
  if ($("inputIA")) $("inputIA").value = "";

  if (/(persona real|humano|empleado|encargado|dueñ|atenci[oó]n humana|hablar con alguien|asesor)/i.test(q)) {
    const urlWa = construirUrlWhatsappEncargado(q);
    lista.innerHTML += `<div class="texto-gris" style="color:#e5e5e5"><strong>Mel:</strong> Puede comunicarse con el encargado por <a class="link-auth-inline" href="${urlWa}" target="_blank" rel="noopener noreferrer">WhatsApp</a>.</div>`;
    lista.scrollTop = lista.scrollHeight;
    return;
  }

  const cargando = document.createElement("div");
  cargando.className = "texto-gris";
  cargando.textContent = "Mel...";
  lista.appendChild(cargando);
  lista.scrollTop = lista.scrollHeight;

  const contextoCatalogo = construirContextoCatalogoParaMel(q);

  try {
    const clienteSupabase = window.supabaseClient || supabase;
    const { data, error } = await clienteSupabase.functions.invoke("asistente-ia", {
      body: {
        prompt: q,
        contextoCatalogo,
        reglasMel: REGLAS_MEL
      }
    });
    cargando.remove();
    const resp = error
      ? "No disponible en este momento."
      : (data?.respuesta || "Sin respuesta.");
    const respHtml = error ? esc(resp) : enlazarTitulosLibrosEnRespuestaMel(resp);
    const botonExtra = requiereBotonWhatsappEncargado(q)
      ? ` Puede comunicarse con el encargado por <a class="link-auth-inline" href="${construirUrlWhatsappEncargado(q)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>.`
      : "";
    lista.innerHTML += `<div class="texto-gris" style="color:#e5e5e5"><strong>Mel:</strong> ${respHtml}${botonExtra}</div>`;
  } catch {
    cargando.remove();
    lista.innerHTML += `<div class="texto-gris" style="color:#e5e5e5"><strong>Mel:</strong> Error de conexión. Puede comunicarse con el encargado por <a class="link-auth-inline" href="${construirUrlWhatsappEncargado(q)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>.</div>`;
  }
  lista.scrollTop = lista.scrollHeight;
});

const { data } = await supabase.auth.getSession();
await sincronizarSesionSupabase(data?.session);
supabase.auth.onAuthStateChange((event, session) => {
  sincronizarSesionSupabase(session);
  if (event === "PASSWORD_RECOVERY") {
    setTexto("estadoNuevaPassword", "");
    forzarCerrarTodosModales();
    setOculto("backdropGeneral", false);
    setOculto("modalNuevaPassword", false);
  }
});
await iniciar();
