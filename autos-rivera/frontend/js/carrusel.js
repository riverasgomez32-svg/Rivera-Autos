/* Carrusel de inicio — Autos Rivera.
   Funciona aparte de app.js: lee los autos que app.js ya cargó (estadoApp.autos)
   y abre la ficha con abrirModalAuto(). No modifica nada del resto del sitio. */
(function () {
  "use strict";

  var INTERVALO_MS = 5000;
  var IMG_RESPALDO = "img/FordFiesta.jpg";

  var seccion = document.getElementById("carruselInicio");
  var pista = document.getElementById("carruselPista");
  var barra = document.getElementById("carruselBarra");
  var btnPrev = document.getElementById("carruselPrev");
  var btnNext = document.getElementById("carruselNext");
  var btnPausa = document.getElementById("carruselPausa");
  if (!seccion || !pista) return;

  var reducirMovimiento = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var pausadoPorUsuario = reducirMovimiento; // con movimiento reducido no arranca solo
  var pausadoPorInteraccion = false;
  var firma = "";

  function precio(n) {
    if (typeof formatearPrecio === "function") return formatearPrecio(n);
    return "$" + Number(n || 0).toLocaleString("es-MX");
  }

  function transmision(t) {
    var v = String(t || "").toLowerCase();
    if (v === "automatica" || v === "automática") return "Automática";
    if (v === "manual") return "Manual";
    return t || "";
  }

  function el(tag, clase, texto) {
    var e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  function autosDisponibles() {
    if (typeof estadoApp === "undefined" || !Array.isArray(estadoApp.autos)) return [];
    return estadoApp.autos.filter(function (a) {
      return !a.dado_de_baja && String(a.estado || "").toLowerCase() === "disponible";
    });
  }

  function crearSlide(auto, i, total) {
    var b = el("button", "carrusel-slide");
    b.type = "button";
    b.setAttribute("role", "group");
    b.setAttribute("aria-roledescription", "diapositiva");
    b.setAttribute("aria-label", (i + 1) + " de " + total + ": " + auto.nombre);
    b.dataset.id = auto.id;

    var img = el("img", "carrusel-foto");
    img.src = Array.isArray(auto.imagenes) && auto.imagenes.length ? auto.imagenes[0] : IMG_RESPALDO;
    img.alt = "";
    img.loading = i < 3 ? "eager" : "lazy";
    img.addEventListener("error", function () {
      if (img.getAttribute("src") !== IMG_RESPALDO) img.src = IMG_RESPALDO;
    });
    b.appendChild(img);

    var info = el("span", "carrusel-info");
    info.appendChild(el("span", "carrusel-nombre", auto.nombre));
    info.appendChild(el("span", "carrusel-meta",
      [auto.anio, auto.kilometraje, transmision(auto.transmision)].filter(Boolean).join(" · ")));
    info.appendChild(el("span", "carrusel-precio", precio(auto.precio)));
    b.appendChild(info);

    b.addEventListener("click", function () {
      if (typeof abrirModalAuto === "function") abrirModalAuto(auto.id, "resumen");
    });
    return b;
  }

  function render(lista) {
    pista.textContent = "";
    lista.forEach(function (a, i) { pista.appendChild(crearSlide(a, i, lista.length)); });
    seccion.classList.toggle("oculto", lista.length === 0);
    pista.scrollLeft = 0;
    actualizarBarra();
  }

  function paso() {
    var s = pista.querySelector(".carrusel-slide");
    if (!s) return pista.clientWidth;
    var gap = parseFloat(getComputedStyle(pista).columnGap || getComputedStyle(pista).gap) || 0;
    return s.getBoundingClientRect().width + gap;
  }

  function irSiguiente() {
    var fin = pista.scrollWidth - pista.clientWidth - 4;
    if (pista.scrollLeft >= fin) pista.scrollTo({ left: 0 });
    else pista.scrollBy({ left: paso() });
  }

  function irAnterior() {
    if (pista.scrollLeft <= 4) pista.scrollTo({ left: pista.scrollWidth });
    else pista.scrollBy({ left: -paso() });
  }

  function actualizarBarra() {
    if (!barra) return;
    var total = pista.scrollWidth || 1;
    var ancho = Math.min(100, (pista.clientWidth / total) * 100);
    barra.style.width = ancho + "%";
    barra.style.marginLeft = (pista.scrollLeft / total) * 100 + "%";
  }

  var pendiente = false;
  pista.addEventListener("scroll", function () {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(function () { pendiente = false; actualizarBarra(); });
  }, { passive: true });
  window.addEventListener("resize", actualizarBarra);

  btnNext.addEventListener("click", irSiguiente);
  btnPrev.addEventListener("click", irAnterior);

  pista.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); irSiguiente(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); irAnterior(); }
  });

  btnPausa.addEventListener("click", function () {
    pausadoPorUsuario = !pausadoPorUsuario;
    btnPausa.textContent = pausadoPorUsuario ? "▶" : "❚❚";
    btnPausa.setAttribute("aria-pressed", String(pausadoPorUsuario));
    btnPausa.setAttribute("aria-label", pausadoPorUsuario ? "Reanudar carrusel" : "Pausar carrusel");
  });
  if (pausadoPorUsuario) {
    btnPausa.textContent = "▶";
    btnPausa.setAttribute("aria-pressed", "true");
    btnPausa.setAttribute("aria-label", "Reanudar carrusel");
  }

  // No avanza solo mientras la persona lo mira o lo toca
  ["mouseenter", "focusin", "touchstart", "pointerdown"].forEach(function (ev) {
    seccion.addEventListener(ev, function () { pausadoPorInteraccion = true; }, { passive: true });
  });
  ["mouseleave", "focusout"].forEach(function (ev) {
    seccion.addEventListener(ev, function () { pausadoPorInteraccion = false; });
  });
  seccion.addEventListener("touchend", function () {
    setTimeout(function () { pausadoPorInteraccion = false; }, 4000);
  }, { passive: true });

  setInterval(function () {
    if (pausadoPorUsuario || pausadoPorInteraccion || document.hidden) return;
    if (seccion.classList.contains("oculto")) return;
    var inicio = document.getElementById("vistaInicio");
    if (inicio && !inicio.classList.contains("activa")) return;
    // si hay una ventana (ficha del auto) abierta, no mover
    var modal = document.getElementById("modalAuto");
    if (modal && modal.classList.contains("abierto")) return;
    irSiguiente();
  }, INTERVALO_MS);

  // Vigila los datos: se llena cuando app.js termina de cargar y se actualiza si cambian
  function revisarDatos() {
    var lista = autosDisponibles();
    var f = lista.map(function (a) { return [a.id, a.precio, a.estado, (a.imagenes || [])[0]].join("|"); }).join(";");
    if (f !== firma) { firma = f; render(lista); }
  }
  revisarDatos();
  setInterval(revisarDatos, 1000);
})();
