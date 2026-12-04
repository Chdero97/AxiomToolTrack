import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function respond(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return respond(405, { error: "Método no permitido." });
  }

  const authorization = request.headers.get("Authorization");
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return respond(401, { error: "Inicia sesión como administrador." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Faltan secretos requeridos para admin-create-user.");
    return respond(500, { error: "La función de alta no está configurada." });
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: { user }, error: authError } = await authClient.auth.getUser(accessToken);
  if (authError || !user) return respond(401, { error: "La sesión no es válida." });
  if (user.app_metadata?.tooltrack_role !== "admin") {
    return respond(403, { error: "Solo un administrador puede dar de alta usuarios." });
  }

  let payload: { email?: unknown; password?: unknown; name?: unknown; role?: unknown };
  try {
    payload = await request.json();
  } catch {
    return respond(400, { error: "La solicitud no contiene JSON válido." });
  }

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const password = typeof payload.password === "string" ? payload.password : "";
  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const role = typeof payload.role === "string" ? payload.role : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || name.length > 80 ||
    password.length < 8 || !["admin", "engineer", "technician", "operator"].includes(role)) {
    return respond(400, { error: "Revisa correo, nombre, perfil y contraseña (mínimo 8 caracteres)." });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
    app_metadata: { tooltrack_role: role }
  });
  if (error) {
    console.error("Supabase rechazó el alta de usuario:", error.message);
    const alreadyExists = /already|registered|exists/i.test(error.message);
    return respond(alreadyExists ? 409 : 400, {
      error: alreadyExists ? "Ya existe una cuenta con ese correo." : "Supabase no pudo crear la cuenta. Revisa los datos."
    });
  }

  return respond(201, {
    user: {
      id: data.user.id,
      email: data.user.email,
      name,
      role
    }
  });
});
