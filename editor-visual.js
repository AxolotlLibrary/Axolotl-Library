import { guardarLibro } from "./supabase-client.js";

const form = document.getElementById("formLibroSupabase");
const estado = document.getElementById("estadoEditor");

const campos = {
  serial: document.getElementById("serial"),
  precio: document.getElementById("precio"),
  titulo: document.getElementById("titulo"),
  autor: document.getElementById("autor"),
  formato: document.getElementById("formato"),
  categoria: document.getElementById("categoria"),
  portada: document.getElementById("portada"),
  sinopsis: document.getElementById("sinopsis")
};

function actualizarVistaPrevia() {
  document.getElementById("prevSerial").textContent =
    `SERIAL: ${campos.serial.value.trim() || "—"}`;
  document.getElementById("prevTitulo").textContent =
    campos.titulo.value.trim() || "Título del libro";
  document.getElementById("prevAutor").textContent =
    campos.autor.value.trim() || "Autor no especificado";
  document.getElementById("prevPrecio").textContent =
    `$${Number(campos.precio.value || 0).toLocaleString("es-AR")}`;
  document.getElementById("prevPortada").src =
    campos.portada.value.trim() || "portadas/sin-portada.webp";
}

Object.values(campos).forEach((el) => {
  el?.addEventListener("input", actualizarVistaPrevia);
  el?.addEventListener("change", actualizarVistaPrevia);
});

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  estado.textContent = "Guardando en Supabase...";

  const libro = {
    serial: campos.serial.value.trim(),
    titulo: campos.titulo.value.trim(),
    autor: campos.autor.value.trim() || "Autor no especificado",
    categoria: campos.categoria.value.trim(),
    formato: campos.formato.value,
    precio: Number(campos.precio.value) || 0,
    portada: campos.portada.value.trim() || "portadas/sin-portada.webp",
    sinopsis: campos.sinopsis.value.trim()
  };

  try {
    await guardarLibro(libro);
    estado.textContent = `Listo: "${libro.titulo}" (${libro.serial}) guardado en Supabase.`;
    form.reset();
    campos.portada.value = "portadas/sin-portada.webp";
    actualizarVistaPrevia();
  } catch (err) {
    estado.textContent = `Error al guardar: ${err?.message || "revisá sesión o políticas RLS"}`;
  }
});

actualizarVistaPrevia();