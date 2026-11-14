document.addEventListener('DOMContentLoaded', () => {
    const barraEnvios = document.getElementById('barra-envios'); 
    const seccionLooks = document.getElementById('seccion-looks');
    const seccionIdeasLooks = document.querySelectorAll('.seccion-ideas-looks');
    const bannerLogoPrincipal = document.getElementById('banner-logo-principal'); 
    const billboard = document.getElementById('billboard-principal');
    const segundoBillboard = document.getElementById('billboard-segundo'); 
    const seccionCategorias = document.getElementById('seccion-categorias-destacadas'); // 👈 Capturamos el nuevo carrusel
    const seccionCarruselHome = document.getElementById('seccion-carrusel-home'); // Capturamos la sección del carrusel home
    const tituloSeccion = document.getElementById('titulo-seccion-principal') || document.querySelector('section > header.major > h2');
    const seccionComfort = document.querySelectorAll('.seccion-comfort');
    
    // Leer qué categoría viene en la URL
    const params = new URLSearchParams(window.location.search);
    const categoriaFiltro = params.get('cat');

    // Capturar elementos de la Interfaz
    const contDama = document.getElementById('contenedor-dama-camisas');
    const btnVerTodoDama = document.getElementById('contenedor-btn-ver-todo');


    // --- SOLUCIÓN DEFINITIVA PARA ACORDEÓN MULTINIVEL EN EL MENÚ (DAMA Y SUBCATEGORÍAS) ---
    const inicializarMenuMultinivel = () => {
        if (typeof $ !== 'undefined') {
            $('#menu .opener').off('click');
        }
        const menuEl = document.getElementById('menu');
        if (!menuEl || menuEl.dataset.multinivelListo === 'true') return;
        menuEl.dataset.multinivelListo = 'true';

        // Capturamos en fase de captura para bloquear el cierre automático de main.js en subcategorías
        menuEl.addEventListener('click', function(e) {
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
                if (subMenu && subMenu.tagName === 'UL') {
                    subMenu.style.display = 'none';
                }
            } else {
                opener.classList.add('active');
                if (opener.parentElement) opener.parentElement.classList.add('active');
                if (subMenu && subMenu.tagName === 'UL') {
                    subMenu.style.display = 'block';
                }
            }
        }, true);
    };

    inicializarMenuMultinivel();
    setTimeout(inicializarMenuMultinivel, 150);
    setTimeout(inicializarMenuMultinivel, 500);


    // Diccionario de títulos para la tienda
    const nombresCategorias = {
        "camisas": "👕 Camisas y Ropa",
        "caballero": "👔 Catálogo para Caballero",
        "caballero-camisas": "👔 Camisas de Caballero",
        "caballero-zapatos": "👞 Zapatos de Caballero",
        "caballero-sueteres": "🧥 Suéteres de Caballero",
        "caballero-accesorios": "🕶️ Accesorios de Caballero",
        "caballero-ofertas": "🔥 Ofertas Exclusivas para Caballero",
        // DAMA GENERAL
        "dama": "👗 Catálogo para Dama",
        "dama-ofertas": "🔥 Ofertas Exclusivas para Dama",
        "todos": "📦 Catálogo Completo",

        // 1. Ropa Superior
        "dama-camisas": "👚 Camisas ",
        "dama-top": "👕 Tops y T-Shirts de Dama",
        "dama-chaquetas": "🧥 Chaquetas de Dama",
        "dama-chalecos": "🦺 Chalecos de Dama",

        // 2. Ropa Inferior y Piezas
        "dama-pantalones": "👖 Pantalones de Dama",
        "dama-vestidos": "👗 Vestidos de Dama",
        "dama-conjuntos": "✨ Conjuntos y Sets de Dama",
        "dama-faldas": "💃 Faldas de Dama",
        "dama-bragas": "🩱 Bragas y Jumpsuits de Dama",

        // 3. Calzado y Marroquinería
        "dama-calzado": "👠 Calzado de Dama",
        "dama-carteras": "👜 Carteras de Dama",
        "dama-monederos": "👛 Monederos y Billeteras de Dama",

        // 4. Accesorios y Belleza
        "dama-accesorios": "💎 Accesorios y Joyería de Dama",
        "dama-lentes": "🕶️ Lentes de Dama",
        "dama-relojes": "⌚ Relojes de Dama",
        "dama-perfumeria": "✨ Perfumería de Dama"
    };

    // Función global para pintar productos (Con cálculo de oferta, porcentaje y conversor automático)
window.renderizarProductosEnContenedor = function(idContenedor, lista) {
    const contenedor = document.getElementById(idContenedor);
    if (!contenedor) return;

    contenedor.innerHTML = "";
    
    if (!lista || lista.length === 0) {
        contenedor.innerHTML = "<p style='padding: 20px; text-align: center;'>No hay productos disponibles por el momento.</p>";
        return;
    }

    lista.forEach(prod => {
        let etiquetaDescuento = "";
        
        // Convertimos a número para asegurar el cálculo matemático exacto
        let precioNum = parseFloat(prod.precio);
        let tachadoNum = prod.precioTachado ? parseFloat(prod.precioTachado) : 0;

        // Si hay precio tachado mayor al precio normal, calculamos el porcentaje de oferta
        if (tachadoNum > precioNum) {
            let descuento = Math.round(100 - (precioNum * 100) / tachadoNum);
            etiquetaDescuento = `<span class="badge-descuento">-${descuento}%</span>`;
        }

        // Estructura HTML con las clases exactas para tachar y convertir moneda
        let htmlPrecio = tachadoNum > precioNum
            ? `Precio normal: <span class="precio-tachado" data-precio-usd="${tachadoNum}">$${tachadoNum.toFixed(2)}</span> <span class="precio-oferta">¡Oferta: <span class="monto-precio-usd" data-precio-usd="${precioNum}">$${precioNum.toFixed(2)}</span>!</span>`
            : `Precio: <span class="precio-normal monto-precio-usd" data-precio-usd="${precioNum}">$${precioNum.toFixed(2)}</span>`;

        let article = document.createElement('article');
        article.innerHTML = `
            <a href="javascript:void(0)" class="image" onclick="abrirModal('${prod.id}')">
                ${etiquetaDescuento}
                <img src="${prod.imagen}" alt="${prod.nombre}" />
            </a>
            <h3><a href="javascript:void(0)" onclick="abrirModal('${prod.id}')" style="text-decoration:none; color:inherit;">${prod.nombre}</a></h3>
            <p class="precio-producto">${htmlPrecio}</p>
        `;
        contenedor.appendChild(article);
    });

    // Aplicar la moneda actual (USD o VES) de inmediato al terminar de pintar
    if (typeof actualizarPreciosEnPantalla === 'function') {
        actualizarPreciosEnPantalla();
    }
};

    // FUNCIÓN PUENTE: Activa el modo de búsqueda SOLO si se ejecuta activamente una búsqueda con texto
    window.mostrarProductos = function(lista) {
        const inputBusqueda = document.getElementById('query');
        const hayBusquedaActiva = inputBusqueda && inputBusqueda.value.trim().length > 0;

        if (!hayBusquedaActiva && (!categoriaFiltro || categoriaFiltro === "todos")) {
            return;
        }
        document.querySelectorAll('.seccion-ideas-looks').forEach(sec => {
            sec.style.setProperty('display', 'none', 'important');
        });

        document.querySelectorAll('.seccion-comfort').forEach(sec => {
            sec.style.setProperty('display', 'none', 'important');
        });

        if (seccionCarruselHome) seccionCarruselHome.style.setProperty('display', 'none', 'important');
        if (seccionLooks) seccionLooks.style.setProperty('display', 'none', 'important');
        if (billboard) billboard.style.setProperty('display', 'none', 'important');
        if (segundoBillboard) segundoBillboard.style.setProperty('display', 'none', 'important');
        if (seccionCategorias) seccionCategorias.style.setProperty('display', 'none', 'important'); // 👈 Se oculta en búsqueda
        if (btnVerTodoDama) btnVerTodoDama.style.setProperty('display', 'none', 'important');
        if (tituloSeccion && hayBusquedaActiva) tituloSeccion.textContent = "🔍 Resultados de búsqueda";

        window.renderizarProductosEnContenedor('contenedor-dama-camisas', lista);
    };

    // --- LÓGICA DE CARGA INICIAL DE LA PÁGINA ---
    const esPaginaInicio = !categoriaFiltro || categoriaFiltro === "todos" || categoriaFiltro === "todo";

    if (esPaginaInicio) {
        // VISTA PÁGINA PRINCIPAL (HOME)
        document.querySelectorAll('.seccion-ideas-looks').forEach(sec => {
            sec.style.setProperty('display', 'block', 'important');
        });

        document.querySelectorAll('.seccion-comfort').forEach(sec => {
            sec.style.setProperty('display', 'block', 'important'); // 👈 Se muestra en el Home
        });

        if (seccionLooks) seccionLooks.style.setProperty('display', 'block', 'important');
        if (barraEnvios) barraEnvios.style.setProperty('display', 'block', 'important');
        if (bannerLogoPrincipal) bannerLogoPrincipal.style.setProperty('display', 'block', 'important');
        if (billboard) billboard.style.display = 'block';
        if (segundoBillboard) segundoBillboard.style.display = 'block';
        if (seccionCategorias) seccionCategorias.style.setProperty('display', 'block', 'important'); // 👈 Se muestra en el Home
        if (seccionCarruselHome) seccionCarruselHome.style.setProperty('display', 'block', 'important');
        if (btnVerTodoDama) btnVerTodoDama.style.setProperty('display', 'block', 'important');
        document.body.classList.add('pagina-inicio');

      //  if (tituloSeccion) tituloSeccion.textContent = "FAVORITOS DE LA TEMPORADA";

        if (contDama && typeof productosData !== 'undefined') {
            // 🎯 CONFIGURACIÓN FÁCIL Y SEGURA DEL CARRUSEL EN EL HOME:
            // Puedes cambiar la categoría elegida (ej. "dama-chaquetas") o limitar la cantidad con .slice(0, 6)
            const categoriaElegida = "dama-chaquetas"; 
            const idsExcluidos = ["chaq004"]; // IDs de productos que NO quieres que salgan en el carrusel
            
            let prodsCarrusel = productosData.filter(p => {
                if (!p.categoria) return false;
                const coincideCat = p.categoria.toLowerCase().includes(categoriaElegida);
                const noEstaExcluido = !idsExcluidos.includes(String(p.id));
                return coincideCat && noEstaExcluido;
            }).slice(0, 6); // Limita a máximo 6 productos en el carrusel de portada

            window.renderizarProductosEnContenedor('contenedor-dama-camisas', prodsCarrusel);
        }
    } else {
        // VISTA DE CATEGORÍA ESPECÍFICA
        document.querySelectorAll('.seccion-ideas-looks').forEach(sec => {
            sec.style.setProperty('display', 'none', 'important');
        });
        if (seccionLooks) seccionLooks.style.setProperty('display', 'none', 'important');
        if (seccionCarruselHome) seccionCarruselHome.style.setProperty('display', 'none', 'important');
        if (barraEnvios) barraEnvios.style.setProperty('display', 'none', 'important');
        if (bannerLogoPrincipal) bannerLogoPrincipal.style.setProperty('display', 'none', 'important');
        if (billboard) billboard.style.setProperty('display', 'none', 'important');
        if (segundoBillboard) segundoBillboard.style.display = 'none';
        if (seccionCategorias) seccionCategorias.style.setProperty('display', 'none', 'important'); // 👈 Se oculta en categorías
        if (btnVerTodoDama) btnVerTodoDama.style.setProperty('display', 'none', 'important');
        document.body.classList.remove('pagina-inicio');

        const catLimpia = categoriaFiltro.toLowerCase().trim();
        let productosAMostrar = typeof productosData !== 'undefined' ? productosData : [];

        if (catLimpia === "ofertas") {
            productosAMostrar = productosData.filter(p => p.precioTachado || p.categoria === "ofertas");
        } else {
            productosAMostrar = productosData.filter(p => {
                if (!p.categoria) return false;
                const catProd = p.categoria.toLowerCase();

                if (catLimpia.endsWith("-ofertas")) {
                    const categoriaBase = catLimpia.replace("-ofertas", "");
                    return (catProd === categoriaBase || catProd.startsWith(categoriaBase + "-")) && (p.precioTachado || p.categoria === "ofertas");
                }

                return catProd === catLimpia || catProd.startsWith(catLimpia + "-");
            });
        }

        // Cambiar título según la categoría activa
        if (tituloSeccion) {
            if (nombresCategorias[catLimpia]) {
                tituloSeccion.textContent = nombresCategorias[catLimpia];
            } else {
                tituloSeccion.textContent = "Catálogo de " + categoriaFiltro.charAt(0).toUpperCase() + categoriaFiltro.slice(1);
            }
        }

        // Pintar productos en la pantalla
        window.renderizarProductosEnContenedor('contenedor-dama-camisas', productosAMostrar);
    }
});


// ==========================================================================
// 🧠 FUNCIÓN MAESTRA: OBTIENE EL STOCK INTELIGENTE DE CUALQUIER FORMATO
// ==========================================================================
function obtenerStockActual(producto, colorNombre, tallaNombre) {
    // 1. Buscar el objeto del color seleccionado (o el primero por defecto)
    let colorObj = producto.colores ? producto.colores.find(c => c.nombre === colorNombre) : (producto.colores ? producto.colores[0] : null);
    
    // 2. Si el color tiene sus propias tallas detalladas en objetos con stock
    if (colorObj && colorObj.tallas && colorObj.tallas.length > 0) {
        let tallaObj = colorObj.tallas.find(t => (typeof t === 'object' ? t.nombre : t) === tallaNombre);
        if (tallaObj && typeof tallaObj === 'object' && tallaObj.stock !== undefined) {
            return tallaObj.stock;
        }
    }
    
    // 3. Si el color tiene stock directo (Ej: { nombre: "negro", stock: 2 }) y la talla es genérica ("UNICA")
    if (colorObj && colorObj.stock !== undefined) {
        return colorObj.stock;
    }
    
    // 4. Si hay tallas generales en el producto que son objetos con stock
    if (producto.tallas && producto.tallas.length > 0) {
        let tallaObj = producto.tallas.find(t => (typeof t === 'object' ? t.nombre : t) === tallaNombre);
        if (tallaObj && typeof tallaObj === 'object' && tallaObj.stock !== undefined) {
            return tallaObj.stock;
        }
    }
    
    // 5. Si el producto tiene un stock general definido
    if (producto.stock !== undefined) {
        return producto.stock;
    }
    
    // 6. Fallback automático: sumar el stock de todos los colores si existe
    if (producto.colores && producto.colores.length > 0) {
        let sumaColores = producto.colores.reduce((acc, c) => acc + (c.stock || 0), 0);
        if (sumaColores > 0) return sumaColores;
    }
    
    return 5; // Último recurso por seguridad
}


// --- LÓGICA DEL MODAL DE DETALLES Y MINIATURAS ---
function abrirModal(id) {
    window.idProductoEnModal = id; // Guardamos el ID actual para referencias globales
    window.colorSeleccionado = null;
    const producto = productosData.find(p => p.id === id);
    if (!producto) return;

    const imgPrincipalEl = document.getElementById('modal-img');
    imgPrincipalEl.src = producto.imagen;
    document.getElementById('modal-titulo').textContent = producto.nombre;
    document.getElementById('modal-descripcion').textContent = producto.descripcion || '';
   
    let htmlDetalles = producto.detalles ? producto.detalles.map(det => `<li>${det}</li>`).join('') : '';
    const listaDetallesEl = document.getElementById('modal-detalles');
    if (listaDetallesEl) {
        listaDetallesEl.innerHTML = htmlDetalles;
        listaDetallesEl.style.display = htmlDetalles ? 'block' : 'none';
    }
   
    let htmlPrecio = producto.precioTachado
        ? `Precio normal: <span class="precio-tachado">${formatearPrecio(producto.precioTachado)}</span> <span class="precio-oferta">¡Oferta: ${formatearPrecio(producto.precio)}!</span>`
        : `Precio: <span class="precio-normal">${formatearPrecio(producto.precio)}</span>`;
    document.getElementById('modal-precio').innerHTML = htmlPrecio;

    const existingSelectors = document.getElementById('selector-opciones-dinamico');
    if (existingSelectors) existingSelectors.remove();

    let opcionesHTML = `<div id="selector-opciones-dinamico" class="modal-opciones-box">`;

    // 1. Determinar el color inicial y su foto
    let colorInicial = null;
    let nombreColorInicial = null;
    if (producto.colores && producto.colores.length > 0) {
        colorInicial = producto.colores[0];
        nombreColorInicial = colorInicial.nombre;
        window.colorSeleccionado = nombreColorInicial;
        if (colorInicial.foto) {
            imgPrincipalEl.src = colorInicial.foto;
        }
    }

    // 2. Extraer las tallas a visualizar
    let tallasAVisualizar = [];
    if (colorInicial && colorInicial.tallas && colorInicial.tallas.length > 0) {
        tallasAVisualizar = colorInicial.tallas;
    } else if (producto.tallas && producto.tallas.length > 0) {
        tallasAVisualizar = producto.tallas;
    }

    // Obtener el nombre de la primera talla inicial para calcular el stock correcto
    let primeraTallaObj = tallasAVisualizar.length > 0 ? tallasAVisualizar[0] : null;
    let nombreTallaInicial = typeof primeraTallaObj === 'object' && primeraTallaObj !== null ? primeraTallaObj.nombre : primeraTallaObj;

    // 3. Renderizar Selector de Tallas si existen
    if (tallasAVisualizar.length > 0) {
        opcionesHTML += `
            <div class="modal-campo-grupo">
                <label><strong>Talla:</strong></label>
                <select id="modal-select-talla" onchange="actualizarStockPorTalla()">
                    ${generarOpcionesTallasHTML(tallasAVisualizar, producto, nombreColorInicial)}
                </select>
            </div>`;
    }

    // 4. Renderizar Selector de Colores si existen
    if (producto.colores && producto.colores.length > 0) {
        opcionesHTML += `
            <div class="modal-campo-grupo">
                <label><strong>Color:</strong> <span id="modal-color-nombre-activo" class="modal-color-tag">${nombreColorInicial || ''}</span></label>
                <div id="modal-select-color" class="modal-colores-container">
                    ${producto.colores.map((c, index) => {
                        let claseActiva = (index === 0) ? 'activo' : '';
                        let stockColorVisual = c.stock !== undefined ? c.stock : 'Disponible';
                        return `
                            <div class="color-circle ${claseActiva}" data-color="${c.nombre}" 
                                 style="background-color:${c.hex};"
                                 onclick="marcarColor(this, '${producto.id}', '${c.nombre}')"
                                 title="${c.nombre} (Stock: ${stockColorVisual})">
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>`;
    }

    // 5. Calcular el stock inicial utilizando nuestra función maestra
    let stockInicial = obtenerStockActual(producto, nombreColorInicial, nombreTallaInicial);

    // 6. Selector de Cantidad + Etiqueta de Stock Disponible
    opcionesHTML += `
        <div class="modal-campo-grupo">
            <div class="modal-cantidad-header">
                <label style="margin:0;"><strong>Cantidad:</strong></label>
                <span id="modal-stock-disponible" class="modal-stock-badge">Disponible: ${stockInicial} uds.</span>
            </div>
            <div class="selector-cantidad-wrapper" style="display: flex; align-items: center; gap: 6px; margin-top: 6px;">
                <button type="button" class="btn-cantidad-modal" onclick="cambiarCantidadModal('-')">−</button>
                <input type="number" id="modal-input-cantidad" value="1" min="1" max="${stockInicial}" readonly style="width: 65px; height: 38px; text-align: center; margin: 0;">
                <button type="button" class="btn-cantidad-modal" onclick="cambiarCantidadModal('+')">+</button>
            </div>
        </div>
    `;

    opcionesHTML += `</div>`;
    document.getElementById('modal-precio').insertAdjacentHTML('afterend', opcionesHTML);

    // 7. Miniaturas inteligentes: incluye imagen principal + fotos de colores + fotosExtras sin duplicados
    const contenedorMiniaturas = document.getElementById('modal-miniaturas');
    if (contenedorMiniaturas) {
        contenedorMiniaturas.innerHTML = '';
        const listaFotos = [];
        if (producto.imagen) listaFotos.push(producto.imagen);
        if (producto.colores && Array.isArray(producto.colores)) {
            producto.colores.forEach(c => {
                if (c.foto && !listaFotos.includes(c.foto)) listaFotos.push(c.foto);
            });
        }
        if (producto.fotosExtras && Array.isArray(producto.fotosExtras)) {
            producto.fotosExtras.forEach(f => {
                if (f && !listaFotos.includes(f)) listaFotos.push(f);
            });
        }

        if (listaFotos.length > 1) {
            contenedorMiniaturas.className = 'modal-miniaturas-container';
            contenedorMiniaturas.style.display = 'flex';

            listaFotos.forEach((foto) => {
                const imgMini = document.createElement('img');
                imgMini.src = foto;
                imgMini.className = 'modal-miniatura-img' + (foto === imgPrincipalEl.src || foto === producto.imagen ? ' seleccionada' : '');
                imgMini.setAttribute('draggable', 'false');
                
                imgMini.onclick = () => { 
                    imgPrincipalEl.src = foto; 
                    contenedorMiniaturas.querySelectorAll('img').forEach(i => i.classList.remove('seleccionada'));
                    imgMini.classList.add('seleccionada');
                };
                contenedorMiniaturas.appendChild(imgMini);
            });
        } else {
            contenedorMiniaturas.style.display = 'none';
        }
    }

    const btnComprar = document.getElementById('modal-btn-comprar');
    const nuevoBtnComprar = btnComprar.cloneNode(true);
    btnComprar.parentNode.replaceChild(nuevoBtnComprar, btnComprar);

    if (window.indiceItemEnEdicion !== null && window.indiceItemEnEdicion !== undefined) {
        let indiceActual = window.indiceItemEnEdicion;
        nuevoBtnComprar.textContent = "Guardar Cambios 💾";
        nuevoBtnComprar.onclick = (e) => {
            e.preventDefault();
            if (typeof guardarEdicionCarrito === 'function') {
                guardarEdicionCarrito(indiceActual);
            } else {
                console.error("Falta la función guardarEdicionCarrito");
            }
        };
    } else {
        nuevoBtnComprar.textContent = "Agregar al Carrito 🛒";
        nuevoBtnComprar.onclick = () => {
            const talla = document.getElementById('modal-select-talla') ? document.getElementById('modal-select-talla').value : null;
            const cantidad = parseInt(document.getElementById('modal-input-cantidad').value) || 1;
           
            let colorElegido = window.colorSeleccionado;
            if (!colorElegido && producto.colores && producto.colores.length > 0) {
                colorElegido = producto.colores[0].nombre;
            }

            agregarAlCarritoPorId(producto.id, talla, colorElegido, cantidad);
            cerrarModal();
        };
    }

    const modalEl = document.getElementById('modal-producto');
    modalEl.style.display = 'flex';
    document.body.classList.add('modal-abierto');
}

// 🛠️ GENERAR OPCIONES DE TALLAS INTELIGENTE
function generarOpcionesTallasHTML(tallasArray, producto, nombreColor) {
    let optionsHTML = "";
    tallasArray.forEach(t => {
        let nombreTalla = (typeof t === 'string') ? t : (t.nombre || "");
        let stockTalla = obtenerStockActual(producto, nombreColor, nombreTalla);

        optionsHTML += `<option value="${nombreTalla}" data-stock="${stockTalla}">${nombreTalla} (Stock: ${stockTalla})</option>`;
    });
    return optionsHTML;
}

// 🎨 MARCAR COLOR INTELIGENTE
window.marcarColor = function(elemento, productoId, nombreColor) {
    window.colorSeleccionado = nombreColor;
    document.querySelectorAll('.color-circle').forEach(el => el.classList.remove('activo'));
    elemento.classList.add('activo');

    const etiquetaColor = document.getElementById('modal-color-nombre-activo');
    if (etiquetaColor) etiquetaColor.textContent = nombreColor;

    const producto = productosData.find(p => p.id === productoId);
    if (!producto) return;

    const colorObj = producto.colores ? producto.colores.find(c => c.nombre === nombreColor) : null;

    if (colorObj) {
        if (colorObj.foto) {
            const modalImg = document.getElementById('modal-img');
            modalImg.src = colorObj.foto;
            // Sincronizar miniatura activa si coincide con la foto del color
            const contenedorMiniaturas = document.getElementById('modal-miniaturas');
            if (contenedorMiniaturas) {
                contenedorMiniaturas.querySelectorAll('img').forEach(img => {
                    if (img.getAttribute('src') === colorObj.foto) {
                        img.classList.add('seleccionada');
                    } else {
                        img.classList.remove('seleccionada');
                    }
                });
            }
        }

        const selectTalla = document.getElementById('modal-select-talla');
        if (selectTalla) {
            let tallasDelColor = colorObj.tallas || producto.tallas || [];
            selectTalla.innerHTML = generarOpcionesTallasHTML(tallasDelColor, producto, nombreColor);
        }
    }

    // Actualizar el stock máximo y reiniciar el input de cantidad
    const inputCant = document.getElementById('modal-input-cantidad');
    const selectTallaActual = document.getElementById('modal-select-talla');
    let tallaActualNombre = selectTallaActual ? selectTallaActual.value : null;
    let nuevoStockMax = obtenerStockActual(producto, nombreColor, tallaActualNombre);

    const badgeStock = document.getElementById('modal-stock-disponible');
    if (badgeStock) badgeStock.textContent = `Disponible: ${nuevoStockMax} uds.`;

    if (inputCant) {
        inputCant.max = nuevoStockMax;
        inputCant.value = 1; 
    }
};

// ➕➖ CONTROLADORES DE LOS BOTONES DE CANTIDAD
window.cambiarCantidadModal = function(operador) {
    const input = document.getElementById('modal-input-cantidad');
    if (!input) return;

    let actual = parseInt(input.value) || 1;
    let maxStock = parseInt(input.max) || 5;

    if (operador === '+' && actual < maxStock) {
        input.value = actual + 1;
    } else if (operador === '-' && actual > 1) {
        input.value = actual - 1;
    } else if (operador === '+' && actual >= maxStock) {
        alert(`¡Lo sentimos! Solo quedan ${maxStock} unidades disponibles.`);
    }
};

// 📏 ACTUALIZAR STOCK AL CAMBIAR DE TALLA MANUALMENTE
window.actualizarStockPorTalla = function() {
    const selectTalla = document.getElementById('modal-select-talla');
    if (!selectTalla) return;
    const tallaSeleccionada = selectTalla.value;
   
    const producto = productosData.find(p => p.id === window.idProductoEnModal);
    if (!producto) return;

    let stockTalla = obtenerStockActual(producto, window.colorSeleccionado, tallaSeleccionada);
   
    const badgeStock = document.getElementById('modal-stock-disponible');
    if (badgeStock) badgeStock.textContent = `Disponible: ${stockTalla} uds.`;

    const inputCant = document.getElementById('modal-input-cantidad');
    if (inputCant) {
        inputCant.max = stockTalla;
        let actual = parseInt(inputCant.value) || 1;
        if (actual > stockTalla) {
            inputCant.value = stockTalla; 
        }
    }
};

// ❌ CERRAR MODAL
function cerrarModal() {
    const modal = document.getElementById('modal-producto');
    if (modal) {
        modal.style.display = 'none';
    }
    document.body.classList.remove('modal-abierto');
    window.indiceItemEnEdicion = null;
}

// --- CERRAR MODAL AL HACER CLIC FUERA, EN LA X O CON TECLA ESC ---
document.addEventListener('DOMContentLoaded', () => {
    const modalProducto = document.getElementById('modal-producto');
    const btnCerrarModal = document.getElementById('cerrar-modal');

    if (btnCerrarModal) {
        btnCerrarModal.addEventListener('click', cerrarModal);
    }

    if (modalProducto) {
        modalProducto.addEventListener('click', (e) => {
            if (e.target === modalProducto) {
                cerrarModal();
            }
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
});

// --- LÓGICA AUTOMÁTICA PARA EL SHOP THE LOOK (AL HACER CLIC) ---
window.toggleLookPopup = function(btn, event) {
    event.stopPropagation();
    const popupActual = btn.nextElementSibling;
    if (!popupActual) return;

    // Obtener el ID del producto desde el botón
    const productId = btn.getAttribute('data-product-id');

    // Buscar el producto en productosData en tiempo real
    if (typeof productosData !== 'undefined' && productosData) {
        const producto = productosData.find(p => String(p.id).trim() === String(productId).trim());

        if (producto) {
            // Pintar la tarjeta usando clases de CSS limpias
            popupActual.innerHTML = `
                <a href="javascript:void(0)" onclick="abrirModal('${producto.id}')">
                    <img src="${producto.imagen}" alt="${producto.nombre}" class="look-popup-img">
                    <h4 class="look-popup-title">${producto.nombre}</h4>
                    <p class="look-popup-precio">$${producto.precio}</p>
                </a>
            `;
        } else {
            popupActual.innerHTML = `<p class="look-popup-error">Producto no encontrado (${productId})</p>`;
        }
    }

    // Cierra todos los demás popups
    document.querySelectorAll('.look-popup').forEach(p => {
        if (p !== popupActual) p.classList.remove('active');
    });

    // Alterna el actual
    popupActual.classList.toggle('active');
};

// Cerrar al hacer clic fuera
document.addEventListener('click', () => {
    document.querySelectorAll('.look-popup').forEach(p => p.classList.remove('active'));
});

// --- ANIMACIÓN AUTOMÁTICA PARA EL CARRUSEL (BILLBOARD) ---
document.addEventListener('DOMContentLoaded', () => {
    const billboard = document.getElementById('billboard-principal');
    if (!billboard) return;

    let tiempoTransicion = 4000; // Cambia de slide cada 4 segundos

    function iniciarAutoplay() {
        return setInterval(() => {
            const anchoSlide = billboard.clientWidth;
            if (billboard.scrollLeft + billboard.clientWidth >= billboard.scrollWidth - 10) {
                billboard.scrollTo({ left: 0, behavior: 'smooth' });
            } else {
                billboard.scrollBy({ left: anchoSlide, behavior: 'smooth' });
            }
        }, tiempoTransicion);
    }

    let autoplayInterval = iniciarAutoplay();

    billboard.addEventListener('mouseenter', () => clearInterval(autoplayInterval));
    billboard.addEventListener('mouseleave', () => {
        autoplayInterval = iniciarAutoplay();
    });
});

// --- REUBICAR EL BOTÓN DE MENÚ OFICIAL DENTRO DEL HEADER ---
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        const toggleBtn = document.querySelector('body > .toggle');
        const headerLeft = document.querySelector('.header-left');
        if (toggleBtn && headerLeft) {
            headerLeft.prepend(toggleBtn);
        }
    }, 50);
});

// --- ANIMACIÓN AUTOMÁTICA PARA EL CARRUSEL DE PRODUCTOS HOME (PING-PONG) ---
document.addEventListener('DOMContentLoaded', () => {
    const carruselProductos = document.getElementById('carrusel-scroll-box');
    if (!carruselProductos) return;

    let tiempoTransicion = 3500;
    let direccion = 1;
    let autoplayInterval = null;

    function iniciarAutoplayProductos() {
        return setInterval(() => {
            const tarjeta = carruselProductos.querySelector('article');
            const paso = tarjeta ? tarjeta.offsetWidth + 15 : 220;

            const scrollMaximo = carruselProductos.scrollWidth - carruselProductos.clientWidth;
            const posicionActual = carruselProductos.scrollLeft;

            if (direccion === 1 && posicionActual >= scrollMaximo - 10) {
                direccion = -1;
            } else if (direccion === -1 && posicionActual <= 10) {
                direccion = 1;
            }

            carruselProductos.scrollBy({ left: paso * direccion, behavior: 'smooth' });
        }, tiempoTransicion);
    }

    autoplayInterval = iniciarAutoplayProductos();

    const pausar = () => clearInterval(autoplayInterval);
    const reanudar = () => {
        clearInterval(autoplayInterval);
        autoplayInterval = iniciarAutoplayProductos();
    };

    carruselProductos.addEventListener('mouseenter', pausar);
    carruselProductos.addEventListener('mouseleave', reanudar);
    carruselProductos.addEventListener('touchstart', pausar, { passive: true });
    carruselProductos.addEventListener('touchend', reanudar, { passive: true });
});


// --- ASEGURAR QUE LAS 3 RAYITAS DEL MENÚ NUNCA DESAPAREZCAN ---
document.addEventListener('DOMContentLoaded', () => {
    const asegurarBotonMenu = () => {
        const toggleBtn = document.querySelector('.toggle') || document.querySelector('body > .toggle');
        const headerLeft = document.querySelector('.header-left');
        
        if (toggleBtn) {
            // Forzar que el botón de las 3 rayitas siempre sea visible en cualquier vista
            toggleBtn.style.setProperty('display', 'block', 'important');
            toggleBtn.style.setProperty('visibility', 'visible', 'important');
            toggleBtn.style.setProperty('z-index', '10001', 'important');

            // Reubicar dentro del header si aún no está allí
            if (headerLeft && !headerLeft.contains(toggleBtn)) {
                headerLeft.prepend(toggleBtn);
            }
        }
    };

    // Ejecutar inmediatamente y con ligeros retardo para ganar a la plantilla
    asegurarBotonMenu();
    setTimeout(asegurarBotonMenu, 100);
    setTimeout(asegurarBotonMenu, 400);
});

// Variables globales para la moneda y la tasa automática (Recuerda la selección del usuario) // Valor de respaldo por si falla el internet
let tasaCambioBCV = parseFloat(localStorage.getItem('tasaBCV')) || 36.50; // Valor de respaldo por si falla el internet
let monedaActual = localStorage.getItem('monedaSeleccionada') || 'USD';
// 1. Obtener la tasa de cambio oficial automáticamente al cargar la página
async function obtenerTasaBCVAutomatica() {
    try {
        const respuesta = await fetch('https://ve.dolarapi.com/v1/dolares/oficial');
        const datos = await respuesta.json();
        if (datos && datos.promedio) {
            tasaCambioBCV = datos.promedio;

            localStorage.setItem('tasaBCV', tasaCambioBCV);

            const infoTasa = document.getElementById('tasa-auto-info');
            if (infoTasa) {
                infoTasa.textContent = `Tasa BCV oficial: Bs. ${tasaCambioBCV.toFixed(2)}`;
            }
            // Si el usuario ya tenía seleccionado Bolívares, recalculamos los precios con la tasa fresca
            if (monedaActual === 'VES') {
                actualizarPreciosEnPantalla();
            }
        }
    } catch (error) {
        console.log("No se pudo conectar a la API de tasas, usando tasa referencial.", error);
        const infoTasa = document.getElementById('tasa-auto-info');
        if (infoTasa) {
            infoTasa.textContent = `Tasa referencial: Bs. ${tasaCambioBCV}`;
        }
    }
}

// 2. Función que cambia la moneda seleccionada y la guarda en la memoria
// Función universal para cambiar la moneda en todo el sitio
function cambiarMoneda(nuevaMoneda) {
    monedaActual = nuevaMoneda;
    localStorage.setItem('monedaSeleccionada', nuevaMoneda);
    
    // 1. Si estamos en el inicio o catálogo, actualiza los precios normales
    if (typeof actualizarPreciosEnPantalla === 'function') {
        actualizarPreciosEnPantalla();
    }
    
    // 2. 💡 SI ESTAMOS EN EL CARRITO, actualiza y vuelve a pintar los productos de inmediato
    if (typeof renderizarCarritoVisual === 'function') {
        renderizarCarritoVisual();
    }
}
// 3. Recorre y actualiza todos los precios de los productos en el DOM
function actualizarPreciosEnPantalla() {
    const tasa = typeof tasaCambioBCV !== 'undefined' ? tasaCambioBCV : 36.50;
    const moneda = typeof monedaActual !== 'undefined' ? monedaActual : 'USD';

    // 1. Actualizar precios normales y de oferta
    const preciosNormales = document.querySelectorAll('.monto-precio-usd');
    preciosNormales.forEach(el => {
        const usd = parseFloat(el.getAttribute('data-precio-usd'));
        if (!isNaN(usd)) {
            if (moneda === 'VES') {
                const bs = usd * tasa;
                el.textContent = `Bs. ${bs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            } else {
                el.textContent = `$${usd.toFixed(2)}`;
            }
        }
    });

    // 2. Actualizar precios tachados manteniendo su estructura
    const preciosTachados = document.querySelectorAll('.precio-tachado[data-precio-usd]');
    preciosTachados.forEach(el => {
        const usd = parseFloat(el.getAttribute('data-precio-usd'));
        if (!isNaN(usd)) {
            if (moneda === 'VES') {
                const bs = usd * tasa;
                el.textContent = `Bs. ${bs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            } else {
                el.textContent = `$${usd.toFixed(2)}`;
            }
        }
    });
}

// Ejecutar al iniciar la página
document.addEventListener('DOMContentLoaded', () => {
    // Sincronizar el select con la moneda guardada
    const selectMoneda = document.getElementById('moneda-select');
    if (selectMoneda) {
        selectMoneda.value = monedaActual;
    }
    
    obtenerTasaBCVAutomatica();
    actualizarPreciosEnPantalla();
});

function formatearPrecio(precioUsd) {
    const tasa = typeof tasaCambioBCV !== 'undefined' ? tasaCambioBCV : 36.50;
    const moneda = typeof monedaActual !== 'undefined' ? monedaActual : 'USD';
    
    if (moneda === 'VES') {
        const bs = precioUsd * tasa;
        return `Bs. ${bs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    } else {
        return `$${precioUsd.toFixed(2)}`;
    }
}