const crypto = require("crypto");
const supabase = require("../config/supabase");

const citasMemoria = [];

const HORARIOS_POR_DIA = {
  1: ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"],
  2: ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"],
  3: ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"],
  4: ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"],
  5: ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"],
  6: ["07:00", "08:00", "09:00", "10:00", "11:00", "12:00", "13:00"]
};

const DIAS_ANTICIPACION_MAX = 30;

function formatearFechaLocal(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parsearFechaLocal(fechaStr) {
  const partes = String(fechaStr || "").split("-");
  if (partes.length !== 3) return null;
  const anio = Number(partes[0]);
  const mes = Number(partes[1]) - 1;
  const dia = Number(partes[2]);
  const fecha = new Date(anio, mes, dia);
  fecha.setHours(0, 0, 0, 0);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function obtenerVentanaFechasPermitidas() {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const limite = new Date(hoy);
  limite.setDate(hoy.getDate() + DIAS_ANTICIPACION_MAX);

  const fechasHabilitadas = [];
  for (let i = 0; i <= DIAS_ANTICIPACION_MAX; i++) {
    const cursor = new Date(hoy);
    cursor.setDate(hoy.getDate() + i);
    const dow = cursor.getDay();
    const horarios = HORARIOS_POR_DIA[dow] || [];
    if (horarios.length > 0) {
      fechasHabilitadas.push({
        fecha: formatearFechaLocal(cursor),
        diaSemana: dow,
        horarios
      });
    }
  }

  return {
    fechaMinima: formatearFechaLocal(hoy),
    fechaMaxima: formatearFechaLocal(limite),
    fechasHabilitadas
  };
}

function validarFechaYHorarioPermitido(fechaStr, horaStr) {
  const fecha = parsearFechaLocal(fechaStr);
  if (!fecha) {
    return { valido: false, error: "Selecciona una fecha válida." };
  }

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const limite = new Date(hoy);
  limite.setDate(hoy.getDate() + DIAS_ANTICIPACION_MAX);

  if (fecha < hoy || fecha > limite) {
    return {
      valido: false,
      error: `Solo se permiten fechas entre ${formatearFechaLocal(hoy)} y ${formatearFechaLocal(limite)}.`
    };
  }

  const horariosPermitidos = HORARIOS_POR_DIA[fecha.getDay()] || [];
  if (horariosPermitidos.length === 0) {
    return {
      valido: false,
      error: "Los domingos no hay programación disponible."
    };
  }

  if (!horariosPermitidos.includes(horaStr)) {
    return {
      valido: false,
      error: `Horario no permitido para el día seleccionado. Horarios válidos: ${horariosPermitidos.join(", ")}.`
    };
  }

  return { valido: true };
}

function telefonoValido(tel) {
  const limpio = String(tel || "").replace(/[^0-9]/g, "");
  return limpio.length >= 10 && limpio.length <= 15;
}

function generarTokenAccion(folio) {
  const secreto = process.env.OWNER_ACTION_SECRET || "autos_rivera_secret";
  return crypto.createHmac("sha256", secreto).update(folio).digest("hex").slice(0, 24);
}

async function enviarAvisoTelegram(mensajePlano, mensajeMarkdown) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_OWNER_CHAT_ID;

  console.log("[Aviso Dueño]:", mensajePlano);

  if (!token || !chatId) return;

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: mensajeMarkdown,
        parse_mode: "Markdown"
      })
    });
  } catch (err) {
    console.error("Fallo aislado al enviar aviso a Telegram:", err.message);
  }
}

async function obtenerAgendaPermitida(req, res) {
  const agenda = obtenerVentanaFechasPermitidas();
  return res.json(agenda);
}

async function listarCitas(req, res) {
  try {
    const { autoId } = req.query;
    if (process.env.SUPABASE_URL && process.env.SUPABASE_KEY) {
      let query = supabase.from("citas").select("*").order("creada_en", { ascending: false });
      if (autoId) query = query.eq("auto_id", autoId);
      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        return res.json({ source: "supabase", citas: data });
      }
    }
    const filtradas = autoId ? citasMemoria.filter((c) => c.auto_id === autoId) : citasMemoria;
    return res.json({ source: "memoria", citas: filtradas });
  } catch (err) {
    return res.status(500).json({ error: "Error al consultar las citas" });
  }
}

async function crearCita(req, res) {
  try {
    const { auto_id, nombre_cliente, telefono, fecha, hora, modalidad, notas } = req.body || {};

    if (!auto_id || !nombre_cliente || !telefono || !fecha || !hora || !modalidad) {
      return res.status(400).json({
        error: "Completa todos los campos obligatorios."
      });
    }

    if (!telefonoValido(telefono)) {
      return res.status(400).json({
        error: "Ingresa un teléfono válido de 10 dígitos."
      });
    }

    const validacion = validarFechaYHorarioPermitido(fecha, hora);
    if (!validacion.valido) {
      return res.status(400).json({ error: validacion.error });
    }

    if (!["visita_presencial", "asesoria_llamada"].includes(modalidad)) {
      return res.status(400).json({ error: "Modalidad no válida." });
    }

    if (process.env.SUPABASE_URL && process.env.SUPABASE_KEY) {
      const { data: existentes, error: errConsulta } = await supabase
        .from("citas")
        .select("id")
        .eq("auto_id", auto_id)
        .eq("fecha", fecha)
        .eq("hora", hora)
        .neq("estado", "Cancelada");

      if (!errConsulta && Array.isArray(existentes) && existentes.length > 0) {
        return res.status(409).json({
          error: "Ese horario ya está ocupado para este vehículo."
        });
      }
    } else {
      const ocupada = citasMemoria.some(
        (c) => c.auto_id === auto_id && c.fecha === fecha && c.hora === hora && c.estado !== "Cancelada"
      );
      if (ocupada) {
        return res.status(409).json({
          error: "Ese horario ya está ocupado para este vehículo."
        });
      }
    }

    const folio = `AR-CITA-${Date.now().toString().slice(-6)}`;
    const nuevaCita = {
      id: folio,
      folio,
      auto_id: String(auto_id).trim(),
      nombre_cliente: String(nombre_cliente).trim(),
      telefono: String(telefono).replace(/[^0-9]/g, ""),
      fecha: String(fecha).trim(),
      hora: String(hora).trim(),
      modalidad,
      notas: notas ? String(notas).trim() : "",
      estado: "Confirmada",
      creada_en: new Date().toISOString()
    };

    let citaGuardada = nuevaCita;
    if (process.env.SUPABASE_URL && process.env.SUPABASE_KEY) {
      const { data, error } = await supabase.from("citas").insert([nuevaCita]).select().single();
      if (!error && data) citaGuardada = data;
      else citasMemoria.push(nuevaCita);
    } else {
      citasMemoria.push(nuevaCita);
    }

    const baseUrl = process.env.BACKEND_PUBLIC_URL || `http://localhost:${process.env.PORT || 3000}`;
    const token = generarTokenAccion(citaGuardada.folio);
    const urlCancelar = `${baseUrl}/api/citas/${encodeURIComponent(citaGuardada.folio)}/cancelar?token=${token}`;

    const plano = `Nueva cita ${citaGuardada.folio} | Auto: ${citaGuardada.auto_id} | ${citaGuardada.fecha} ${citaGuardada.hora} | Cancelar: ${urlCancelar}`;
    const md = [
      "📅 *Nueva Cita Confirmada*",
      `• *Folio:* ${citaGuardada.folio}`,
      `• *Vehículo:* ${citaGuardada.auto_id}`,
      `• *Cliente:* ${citaGuardada.nombre_cliente} (${citaGuardada.telefono})`,
      `• *Fecha y Hora:* ${citaGuardada.fecha} a las ${citaGuardada.hora} hrs`,
      `• *Modalidad:* ${citaGuardada.modalidad === "visita_presencial" ? "Visita presencial" : "Llamada asesor"}`,
      `\nPara cancelar y avisar: ${urlCancelar}`
    ].join("\n");

    await enviarAvisoTelegram(plano, md);

    return res.status(201).json({
      mensaje: "Cita confirmada",
      cita: citaGuardada,
      urlCancelar
    });
  } catch (err) {
    return res.status(500).json({ error: "Error interno al registrar la cita" });
  }
}

async function cancelarCita(req, res) {
  try {
    const { folio } = req.params;
    const { token } = req.query;

    if (token && token !== generarTokenAccion(folio)) {
      return res.status(403).json({ error: "Token de cancelación no válido." });
    }

    let cita = null;

    if (process.env.SUPABASE_URL && process.env.SUPABASE_KEY) {
      const { data, error } = await supabase
        .from("citas")
        .update({ estado: "Cancelada" })
        .eq("folio", folio)
        .select()
        .single();
      if (!error && data) cita = data;
    }

    if (!cita) {
      const local = citasMemoria.find((c) => c.folio === folio);
      if (local) {
        local.estado = "Cancelada";
        cita = local;
      }
    }

    if (!cita) {
      return res.status(404).json({ error: "Cita no encontrada." });
    }

    const textoAviso = `Cita ${cita.folio} CANCELADA (${cita.auto_id} - ${cita.fecha} ${cita.hora} - Cliente: ${cita.nombre_cliente})`;
    await enviarAvisoTelegram(
      textoAviso,
      `⚠️ *Cita Cancelada*\n• *Folio:* ${cita.folio}\n• *Vehículo:* ${cita.auto_id}\n• *Fecha/Hora:* ${cita.fecha} ${cita.hora}\n• *Cliente:* ${cita.nombre_cliente}`
    );

    const mensajeCliente = encodeURIComponent(
      `Hola ${cita.nombre_cliente}, te avisamos de Autos Rivera que tu cita (${cita.folio}) para ${cita.auto_id} del ${cita.fecha} a las ${cita.hora} hrs fue cancelada. Puedes agendar otro horario disponible desde nuestra página.`
    );
    const telMx = cita.telefono.length === 10 ? `52${cita.telefono}` : cita.telefono;
    const linkWhatsAppCliente = `https://wa.me/${telMx}?text=${mensajeCliente}`;

    if (req.accepts("html") && !req.xhr && req.headers["content-type"] !== "application/json") {
      return res.send(`
        <!DOCTYPE html>
        <html lang="es">
        <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Cita Cancelada - Autos Rivera</title>
        <style>
          body { font-family: Arial, sans-serif; max-width: 520px; margin: 2rem auto; padding: 1rem; }
          .box { border: 1px solid #111; padding: 1.4rem; background: #fafafa; }
          .btn { display: inline-block; margin-top: 0.8rem; padding: 0.7rem 1rem; background: #111; color: #fff; text-decoration: none; font-size: 0.8rem; text-transform: uppercase; }
        </style></head>
        <body>
          <div class="box">
            <h2>Cita ${cita.folio} Cancelada</h2>
            <p>El espacio de <strong>${cita.fecha}</strong> a las <strong>${cita.hora} hrs</strong> ha quedado libre y se registró el aviso de cancelación.</p>
            <a class="btn" href="${linkWhatsAppCliente}" target="_blank" rel="noopener">Avisar al cliente por WhatsApp</a>
          </div>
        </body></html>
      `);
    }

    return res.json({
      mensaje: "Cita cancelada y aviso enviado",
      cita,
      linkWhatsAppCliente
    });
  } catch (err) {
    return res.status(500).json({ error: "Error al cancelar la cita" });
  }
}

module.exports = {
  obtenerAgendaPermitida,
  listarCitas,
  crearCita,
  cancelarCita
};  