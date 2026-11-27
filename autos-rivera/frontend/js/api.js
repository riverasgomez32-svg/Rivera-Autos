const ES_LOCAL =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";
const API_BASE_URL = ES_LOCAL
  ? "http://localhost:3000/api"
  : "https://rivera-autos.onrender.com/api";
const AutosAPI = {
  async obtenerAutos() {
    const res = await fetch(`${API_BASE_URL}/autos`);
    if (!res.ok) {
      throw new Error("No se pudo obtener el catálogo de autos desde el servidor");
    }
    const data = await res.json();
    return {
      source: data.source || "api",
      autos: Array.isArray(data.autos) ? data.autos : []
    };
  },

  async actualizarAuto(id, payload, rol) {
    const res = await fetch(`${API_BASE_URL}/autos/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-user-role": rol || ""
      },
      body: JSON.stringify({ ...payload, rol })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || "No se pudo actualizar el vehículo");
    }
    return data;
  },

  async eliminarAutoDefinitivo(id, rol) {
    const res = await fetch(`${API_BASE_URL}/autos/${encodeURIComponent(id)}?rol=${encodeURIComponent(rol || "")}`, {
      method: "DELETE",
      headers: {
        "x-user-role": rol || ""
      }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || "No se pudo eliminar el vehículo");
    }
    return data;
  },

  async login(identificador, password) {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identificador, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "No se pudo iniciar sesión");
    return data;
  },

  async registrarCuenta(payload) {
    const res = await fetch(`${API_BASE_URL}/auth/registro`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "No se pudo crear la cuenta");
    return data;
  },

  async crearCita(payload) {
    const res = await fetch(`${API_BASE_URL}/citas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "No se pudo registrar la cita");
    }
    return data;
  },

  async cancelarCita(folio) {
    const res = await fetch(`${API_BASE_URL}/citas/${encodeURIComponent(folio)}/cancelar`, {
      method: "PATCH"
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "No se pudo cancelar la cita");
    }
    return data;
  }
};
