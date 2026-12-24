import {
  supabase,
  loginConCorreoOTelefono,
  loginConProveedor,
  vincularProveedor
} from "./supabase-client.js";

const form = document.getElementById("formZoomLogin");
const inputId = document.getElementById("inputIdentificador");
const inputPass = document.getElementById("inputPassword");
const bloquePass = document.getElementById("bloquePassword");
const estado = document.getElementById("estadoZoom");
const bloqueVincular = document.getElementById("bloqueVincular");

function mostrarEstado(msg) {
  if (estado) estado.textContent = msg;
}

inputId?.addEventListener("input", () => {
  const val = inputId.value.trim();
  if (bloquePass) bloquePass.hidden = !val.includes("@");
});

form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const valor = inputId?.value.trim() || "";
  const pass = inputPass?.value || "";
  if (!valor) return;

  mostrarEstado("Procesando acceso...");
  try {
    const res = await loginConCorreoOTelefono(valor, pass);
    if (res?.session) {
      mostrarEstado("Sesión iniciada. Redirigiendo...");
      window.location.href = "index.html";
    } else if (valor.includes("@")) {
      mostrarEstado("Te enviamos un enlace de acceso a tu correo.");
    } else {
      mostrarEstado("Te enviamos un código por SMS a tu teléfono.");
    }
  } catch (err) {
    mostrarEstado(err?.message || "No se pudo iniciar sesión.");
  }
});

document.getElementById("btnGoogle")?.addEventListener("click", async () => {
  try {
    await loginConProveedor("google");
  } catch (err) {
    mostrarEstado(err?.message || "Error al conectar con Google.");
  }
});

document.getElementById("btnFacebook")?.addEventListener("click", async () => {
  try {
    await loginConProveedor("facebook");
  } catch (err) {
    mostrarEstado(err?.message || "Error al conectar con Facebook.");
  }
});

document.getElementById("btnVincularGoogle")?.addEventListener("click", async () => {
  try {
    await vincularProveedor("google");
  } catch (err) {
    mostrarEstado(err?.message || "No se pudo vincular Google.");
  }
});

document.getElementById("btnVincularFacebook")?.addEventListener("click", async () => {
  try {
    await vincularProveedor("facebook");
  } catch (err) {
    mostrarEstado(err?.message || "No se pudo vincular Facebook.");
  }
});

const { data } = await supabase.auth.getSession();
if (data?.session && bloqueVincular) {
  bloqueVincular.hidden = false;
  mostrarEstado(`Sesión activa como ${data.session.user.email || data.session.user.phone || "usuario"}`);
}