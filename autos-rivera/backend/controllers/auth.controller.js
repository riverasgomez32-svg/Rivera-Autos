const supabase = require("../config/supabase");

const CUENTAS_RESPALDO = [
  {
    id: "usr-cliente-1",
    identificador: "cliente@demo.mx",
    nombre: "Cliente Demo",
    password: process.env.DEMO_CLIENTE_PASS || "123456",
    rol: "cliente"
  },
  {
    id: "usr-dueno-1",
    identificador: "dueno_rivera",
    nombre: "Dueño Autos Rivera",
    password: process.env.DEMO_DUENO_PASS || "Dueno#2026",
    rol: "dueno"
  },
  {
    id: "usr-admin-1",
    identificador: "admin_rivera",
    nombre: "Administrador Sistema",
    password: process.env.DEMO_ADMIN_PASS || "Admin#2026",
    rol: "admin"
  }
];

async function login(req, res) {
  try {
    const identificador = String(req.body?.identificador || req.body?.correo || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");

    if (!identificador || !password) {
      return res.status(400).json({ error: "Ingresa tu usuario o correo y contraseña." });
    }

    if (process.env.SUPABASE_URL && process.env.SUPABASE_KEY) {
      const { data, error } = await supabase
        .from("usuarios")
        .select("id, identificador, nombre, password_hash, rol")
        .eq("identificador", identificador)
        .maybeSingle();

      if (!error && data) {
        if (data.password_hash !== password) {
          return res.status(401).json({ error: "Credenciales incorrectas." });
        }
        return res.json({
          usuario: {
            id: data.id,
            nombre: data.nombre,
            rol: data.rol
          }
        });
      }
    }

    const cuentaLocal = CUENTAS_RESPALDO.find(
      (u) => u.identificador.toLowerCase() === identificador && u.password === password
    );

    if (!cuentaLocal) {
      return res.status(401).json({ error: "Credenciales incorrectas." });
    }

    return res.json({
      usuario: {
        id: cuentaLocal.id,
        nombre: cuentaLocal.nombre,
        rol: cuentaLocal.rol
      }
    });
  } catch (err) {
    return res.status(500).json({ error: "Error al iniciar sesión." });
  }
}

async function registrar(req, res) {
  try {
    const nombre = String(req.body?.nombre || "").trim();
    const identificador = String(req.body?.correo || req.body?.identificador || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");

    if (!nombre || !identificador || password.length < 6) {
      return res.status(400).json({
        error: "Completa nombre, correo y una contraseña de al menos 6 caracteres."
      });
    }

    const nuevoUsuario = {
      identificador,
      nombre,
      password_hash: password,
      rol: "cliente"
    };

    if (process.env.SUPABASE_URL && process.env.SUPABASE_KEY) {
      const { data, error } = await supabase
        .from("usuarios")
        .insert([nuevoUsuario])
        .select("id, nombre, rol")
        .single();

      if (!error && data) {
        return res.status(201).json({ usuario: data });
      }
    }

    const creadoLocal = {
      id: `usr-${Date.now()}`,
      identificador,
      nombre,
      password,
      rol: "cliente"
    };
    CUENTAS_RESPALDO.push(creadoLocal);

    return res.status(201).json({
      usuario: {
        id: creadoLocal.id,
        nombre: creadoLocal.nombre,
        rol: creadoLocal.rol
      }
    });
  } catch (err) {
    return res.status(500).json({ error: "Error al registrar la cuenta." });
  }
}

module.exports = { login, registrar };