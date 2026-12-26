/**
 * Carrito de Compras Inteligente — Integrado con Uryon Accounting v4.0
 * - Sincroniza SKUs, precios, promociones y stock contra UryonStore.
 * - Soporta cupones de descuento (PORCENTAJE / MONTO_USD por alcance).
 * - Calcula descuento por pago en divisas respetando la regla anti-choque de Uryon.
 * - Genera mensaje WhatsApp y enlace visual a factura.html con desglose completo.
 */

let numeroWhatsAppGlobal = '';
let cuponActivoCodigo = localStorage.getItem('cuponActivo') || '';

function obtenerCarritoLS() {
    try {
        return JSON.parse(localStorage.getItem('carrito')) || [];
    } catch (e) {
        return [];
    }
}

function guardarCarritoLS(carrito) {
    localStorage.setItem('carrito', JSON.stringify(carrito));
}

function sincronizarPreciosCarrito() {
    if (!window.UryonStore || !UryonStore.cargado) return;
    const carrito = obtenerCarritoLS();
    let modificado = false;

    carrito.forEach(item => {
        const prod = UryonStore.buscarProductoPorId(item.codigo_modelo || item.id || item.sku);
        if (!prod) return;
        const vari = UryonStore.buscarVariante(prod, item.color, item.talla, item.sku);
        const precioOficial = vari ? vari.precio_final_usd : prod.precio_final_usd;

        if (
            Number(item.precio) !== Number(precioOficial) ||
            item.nombre !== prod.nombre ||
            (vari && item.sku !== vari.sku)
        ) {
            item.id = prod.id;
            item.codigo_modelo = prod.codigo_modelo;
            item.nombre = prod.nombre;
            item.precio = precioOficial;
            item.precio_regular_usd = vari ? vari.precio_usd : prod.precio_usd;
            if (vari) {
                item.sku = vari.sku;
                if (!item.imagen && vari.imagen) item.imagen = vari.imagen;
            }
            modificado = true;
        }
    });

    if (modificado) {
        guardarCarritoLS(carrito);
    }
}

window.agregarAlCarritoPorId = function (idProducto, talla = null, color = null, cantidad = 1, skuExplicito = null) {
    if (!window.UryonStore || !UryonStore.cargado) {
        alert('El catálogo todavía está cargando. Intenta nuevamente en un segundo.');
        return;
    }

    const producto = UryonStore.buscarProductoPorId(idProducto);
    if (!producto) {
        alert('Producto no encontrado en el catálogo.');
        return;
    }

    const vari = UryonStore.buscarVariante(producto, color, talla, skuExplicito);
    if (!vari || vari.stock <= 0) {
        alert('Esta variante está agotada en este momento.');
        return;
    }

    const cantidadNum = Math.max(1, parseInt(cantidad, 10) || 1);
    const carrito = obtenerCarritoLS();
    const idUnico = vari.sku || `${producto.id}-${vari.talla}-${vari.color}`;
    const existente = carrito.find(it => (it.sku && it.sku === vari.sku) || it.idUnico === idUnico);

    const imgEl = document.getElementById('modal-img');
    const fotoSel = vari.imagen || (imgEl ? imgEl.getAttribute('src') : '') || producto.imagen || 'images/default.jpg';

    if (existente) {
        const nuevaCant = existente.cantidad + cantidadNum;
        if (nuevaCant > vari.stock) {
            existente.cantidad = vari.stock;
            alert(`Se ajustó a ${vari.stock} ud(s), que es el stock máximo disponible de "${producto.nombre}".`);
        } else {
            existente.cantidad = nuevaCant;
            alert(`¡"${producto.nombre}" (x${cantidadNum}) fue agregado al carrito! 🛒`);
        }
        existente.precio = vari.precio_final_usd;
        existente.precio_regular_usd = vari.precio_usd;
        existente.imagen = fotoSel;
    } else {
        const cantFinal = Math.min(cantidadNum, vari.stock);
        carrito.push({
            idUnico,
            id: producto.id,
            codigo_modelo: producto.codigo_modelo,
            sku: vari.sku,
            nombre: producto.nombre,
            categoria: producto.categoria,
            marca: producto.marca,
            seccion: producto.seccion,
            precio: vari.precio_final_usd,
            precio_regular_usd: vari.precio_usd,
            imagen: fotoSel,
            talla: vari.talla || 'Única',
            color: vari.color || 'Único',
            cantidad: cantFinal
        });
        alert(`¡"${producto.nombre}" (x${cantFinal}) fue agregado al carrito! 🛒`);
    }

    guardarCarritoLS(carrito);
    actualizarContadorCarrito();
};

function disminuirCantidad(index) {
    const carrito = obtenerCarritoLS();
    if (!carrito[index]) return;
    if (carrito[index].cantidad > 1) {
        carrito[index].cantidad -= 1;
    } else {
        carrito.splice(index, 1);
    }
    guardarCarritoLS(carrito);
    actualizarContadorCarrito();
    renderizarCarritoVisual();
}

function aumentarCantidad(index) {
    const carrito = obtenerCarritoLS();
    const item = carrito[index];
    if (!item) return;

    if (window.UryonStore && UryonStore.cargado) {
        const prod = UryonStore.buscarProductoPorId(item.codigo_modelo || item.id || item.sku);
        const vari = prod ? UryonStore.buscarVariante(prod, item.color, item.talla, item.sku) : null;
        if (vari && item.cantidad >= vari.stock) {
            alert(`Solo quedan ${vari.stock} unidad(es) disponibles de esta variante.`);
            return;
        }
    }

    item.cantidad += 1;
    guardarCarritoLS(carrito);
    actualizarContadorCarrito();
    renderizarCarritoVisual();
}

function eliminarDelCarrito(index) {
    const carrito = obtenerCarritoLS();
    carrito.splice(index, 1);
    guardarCarritoLS(carrito);
    actualizarContadorCarrito();
    renderizarCarritoVisual();
}

function aplicarCuponCarrito() {
    const input = document.getElementById('input-cupon-codigo');
    const msgEl = document.getElementById('cupon-feedback');
    if (!input) return;

    const codigo = input.value.trim().toUpperCase().replace(/\s+/g, '');
    if (!codigo) {
        if (msgEl) {
            msgEl.textContent = 'Escribe un código de cupón para validarlo.';
            msgEl.className = 'cupon-feedback error';
        }
        return;
    }

    const carrito = obtenerCarritoLS();
    if (carrito.length === 0) {
        if (msgEl) {
            msgEl.textContent = 'Agrega productos al carrito antes de aplicar un cupón.';
            msgEl.className = 'cupon-feedback error';
        }
        return;
    }

    const res = UryonStore.calcularResumenCarrito(carrito, codigo, obtenerMetodoPagoPreview());
    if (res.cuponError) {
        cuponActivoCodigo = '';
        localStorage.removeItem('cuponActivo');
        if (msgEl) {
            msgEl.textContent = res.cuponError;
            msgEl.className = 'cupon-feedback error';
        }
    } else if (res.cuponAplicado) {
        cuponActivoCodigo = res.cuponAplicado.codigo;
        localStorage.setItem('cuponActivo', cuponActivoCodigo);
        if (msgEl) {
            msgEl.textContent = `Cupón ${cuponActivoCodigo} aplicado (-$${res.descuentoCuponUsd.toFixed(2)} USD).`;
            msgEl.className = 'cupon-feedback ok';
        }
    }
    renderizarCarritoVisual();
}

function quitarCuponCarrito() {
    cuponActivoCodigo = '';
    localStorage.removeItem('cuponActivo');
    const input = document.getElementById('input-cupon-codigo');
    const msgEl = document.getElementById('cupon-feedback');
    if (input) input.value = '';
    if (msgEl) {
        msgEl.textContent = '';
        msgEl.className = 'cupon-feedback';
    }
    renderizarCarritoVisual();
}

function obtenerMetodoPagoPreview() {
    const selModal = document.getElementById('wsp-pago');
    const modal = document.getElementById('modal-whatsapp');
    if (selModal && modal && modal.style.display === 'flex') {
        return selModal.value;
    }
    const selPreview = document.getElementById('carrito-metodo-preview');
    return selPreview ? selPreview.value : '';
}

function renderizarCarritoVisual() {
    const contenedor = document.getElementById('tabla-carrito-container');
    if (!contenedor) return;

    sincronizarPreciosCarrito();
    const carrito = obtenerCarritoLS();

    const bloqueCupon = document.getElementById('bloque-cupon-carrito');
    const bloqueAcciones = document.getElementById('acciones-carrito');

    if (carrito.length === 0) {
        contenedor.innerHTML = `
            <div class="carrito-vacio-box">
                <p>Tu carrito está vacío actualmente.</p>
                <a href="index.html?cat=todos" class="button primary">Explorar catálogo</a>
            </div>
        `;
        if (bloqueCupon) bloqueCupon.style.display = 'none';
        if (bloqueAcciones) bloqueAcciones.style.display = 'none';
        return;
    }

    if (bloqueCupon) bloqueCupon.style.display = 'block';
    if (bloqueAcciones) bloqueAcciones.style.display = 'flex';

    const metodoPago = obtenerMetodoPagoPreview();
    const resumen = window.UryonStore && UryonStore.cargado
        ? UryonStore.calcularResumenCarrito(carrito, cuponActivoCodigo, metodoPago)
        : null;

    // Si el cupón guardado ya no es válido, limpiarlo
    if (resumen && cuponActivoCodigo && resumen.cuponError) {
        cuponActivoCodigo = '';
        localStorage.removeItem('cuponActivo');
    }

    const inputCupon = document.getElementById('input-cupon-codigo');
    const btnQuitarCupon = document.getElementById('btn-quitar-cupon');
    const msgCupon = document.getElementById('cupon-feedback');
    if (inputCupon && cuponActivoCodigo && !inputCupon.value) {
        inputCupon.value = cuponActivoCodigo;
    }
    if (btnQuitarCupon) {
        btnQuitarCupon.style.display = (resumen && resumen.cuponAplicado) ? 'inline-flex' : 'none';
    }
    if (msgCupon && resumen && resumen.cuponAplicado) {
        msgCupon.textContent = `Cupón ${resumen.cuponAplicado.codigo} activo (-$${resumen.descuentoCuponUsd.toFixed(2)} USD).`;
        msgCupon.className = 'cupon-feedback ok';
    }

    const itemsRender = resumen ? resumen.items : carrito;
    let html = `<div class="carrito-items-list">`;

    itemsRender.forEach((item, index) => {
        const precioUnit = Number(item.precio_unit_usd ?? item.precio ?? 0);
        const precioReg = Number(item.precio_regular_usd ?? precioUnit);
        const subtotalItem = Number(item.subtotal_final_usd ?? (precioUnit * item.cantidad));
        const tienePromo = precioReg > precioUnit;

        const colorHex = item.colorHex || (window.UryonStore ? UryonStore.resolverHexColor(item.color) : '#888');
        const esBlanco = ['#ffffff', '#f8f8f8', '#f0f0f0', '#fff'].includes(String(colorHex).toLowerCase());
        const bordeColor = esBlanco ? 'border:1px solid #888;' : 'border:1px solid rgba(255,255,255,0.2);';

        const chips = [];
        if (item.sku) chips.push(`<span class="carrito-chip-sku">SKU: ${item.sku}</span>`);
        if (item.talla && !['N/A', 'Única', 'SIN TALLA'].includes(item.talla)) {
            chips.push(`<span>Talla: <strong>${item.talla}</strong></span>`);
        }
        if (item.color && !['N/A', 'Único'].includes(item.color)) {
            chips.push(`<span>Color: <i class="carrito-color-dot" style="background:${colorHex};${bordeColor}"></i> <strong>${item.color}</strong></span>`);
        }

        html += `
            <div class="carrito-item-card">
                <img src="${item.imagen || 'images/default.jpg'}" alt="${item.nombre}">
                <div class="carrito-info-controls">
                    <h4>${item.nombre}</h4>
                    ${chips.length ? `<div class="carrito-variantes-row">${chips.join('')}</div>` : ''}
                    <div class="carrito-precio-unit">
                        ${tienePromo ? `<span class="precio-tachado">${formatearPrecio(precioReg)}</span>` : ''}
                        <strong>${formatearPrecio(precioUnit)}</strong>
                        ${item.promo_pct > 0 ? `<span class="carrito-promo-tag">-${Math.round(item.promo_pct)}%</span>` : ''}
                    </div>
                    <div class="carrito-botones-cantidad">
                        <button type="button" class="btn-cantidad btn-restar" onclick="disminuirCantidad(${index})">−</button>
                        <span class="numero-cantidad">${item.cantidad}</span>
                        <button type="button" class="btn-cantidad btn-sumar" onclick="aumentarCantidad(${index})">+</button>
                    </div>
                </div>
                <div class="carrito-acciones-derecha">
                    <div class="carrito-acciones-btns">
                        <button type="button" class="btn-editar" onclick="abrirModalEdicion(${index})" title="Editar variante">✏️</button>
                        <button type="button" class="btn-eliminar" onclick="eliminarDelCarrito(${index})" title="Eliminar producto">🗑️</button>
                    </div>
                    <p class="carrito-item-subtotal">${formatearPrecio(subtotalItem)}</p>
                </div>
            </div>
        `;
    });

    html += `</div>`;

    // Banner informativo si el negocio tiene descuento por pago en divisas activo en Uryon
    let bannerDivisasHtml = '';
    if (resumen && resumen.divisaInfo && resumen.divisaInfo.activo && resumen.divisaInfo.porcentaje_config > 0) {
        const pctD = resumen.divisaInfo.porcentaje_config;
        const selVal = metodoPago || '';
        bannerDivisasHtml = `
            <div class="carrito-divisas-box">
                <div class="carrito-divisas-info">
                    <strong>💎 Beneficio por pago en divisas (-${pctD}%)</strong>
                    <span>Aplica pagando en Zelle, Binance (USDT) o Efectivo USD.</span>
                </div>
                <select id="carrito-metodo-preview" onchange="renderizarCarritoVisual()">
                    <option value=""${selVal === '' ? ' selected' : ''}>Simular método de pago...</option>
                    <option value="Pago Móvil"${selVal === 'Pago Móvil' ? ' selected' : ''}>📱 Pago Móvil (Bs)</option>
                    <option value="Zelle"${selVal === 'Zelle' ? ' selected' : ''}>💳 Zelle (-${pctD}%)</option>
                    <option value="Binance (USDT)"${selVal === 'Binance (USDT)' ? ' selected' : ''}>🪙 Binance USDT (-${pctD}%)</option>
                    <option value="Efectivo USD"${selVal === 'Efectivo USD' ? ' selected' : ''}>💵 Efectivo USD (-${pctD}%)</option>
                </select>
                ${resumen.divisaInfo.bloqueado_por ? `<small class="divisa-aviso-bloqueo">ℹ️ ${resumen.divisaInfo.bloqueado_por}</small>` : ''}
            </div>
        `;
    }

    const totalUsd = resumen ? resumen.totalUsd : carrito.reduce((a, x) => a + (x.precio * x.cantidad), 0);
    const totalBs = resumen ? resumen.totalBs : (totalUsd * tasaCambioBCV);
    const totalBsFmt = totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    html += bannerDivisasHtml;
    html += `
        <div class="carrito-resumen-totales">
            ${resumen && resumen.descuentoTotalUsd > 0 ? `
                <div class="resumen-linea">
                    <span>Subtotal bruto:</span>
                    <span>$${resumen.subtotalBrutoUsd.toFixed(2)} USD</span>
                </div>
            ` : ''}
            ${resumen && resumen.descuentoPromosUsd > 0 ? `
                <div class="resumen-linea descuento">
                    <span>Promociones de tienda:</span>
                    <span>-$${resumen.descuentoPromosUsd.toFixed(2)} USD</span>
                </div>
            ` : ''}
            ${resumen && resumen.descuentoCuponUsd > 0 ? `
                <div class="resumen-linea descuento">
                    <span>Cupón (${resumen.cuponAplicado.codigo}):</span>
                    <span>-$${resumen.descuentoCuponUsd.toFixed(2)} USD</span>
                </div>
            ` : ''}
            ${resumen && resumen.descuentoDivisasUsd > 0 ? `
                <div class="resumen-linea descuento">
                    <span>${resumen.divisaInfo.motivo}:</span>
                    <span>-$${resumen.descuentoDivisasUsd.toFixed(2)} USD</span>
                </div>
            ` : ''}
            <div class="resumen-total-final">
                <span class="resumen-label">Total a Pagar:</span>
                <div class="resumen-montos">
                    <span class="monto-usd">$${totalUsd.toFixed(2)} USD</span>
                    <span class="monto-sep">/</span>
                    <span class="monto-bs">Bs. ${totalBsFmt}</span>
                </div>
            </div>
        </div>
    `;

    contenedor.innerHTML = html;
}

// ==========================================================================
// MODAL DE CHECKOUT POR WHATSAPP
// ==========================================================================
function finalizarCompraWhatsApp(numeroFallback) {
    sincronizarPreciosCarrito();
    const carrito = obtenerCarritoLS();
    if (carrito.length === 0) {
        alert('Tu carrito está vacío. Agrega al menos un producto antes de pedir.');
        return;
    }

    numeroWhatsAppGlobal = (window.UryonStore && UryonStore.fuente === 'uryon_json' && UryonStore.config.telefono)
        ? UryonStore.config.telefono
        : (numeroFallback ? UryonStore.limpiarTelefonoWA(numeroFallback) : UryonStore.config.telefono);

    const modalWsp = document.getElementById('modal-whatsapp');
    if (modalWsp) {
        const previewSel = document.getElementById('carrito-metodo-preview');
        const wspPago = document.getElementById('wsp-pago');
        if (previewSel && previewSel.value && wspPago) {
            wspPago.value = previewSel.value;
        }
        modalWsp.style.display = 'flex';
        actualizarOpcionesEntrega();
        actualizarResumenEnModalWsp();
    }
}

function actualizarResumenEnModalWsp() {
    const box = document.getElementById('wsp-resumen-total-live');
    if (!box || !window.UryonStore) return;
    const carrito = obtenerCarritoLS();
    const pagoSel = document.getElementById('wsp-pago') ? document.getElementById('wsp-pago').value : '';
    const r = UryonStore.calcularResumenCarrito(carrito, cuponActivoCodigo, pagoSel);
    const bsFmt = r.totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    let extra = '';
    if (r.descuentoDivisasUsd > 0) {
        extra = `<div class="wsp-ahorro-tag">✓ Incluye ${r.divisaInfo.motivo}: -$${r.descuentoDivisasUsd.toFixed(2)} USD</div>`;
    } else if (r.divisaInfo && r.divisaInfo.bloqueado_por) {
        extra = `<div class="wsp-aviso-tag">ℹ️ ${r.divisaInfo.bloqueado_por}</div>`;
    }

    box.innerHTML = `
        <div class="wsp-live-row">
            <span>Total estimado:</span>
            <strong>$${r.totalUsd.toFixed(2)} USD · Bs. ${bsFmt}</strong>
        </div>
        ${extra}
    `;
}

function actualizarOpcionesEntrega() {
    const selectEntrega = document.getElementById('wsp-entrega');
    if (!selectEntrega) return;

    const tipo = selectEntrega.value;
    const contZona = document.getElementById('contenedor-zona');
    const inputZona = document.getElementById('wsp-zona');
    const labelZona = contZona ? contZona.querySelector('label') : null;
    const avisoDelivery = document.getElementById('aviso-delivery');
    const avisoEnvio = document.getElementById('aviso-envio');
    const contEmpresaEnvio = document.getElementById('contenedor-empresa-envio');
    const opcionPuntoVenta = document.getElementById('opcion-punto-venta');
    const opcionEfectivo = document.getElementById('opcion-efectivo');
    const selectPago = document.getElementById('wsp-pago');

    if (tipo === 'Retirar en Tienda') {
        if (contZona) contZona.style.display = 'none';
        if (inputZona) inputZona.required = false;
        if (avisoDelivery) avisoDelivery.style.display = 'none';
        if (avisoEnvio) avisoEnvio.style.display = 'none';
        if (contEmpresaEnvio) contEmpresaEnvio.style.display = 'none';
        if (opcionEfectivo) { opcionEfectivo.hidden = false; opcionEfectivo.disabled = false; }
        if (opcionPuntoVenta) { opcionPuntoVenta.hidden = false; opcionPuntoVenta.disabled = false; }
    } else if (tipo === 'Envio Nacional') {
        if (contZona) contZona.style.display = 'block';
        if (inputZona) {
            inputZona.required = true;
            inputZona.placeholder = 'Ej. Ciudad, Estado, Agencia...';
        }
        if (labelZona) labelZona.textContent = 'Dirección de Destino / Agencia:';
        if (avisoDelivery) avisoDelivery.style.display = 'none';
        if (avisoEnvio) avisoEnvio.style.display = 'block';
        if (contEmpresaEnvio) contEmpresaEnvio.style.display = 'block';
        if (opcionEfectivo) { opcionEfectivo.hidden = true; opcionEfectivo.disabled = true; }
        if (opcionPuntoVenta) { opcionPuntoVenta.hidden = true; opcionPuntoVenta.disabled = true; }
        if (selectPago && (selectPago.value === 'Efectivo USD' || selectPago.value === 'Punto de Venta')) {
            selectPago.value = 'Pago Móvil';
        }
    } else {
        if (contZona) contZona.style.display = 'block';
        if (inputZona) {
            inputZona.required = true;
            inputZona.placeholder = 'Ej. Alta Vista, Unare, Centro...';
        }
        if (labelZona) labelZona.textContent = 'Zona / Sector:';
        if (avisoDelivery) avisoDelivery.style.display = 'block';
        if (avisoEnvio) avisoEnvio.style.display = 'none';
        if (contEmpresaEnvio) contEmpresaEnvio.style.display = 'none';
        if (opcionEfectivo) { opcionEfectivo.hidden = false; opcionEfectivo.disabled = false; }
        if (opcionPuntoVenta) { opcionPuntoVenta.hidden = true; opcionPuntoVenta.disabled = true; }
        if (selectPago && selectPago.value === 'Punto de Venta') {
            selectPago.value = 'Pago Móvil';
        }
    }

    actualizarResumenEnModalWsp();
}

// ==========================================================================
// EDICIÓN DE VARIANTES DESDE EL CARRITO
// ==========================================================================
function abrirModalEdicion(index) {
    const carrito = obtenerCarritoLS();
    const item = carrito[index];
    if (!item) return;

    window.indiceItemEnEdicion = index;
    if (typeof abrirModal !== 'function') return;

    abrirModal(item.codigo_modelo || item.id);

    setTimeout(() => {
        if (item.color && item.color !== 'N/A') {
            const circulo = document.querySelector(`#modal-select-color .color-circle[data-color="${item.color}"]`);
            if (circulo && typeof marcarColor === 'function') {
                marcarColor(circulo, item.codigo_modelo || item.id, item.color);
            }
        }
        const selectTalla = document.getElementById('modal-select-talla');
        if (selectTalla && item.talla && item.talla !== 'N/A') {
            selectTalla.value = item.talla;
            if (typeof actualizarStockPorTalla === 'function') actualizarStockPorTalla();
        }
        const inputCant = document.getElementById('modal-input-cantidad');
        if (inputCant && item.cantidad) {
            inputCant.value = item.cantidad;
        }
    }, 80);
}

function guardarEdicionCarrito(index) {
    const carrito = obtenerCarritoLS();
    const item = carrito[index];
    if (!item) return;

    const vari = window.varianteActivaEnModal;
    const inputCant = document.getElementById('modal-input-cantidad');
    const nuevaCantidad = Math.max(1, parseInt(inputCant ? inputCant.value : item.cantidad, 10) || 1);

    if (vari) {
        item.sku = vari.sku;
        item.color = vari.color;
        item.talla = vari.talla;
        item.precio = vari.precio_final_usd;
        item.precio_regular_usd = vari.precio_usd;
        item.idUnico = vari.sku;
        if (vari.imagen) item.imagen = vari.imagen;
        item.cantidad = Math.min(nuevaCantidad, Math.max(1, vari.stock));
    } else {
        item.cantidad = nuevaCantidad;
    }

    guardarCarritoLS(carrito);
    window.indiceItemEnEdicion = null;
    if (typeof cerrarModal === 'function') cerrarModal();
    actualizarContadorCarrito();
    renderizarCarritoVisual();
}

function actualizarContadorCarrito() {
    const carrito = obtenerCarritoLS();
    const totalItems = carrito.reduce((acc, it) => acc + (parseInt(it.cantidad, 10) || 1), 0);

    const badgeFlotante = document.getElementById('contador-carrito-flotante');
    if (badgeFlotante) {
        badgeFlotante.textContent = totalItems;
        badgeFlotante.style.display = totalItems === 0 ? 'none' : 'inline-flex';
    }
    const badgeMenu = document.getElementById('contador-carrito-menu');
    if (badgeMenu) {
        badgeMenu.textContent = totalItems;
        badgeMenu.style.display = totalItems === 0 ? 'none' : 'inline-flex';
    }
    const badgeHeader = document.getElementById('contador-carrito-header');
    if (badgeHeader) {
        badgeHeader.textContent = totalItems;
        badgeHeader.style.display = totalItems === 0 ? 'none' : 'flex';
    }
}

// ==========================================================================
// INICIALIZACIÓN UNIFICADA DEL CARRITO (SIN DUPLICADOS)
// ==========================================================================
document.addEventListener('DOMContentLoaded', async () => {
    actualizarContadorCarrito();

    const btnCerrarWsp = document.getElementById('cerrar-modal-wsp');
    const modalWsp = document.getElementById('modal-whatsapp');
    const formWspDatos = document.getElementById('form-whatsapp-datos');
    const selectPago = document.getElementById('wsp-pago');

    if (btnCerrarWsp && modalWsp) {
        btnCerrarWsp.addEventListener('click', () => {
            modalWsp.style.display = 'none';
        });
    }
    if (modalWsp) {
        modalWsp.addEventListener('click', (e) => {
            if (e.target === modalWsp) modalWsp.style.display = 'none';
        });
    }
    if (selectPago) {
        selectPago.addEventListener('change', actualizarResumenEnModalWsp);
    }

    if (formWspDatos) {
        formWspDatos.addEventListener('submit', (e) => {
            e.preventDefault();

            const carrito = obtenerCarritoLS();
            if (carrito.length === 0) return;

            const nombre = document.getElementById('wsp-nombre').value.trim();
            const sucursalSel = document.getElementById('wsp-sucursal').value;
            const entrega = document.getElementById('wsp-entrega').value;
            const zona = document.getElementById('wsp-zona').value.trim();
            const empresaEnvio = document.getElementById('wsp-empresa-envio') ? document.getElementById('wsp-empresa-envio').value : '';
            const pago = document.getElementById('wsp-pago').value;

            const resumen = UryonStore.calcularResumenCarrito(carrito, cuponActivoCodigo, pago);
            const totalBsFmt = resumen.totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

            const numeroDestino = UryonStore.limpiarTelefonoWA(
                numeroWhatsAppGlobal || UryonStore.config.telefono || '584121311937'
            );

            const datosPedidoFactura = {
                negocio: UryonStore.config.negocio,
                fecha: new Date().toLocaleString('es-VE'),
                sucursal: sucursalSel,
                cliente: nombre,
                entrega,
                zona: zona || 'N/A',
                empresaEnvio: empresaEnvio || 'N/A',
                pago,
                tasaBCV: resumen.tasaBcv,
                subtotalBrutoUsd: resumen.subtotalBrutoUsd,
                descuentoPromosUsd: resumen.descuentoPromosUsd,
                cuponCodigo: resumen.cuponAplicado ? resumen.cuponAplicado.codigo : '',
                descuentoCuponUsd: resumen.descuentoCuponUsd,
                descuentoDivisasUsd: resumen.descuentoDivisasUsd,
                descuentoDivisasMotivo: resumen.divisaInfo && resumen.divisaInfo.aplicado ? resumen.divisaInfo.motivo : '',
                totalUsd: resumen.totalUsd,
                productos: resumen.items.map(it => ({
                    id: it.id,
                    sku: it.sku,
                    nombre: it.nombre,
                    color: it.color,
                    talla: it.talla,
                    cantidad: it.cantidad,
                    precio: it.precio_unit_usd,
                    precioRegular: it.precio_regular_usd,
                    promoPct: it.promo_pct,
                    subtotalFinal: it.subtotal_final_usd,
                    imagen: it.imagen
                }))
            };

            const datosCodificados = encodeURIComponent(JSON.stringify(datosPedidoFactura));
            const urlBase = window.location.origin + window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/'));
            const urlFacturaVisual = `${urlBase}/factura.html?data=${datosCodificados}`;

            let mensaje = `*¡Hola! Nuevo Pedido Web 🛒*\n`;
            mensaje += `🏪 *Tienda:* ${UryonStore.config.negocio}\n`;
            mensaje += `📍 *Sucursal:* ${sucursalSel}\n\n`;
            mensaje += `👤 *Cliente:* ${nombre}\n`;
            mensaje += `🚚 *Entrega:* ${entrega}\n`;

            if (entrega === 'Envio Nacional') {
                mensaje += `📦 *Agencia:* ${empresaEnvio}\n`;
                mensaje += `📍 *Destino:* ${zona}\n`;
            } else if (entrega === 'Delivery') {
                mensaje += `📍 *Zona:* ${zona}\n`;
            }

            mensaje += `💳 *Pago:* ${pago}\n\n*Detalle del pedido:*\n`;

            resumen.items.forEach((it, i) => {
                let det = [];
                if (it.sku) det.push(`SKU: ${it.sku}`);
                if (it.color && it.color !== 'Único' && it.color !== 'N/A') det.push(`Color: ${it.color}`);
                if (it.talla && it.talla !== 'Única' && it.talla !== 'N/A') det.push(`Talla: ${it.talla}`);
                const detStr = det.length ? ` (${det.join(' · ')})` : '';
                mensaje += `${i + 1}. *${it.nombre}* x${it.cantidad} - $${it.subtotal_final_usd.toFixed(2)}${detStr}\n`;
            });

            if (resumen.descuentoPromosUsd > 0) {
                mensaje += `\n🏷️ *Promociones:* -$${resumen.descuentoPromosUsd.toFixed(2)} USD`;
            }
            if (resumen.descuentoCuponUsd > 0 && resumen.cuponAplicado) {
                mensaje += `\n🎟️ *Cupón ${resumen.cuponAplicado.codigo}:* -$${resumen.descuentoCuponUsd.toFixed(2)} USD`;
            }
            if (resumen.descuentoDivisasUsd > 0) {
                mensaje += `\n💎 *${resumen.divisaInfo.motivo}:* -$${resumen.descuentoDivisasUsd.toFixed(2)} USD`;
            }

            mensaje += `\n\n💰 *TOTAL A PAGAR:*\n`;
            mensaje += `• *$${resumen.totalUsd.toFixed(2)} USD*\n`;
            mensaje += `• *Bs. ${totalBsFmt}* (Tasa BCV: ${resumen.tasaBcv.toFixed(2)})\n`;
            mensaje += `\n🔗 *Ver orden visual y fotos:* ${urlFacturaVisual}\n`;
            mensaje += `\n¿Me confirman disponibilidad y datos para completar el pago?`;

            const urlWhatsApp = `https://wa.me/${numeroDestino}?text=${encodeURIComponent(mensaje)}`;
            window.location.href = urlWhatsApp;
            if (modalWsp) modalWsp.style.display = 'none';
        });
    }

    if (window.UryonStore) {
        await UryonStore.init();
        renderizarCarritoVisual();
    }
});
