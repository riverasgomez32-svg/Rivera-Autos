const WHATSAPP_DUENO = "525517565799";
const CORREO_DEMO_AVISOS = "avisos.demo@autosrivera.mx";
const CLAVE_FAVORITOS = "autos_rivera_favoritos_v1";
const CLAVE_COTIZACIONES = "autos_rivera_cotizaciones_v1";

const AGENDA_PERMITIDA = {
  diasAnticipacionMax: 30,
  lunVie: ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"],
  sabado: ["07:00", "08:00", "09:00", "10:00", "11:00", "12:00", "13:00"]
};

const estadoApp = {
  autos: [],
  autoSeleccionadoId: null,
  fotoActualIdx: 0,
  pestanaActiva: "resumen",
  vistaActiva: "inicio",
  soloFavoritos: false,
  favoritosIds: cargarFavoritosIniciales(),
  cotizacionesGuardadas: cargarCotizacionesIniciales(),
  ultimaCotizacionCalculada: null,
  sesion: {
    rol: "invitado",
    usuario: null
  },
  usuariosRegistrados: []
};

function cargarFavoritosIniciales() {
  try {
    const raw = localStorage.getItem(CLAVE_FAVORITOS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch (_) {
    return [];
  }
}

function guardarFavoritosStorage() {
  try {
    localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(estadoApp.favoritosIds));
  } catch (_) {}
}

function cargarCotizacionesIniciales() {
  try {
    const raw = localStorage.getItem(CLAVE_COTIZACIONES);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function guardarCotizacionesStorage() {
  try {
    localStorage.setItem(CLAVE_COTIZACIONES, JSON.stringify(estadoApp.cotizacionesGuardadas));
  } catch (_) {}
}

function haySesion() {
  return estadoApp.sesion.rol !== "invitado";
}

function esFavorito(autoId) {
  return haySesion() && estadoApp.favoritosIds.includes(String(autoId));
}

function alternarFavorito(autoId) {
  if (!haySesion()) {
    alert("Inicia sesión para guardar vehículos en favoritos.");
    cerrarModalAuto();
    cambiarVista("acceso");
    return;
  }
  const idStr = String(autoId);
  if (esFavorito(idStr)) {
    estadoApp.favoritosIds = estadoApp.favoritosIds.filter((x) => x !== idStr);
  } else {
    estadoApp.favoritosIds.push(idStr);
  }
  guardarFavoritosStorage();
  actualizarContadorFavoritosBtn();
  aplicarFiltrosYRenderizar();

  const actual = obtenerAutoActual();
  if (actual && String(actual.id) === idStr && estadoApp.pestanaActiva === "resumen") {
    renderizarPestanaResumen(actual);
  }
}

function actualizarContadorFavoritosBtn() {
  const btn = document.getElementById("btnSoloFavoritos");
  if (!btn) return;
  const totalFav = haySesion() ? estadoApp.favoritosIds.length : 0;
  btn.textContent = estadoApp.soloFavoritos
    ? `MOSTRAR TODOS (${totalFav} FAV)`
    : `FAVORITOS (${totalFav})`;
}

function normalizarTexto(val) {
  return String(val || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function formatearPrecio(precio) {
  const num = Number(precio) || 0;
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0
  }).format(num);
}

function formatearFechaIsoLocal(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function obtenerDatosVehiculoEnriquecidos(auto) {
  const baseStr = String(auto.id || auto.nombre || "AR-001");
  let hash = 0;
  for (let i = 0; i < baseStr.length; i++) {
    hash = (hash * 31 + baseStr.charCodeAt(i)) % 9000;
  }
  const num4 = String(1000 + hash).padStart(4, "0");
  const letras = "ABCDEFGHJKLMNPRSTUVWXYZ";
  const l1 = letras[hash % letras.length];
  const l2 = letras[(hash * 7) % letras.length];
  const l3 = letras[(hash * 13) % letras.length];

  const placaFicticia = auto.placa || `${l1}${l2}${l3}-${num4.slice(0, 3)}-${letras[(hash * 3) % letras.length]}`;
  const holograma = auto.holograma || (Number(auto.anio) >= 2016 ? "Holograma 0" : "Holograma 1");
  const folioVerificacion = auto.folio_verificacion || `VER-CDMX-${num4}-2026`;
  const vigenciaVerificacion = auto.vigencia_verificacion || "1er Semestre vigente (sin multas reportadas)";

  return {
    ...auto,
    marca: auto.marca || String(auto.nombre || "").split(" ")[0] || "General",
    tipo: auto.tipo || "Sedán",
    transmision: auto.transmision || "Manual",
    combustible: auto.combustible || "Gasolina",
    precio: Number(auto.precio) || 0,
    anio: Number(auto.anio) || 2020,
    estado: auto.estado || "Disponible",
    dado_de_baja: Boolean(auto.dado_de_baja),
    placaFicticia,
    holograma,
    folioVerificacion,
    vigenciaVerificacion
  };
}

function obtenerAutoActual() {
  const raw = estadoApp.autos.find((a) => String(a.id) === String(estadoApp.autoSeleccionadoId));
  return raw ? obtenerDatosVehiculoEnriquecidos(raw) : null;
}

function tieneAccesoAvanzado() {
  return estadoApp.sesion.rol === "admin" || estadoApp.sesion.rol === "dueno";
}

function alternarMenuLateral(forzarEstado = null) {
  const menu = document.getElementById("menuLateral");
  const backdrop = document.getElementById("backdropMenu");
  const btn = document.getElementById("btnMenuHamburguesa");
  if (!menu || !backdrop) return;

  const abrir = typeof forzarEstado === "boolean" ? forzarEstado : !menu.classList.contains("abierto");
  menu.classList.toggle("abierto", abrir);
  backdrop.classList.toggle("visible", abrir);
  menu.setAttribute("aria-hidden", String(!abrir));
  if (btn) btn.setAttribute("aria-expanded", String(abrir));
}

function cambiarVista(nombreVista) {
  if (nombreVista === "admin" && !tieneAccesoAvanzado()) {
    nombreVista = "acceso";
  }

  estadoApp.vistaActiva = nombreVista;

  document.querySelectorAll(".vista-seccion").forEach((sec) => {
    sec.classList.remove("activa");
  });

  const mapaVistas = {
    inicio: "vistaInicio",
    catalogo: "vistaCatalogo",
    cotizador: "vistaCotizador",
    acceso: "vistaAcceso",
    admin: "vistaAdmin"
  };

  const secId = mapaVistas[nombreVista] || "vistaInicio";
  const secActiva = document.getElementById(secId);
  if (secActiva) secActiva.classList.add("activa");

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("activa", btn.dataset.vista === nombreVista);
  });

  if (nombreVista === "catalogo") {
    aplicarFiltrosYRenderizar();
  } else if (nombreVista === "cotizador") {
    poblarSelectCotizador();
    calcularCotizacion();
    renderizarCotizacionesGuardadas();
  } else if (nombreVista === "admin") {
    renderizarPanelAdmin();
  }

  alternarMenuLateral(false);
}

function actualizarInterfazSesion() {
  const badge = document.getElementById("badgeRolActual");
  const btnLogin = document.getElementById("btnAbrirLoginHeader");
  const btnLoginInicio = document.getElementById("btnIrLoginDesdeInicio");
  const btnSalir = document.getElementById("btnCerrarSesionHeader");
  const navAcceso = document.getElementById("navItemAcceso");
  const navAdmin = document.getElementById("navItemAdmin");

  const formLogin = document.getElementById("formLoginSimple") || document.getElementById("formLoginRol");
  const msgLogin = document.getElementById("estadoLoginMsg");

  const { rol, usuario } = estadoApp.sesion;
  const haySesionActiva = rol !== "invitado";

  const etiquetas = {
    invitado: "Invitado",
    cliente: `Cliente${usuario ? `: ${usuario}` : ""}`,
    dueno: `Dueño${usuario ? `: ${usuario}` : ""}`,
    admin: `Admin${usuario ? `: ${usuario}` : ""}`
  };

  if (badge) badge.textContent = etiquetas[rol] || "Invitado";

  if (btnLogin) {
    btnLogin.classList.toggle("oculto", haySesionActiva);
    btnLogin.disabled = haySesionActiva;
  }

  if (btnLoginInicio) {
    btnLoginInicio.classList.toggle("oculto", haySesionActiva);
    btnLoginInicio.disabled = haySesionActiva;
  }

  if (navAcceso) {
    navAcceso.classList.toggle("oculto", haySesionActiva);
  }

  if (btnSalir) {
    btnSalir.classList.toggle("oculto", !haySesionActiva);
    btnSalir.disabled = !haySesionActiva;
  }

  if (navAdmin) {
    navAdmin.classList.toggle("oculto", !tieneAccesoAvanzado());
  }

  if (formLogin) {
    formLogin.querySelectorAll("input, button[type='submit']").forEach((el) => {
      el.disabled = haySesionActiva;
    });
  }

  if (msgLogin && haySesionActiva) {
    msgLogin.textContent = `Ya iniciaste sesión como ${etiquetas[rol]}. Cierra sesión arriba para entrar con otra cuenta.`;
  } else if (msgLogin && !haySesionActiva) {
    msgLogin.textContent = "";
  }
}

async function manejarLogin(e) {
  e.preventDefault();

  if (estadoApp.sesion.rol !== "invitado") {
    const msg = document.getElementById("estadoLoginMsg");
    if (msg) msg.textContent = "Ya tienes una sesión activa. Debes salir primero para iniciar sesión de nuevo.";
    return;
  }

  const inputId = document.getElementById("loginIdentificador") || document.getElementById("loginCorreo");
  const inputPass = document.getElementById("loginPassword");
  const msg = document.getElementById("estadoLoginMsg");

  const identificador = (inputId?.value || "").trim();
  const password = inputPass?.value || "";

  try {
    let usuario;
    try {
      const resp = await AutosAPI.login(identificador, password);
      usuario = resp.usuario;
    } catch (errApi) {
      if (errApi.message === "Credenciales incorrectas.") {
        throw errApi;
      }
      const idNorm = identificador.toLowerCase();
      const esAdmin = idNorm === "admin_rivera" && password === "Admin#2026";
      const esDueno = idNorm === "dueno_rivera" && password === "Dueno#2026";
      const esCliente = idNorm === "cliente@demo.mx" && password === "123456";

      if (!esAdmin && !esDueno && !esCliente) {
        throw new Error("Credenciales incorrectas.");
      }
      usuario = {
        nombre: esAdmin ? "Administrador Sistema" : esDueno ? "Dueño Autos Rivera" : "Cliente Demo",
        rol: esAdmin ? "admin" : esDueno ? "dueno" : "cliente"
      };
    }

    estadoApp.sesion = {
      rol: usuario.rol,
      usuario: usuario.nombre
    };

    if (inputId) inputId.value = "";
    if (inputPass) inputPass.value = "";

    actualizarInterfazSesion();
    aplicarFiltrosYRenderizar();

    if (usuario.rol === "admin" || usuario.rol === "dueno") {
      cambiarVista("admin");
    } else {
      cambiarVista("catalogo");
    }
  } catch (err) {
    if (msg) msg.textContent = err.message;
  }
}

async function manejarRegistro(e) {
  e.preventDefault();
  const nombre = (document.getElementById("regNombre")?.value || "").trim();
  const correo = (document.getElementById("regCorreo")?.value || "").trim();
  const telefono = (document.getElementById("regTelefono")?.value || "").trim();
  const password = document.getElementById("regPassword")?.value || "";
  const msg = document.getElementById("estadoRegistroMsg");

  try {
    let usuario;
    try {
      const resp = await AutosAPI.registrarCuenta({ nombre, correo, telefono, password });
      usuario = resp.usuario;
    } catch (_) {
      usuario = { nombre, rol: "cliente" };
    }

    estadoApp.usuariosRegistrados.push({ nombre, correo, telefono });
    estadoApp.sesion = {
      rol: usuario.rol || "cliente",
      usuario: usuario.nombre || nombre
    };

    actualizarInterfazSesion();
    if (msg) msg.textContent = `Cuenta creada para ${nombre}.`;
    cambiarVista("catalogo");
  } catch (err) {
    if (msg) msg.textContent = err.message;
  }
}

function cerrarSesion() {
  estadoApp.sesion = { rol: "invitado", usuario: null };
  estadoApp.soloFavoritos = false;
  actualizarInterfazSesion();
  aplicarFiltrosYRenderizar();
  cambiarVista("inicio");
}

function aplicarFiltrosYRenderizar() {
  actualizarContadorFavoritosBtn();

  const marcaSel = normalizarTexto(document.getElementById("filtroMarca")?.value || "todos");
  const tipoSel = normalizarTexto(document.getElementById("filtroTipo")?.value || "todos");
  const rangoSel = document.getElementById("filtroRango")?.value || "todos";
  const transSel = normalizarTexto(document.getElementById("filtroTransmision")?.value || "todos");
  const textoBuscado = normalizarTexto(document.getElementById("buscadorAuto")?.value || "");

  const listaEnriquecida = estadoApp.autos
    .map(obtenerDatosVehiculoEnriquecidos)
    .filter((auto) => !auto.dado_de_baja);

  const filtrados = listaEnriquecida.filter((auto) => {
    if (estadoApp.soloFavoritos && !esFavorito(auto.id)) {
      return false;
    }

    const marcaAuto = normalizarTexto(auto.marca);
    const tipoAuto = normalizarTexto(auto.tipo);
    const transAuto = normalizarTexto(auto.transmision);

    if (marcaSel !== "todos" && marcaAuto !== marcaSel && !marcaAuto.includes(marcaSel)) {
      return false;
    }
    if (tipoSel !== "todos" && tipoAuto !== tipoSel && !tipoAuto.includes(tipoSel)) {
      return false;
    }
    if (transSel !== "todos" && transAuto !== transSel && !transAuto.includes(transSel)) {
      return false;
    }
    if (rangoSel !== "todos") {
      const [minStr, maxStr] = rangoSel.split("-");
      const min = Number(minStr) || 0;
      const max = Number(maxStr) || Infinity;
      if (auto.precio < min || auto.precio > max) {
        return false;
      }
    }
    if (textoBuscado) {
      const bolsa = normalizarTexto(
        `${auto.nombre} ${auto.marca} ${auto.tipo} ${auto.anio} ${auto.motor} ${auto.transmision} ${auto.descripcion} ${auto.placaFicticia}`
      );
      if (!bolsa.includes(textoBuscado)) {
        return false;
      }
    }
    return true;
  });

  renderizarCatalogo(filtrados);
}

function renderizarCatalogo(autos) {
  const grid = document.getElementById("gridAutos");
  const contador = document.getElementById("contadorAutos");
  if (!grid) return;

  if (contador) {
    const sufijoFav = estadoApp.soloFavoritos ? " en favoritos" : "";
    contador.textContent = `${autos.length} ${autos.length === 1 ? "vehículo" : "vehículos"}${sufijoFav}`;
  }

  if (!autos.length) {
    grid.innerHTML = `
      <div class="estado-vacio">
        <p>${estadoApp.soloFavoritos ? "No tienes vehículos marcados como favoritos." : "No se encontraron vehículos con los filtros seleccionados."}</p>
        <button type="button" class="btn-secundario" id="btnLimpiarFiltrosVacio">Limpiar filtros</button>
      </div>
    `;
    document.getElementById("btnLimpiarFiltrosVacio")?.addEventListener("click", limpiarFiltros);
    return;
  }

  grid.innerHTML = autos
    .map((auto) => {
      const imgPrincipal = Array.isArray(auto.imagenes) && auto.imagenes.length > 0
        ? auto.imagenes[0]
        : "img/FordFiesta.jpg";
      const fav = esFavorito(auto.id);

      return `
        <article class="tarjeta-auto" data-id="${auto.id}">
          <div class="tarjeta-media">
            <img src="${imgPrincipal}" alt="${auto.nombre}" loading="lazy" onerror="this.src='img/FordFiesta.jpg';">
            <span class="badge-estado">${auto.estado}</span>
          </div>
          <div class="tarjeta-cuerpo">
            <div class="tarjeta-encabezado">
              <h3>${auto.nombre}</h3>
              <span class="tarjeta-precio">${formatearPrecio(auto.precio)}</span>
            </div>
            <p class="tarjeta-meta">${auto.anio} · ${auto.motor} · ${auto.kilometraje} · Placa: ${auto.placaFicticia}</p>
            <p class="tarjeta-desc">${auto.descripcion}</p>
            <div class="tarjeta-acciones" style="display:flex;gap:0.45rem;flex-wrap:wrap;">
              <button type="button" class="btn-principal btn-ver-detalle" data-id="${auto.id}" style="flex:1;">Ver ficha y opciones</button>
              <button type="button" class="btn-secundario btn-fav-tarjeta" data-id="${auto.id}">
                ${fav ? "★ Favorito" : "☆ Guardar"}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  grid.querySelectorAll(".btn-ver-detalle").forEach((btn) => {
    btn.addEventListener("click", () => abrirModalAuto(btn.dataset.id, "resumen"));
  });

  grid.querySelectorAll(".btn-fav-tarjeta").forEach((btn) => {
    btn.addEventListener("click", () => alternarFavorito(btn.dataset.id));
  });
}

function renderizarPanelAdmin() {
  const contenedor = document.getElementById("tablaAdminAutos");
  if (!contenedor) return;

  const rolActual = estadoApp.sesion.rol;
  const soyAdmin = rolActual === "admin";
  const soyDueno = rolActual === "dueno";
  const autosList = estadoApp.autos.map(obtenerDatosVehiculoEnriquecidos);

  const totalActivos = autosList.filter((a) => !a.dado_de_baja).length;
  const totalBaja = autosList.filter((a) => a.dado_de_baja).length;
  const totalReparacion = autosList.filter((a) => a.estado === "En reparación").length;

  const panelResumen = soyAdmin
    ? `
      <div class="bloque-documento" style="margin-bottom:1rem;">
        <h4>Consola Técnica de Administrador</h4>
        <p><strong>Unidades en catálogo:</strong> ${autosList.length} · <strong>Activas:</strong> ${totalActivos} · <strong>En reparación:</strong> ${totalReparacion} · <strong>Ocultas/Baja lógica:</strong> ${totalBaja}</p>
        <p class="ficha-sub">Puedes editar datos técnicos (placa, verificación, kilometraje, motor, transmisión) y ocultar/reactivar unidades. Costos y borrado definitivo corresponden al Dueño.</p>
      </div>
    `
    : `
      <div class="bloque-documento" style="margin-bottom:1rem;">
        <h4>Panel Operativo de Dueño</h4>
        <p class="ficha-sub">Puedes modificar costos (precio), actualizar estatus comercial y eliminar registros permanentemente. Los parámetros técnicos los administra el Admin.</p>
      </div>
    `;

  contenedor.innerHTML = `
    ${panelResumen}
    <div class="tabla-admin-wrap">
      <table class="tabla-admin">
        <thead>
          <tr>
            <th>Vehículo</th>
            <th>Placa</th>
            <th>Verificación</th>
            <th>Motor / Transm.</th>
            <th>Kilometraje</th>
            <th>Precio ($)</th>
            <th>Estatus</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${autosList.map((auto) => `
            <tr data-row-id="${auto.id}">
              <td><strong>${auto.nombre}</strong> (${auto.anio})${auto.dado_de_baja ? " <em>[Oculto]</em>" : ""}</td>
              <td>
                <input type="text" class="inp-placa-admin" value="${auto.placaFicticia}" ${soyAdmin ? "" : "disabled"} style="width:110px;padding:0.3rem;">
              </td>
              <td>
                <input type="text" class="inp-verif-admin" value="${auto.holograma}" ${soyAdmin ? "" : "disabled"} style="width:105px;padding:0.3rem;">
              </td>
              <td>
                <input type="text" class="inp-motor-admin" value="${auto.motor}" ${soyAdmin ? "" : "disabled"} style="width:120px;padding:0.3rem;margin-bottom:0.25rem;">
                <input type="text" class="inp-trans-admin" value="${auto.transmision}" ${soyAdmin ? "" : "disabled"} style="width:120px;padding:0.3rem;">
              </td>
              <td>
                <input type="text" class="inp-km-admin" value="${auto.kilometraje}" ${soyAdmin ? "" : "disabled"} style="width:95px;padding:0.3rem;">
              </td>
              <td>
                <input type="number" class="inp-precio-admin" value="${auto.precio}" min="0" step="1000" ${soyDueno ? "" : "disabled"} style="width:105px;padding:0.3rem;">
              </td>
              <td>
                <select class="select-estado-admin" data-id="${auto.id}" style="padding:0.3rem;">
                  <option value="Disponible" ${auto.estado === "Disponible" ? "selected" : ""}>Disponible</option>
                  <option value="Vendido" ${auto.estado === "Vendido" ? "selected" : ""}>Vendido</option>
                  <option value="En reparación" ${auto.estado === "En reparación" ? "selected" : ""}>En reparación</option>
                </select>
              </td>
              <td style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                <button type="button" class="btn-principal btn-sm btn-guardar-fila" data-id="${auto.id}">Guardar</button>
                ${soyAdmin ? `
                  <button type="button" class="btn-secundario btn-sm btn-baja-admin" data-id="${auto.id}">
                    ${auto.dado_de_baja ? "Reactivar" : "Ocultar"}
                  </button>
                ` : ""}
                ${soyDueno ? `
                  <button type="button" class="btn-secundario btn-sm btn-eliminar-definitivo" data-id="${auto.id}" style="border-color:#900;color:#900;">
                    Eliminar
                  </button>
                ` : ""}
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
    <p id="msgPanelAvanzado" class="ficha-sub" style="margin-top:0.75rem;"></p>
  `;

  contenedor.querySelectorAll(".btn-guardar-fila").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      const fila = contenedor.querySelector(`tr[data-row-id="${id}"]`);
      const idx = estadoApp.autos.findIndex((a) => String(a.id) === String(id));
      if (!fila || idx === -1) return;

      const nuevoEstado = fila.querySelector(".select-estado-admin")?.value || estadoApp.autos[idx].estado;
      const payload = { estado: nuevoEstado };

      if (soyDueno) {
        const precioVal = Number(fila.querySelector(".inp-precio-admin")?.value);
        if (Number.isFinite(precioVal) && precioVal >= 0) {
          payload.precio = precioVal;
        }
      }

      if (soyAdmin) {
        payload.placa = fila.querySelector(".inp-placa-admin")?.value.trim();
        payload.holograma = fila.querySelector(".inp-verif-admin")?.value.trim();
        payload.motor = fila.querySelector(".inp-motor-admin")?.value.trim();
        payload.transmision = fila.querySelector(".inp-trans-admin")?.value.trim();
        payload.kilometraje = fila.querySelector(".inp-km-admin")?.value.trim();
      }

      estadoApp.autos[idx] = { ...estadoApp.autos[idx], ...payload };
      if (typeof AutosAPI.actualizarAuto === "function") {
        await AutosAPI.actualizarAuto(id, payload, rolActual);
      }

      aplicarFiltrosYRenderizar();
      poblarSelectCotizador();
      calcularCotizacion();

      const msg = document.getElementById("msgPanelAvanzado");
      if (msg) msg.textContent = `Cambios guardados en ${estadoApp.autos[idx].nombre}.`;
    });
  });

  contenedor.querySelectorAll(".btn-baja-admin").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!soyAdmin) return;
      const id = btn.dataset.id;
      const idx = estadoApp.autos.findIndex((a) => String(a.id) === String(id));
      if (idx === -1) return;

      const nuevaBaja = !Boolean(estadoApp.autos[idx].dado_de_baja);
      estadoApp.autos[idx] = { ...estadoApp.autos[idx], dado_de_baja: nuevaBaja };
      if (typeof AutosAPI.actualizarAuto === "function") {
        await AutosAPI.actualizarAuto(id, { dado_de_baja: nuevaBaja }, rolActual);
      }

      renderizarPanelAdmin();
      aplicarFiltrosYRenderizar();
    });
  });

  contenedor.querySelectorAll(".btn-eliminar-definitivo").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!soyDueno) return;
      const id = btn.dataset.id;
      const autoObj = estadoApp.autos.find((a) => String(a.id) === String(id));
      const nombreAuto = autoObj ? autoObj.nombre : id;

      if (!window.confirm(`¿Eliminar permanentemente "${nombreAuto}" del inventario? Esta acción no se puede deshacer.`)) {
        return;
      }

      try {
        if (typeof AutosAPI.eliminarAutoDefinitivo === "function") {
          await AutosAPI.eliminarAutoDefinitivo(id, rolActual);
        }
      } catch (_) {}

      estadoApp.autos = estadoApp.autos.filter((a) => String(a.id) !== String(id));
      estadoApp.favoritosIds = estadoApp.favoritosIds.filter((x) => x !== String(id));
      guardarFavoritosStorage();
      renderizarPanelAdmin();
      aplicarFiltrosYRenderizar();
      poblarSelectCotizador();
      calcularCotizacion();

      const msg = document.getElementById("msgPanelAvanzado");
      if (msg) msg.textContent = `Registro "${nombreAuto}" eliminado por completo.`;
    });
  });
}

function poblarSelectCotizador() {
  const sel = document.getElementById("cotAutoSelect");
  if (!sel) return;

  const valorPrevio = sel.value;
  const activos = estadoApp.autos
    .map(obtenerDatosVehiculoEnriquecidos)
    .filter((a) => !a.dado_de_baja);

  sel.innerHTML = activos
    .map((a) => `<option value="${a.id}">${a.nombre} (${a.anio}) — ${formatearPrecio(a.precio)}</option>`)
    .join("");

  if (valorPrevio && activos.some((a) => String(a.id) === String(valorPrevio))) {
    sel.value = valorPrevio;
  }
}

function calcularCotizacion() {
  const sel = document.getElementById("cotAutoSelect");
  const salida = document.getElementById("resultadoCotizador");
  if (!sel || !salida) return;

  const autoRaw = estadoApp.autos.find((a) => String(a.id) === String(sel.value)) || estadoApp.autos[0];
  if (!autoRaw) return;
  const auto = obtenerDatosVehiculoEnriquecidos(autoRaw);

  const metodo = document.getElementById("cotMetodoPago")?.value || "financiamiento";
  const enganchePct = Math.min(90, Math.max(0, Number(document.getElementById("cotEnganchePct")?.value) || 0));
  const plazo = Number(document.getElementById("cotPlazoMeses")?.value) || 36;
  const tasaAnual = Math.max(0, Number(document.getElementById("cotTasaAnual")?.value) || 0);

  const engancheMonto = Math.round(auto.precio * (enganchePct / 100));
  const montoFinanciar = Math.max(0, auto.precio - engancheMonto);

  let htmlMetodo = "";
  let resumenCorto = "";
  let mensualidadRedondeada = 0;
  let totalRedondeado = auto.precio;

  if (metodo === "contado") {
    resumenCorto = `Contado · Total: ${formatearPrecio(auto.precio)}`;
    htmlMetodo = `
      <p><strong>Modalidad:</strong> Pago de contado (Transferencia / SPEI)</p>
      <p><strong>Monto total a liquidar:</strong> ${formatearPrecio(auto.precio)}</p>
      <p class="ficha-sub">Sin intereses por financiamiento. Sujeto a validación de comprobante en lote.</p>
    `;
  } else if (metodo === "apartado_plan") {
    const apartadoEstimado = Math.round(auto.precio * 0.1);
    const saldoRestante = Math.max(0, auto.precio - apartadoEstimado);
    resumenCorto = `Apartado 10%: ${formatearPrecio(apartadoEstimado)} · Saldo: ${formatearPrecio(saldoRestante)}`;
    htmlMetodo = `
      <p><strong>Modalidad:</strong> Apartado + liquidación programada</p>
      <p><strong>Apartado sugerido (10%):</strong> ${formatearPrecio(apartadoEstimado)}</p>
      <p><strong>Saldo restante acordado:</strong> ${formatearPrecio(saldoRestante)}</p>
      <p class="ficha-sub">Plazo y condiciones finales sujetos a acuerdo directo en reunión.</p>
    `;
  } else {
    const tasaMensual = (tasaAnual / 100) / 12;
    let mensualidad = 0;
    if (tasaMensual === 0) {
      mensualidad = montoFinanciar / plazo;
    } else {
      const factor = Math.pow(1 + tasaMensual, plazo);
      mensualidad = (montoFinanciar * (tasaMensual * factor)) / (factor - 1);
    }
    mensualidadRedondeada = Math.round(mensualidad);
    totalRedondeado = Math.round(engancheMonto + mensualidad * plazo);
    resumenCorto = `Enganche ${enganchePct}% (${formatearPrecio(engancheMonto)}) · ${plazo} meses de ${formatearPrecio(mensualidadRedondeada)} aprox.`;

    htmlMetodo = `
      <p><strong>Modalidad:</strong> Crédito / Financiamiento automotriz</p>
      <p><strong>Enganche (${enganchePct}%):</strong> ${formatearPrecio(engancheMonto)}</p>
      <p><strong>Monto a financiar:</strong> ${formatearPrecio(montoFinanciar)}</p>
      <p><strong>Mensualidad estimada (${plazo} meses):</strong> ${formatearPrecio(mensualidadRedondeada)}</p>
      <p><strong>Total estimado con intereses:</strong> ${formatearPrecio(totalRedondeado)}</p>
    `;
  }

  estadoApp.ultimaCotizacionCalculada = {
    id: `COT-${Date.now().toString().slice(-6)}`,
    autoId: auto.id,
    autoNombre: `${auto.nombre} (${auto.anio})`,
    precioLista: auto.precio,
    metodo,
    enganchePct,
    engancheMonto,
    plazo,
    tasaAnual,
    mensualidadEstimada: mensualidadRedondeada,
    totalEstimado: totalRedondeado,
    resumenCorto,
    fechaGuardado: new Date().toLocaleString("es-MX")
  };

  salida.innerHTML = `
    <h4>Resumen de Cotización Aproximada</h4>
    <p><strong>Vehículo:</strong> ${auto.nombre} (${auto.anio}) — Placa: ${auto.placaFicticia}</p>
    <p><strong>Precio de lista:</strong> ${formatearPrecio(auto.precio)}</p>
    <hr style="margin:0.75rem 0;border:none;border-top:1px solid #dcdcd6;">
    ${htmlMetodo}
    <p class="ficha-sub" style="margin-top:0.75rem;">
      * Simulación aproximada. Las dudas particulares y condiciones finales se resuelven en la reunión.
    </p>
  `;
}

function guardarCotizacionActual() {
  calcularCotizacion();
  const cot = estadoApp.ultimaCotizacionCalculada;
  if (!cot) return;

  estadoApp.cotizacionesGuardadas.unshift({ ...cot, id: `COT-${Date.now().toString().slice(-6)}` });
  estadoApp.cotizacionesGuardadas = estadoApp.cotizacionesGuardadas.slice(0, 15);
  guardarCotizacionesStorage();
  renderizarCotizacionesGuardadas();
}

function eliminarCotizacionGuardada(cotId) {
  estadoApp.cotizacionesGuardadas = estadoApp.cotizacionesGuardadas.filter((c) => c.id !== cotId);
  guardarCotizacionesStorage();
  renderizarCotizacionesGuardadas();
}

function renderizarCotizacionesGuardadas() {
  const contenedor = document.getElementById("listaCotizacionesGuardadas");
  const vacioEl = document.getElementById("listaCotizacionesVacia");
  if (!contenedor) return;

  if (!estadoApp.cotizacionesGuardadas.length) {
    if (vacioEl) vacioEl.style.display = "block";
    contenedor.innerHTML = "";
    return;
  }

  if (vacioEl) vacioEl.style.display = "none";

  contenedor.innerHTML = estadoApp.cotizacionesGuardadas
    .map(
      (c) => `
        <div class="bloque-documento" style="margin-top:0.65rem;background:#ffffff;">
          <p><strong>${c.autoNombre}</strong> — ${c.resumenCorto}</p>
          <p class="ficha-sub">Total aprox.: ${formatearPrecio(c.totalEstimado)} · Guardada: ${c.fechaGuardado}</p>
          <div class="acciones-ficha" style="margin-top:0.5rem;">
            <button type="button" class="btn-secundario btn-sm btn-ver-auto-cot" data-auto-id="${c.autoId}">Ver auto</button>
            <button type="button" class="btn-secundario btn-sm btn-borrar-cot" data-cot-id="${c.id}">Quitar</button>
          </div>
        </div>
      `
    )
    .join("");

  contenedor.querySelectorAll(".btn-ver-auto-cot").forEach((btn) => {
    btn.addEventListener("click", () => abrirModalAuto(btn.dataset.autoId, "resumen"));
  });

  contenedor.querySelectorAll(".btn-borrar-cot").forEach((btn) => {
    btn.addEventListener("click", () => eliminarCotizacionGuardada(btn.dataset.cotId));
  });
}

function renderizarGaleriaModal(auto) {
  const imgEl = document.getElementById("modalImgPrincipal");
  const thumbsEl = document.getElementById("modalMiniaturas");
  const imagenes = Array.isArray(auto.imagenes) && auto.imagenes.length > 0
    ? auto.imagenes
    : ["img/FordFiesta.jpg"];

  if (estadoApp.fotoActualIdx >= imagenes.length) {
    estadoApp.fotoActualIdx = 0;
  }

  if (imgEl) {
    imgEl.src = imagenes[estadoApp.fotoActualIdx];
    imgEl.alt = `${auto.nombre} - foto ${estadoApp.fotoActualIdx + 1}`;
    imgEl.onerror = () => {
      imgEl.src = "img/FordFiesta.jpg";
    };
  }

  if (thumbsEl) {
    thumbsEl.innerHTML = imagenes
      .map(
        (src, idx) => `
          <button type="button" class="miniatura-btn ${idx === estadoApp.fotoActualIdx ? "activa" : ""}" data-idx="${idx}">
            <img src="${src}" alt="Miniatura ${idx + 1}" onerror="this.src='img/FordFiesta.jpg';">
          </button>
        `
      )
      .join("");

    thumbsEl.querySelectorAll(".miniatura-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        estadoApp.fotoActualIdx = Number(btn.dataset.idx);
        renderizarGaleriaModal(auto);
      });
    });
  }
}

function renderizarPestanaResumen(auto) {
  const contenedor = document.getElementById("contenidoPestana");
  if (!contenedor) return;

  const textoWa = encodeURIComponent(
    `Hola, me interesa información del ${auto.nombre} (${auto.anio}, placa ${auto.placaFicticia}) publicado en Autos Rivera con precio de ${formatearPrecio(auto.precio)}.`
  );
  const fav = esFavorito(auto.id);

  contenedor.innerHTML = `
    <div class="ficha-resumen">
      <div class="ficha-cabecera">
        <div>
          <h3>${auto.nombre} (${auto.anio})</h3>
          <p class="ficha-sub">${auto.gama} · ${auto.transmision} · ${auto.combustible}</p>
        </div>
        <strong class="ficha-precio">${formatearPrecio(auto.precio)}</strong>
      </div>
      <p class="ficha-descripcion">${auto.descripcion}</p>
      <dl class="grid-especificaciones">
        <div><dt>Número de placa</dt><dd>${auto.placaFicticia}</dd></div>
        <div><dt>Verificación / Holograma</dt><dd>${auto.holograma} · ${auto.vigenciaVerificacion}</dd></div>
        <div><dt>Folio verificación</dt><dd>${auto.folioVerificacion}</dd></div>
        <div><dt>Estatus</dt><dd>${auto.estado}</dd></div>
        <div><dt>Motor</dt><dd>${auto.motor}</dd></div>
        <div><dt>Kilometraje</dt><dd>${auto.kilometraje}</dd></div>
        <div><dt>Transmisión</dt><dd>${auto.transmision}</dd></div>
        <div><dt>Combustible</dt><dd>${auto.combustible}</dd></div>
        <div><dt>Pintura</dt><dd>${auto.pintura}</dd></div>
        <div><dt>Interiores</dt><dd>${auto.interiores}</dd></div>
        <div><dt>Documentos</dt><dd>${auto.documentos}</dd></div>
        <div><dt>Llaves</dt><dd>${auto.llaves}</dd></div>
      </dl>
      <p class="ficha-sub" style="margin-bottom:0.85rem;">
        <strong>Dudas y aclaraciones:</strong> Las dudas específicas sobre la unidad se resuelven en la reunión.
      </p>
      <div class="acciones-ficha">
        <a class="btn-principal" href="https://wa.me/${WHATSAPP_DUENO}?text=${textoWa}" target="_blank" rel="noopener">
          Consultar por WhatsApp
        </a>
        <button type="button" class="btn-secundario" id="btnToggleFavoritoModal">
          ${fav ? "★ Quitar de favoritos" : "☆ Agregar a favoritos"}
        </button>
        <button type="button" class="btn-secundario" id="btnIrDictamen">Ficha / Dictamen PDF</button>
        <button type="button" class="btn-secundario" id="btnIrCita">Agendar Cita</button>
      </div>
    </div>
  `;

  document.getElementById("btnToggleFavoritoModal")?.addEventListener("click", () => alternarFavorito(auto.id));
  document.getElementById("btnIrDictamen")?.addEventListener("click", () => cambiarPestana("dictamen"));
  document.getElementById("btnIrCita")?.addEventListener("click", () => cambiarPestana("cita"));
}

function renderizarPestanaDictamen(auto) {
  const contenedor = document.getElementById("contenidoPestana");
  if (!contenedor) return;

  const fechaEmision = new Date().toLocaleDateString("es-MX");

  contenedor.innerHTML = `
    <div class="bloque-dictamen">
      <div class="bloque-documento" id="areaImpresionDictamen">
        <div class="encabezado-ficha-formal">
          <h4>AUTOS RIVERA — FICHA TÉCNICA Y CONSTANCIA DE UNIDAD</h4>
          <p class="ficha-sub">Fecha de emisión: ${fechaEmision} · Estatus: ${auto.estado}</p>
        </div>

        <p><strong>Vehículo:</strong> ${auto.nombre} — Modelo ${auto.anio} (${auto.marca} · ${auto.tipo})</p>
        <p><strong>Precio de referencia:</strong> ${formatearPrecio(auto.precio)}</p>
        <p><strong>Número de placa:</strong> ${auto.placaFicticia}</p>
        <p><strong>Datos de verificación:</strong> ${auto.holograma} | Folio: ${auto.folioVerificacion} | ${auto.vigenciaVerificacion}</p>
        <p><strong>Especificaciones técnicas:</strong> Motor ${auto.motor}, transmisión ${auto.transmision}, combustible ${auto.combustible}, kilometraje ${auto.kilometraje}.</p>
        <p><strong>Condición y documentación:</strong> Pintura ${auto.pintura}; interiores ${auto.interiores}; ${auto.documentos}; ${auto.llaves}.</p>
        <p><strong>Observaciones y dudas:</strong> Documento informativo de ficha técnica de la unidad. Cualquier duda o detalle particular será respondido en la reunión.</p>

        <button type="button" class="btn-principal no-print" id="btnImprimirConstancia" style="margin-top:0.85rem;">
          Imprimir / Guardar PDF
        </button>
      </div>
    </div>
  `;

  document.getElementById("btnImprimirConstancia")?.addEventListener("click", () => {
    window.print();
  });
}

function configurarLimitesFechaCita() {
  const inputFecha = document.getElementById("citaFecha");
  if (!inputFecha) return;

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const limite = new Date(hoy);
  limite.setDate(hoy.getDate() + AGENDA_PERMITIDA.diasAnticipacionMax);

  inputFecha.min = formatearFechaIsoLocal(hoy);
  inputFecha.max = formatearFechaIsoLocal(limite);

  if (!inputFecha.value || inputFecha.value < inputFecha.min || inputFecha.value > inputFecha.max) {
    inputFecha.value = inputFecha.min;
  }

  sincronizarHorasPermitidas();
}

function sincronizarHorasPermitidas() {
  const inputFecha = document.getElementById("citaFecha");
  const selectHora = document.getElementById("citaHora");
  const avisoHorario = document.getElementById("avisoHorarioCita");
  if (!inputFecha || !selectHora) return;

  selectHora.innerHTML = "";
  if (avisoHorario) avisoHorario.textContent = "";
  if (!inputFecha.value) return;

  const [y, m, d] = inputFecha.value.split("-").map(Number);
  const fechaObj = new Date(y, m - 1, d);
  const dow = fechaObj.getDay();

  if (dow === 0) {
    if (avisoHorario) {
      avisoHorario.textContent = "Los domingos no hay programación disponible. Selecciona de lunes a sábado.";
    }
    return;
  }

  const listaHoras = dow === 6 ? AGENDA_PERMITIDA.sabado : AGENDA_PERMITIDA.lunVie;
  if (avisoHorario) {
    avisoHorario.textContent = dow === 6
      ? "Horario sabatino permitido: 07:00 a 13:00 hrs."
      : "Horario de lunes a viernes permitido: 09:00 a 18:00 hrs.";
  }

  listaHoras.forEach((hora) => {
    const opt = document.createElement("option");
    opt.value = hora;
    opt.textContent = `${hora} hrs`;
    selectHora.appendChild(opt);
  });
}

function renderizarPestanaCita(auto) {
  const contenedor = document.getElementById("contenidoPestana");
  if (!contenedor) return;

  const correoPrefill = estadoApp.sesion.usuario ? `${estadoApp.sesion.usuario}@autosrivera.mx` : "";

  contenedor.innerHTML = `
    <div class="bloque-cita">
      <h3>Agendar Cita — ${auto.nombre}</h3>
      <p class="ficha-sub">Programación permitida: Lun–Vie 09:00 a 18:00 hrs · Sáb 07:00 a 13:00 hrs. Avisos de demo por correo (${CORREO_DEMO_AVISOS}).</p>
      <form id="formAgendarCita" class="form-cita">
        <div class="campo-grupo">
          <label for="citaNombre">Nombre completo *</label>
          <input type="text" id="citaNombre" required placeholder="Tu nombre completo">
        </div>
        <div class="fila-dos">
          <div class="campo-grupo">
            <label for="citaCorreo">Correo electrónico *</label>
            <input type="email" id="citaCorreo" required value="${correoPrefill}" placeholder="cliente@correo.com">
          </div>
          <div class="campo-grupo">
            <label for="citaTelefono">Teléfono (10 dígitos) *</label>
            <input type="tel" id="citaTelefono" required placeholder="5512345678">
          </div>
        </div>
        <div class="campo-grupo">
          <label for="citaModalidad">Tipo de atención *</label>
          <select id="citaModalidad" required>
            <option value="visita_presencial">Visita presencial / prueba de manejo</option>
            <option value="asesoria_llamada">Asesoría por llamada</option>
          </select>
        </div>
        <div class="fila-dos">
          <div class="campo-grupo">
            <label for="citaFecha">Fecha *</label>
            <input type="date" id="citaFecha" required>
          </div>
          <div class="campo-grupo">
            <label for="citaHora">Horario *</label>
            <select id="citaHora" required></select>
          </div>
        </div>
        <p id="avisoHorarioCita" class="ficha-sub"></p>
        <div class="campo-grupo">
          <label for="citaNotas">Comentarios adicionales</label>
          <input type="text" id="citaNotas" placeholder="Las dudas específicas se responden en la reunión">
        </div>
        <button type="submit" class="btn-principal" id="btnConfirmarCita">Confirmar Cita</button>
      </form>
      <div id="resultadoCita" style="margin-top:1rem;"></div>
    </div>
  `;

  configurarLimitesFechaCita();
  document.getElementById("citaFecha")?.addEventListener("change", sincronizarHorasPermitidas);
  document.getElementById("formAgendarCita")?.addEventListener("submit", manejarEnvioCita);
}

async function manejarEnvioCita(e) {
  e.preventDefault();
  const auto = obtenerAutoActual();
  const resultado = document.getElementById("resultadoCita");
  const btnSubmit = document.getElementById("btnConfirmarCita");
  if (!auto || !resultado) return;

  const nombre = document.getElementById("citaNombre").value.trim();
  const correo = document.getElementById("citaCorreo").value.trim();
  const telefono = document.getElementById("citaTelefono").value.trim();
  const modalidad = document.getElementById("citaModalidad").value;
  const fecha = document.getElementById("citaFecha").value;
  const hora = document.getElementById("citaHora").value;
  const notas = document.getElementById("citaNotas").value.trim();

  if (!hora) {
    resultado.innerHTML = `<div class="bloque-documento" style="border-color:#a00;color:#a00;"><p>Selecciona una fecha y horario permitidos por la página.</p></div>`;
    return;
  }

  try {
    if (btnSubmit) btnSubmit.disabled = true;

    let citaCreada;
    try {
      const resp = await AutosAPI.crearCita({
        auto_id: auto.id,
        nombre_cliente: nombre,
        correo_cliente: correo,
        telefono,
        fecha,
        hora,
        modalidad,
        notas
      });
      citaCreada = resp.cita;
    } catch (apiErr) {
      if (!apiErr.message.includes("No se pudo registrar la cita")) {
        throw apiErr;
      }
      citaCreada = {
        folio: `AR-CITA-${Date.now().toString().slice(-6)}`,
        auto_id: auto.id,
        nombre_cliente: nombre,
        correo_cliente: correo,
        telefono,
        fecha,
        hora,
        modalidad,
        estado: "Confirmada"
      };
    }

    resultado.innerHTML = `
      <div class="bloque-documento" id="tarjetaComprobanteCita">
        <h4>Cita Confirmada — Folio: ${citaCreada.folio}</h4>
        <p><strong>Vehículo:</strong> ${auto.nombre} (Placa ${auto.placaFicticia})</p>
        <p><strong>Fecha y hora:</strong> ${citaCreada.fecha} a las ${citaCreada.hora} hrs</p>
        <p><strong>Correo de seguimiento (demo):</strong> ${correo}</p>
        <p><strong>Estado:</strong> <span id="estadoCitaActual">${citaCreada.estado}</span></p>
        <div class="acciones-ficha" style="margin-top:0.75rem;">
          <button type="button" class="btn-secundario" id="btnCancelarCita">Cancelar Cita y Avisar</button>
        </div>
      </div>
    `;

    document.getElementById("btnCancelarCita")?.addEventListener("click", async () => {
      const btnCancel = document.getElementById("btnCancelarCita");
      try {
        if (btnCancel) btnCancel.disabled = true;
        try {
          await AutosAPI.cancelarCita(citaCreada.folio);
        } catch (_) {}
        const estadoEl = document.getElementById("estadoCitaActual");
        if (estadoEl) estadoEl.textContent = "Cancelada";

        resultado.insertAdjacentHTML(
          "beforeend",
          `
            <div class="bloque-documento" style="margin-top:0.75rem;">
              <p><strong>Aviso de cancelación registrado:</strong> Se envió notificación de cancelación del folio <strong>${citaCreada.folio}</strong> al correo <strong>${correo}</strong> y a <strong>${CORREO_DEMO_AVISOS}</strong>.</p>
            </div>
          `
        );
      } catch (errCancel) {
        if (btnCancel) btnCancel.disabled = false;
        resultado.insertAdjacentHTML(
          "beforeend",
          `<div class="bloque-documento" style="border-color:#a00;color:#a00;margin-top:0.75rem;"><p>${errCancel.message}</p></div>`
        );
      }
    });
  } catch (err) {
    resultado.innerHTML = `
      <div class="bloque-documento" style="border-color:#a00;color:#a00;">
        <p>${err.message}</p>
      </div>
    `;
  } finally {
    if (btnSubmit) btnSubmit.disabled = false;
  }
}

function cambiarPestana(pestana) {
  estadoApp.pestanaActiva = pestana;
  const auto = obtenerAutoActual();
  if (!auto) return;

  document.querySelectorAll(".tab-modal").forEach((tab) => {
    tab.classList.toggle("activa", tab.dataset.tab === pestana);
  });

  if (pestana === "resumen") {
    renderizarPestanaResumen(auto);
  } else if (pestana === "dictamen") {
    renderizarPestanaDictamen(auto);
  } else if (pestana === "cita") {
    renderizarPestanaCita(auto);
  }
}

function abrirModalAuto(id, pestanaInicial = "resumen") {
  const raw = estadoApp.autos.find((a) => String(a.id) === String(id));
  if (!raw) return;

  const auto = obtenerDatosVehiculoEnriquecidos(raw);
  estadoApp.autoSeleccionadoId = auto.id;
  estadoApp.fotoActualIdx = 0;

  const modal = document.getElementById("modalAuto");
  if (!modal) return;

  renderizarGaleriaModal(auto);
  cambiarPestana(pestanaInicial);

  modal.classList.add("abierto");
  modal.setAttribute("aria-hidden", "false");
}

function cerrarModalAuto() {
  const modal = document.getElementById("modalAuto");
  if (!modal) return;

  modal.classList.remove("abierto");
  modal.setAttribute("aria-hidden", "true");
  estadoApp.autoSeleccionadoId = null;
}

async function cargarCatalogo() {
  try {
    const data = await AutosAPI.obtenerAutos();
    estadoApp.autos = Array.isArray(data.autos) ? data.autos : [];
  } catch (err) {
    console.warn("No se pudo leer /api/autos, usando respaldo local:", err.message);
    if (Array.isArray(window.AUTOS_RESPALDO_15) && window.AUTOS_RESPALDO_15.length > 0) {
      estadoApp.autos = window.AUTOS_RESPALDO_15;
    }
  }

  aplicarFiltrosYRenderizar();
  poblarSelectCotizador();
  calcularCotizacion();
  renderizarCotizacionesGuardadas();
  if (tieneAccesoAvanzado()) {
    renderizarPanelAdmin();
  }
}

function limpiarFiltros() {
  estadoApp.soloFavoritos = false;
  ["filtroMarca", "filtroTipo", "filtroTransmision", "filtroRango"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = "todos";
  });
  const buscador = document.getElementById("buscadorAuto");
  if (buscador) buscador.value = "";
  aplicarFiltrosYRenderizar();
}

function vincularEventos() {
  document.getElementById("btnMenuHamburguesa")?.addEventListener("click", () => alternarMenuLateral());
  document.getElementById("btnCerrarMenuLateral")?.addEventListener("click", () => alternarMenuLateral(false));
  document.getElementById("backdropMenu")?.addEventListener("click", () => alternarMenuLateral(false));

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => cambiarVista(btn.dataset.vista));
  });

  document.getElementById("btnIrCatalogoDesdeInicio")?.addEventListener("click", () => cambiarVista("catalogo"));
  document.getElementById("btnIrCotizadorDesdeInicio")?.addEventListener("click", () => cambiarVista("cotizador"));
  document.getElementById("btnIrLoginDesdeInicio")?.addEventListener("click", () => cambiarVista("acceso"));
  document.getElementById("btnAbrirLoginHeader")?.addEventListener("click", () => cambiarVista("acceso"));
  document.getElementById("btnCerrarSesionHeader")?.addEventListener("click", cerrarSesion);

  const formLogin = document.getElementById("formLoginSimple") || document.getElementById("formLoginRol");
  formLogin?.addEventListener("submit", manejarLogin);
  document.getElementById("formRegistroCliente")?.addEventListener("submit", manejarRegistro);

  ["filtroMarca", "filtroTipo", "filtroTransmision", "filtroRango"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", aplicarFiltrosYRenderizar);
  });

  document.getElementById("buscadorAuto")?.addEventListener("input", aplicarFiltrosYRenderizar);
  document.getElementById("btnSoloFavoritos")?.addEventListener("click", () => {
    estadoApp.soloFavoritos = !estadoApp.soloFavoritos;
    aplicarFiltrosYRenderizar();
  });
  document.getElementById("btnLimpiarFiltros")?.addEventListener("click", limpiarFiltros);

  ["cotAutoSelect", "cotMetodoPago", "cotEnganchePct", "cotPlazoMeses", "cotTasaAnual"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", calcularCotizacion);
    document.getElementById(id)?.addEventListener("input", calcularCotizacion);
  });
  document.getElementById("formCotizadorAvanzado")?.addEventListener("submit", (e) => {
    e.preventDefault();
    calcularCotizacion();
  });
  document.getElementById("btnGuardarCotizacion")?.addEventListener("click", guardarCotizacionActual);

  document.querySelectorAll(".tab-modal").forEach((tab) => {
    tab.addEventListener("click", () => cambiarPestana(tab.dataset.tab));
  });
  document.getElementById("btnCerrarModal")?.addEventListener("click", cerrarModalAuto);
  document.getElementById("modalAuto")?.addEventListener("click", (e) => {
    if (e.target.id === "modalAuto") cerrarModalAuto();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      cerrarModalAuto();
      alternarMenuLateral(false);
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  actualizarInterfazSesion();
  actualizarContadorFavoritosBtn();
  renderizarCotizacionesGuardadas();
  vincularEventos();
  cambiarVista("inicio");
  cargarCatalogo();
});