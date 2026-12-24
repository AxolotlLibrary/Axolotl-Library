import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://znjmjkssebkwqvqkqfno.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inpuam1qa3NzZWJrd3F2cWtxZm5vIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczMDU3NTMsImV4cCI6MjExMjg4MTc1M30.hzkSGuAHIGLZdtDqqY2Mtqpv2x6xjrw9LVQcicth7wE";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function obtenerUrlRetornoAuth() {
  const url = new URL(window.location.href);
  url.hash = "";
  url.search = "";
  if (!url.pathname.endsWith("/")) {
    url.pathname = url.pathname.endsWith(".html")
      ? url.pathname.slice(0, url.pathname.lastIndexOf("/") + 1)
      : `${url.pathname}/`;
  }
  return url.toString();
}

export async function obtenerLibros() {
  const { data, error } = await supabase
    .from("libros")
    .select("*")
    .order("creado_en", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function guardarLibro(libro) {
  const { data, error } = await supabase
    .from("libros")
    .upsert(libro, { onConflict: "serial" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function eliminarLibroPorSerial(serial) {
  const { error } = await supabase.from("libros").delete().eq("serial", serial);
  if (error) throw error;
}

export async function obtenerCombos() {
  const { data, error } = await supabase
    .from("combos")
    .select("*")
    .order("creado_en", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function guardarCombo(combo) {
  const { data, error } = await supabase
    .from("combos")
    .upsert(combo, { onConflict: "serial" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function loginConCorreoPassword(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function registrarConCorreoPassword(email, password, apodo = "") {
  const nombreLimpio = String(apodo || "").trim();
  const metadata =
    nombreLimpio && !nombreLimpio.includes("@")
      ? { full_name: nombreLimpio, name: nombreLimpio }
      : {};

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: obtenerUrlRetornoAuth(),
      data: metadata
    }
  });

  if (error) {
    const msg = String(error.message || "").toLowerCase();
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
      throw new Error("Ese correo ya está en uso. Iniciá sesión o recuperá tu cuenta.");
    }
    throw error;
  }

  const identities = data?.user?.identities;
  if (Array.isArray(identities) && identities.length === 0) {
    throw new Error("Ese correo ya está en uso. Iniciá sesión o recuperá tu cuenta.");
  }

  return data;
}

export async function enviarRecuperacionContrasena(email) {
  const limpio = String(email || "").trim().toLowerCase();
  if (!limpio) throw new Error("Ingresá tu correo electrónico.");
  const { error } = await supabase.auth.resetPasswordForEmail(limpio, {
    redirectTo: obtenerUrlRetornoAuth()
  });
  if (error) throw error;
}

export async function actualizarContrasenaActual(nuevaPassword) {
  const { error } = await supabase.auth.updateUser({ password: nuevaPassword });
  if (error) throw error;
}

export async function buscarApodoPorCorreo(email) {
  const limpio = String(email || "").trim().toLowerCase();
  if (!limpio) return "";
  try {
    const { data, error } = await supabase.rpc("obtener_apodo_por_correo", {
      p_email: limpio
    });
    if (error) return "";
    return String(data || "").trim();
  } catch {
    return "";
  }
}

export async function loginConProveedor(provider) {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: obtenerUrlRetornoAuth() }
  });
  if (error) throw error;
  return data;
}

export async function enviarOtpTelefono(telefono) {
  const limpio = String(telefono || "").trim();
  const phone = limpio.startsWith("+") ? limpio : `+${limpio.replace(/\D/g, "")}`;
  const { data, error } = await supabase.auth.signInWithOtp({ phone });
  if (error) throw error;
  return data;
}

export async function cerrarSesionSupabase() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
