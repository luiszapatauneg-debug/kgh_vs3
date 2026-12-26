/**
 * Motor de Renderizado Dinámico — KGH Collection / Uryon Web v4.0
 * - Menú lateral y categorías 100% dinámicos (multi-rubro).
 * - Agrupación inteligente de variantes por modelo + cambio real de foto, precio y stock.
 * - Conversor USD / Bs sincronizado con tasa BCV de Uryon (con respaldo automático).
 */

let tasaCambioBCV = parseFloat(localStorage.getItem('tasaBCV')) || 45.50;
let monedaActual = localStorage.getItem('monedaSeleccionada') || 'USD';

function escapeHtml(txt) {
    return String(txt || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatearPrecio(precioUsd) {
    const val = Number(precioUsd) || 0;
    const tasa = (window.UryonStore && UryonStore.cargado && UryonStore.config.tasa_bcv)
        ? UryonStore.config.tasa_bcv
        : (typeof tasaCambioBCV !== 'undefined' ? tasaCambioBCV : 45.50);
    const moneda = typeof monedaActual !== 'undefined' ? monedaActual : 'USD';

    if (moneda === 'VES') {
        const bs = val * tasa;
        return `Bs. ${bs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return `$${val.toFixed(2)}`;
}

function formatearBs(precioUsd) {
    const val = Number(precioUsd) || 0;
    const tasa = (window.UryonStore && UryonStore.cargado && UryonStore.config.tasa_bcv)
        ? UryonStore.config.tasa_bcv
        : (typeof tasaCambioBCV !== 'undefined' ? tasaCambioBCV : 45.50);
    const bs = val * tasa;
    return `Bs. ${bs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

async function obtenerTasaBCVAutomatica() {
    const infoTasa = document.getElementById('tasa-auto-info');

    // Prioridad 1: Tasa oficial exportada desde Uryon Accounting
    if (window.UryonStore && UryonStore.fuente === 'uryon_json' && UryonStore.config.tasa_bcv > 0) {
        tasaCambioBCV = UryonStore.config.tasa_bcv;
        localStorage.setItem('tasaBCV', String(tasaCambioBCV));
        if (infoTasa) {
            infoTasa.textContent = `Tasa BCV (Uryon): Bs. ${tasaCambioBCV.toFixed(2)}`;
        }
        actualizarPreciosEnPantalla();
        return;
    }

    // Prioridad 2 (respaldo si aún no existe JSON de Uryon): API pública BCV
    try {
        const respuesta = await fetch('https://ve.dolarapi.com/v1/dolares/oficial');
        const datos = await respuesta.json();
        if (datos && datos.promedio) {
            tasaCambioBCV = parseFloat(datos.promedio);
            localStorage.setItem('tasaBCV', String(tasaCambioBCV));
            if (window.UryonStore) UryonStore.config.tasa_bcv = tasaCambioBCV;
            if (infoTasa) {
                infoTasa.textContent = `Tasa BCV oficial: Bs. ${tasaCambioBCV.toFixed(2)}`;
            }
            actualizarPreciosEnPantalla();
        }
    } catch (error) {
        if (infoTasa) {
            infoTasa.textContent = `Tasa referencial: Bs. ${tasaCambioBCV.toFixed(2)}`;
        }
    }
}

function cambiarMoneda(nuevaMoneda) {
    monedaActual = nuevaMoneda;
    localStorage.setItem('monedaSeleccionada', nuevaMoneda);

    const selectMoneda = document.getElementById('moneda-select');
    if (selectMoneda) selectMoneda.value = nuevaMoneda;

    actualizarPreciosEnPantalla();

    if (typeof renderizarCarritoVisual === 'function') {
        renderizarCarritoVisual();
    }
    if (window.idProductoEnModal) {
        const modal = document.getElementById('modal-producto');
        if (modal && modal.style.display === 'flex') {
            actualizarPrecioYStockEnModal();
        }
    }
}

function actualizarPreciosEnPantalla() {
    const preciosNormales = document.querySelectorAll('.monto-precio-usd[data-precio-usd]');
    preciosNormales.forEach(el => {
        const usd = parseFloat(el.getAttribute('data-precio-usd'));
        if (!isNaN(usd)) {
            el.textContent = formatearPrecio(usd);
        }
    });

    const preciosTachados = document.querySelectorAll('.precio-tachado[data-precio-usd]');
    preciosTachados.forEach(el => {
        const usd = parseFloat(el.getAttribute('data-precio-usd'));
        if (!isNaN(usd)) {
            el.textContent = formatearPrecio(usd);
        }
    });

    const refsBs = document.querySelectorAll('.precio-ref-secundaria[data-precio-usd]');
    refsBs.forEach(el => {
        const usd = parseFloat(el.getAttribute('data-precio-usd'));
        if (!isNaN(usd)) {
            el.textContent = monedaActual === 'VES'
                ? `Ref. $${usd.toFixed(2)} USD`
                : `Ref. ${formatearBs(usd)}`;
        }
    });
}

// ==========================================================================
// MENÚ LATERAL DINÁMICO + ACORDEÓN MULTINIVEL
// ==========================================================================
function construirMenuDinamico() {
    const listaMenu = document.getElementById('menu-dinamico-lista');
    if (!listaMenu || !window.UryonStore || !UryonStore.cargado) return;

    const tax = UryonStore.taxonomia || [];
    const hayOfertas = UryonStore.tieneOfertasActivas();
    const esCarrito = window.location.pathname.toLowerCase().includes('carrito.html');

    let html = `
        <li><a href="index.html">Inicio</a></li>
        <li><a href="index.html?cat=todos">Catálogo Completo (${UryonStore.productos.length})</a></li>
    `;

    if (hayOfertas) {
        html += `<li><a href="index.html?cat=ofertas" class="menu-link-ofertas">🔥 Ofertas y Promociones</a></li>`;
    }

    tax.forEach(sec => {
        const nombreSec = UryonStore.capitalizarTexto(sec.nombre);
        if (sec.nombre === 'GENERAL' && tax.length === 1) {
            sec.categorias.forEach(cat => {
                html += `<li><a href="index.html?cat=${encodeURIComponent(cat.paramCat)}">${escapeHtml(cat.nombre)} <span class="menu-count">(${cat.total})</span></a></li>`;
            });
        } else {
            const subItems = sec.categorias.map(cat => `
                <li>
                    <a href="index.html?cat=${encodeURIComponent(cat.paramCat)}">
                        ${escapeHtml(cat.nombre)} <span class="menu-count">(${cat.total})</span>
                    </a>
                </li>
            `).join('');

            html += `
                <li>
                    <span class="opener">${escapeHtml(nombreSec)}</span>
                    <ul>
                        <li><a href="index.html?cat=${encodeURIComponent(sec.slug)}">Ver todo ${escapeHtml(nombreSec)}</a></li>
                        ${subItems}
                    </ul>
                </li>
            `;
        }
    });

    html += `<li><a href="carrito.html"${esCarrito ? ' class="menu-activo"' : ''}>🛒 Ver Carrito <span id="contador-carrito-menu" class="menu-badge-cart" style="display:none;">0</span></a></li>`;
    listaMenu.innerHTML = html;

    inicializarMenuMultinivel();
    if (typeof actualizarContadorCarrito === 'function') {
        actualizarContadorCarrito();
    }
}

function inicializarMenuMultinivel() {
    if (typeof $ !== 'undefined') {
        $('#menu .opener').off('click');
    }
    const menuEl = document.getElementById('menu');
    if (!menuEl || menuEl.dataset.multinivelListo === 'true') return;
    menuEl.dataset.multinivelListo = 'true';

    menuEl.addEventListener('click', function (e) {
        const opener = e.target.closest('.opener');
        if (!opener) return;

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        const subMenu = opener.nextElementSibling;
        const estaActivo = opener.classList.contains('active');

        if (estaActivo) {
            opener.classList.remove('active');
            if (opener.parentElement) opener.parentElement.classList.remove('active');
            if (subMenu && subMenu.tagName === 'UL') subMenu.style.display = 'none';
        } else {
            opener.classList.add('active');
            if (opener.parentElement) opener.parentElement.classList.add('active');
            if (subMenu && subMenu.tagName === 'UL') subMenu.style.display = 'block';
        }
    }, true);
}

// ==========================================================================
// RENDERIZAR TARJETAS DE PRODUCTOS (4 COLUMNAS EN PC, 2 EN MÓVIL)
// ==========================================================================
window.renderizarProductosEnContenedor = function (idContenedor, lista) {
    const contenedor = document.getElementById(idContenedor);
    if (!contenedor) return;

    contenedor.innerHTML = '';

    if (!lista || lista.length === 0) {
        contenedor.innerHTML = `
            <div class="catalogo-vacio">
                <p>No encontramos productos con esos criterios por el momento.</p>
                <a href="index.html?cat=todos" class="button primary">Ver todo el catálogo</a>
            </div>
        `;
        return;
    }

    const fragment = document.createDocumentFragment();

    lista.forEach(prod => {
        const precioNum = Number(prod.precio_final_usd ?? prod.precio ?? 0);
        const tachadoNum = prod.precioTachado ? Number(prod.precioTachado) : 0;
        const tienePromo = tachadoNum > precioNum && precioNum > 0;
        const descuentoPct = prod.promo_pct > 0
            ? Math.round(prod.promo_pct)
            : (tienePromo ? Math.round(100 - (precioNum * 100) / tachadoNum) : 0);
        const agotado = Number(prod.stock_total ?? prod.stock ?? 1) <= 0;

        let badgesHtml = '';
        if (descuentoPct > 0) {
            badgesHtml += `<span class="badge-descuento">-${descuentoPct}%</span>`;
        }
        if (agotado) {
            badgesHtml += `<span class="badge-agotado">Agotado</span>`;
        }

        let coloresPreviewHtml = '';
        if (Array.isArray(prod.colores) && prod.colores.length > 1) {
            const dots = prod.colores.slice(0, 5).map(c =>
                `<span class="card-color-dot" style="background:${escapeHtml(c.hex || '#8a8168')};" title="${escapeHtml(c.nombre)}"></span>`
            ).join('');
            const extra = prod.colores.length > 5 ? `<span class="card-color-more">+${prod.colores.length - 5}</span>` : '';
            coloresPreviewHtml = `<div class="card-colores-preview">${dots}${extra}</div>`;
        }

        let htmlPrecio = '';
        if (precioNum <= 0) {
            htmlPrecio = `<span class="precio-consultar">Consultar precio</span>`;
        } else if (tienePromo) {
            htmlPrecio = `
                <div class="precio-fila">
                    <span class="precio-tachado" data-precio-usd="${tachadoNum}">${formatearPrecio(tachadoNum)}</span>
                    <span class="precio-oferta monto-precio-usd" data-precio-usd="${precioNum}">${formatearPrecio(precioNum)}</span>
                </div>
                <span class="precio-ref-secundaria" data-precio-usd="${precioNum}">${monedaActual === 'VES' ? `Ref. $${precioNum.toFixed(2)} USD` : `Ref. ${formatearBs(precioNum)}`}</span>
            `;
        } else {
            htmlPrecio = `
                <div class="precio-fila">
                    <span class="precio-normal monto-precio-usd" data-precio-usd="${precioNum}">${formatearPrecio(precioNum)}</span>
                </div>
                <span class="precio-ref-secundaria" data-precio-usd="${precioNum}">${monedaActual === 'VES' ? `Ref. $${precioNum.toFixed(2)} USD` : `Ref. ${formatearBs(precioNum)}`}</span>
            `;
        }

        const subtituloMarca = (prod.marca && !['sin marca', 'genérica', 'generica'].includes(prod.marca.toLowerCase()))
            ? prod.marca
            : (prod.categoria || '');

        const article = document.createElement('article');
        article.className = 'producto-card' + (agotado ? ' producto-agotado' : '');
        article.innerHTML = `
            <a href="javascript:void(0)" class="image" onclick="abrirModal('${escapeHtml(prod.id)}')">
                ${badgesHtml}
                <img src="${escapeHtml(prod.imagen)}" alt="${escapeHtml(prod.nombre)}" loading="lazy" />
            </a>
            <div class="producto-card-body">
                ${subtituloMarca ? `<span class="producto-eyebrow">${escapeHtml(subtituloMarca)}</span>` : ''}
                <h3><a href="javascript:void(0)" onclick="abrirModal('${escapeHtml(prod.id)}')">${escapeHtml(prod.nombre)}</a></h3>
                ${coloresPreviewHtml}
                <div class="precio-producto">${htmlPrecio}</div>
                <button type="button" class="btn-ver-producto" onclick="abrirModal('${escapeHtml(prod.id)}')">
                    ${agotado ? 'Ver detalles' : 'Seleccionar'}
                </button>
            </div>
        `;
        fragment.appendChild(article);
    });

    contenedor.appendChild(fragment);
    actualizarPreciosEnPantalla();
};

// ==========================================================================
// CONTROL DE VISTAS: INICIO VS CATEGORÍA VS BÚSQUEDA
// ==========================================================================
function setVisibilidadBloquesHome(mostrar) {
    const val = mostrar ? '' : 'none';
    const selectores = [
        '#billboard-principal',
        '#billboard-segundo',
        '#seccion-categorias-destacadas',
        '#seccion-looks',
        '.ideas-looks-grid-pc',
        '.seccion-ideas-looks',
        '.seccion-comfort',
        '#contenedor-btn-ver-todo'
    ];
    selectores.forEach(sel => {
        document.querySelectorAll(sel).forEach(el => {
            if (mostrar) {
                el.style.removeProperty('display');
            } else {
                el.style.setProperty('display', 'none', 'important');
            }
        });
    });

    const carruselWrapper = document.querySelector('#billboard-principal')?.closest('.carrusel-wrapper-pc');
    if (carruselWrapper) {
        if (mostrar) carruselWrapper.style.removeProperty('display');
        else carruselWrapper.style.setProperty('display', 'none', 'important');
    }

    if (mostrar) {
        document.body.classList.add('pagina-inicio');
    } else {
        document.body.classList.remove('pagina-inicio');
    }
}

function renderizarCategoriasDestacadasDinamicas() {
    const contCats = document.getElementById('categorias-destacadas-grid');
    if (!contCats || !window.UryonStore || UryonStore.fuente !== 'uryon_json') return;

    // Cuando Uryon alimenta la web, construimos las tarjetas de categorías directamente desde Uryon
    const todasCats = [];
    UryonStore.taxonomia.forEach(sec => {
        sec.categorias.forEach(cat => todasCats.push({ ...cat, seccion: sec.nombre }));
    });
    if (todasCats.length === 0) return;

    const topCats = todasCats.sort((a, b) => b.total - a.total).slice(0, 5);
    contCats.innerHTML = topCats.map(cat => `
        <div class="categoria-card">
            <div class="categoria-card-img-wrapper">
                <img src="${escapeHtml(cat.imagen)}" alt="${escapeHtml(cat.nombre)}" loading="lazy" />
                <div class="categoria-card-overlay">
                    <h3 class="categoria-card-title">${escapeHtml(cat.nombre)}</h3>
                </div>
            </div>
            <div class="categoria-card-footer">
                <a href="index.html?cat=${encodeURIComponent(cat.paramCat)}" class="button primary" style="width: 100%; border-radius: 4px;">Explorar (${cat.total})</a>
            </div>
        </div>
    `).join('');

    // Si los IDs de "Ideas de Looks" no existen en el inventario de Uryon, ocultar esa sección curada
    const hotspots = document.querySelectorAll('.ideas-looks-grid-pc .hotspot-btn[data-product-id]');
    const algunHotspotValido = Array.from(hotspots).some(btn =>
        Boolean(UryonStore.buscarProductoPorId(btn.getAttribute('data-product-id')))
    );
    const gridLooks = document.querySelector('.ideas-looks-grid-pc');
    if (gridLooks && !algunHotspotValido) {
        gridLooks.style.setProperty('display', 'none', 'important');
    }
}

function sincronizarDatosNegocioUI() {
    if (!window.UryonStore || !UryonStore.cargado) return;
    if (UryonStore.fuente === 'uryon_json') {
        const neg = UryonStore.config.negocio;
        if (neg) {
            document.querySelectorAll('[data-uryon-negocio]').forEach(el => {
                el.textContent = neg;
            });
        }
        const tel = UryonStore.config.telefono;
        if (tel) {
            document.querySelectorAll('a[data-uryon-wa]').forEach(a => {
                a.href = `https://wa.me/${tel}`;
            });
        }
    }
}

function pintarVistaInicio() {
    const tituloSeccion = document.getElementById('titulo-seccion-principal');
    const panelFiltros = document.getElementById('panel-filtros-categoria');
    const btnVerTodo = document.getElementById('btn-ver-todo-home');

    setVisibilidadBloquesHome(true);
    if (panelFiltros) panelFiltros.style.display = 'none';

    renderizarCategoriasDestacadasDinamicas();

    // Elegir productos destacados para el carrusel del Home
    let destacados = UryonStore.productos.filter(p => p.stock_total > 0 && p.promo_pct > 0);
    if (destacados.length < 8) {
        const extras = UryonStore.productos.filter(p => p.stock_total > 0 && !destacados.includes(p));
        destacados = destacados.concat(extras);
    }
    destacados = destacados.slice(0, 10);

    if (tituloSeccion) {
        tituloSeccion.textContent = UryonStore.tieneOfertasActivas()
            ? 'Destacados y Ofertas'
            : 'Destacados de Temporada';
    }
    if (btnVerTodo) {
        btnVerTodo.href = 'index.html?cat=todos';
        btnVerTodo.textContent = 'Ver todo el catálogo';
    }

    window.renderizarProductosEnContenedor('contenedor-dama-camisas', destacados);
}

function pintarVistaCategoria(catParam) {
    const tituloSeccion = document.getElementById('titulo-seccion-principal');
    const panelFiltros = document.getElementById('panel-filtros-categoria');

    setVisibilidadBloquesHome(false);
    if (panelFiltros) panelFiltros.style.display = 'block';

    const lista = UryonStore.filtrarPorParametroCat(catParam);
    if (tituloSeccion) {
        tituloSeccion.textContent = UryonStore.obtenerTituloCategoria(catParam);
    }

    if (typeof window.inicializarFiltrosParaLista === 'function') {
        window.inicializarFiltrosParaLista(lista, catParam);
    } else {
        window.renderizarProductosEnContenedor('contenedor-dama-camisas', lista);
    }
}

// Puente usado por buscador.js y filtros.js
window.mostrarProductos = function (lista, tituloOpcional) {
    const tituloSeccion = document.getElementById('titulo-seccion-principal');
    setVisibilidadBloquesHome(false);
    if (tituloSeccion && tituloOpcional) {
        tituloSeccion.textContent = tituloOpcional;
    }
    window.renderizarProductosEnContenedor('contenedor-dama-camisas', lista);
};

window.restaurarVistaActual = function () {
    const params = new URLSearchParams(window.location.search);
    const catParam = params.get('cat');
    if (catParam) {
        pintarVistaCategoria(catParam);
    } else {
        pintarVistaInicio();
    }
};

// ==========================================================================
// MODAL DE PRODUCTO CON VARIANTES REALES DE URYON
// ==========================================================================
window.idProductoEnModal = null;
window.colorSeleccionado = null;
window.varianteActivaEnModal = null;

function obtenerVarianteActivaModal() {
    if (!window.idProductoEnModal || !window.UryonStore) return null;
    const prod = UryonStore.buscarProductoPorId(window.idProductoEnModal);
    if (!prod) return null;
    const selectTalla = document.getElementById('modal-select-talla');
    const tallaSel = selectTalla ? selectTalla.value : null;
    return UryonStore.buscarVariante(prod, window.colorSeleccionado, tallaSel);
}

function actualizarPrecioYStockEnModal() {
    const prod = UryonStore.buscarProductoPorId(window.idProductoEnModal);
    const vari = obtenerVarianteActivaModal();
    if (!prod || !vari) return;
    window.varianteActivaEnModal = vari;

    // Precio del SKU/variante activa
    const precioEl = document.getElementById('modal-precio');
    if (precioEl) {
        const precioFinal = vari.precio_final_usd;
        const precioReg = vari.precio_usd;
        const tienePromo = vari.promo_pct > 0 && precioReg > precioFinal;

        if (precioFinal <= 0) {
            precioEl.innerHTML = `<span class="precio-consultar">Consultar precio por WhatsApp</span>`;
        } else if (tienePromo) {
            precioEl.innerHTML = `
                <div class="modal-precio-bloque">
                    <span class="precio-tachado">${formatearPrecio(precioReg)}</span>
                    <span class="precio-oferta">${formatearPrecio(precioFinal)}</span>
                    <span class="modal-promo-pill">-${Math.round(vari.promo_pct)}% ${vari.promo_nombre ? '· ' + escapeHtml(vari.promo_nombre) : ''}</span>
                </div>
                <div class="modal-precio-ref">${monedaActual === 'VES' ? `Ref. $${precioFinal.toFixed(2)} USD` : `Ref. ${formatearBs(precioFinal)}`}</div>
            `;
        } else {
            precioEl.innerHTML = `
                <div class="modal-precio-bloque">
                    <span class="precio-normal">${formatearPrecio(precioFinal)}</span>
                </div>
                <div class="modal-precio-ref">${monedaActual === 'VES' ? `Ref. $${precioFinal.toFixed(2)} USD` : `Ref. ${formatearBs(precioFinal)}`}</div>
            `;
        }
    }

    // SKU activo
    const skuBadge = document.getElementById('modal-sku-activo');
    if (skuBadge) {
        skuBadge.textContent = `SKU: ${vari.sku}`;
    }

    // Stock y cantidad
    const stockMax = Math.max(0, parseInt(vari.stock, 10) || 0);
    const badgeStock = document.getElementById('modal-stock-disponible');
    if (badgeStock) {
        badgeStock.textContent = stockMax > 0 ? `Disponible: ${stockMax} ud(s)` : 'Agotado';
        badgeStock.classList.toggle('sin-stock', stockMax <= 0);
    }

    const inputCant = document.getElementById('modal-input-cantidad');
    if (inputCant) {
        inputCant.max = Math.max(1, stockMax);
        const actual = parseInt(inputCant.value, 10) || 1;
        inputCant.value = stockMax > 0 ? Math.min(actual, stockMax) : 0;
    }

    const btnComprar = document.getElementById('modal-btn-comprar');
    if (btnComprar) {
        if (stockMax <= 0) {
            btnComprar.disabled = true;
            btnComprar.textContent = 'Agotado';
        } else {
            btnComprar.disabled = false;
            btnComprar.textContent = (window.indiceItemEnEdicion !== null && window.indiceItemEnEdicion !== undefined)
                ? 'Guardar Cambios 💾'
                : 'Agregar al Carrito 🛒';
        }
    }

    // Foto de la variante si tiene una específica
    if (vari.imagen) {
        const imgEl = document.getElementById('modal-img');
        if (imgEl && imgEl.getAttribute('src') !== vari.imagen) {
            imgEl.src = vari.imagen;
            sincronizarMiniaturaActiva(vari.imagen);
        }
    }
}

function sincronizarMiniaturaActiva(srcActiva) {
    const cont = document.getElementById('modal-miniaturas');
    if (!cont) return;
    cont.querySelectorAll('img').forEach(img => {
        img.classList.toggle('seleccionada', img.getAttribute('src') === srcActiva);
    });
}

function generarOpcionesTallasVariantes(variantesDelColor) {
    return variantesDelColor.map(v => {
        const sinStock = v.stock <= 0;
        const etiqueta = sinStock ? `${v.talla} (Agotado)` : `${v.talla} (${v.stock} disp.)`;
        return `<option value="${escapeHtml(v.talla)}" data-sku="${escapeHtml(v.sku)}" data-stock="${v.stock}"${sinStock ? ' disabled' : ''}>${escapeHtml(etiqueta)}</option>`;
    }).join('');
}

function abrirModal(id) {
    if (!window.UryonStore || !UryonStore.cargado) return;
    const producto = UryonStore.buscarProductoPorId(id);
    if (!producto) return;

    window.idProductoEnModal = producto.id;
    const varianteInicial = producto.variantes.find(v => v.stock > 0) || producto.variantes[0];
    window.colorSeleccionado = varianteInicial ? varianteInicial.color : 'Único';
    window.varianteActivaEnModal = varianteInicial;

    const imgPrincipalEl = document.getElementById('modal-img');
    const fotoInicial = (varianteInicial && varianteInicial.imagen) || producto.imagen;
    imgPrincipalEl.src = fotoInicial;

    document.getElementById('modal-titulo').textContent = producto.nombre;
    const descEl = document.getElementById('modal-descripcion');
    if (descEl) {
        descEl.textContent = (producto.descripcion && producto.descripcion !== producto.nombre) ? producto.descripcion : '';
        descEl.style.display = descEl.textContent ? 'block' : 'none';
    }

    const listaDetallesEl = document.getElementById('modal-detalles');
    if (listaDetallesEl) {
        const detallesHtml = (producto.detalles || []).map(d => `<li>${escapeHtml(d)}</li>`).join('');
        listaDetallesEl.innerHTML = detallesHtml;
        listaDetallesEl.style.display = detallesHtml ? 'block' : 'none';
    }

    const existingSelectors = document.getElementById('selector-opciones-dinamico');
    if (existingSelectors) existingSelectors.remove();

    const variantesDelColor = UryonStore.obtenerTallasPorColor(producto, window.colorSeleccionado);
    const mostrarColores = producto.colores && producto.colores.length > 0 &&
        !(producto.colores.length === 1 && ['único', 'unico'].includes(producto.colores[0].nombre.toLowerCase()));
    const mostrarTallas = variantesDelColor.length > 0 &&
        !(variantesDelColor.length === 1 && ['única', 'unica', 'sin talla', 'n/a'].includes(variantesDelColor[0].talla.toLowerCase()));

    let opcionesHTML = `<div id="selector-opciones-dinamico" class="modal-opciones-box">`;
    opcionesHTML += `<div class="modal-sku-row"><span id="modal-sku-activo" class="modal-sku-badge">SKU: ${escapeHtml(varianteInicial ? varianteInicial.sku : producto.codigo_modelo)}</span></div>`;

    if (mostrarColores) {
        opcionesHTML += `
            <div class="modal-campo-grupo">
                <label><strong>Color:</strong> <span id="modal-color-nombre-activo" class="modal-color-tag">${escapeHtml(window.colorSeleccionado)}</span></label>
                <div id="modal-select-color" class="modal-colores-container">
                    ${producto.colores.map(c => {
                        const activo = c.nombre.toLowerCase() === window.colorSeleccionado.toLowerCase() ? ' activo' : '';
                        const esClaro = ['#ffffff', '#f8f8f8', '#f0f0f0', '#fff'].includes(String(c.hex || '').toLowerCase());
                        return `
                            <div class="color-circle${activo}${esClaro ? ' color-claro' : ''}"
                                 data-color="${escapeHtml(c.nombre)}"
                                 style="background-color:${escapeHtml(c.hex)};"
                                 onclick="marcarColor(this, '${escapeHtml(producto.id)}', '${escapeHtml(c.nombre)}')"
                                 title="${escapeHtml(c.nombre)}">
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    if (mostrarTallas) {
        opcionesHTML += `
            <div class="modal-campo-grupo">
                <label for="modal-select-talla"><strong>Talla / Versión:</strong></label>
                <select id="modal-select-talla" onchange="actualizarStockPorTalla()">
                    ${generarOpcionesTallasVariantes(variantesDelColor)}
                </select>
            </div>
        `;
    }

    const stockInicial = varianteInicial ? varianteInicial.stock : 0;
    opcionesHTML += `
        <div class="modal-campo-grupo">
            <div class="modal-cantidad-header">
                <label style="margin:0;"><strong>Cantidad:</strong></label>
                <span id="modal-stock-disponible" class="modal-stock-badge">${stockInicial > 0 ? `Disponible: ${stockInicial} ud(s)` : 'Agotado'}</span>
            </div>
            <div class="selector-cantidad-wrapper">
                <button type="button" class="btn-cantidad-modal" onclick="cambiarCantidadModal('-')">−</button>
                <input type="number" id="modal-input-cantidad" value="${stockInicial > 0 ? 1 : 0}" min="1" max="${Math.max(1, stockInicial)}" readonly>
                <button type="button" class="btn-cantidad-modal" onclick="cambiarCantidadModal('+')">+</button>
            </div>
        </div>
    </div>`;

    document.getElementById('modal-precio').insertAdjacentHTML('afterend', opcionesHTML);

    // Preseleccionar la primera talla con stock si existe
    const selectTallaEl = document.getElementById('modal-select-talla');
    if (selectTallaEl && varianteInicial) {
        selectTallaEl.value = varianteInicial.talla;
    }

    // Miniaturas de galería completa del modelo
    const contenedorMiniaturas = document.getElementById('modal-miniaturas');
    if (contenedorMiniaturas) {
        contenedorMiniaturas.innerHTML = '';
        const fotosUnicas = [...(producto.fotos || [])];
        producto.variantes.forEach(v => {
            (v.fotos || []).forEach(f => {
                if (f && !fotosUnicas.includes(f)) fotosUnicas.push(f);
            });
        });

        if (fotosUnicas.length > 1) {
            contenedorMiniaturas.style.display = 'flex';
            fotosUnicas.forEach(foto => {
                const imgMini = document.createElement('img');
                imgMini.src = foto;
                imgMini.className = 'modal-miniatura-img' + (foto === fotoInicial ? ' seleccionada' : '');
                imgMini.setAttribute('draggable', 'false');
                imgMini.onclick = () => {
                    imgPrincipalEl.src = foto;
                    sincronizarMiniaturaActiva(foto);
                };
                contenedorMiniaturas.appendChild(imgMini);
            });
        } else {
            contenedorMiniaturas.style.display = 'none';
        }
    }

    // Configurar botón de acción principal
    const btnComprar = document.getElementById('modal-btn-comprar');
    const nuevoBtn = btnComprar.cloneNode(true);
    btnComprar.parentNode.replaceChild(nuevoBtn, btnComprar);

    if (window.indiceItemEnEdicion !== null && window.indiceItemEnEdicion !== undefined) {
        const idxEdit = window.indiceItemEnEdicion;
        nuevoBtn.onclick = (e) => {
            e.preventDefault();
            if (typeof guardarEdicionCarrito === 'function') {
                guardarEdicionCarrito(idxEdit);
            }
        };
    } else {
        nuevoBtn.onclick = () => {
            const vari = obtenerVarianteActivaModal();
            if (!vari || vari.stock <= 0) {
                alert('Esta variante está agotada en este momento.');
                return;
            }
            const cant = Math.max(1, parseInt(document.getElementById('modal-input-cantidad').value, 10) || 1);
            if (typeof agregarAlCarritoPorId === 'function') {
                agregarAlCarritoPorId(producto.id, vari.talla, vari.color, cant, vari.sku);
            }
            cerrarModal();
        };
    }

    actualizarPrecioYStockEnModal();

    const modalEl = document.getElementById('modal-producto');
    modalEl.style.display = 'flex';
    document.body.classList.add('modal-abierto');
}

window.marcarColor = function (elemento, productoId, nombreColor) {
    window.colorSeleccionado = nombreColor;
    document.querySelectorAll('#modal-select-color .color-circle').forEach(el => el.classList.remove('activo'));
    if (elemento) elemento.classList.add('activo');

    const etiqueta = document.getElementById('modal-color-nombre-activo');
    if (etiqueta) etiqueta.textContent = nombreColor;

    const producto = UryonStore.buscarProductoPorId(productoId);
    if (!producto) return;

    const variantesColor = UryonStore.obtenerTallasPorColor(producto, nombreColor);
    const selectTalla = document.getElementById('modal-select-talla');
    if (selectTalla) {
        selectTalla.innerHTML = generarOpcionesTallasVariantes(variantesColor);
        const primeraConStock = variantesColor.find(v => v.stock > 0) || variantesColor[0];
        if (primeraConStock) selectTalla.value = primeraConStock.talla;
    }

    const inputCant = document.getElementById('modal-input-cantidad');
    if (inputCant) inputCant.value = 1;

    actualizarPrecioYStockEnModal();
};

window.actualizarStockPorTalla = function () {
    actualizarPrecioYStockEnModal();
};

window.cambiarCantidadModal = function (operador) {
    const input = document.getElementById('modal-input-cantidad');
    if (!input) return;
    const vari = obtenerVarianteActivaModal();
    const maxStock = vari ? Math.max(0, vari.stock) : (parseInt(input.max, 10) || 1);
    if (maxStock <= 0) return;

    const actual = parseInt(input.value, 10) || 1;
    if (operador === '+' && actual < maxStock) {
        input.value = actual + 1;
    } else if (operador === '-' && actual > 1) {
        input.value = actual - 1;
    } else if (operador === '+' && actual >= maxStock) {
        alert(`Solo quedan ${maxStock} unidad(es) disponibles de esta variante.`);
    }
};

function cerrarModal() {
    const modal = document.getElementById('modal-producto');
    if (modal) modal.style.display = 'none';
    document.body.classList.remove('modal-abierto');
    window.indiceItemEnEdicion = null;
}

// ==========================================================================
// SHOP THE LOOK (POPUPS EN HOME)
// ==========================================================================
window.toggleLookPopup = function (btn, event) {
    event.stopPropagation();
    const popupActual = btn.nextElementSibling;
    if (!popupActual) return;

    const productId = btn.getAttribute('data-product-id');
    const producto = window.UryonStore ? UryonStore.buscarProductoPorId(productId) : null;

    if (producto) {
        popupActual.innerHTML = `
            <a href="javascript:void(0)" onclick="abrirModal('${escapeHtml(producto.id)}')">
                <img src="${escapeHtml(producto.imagen)}" alt="${escapeHtml(producto.nombre)}" class="look-popup-img">
                <h4 class="look-popup-title">${escapeHtml(producto.nombre)}</h4>
                <p class="look-popup-precio">${formatearPrecio(producto.precio_final_usd)}</p>
            </a>
        `;
    } else {
        popupActual.innerHTML = `<p class="look-popup-error">Producto no disponible</p>`;
    }

    document.querySelectorAll('.look-popup').forEach(p => {
        if (p !== popupActual) p.classList.remove('active');
    });
    popupActual.classList.toggle('active');
};

document.addEventListener('click', () => {
    document.querySelectorAll('.look-popup').forEach(p => p.classList.remove('active'));
});

// ==========================================================================
// INICIALIZACIÓN GLOBAL AL CARGAR LA PÁGINA
// ==========================================================================
document.addEventListener('DOMContentLoaded', async () => {
    // Asegurar botón hamburguesa del sidebar dentro del header izquierdo
    const ubicarToggle = () => {
        const toggleBtn = document.querySelector('#sidebar > .toggle') || document.querySelector('body > .toggle') || document.querySelector('.toggle');
        const headerLeft = document.querySelector('.header-left');
        if (toggleBtn && headerLeft && !headerLeft.contains(toggleBtn)) {
            headerLeft.prepend(toggleBtn);
        }
    };
    ubicarToggle();
    setTimeout(ubicarToggle, 80);
    setTimeout(ubicarToggle, 300);

    // Eventos del modal de producto
    const modalProducto = document.getElementById('modal-producto');
    const btnCerrarModal = document.getElementById('cerrar-modal');
    if (btnCerrarModal) btnCerrarModal.addEventListener('click', cerrarModal);
    if (modalProducto) {
        modalProducto.addEventListener('click', (e) => {
            if (e.target === modalProducto) cerrarModal();
        });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            cerrarModal();
            const modalWsp = document.getElementById('modal-whatsapp');
            if (modalWsp && modalWsp.style.display === 'flex') {
                modalWsp.style.display = 'none';
            }
        }
    });

    // Sincronizar selector de moneda guardado
    const selectMoneda = document.getElementById('moneda-select');
    if (selectMoneda) selectMoneda.value = monedaActual;

    // Autoplay suave del billboard principal en el Home
    const billboard = document.getElementById('billboard-principal');
    if (billboard) {
        let timer = setInterval(() => {
            if (billboard.offsetParent === null) return;
            const ancho = billboard.clientWidth;
            if (billboard.scrollLeft + ancho >= billboard.scrollWidth - 15) {
                billboard.scrollTo({ left: 0, behavior: 'smooth' });
            } else {
                billboard.scrollBy({ left: ancho, behavior: 'smooth' });
            }
        }, 4800);
        billboard.addEventListener('mouseenter', () => clearInterval(timer));
        billboard.addEventListener('mouseleave', () => {
            clearInterval(timer);
            timer = setInterval(() => {
                if (billboard.offsetParent === null) return;
                const ancho = billboard.clientWidth;
                if (billboard.scrollLeft + ancho >= billboard.scrollWidth - 15) {
                    billboard.scrollTo({ left: 0, behavior: 'smooth' });
                } else {
                    billboard.scrollBy({ left: ancho, behavior: 'smooth' });
                }
            }, 4800);
        });
    }

    // Cargar UryonStore (JSON de Uryon o respaldo productos.js)
    if (window.UryonStore) {
        await UryonStore.init();
        sincronizarDatosNegocioUI();
        construirMenuDinamico();
        await obtenerTasaBCVAutomatica();

        // Si estamos en index.html (existe contenedor de catálogo), pintar la vista correspondiente
        if (document.getElementById('contenedor-dama-camisas')) {
            window.restaurarVistaActual();
        }
    }
});
