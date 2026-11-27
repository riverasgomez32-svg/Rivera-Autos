const supabase = require("../config/supabase");

const CAMPOS_TECNICOS = [
  "placa", "holograma", "folio_verificacion", "vigencia_verificacion",
  "kilometraje", "motor", "transmision",
];

function rolDe(req) {
  return String(req.headers["x-user-role"] || req.query?.rol || req.body?.rol || "").toLowerCase();
}

// GET /api/autos  -> lista pública (oculta los dados de baja)
async function listarAutos(req, res) {
  const { data, error } = await supabase
    .from("autos")
    .select("*")
    .neq("dado_de_baja", true)
    .order("precio", { ascending: true });

  if (error) {
    console.error("[listarAutos] Supabase:", error);
    return res.status(500).json({ error: "No se pudieron cargar los autos.", detalle: error.message });
  }
  // api.js espera exactamente este formato: { source, autos: [...] }
  return res.json({ source: "supabase", autos: data });
}

// GET /api/autos/:id
async function obtenerAutoPorId(req, res) {
  const { data, error } = await supabase
    .from("autos").select("*").eq("id", req.params.id).maybeSingle();

  if (error) {
    console.error("[obtenerAutoPorId] Supabase:", error);
    return res.status(500).json({ error: "Error al consultar el auto.", detalle: error.message });
  }
  if (!data) return res.status(404).json({ error: "Auto no encontrado." });
  return res.json(data);
}

// PATCH /api/autos/:id
async function actualizarAutoGestion(req, res) {
  try {
    const { id } = req.params;
    const rol = rolDe(req);
    const cambios = req.body || {};

    if (!["admin", "dueno"].includes(rol)) {
      return res.status(403).json({ error: "No autorizado para modificar inventario." });
    }

    const payload = {};

    if (typeof cambios.estado === "string" && cambios.estado.trim()) {
      payload.estado = cambios.estado.trim();
    }

    if (cambios.precio !== undefined) {
      if (rol !== "dueno") {
        return res.status(403).json({ error: "Solo el Dueño puede modificar los costos." });
      }
      const precio = Number(cambios.precio);
      if (!Number.isFinite(precio) || precio < 0) {
        return res.status(400).json({ error: "Precio no válido." });
      }
      payload.precio = precio;
    }

    const tocaTecnico =
      CAMPOS_TECNICOS.some((k) => cambios[k] !== undefined) || cambios.dado_de_baja !== undefined;

    if (tocaTecnico) {
      if (rol !== "admin") {
        return res.status(403).json({ error: "Solo el Admin puede modificar datos técnicos o dar de baja." });
      }
      for (const campo of CAMPOS_TECNICOS) {
        if (typeof cambios[campo] === "string" && cambios[campo].trim()) {
          payload[campo] = cambios[campo].trim();
        }
      }
      if (typeof cambios.dado_de_baja === "boolean") payload.dado_de_baja = cambios.dado_de_baja;
    }

    if (Object.keys(payload).length === 0) {
      return res.status(400).json({ error: "No hay cambios válidos para aplicar." });
    }

    const { data, error } = await supabase
      .from("autos").update(payload).eq("id", id).select().maybeSingle();

    if (error) {
      console.error("[actualizarAutoGestion] Supabase:", error);
      return res.status(500).json({ error: "No se pudo actualizar el vehículo.", detalle: error.message });
    }
    if (!data) return res.status(404).json({ error: "Auto no encontrado." });
    return res.json({ auto: data });
  } catch (err) {
    console.error("[actualizarAutoGestion]", err);
    return res.status(500).json({ error: "Error al actualizar el vehículo." });
  }
}

// DELETE /api/autos/:id  (solo Dueño)
async function eliminarAutoDefinitivamente(req, res) {
  try {
    if (rolDe(req) !== "dueno") {
      return res.status(403).json({ error: "Solo el Dueño puede eliminar registros permanentemente." });
    }
    const { error } = await supabase.from("autos").delete().eq("id", req.params.id);
    if (error) {
      console.error("[eliminarAuto] Supabase:", error);
      return res.status(500).json({ error: "No se pudo eliminar el registro.", detalle: error.message });
    }
    return res.json({ eliminado: true, id: req.params.id });
  } catch (err) {
    console.error("[eliminarAuto]", err);
    return res.status(500).json({ error: "Error al eliminar el vehículo." });
  }
}

module.exports = {
  listarAutos,
  obtenerAutoPorId,
  actualizarAutoGestion,
  eliminarAutoDefinitivamente,
};
