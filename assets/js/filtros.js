/**
 * Motor de Filtros Dinámicos + Paginación Inteligente (Uryon Web v4.1)
 * - Limita productos por página (16 en PC, 10 en móvil) para evitar scroll infinito.
 * - Mantiene ?pagina=N en la URL y vuelve a página 1 al cambiar filtros.
 * - Se acopla automáticamente con render.js y buscador.js sin modificarlos.
 */
(function () {
    'use strict';

    const POR_PAGINA_PC = 16;
    const POR_PAGINA_MOVIL = 10;

    let listaBaseCategoria = [];
    let ultimosFiltrados = [];
    let paginaActual = 1;
    let sincronizarUrlPagina = true;

    function getPorPagina() {
        return window.innerWidth >= 981 ? POR_PAGINA_PC : POR_PAGINA_MOVIL;
    }

    function obtenerPaginaDesdeUrl() {
        const params = new URLSearchParams(window.location.search);
        const p = parseInt(params.get('pagina'), 10);
        return (!isNaN(p) && p > 0) ? p : 1;
    }

    function actualizarParamPaginaEnUrl(numPagina) {
        if (!sincronizarUrlPagina) return;
        try {
            const url = new URL(window.location.href);
            if (numPagina <= 1) {
                url.searchParams.delete('pagina');
            } else {
                url.searchParams.set('pagina', String(numPagina));
            }
            history.replaceState(null, '', url.toString());
        } catch (e) {
            // Ignorar si se abre en file://
        }
    }

    function construirListaPaginas(actual, total) {
        if (total <= 7) {
            return Array.from({ length: total }, (_, i) => i + 1);
        }
        const paginas = [1];
        if (actual > 3) paginas.push('...');
        const desde = Math.max(2, actual - 1);
        const hasta = Math.min(total - 1, actual + 1);
        for (let i = desde; i <= hasta; i++) paginas.push(i);
        if (actual < total - 2) paginas.push('...');
        paginas.push(total);
        return paginas;
    }

    window.ocultarPaginacionCatalogo = function () {
        const nav = document.getElementById('paginacion-catalogo');
        if (nav) {
            nav.innerHTML = '';
            nav.style.display = 'none';
        }
    };

    function renderizarControlesPaginacion(totalItems, totalPaginas, inicio, porPagina) {
        const cont = document.getElementById('contenedor-dama-camisas');
        if (!cont) return;

        let nav = document.getElementById('paginacion-catalogo');
        if (!nav) {
            nav = document.createElement('nav');
            nav.id = 'paginacion-catalogo';
            nav.className = 'paginacion-catalogo';
            nav.setAttribute('aria-label', 'Paginación de productos');
            const wrapperCarrusel = cont.closest('.carrusel-wrapper-pc') || cont.closest('.carrusel-productos-container') || cont;
            wrapperCarrusel.parentNode.insertBefore(nav, wrapperCarrusel.nextSibling);
        }

        if (totalItems <= porPagina) {
            nav.innerHTML = '';
            nav.style.display = 'none';
            return;
        }

        nav.style.display = 'flex';
        const fin = Math.min(totalItems, inicio + porPagina);
        const secuencia = construirListaPaginas(paginaActual, totalPaginas);

        let html = `<button type="button" ${paginaActual <= 1 ? 'disabled' : ''} data-pag="${paginaActual - 1}">‹ Anterior</button>`;
        secuencia.forEach(item => {
            if (item === '...') {
                html += `<span class="paginacion-puntos">…</span>`;
            } else {
                html += `<button type="button" class="${item === paginaActual ? 'activa' : ''}" data-pag="${item}">${item}</button>`;
            }
        });
        html += `<button type="button" ${paginaActual >= totalPaginas ? 'disabled' : ''} data-pag="${paginaActual + 1}">Siguiente ›</button>`;
        html += `<div class="paginacion-info">Mostrando ${inicio + 1}–${fin} de ${totalItems} productos · Página ${paginaActual} de ${totalPaginas}</div>`;

        nav.innerHTML = html;

        nav.querySelectorAll('button[data-pag]').forEach(btn => {
            btn.addEventListener('click', () => {
                const nueva = parseInt(btn.getAttribute('data-pag'), 10);
                if (!nueva || nueva === paginaActual || nueva < 1 || nueva > totalPaginas) return;
                paginaActual = nueva;
                actualizarParamPaginaEnUrl(paginaActual);
                renderizarPaginaActual();

                const sec = document.getElementById('seccion-catalogo-principal');
                if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });
    }

    function renderizarPaginaActual() {
        const porPagina = getPorPagina();
        const totalItems = ultimosFiltrados.length;
        const totalPaginas = Math.max(1, Math.ceil(totalItems / porPagina));
        if (paginaActual > totalPaginas) paginaActual = totalPaginas;
        if (paginaActual < 1) paginaActual = 1;

        const inicio = (paginaActual - 1) * porPagina;
        const paginaItems = ultimosFiltrados.slice(inicio, inicio + porPagina);

        if (typeof window.renderizarProductosEnContenedor === 'function') {
            window.renderizarProductosEnContenedor('contenedor-dama-camisas', paginaItems);
        }

        renderizarControlesPaginacion(totalItems, totalPaginas, inicio, porPagina);
    }

    function actualizarOpcionesFiltros(listaActual) {
        const selectMarca = document.getElementById('filtro-marca');
        const selectColor = document.getElementById('filtro-color');
        if (!selectMarca || !selectColor) return;

        const marcaSel = selectMarca.value;
        const colorSel = selectColor.value;

        const marcasUnicas = [...new Set(
            listaActual
                .map(p => (p.marca || '').trim())
                .filter(m => m && !['sin marca', 'genérica', 'generica'].includes(m.toLowerCase()))
        )].sort((a, b) => a.localeCompare(b));

        const coloresSet = new Set();
        listaActual.forEach(p => {
            (p.colores || []).forEach(c => {
                const nom = (c.nombre || '').trim().toLowerCase();
                if (nom && !['único', 'unico'].includes(nom)) {
                    coloresSet.add(nom);
                }
            });
        });
        const coloresUnicos = [...coloresSet].sort((a, b) => a.localeCompare(b));

        selectMarca.innerHTML = `<option value="todas">Todas las marcas</option>` +
            marcasUnicas.map(m => `<option value="${m.toLowerCase()}">${m.charAt(0).toUpperCase() + m.slice(1)}</option>`).join('');

        selectColor.innerHTML = `<option value="todos">Todos los colores</option>` +
            coloresUnicos.map(c => `<option value="${c}">${c.charAt(0).toUpperCase() + c.slice(1)}</option>`).join('');

        if ([...selectMarca.options].some(o => o.value === marcaSel)) selectMarca.value = marcaSel;
        if ([...selectColor.options].some(o => o.value === colorSel)) selectColor.value = colorSel;
    }

    function ejecutarFiltros(mantenerPaginaInicial = false) {
        const selectPrecio = document.getElementById('filtro-precio');
        const selectMarca = document.getElementById('filtro-marca');
        const selectColor = document.getElementById('filtro-color');
        const selectOrden = document.getElementById('filtro-orden');
        const contadorEl = document.getElementById('contador-resultados-filtro');

        if (!selectPrecio || !selectMarca || !selectColor) return;

        const precioVal = selectPrecio.value;
        const marcaVal = selectMarca.value.toLowerCase();
        const colorVal = selectColor.value.toLowerCase();
        const ordenVal = selectOrden ? selectOrden.value : 'destacados';

        let filtrados = listaBaseCategoria.filter(prod => {
            const pFinal = Number(prod.precio_final_usd ?? prod.precio ?? 0);

            let cumplePrecio = true;
            if (precioVal === 'ofertas') cumplePrecio = prod.promo_pct > 0 || Boolean(prod.precioTachado);
            else if (precioVal === 'disponibles') cumplePrecio = prod.stock_total > 0;
            else if (precioVal === 'bajo') cumplePrecio = pFinal > 0 && pFinal < 25;
            else if (precioVal === 'medio') cumplePrecio = pFinal >= 25 && pFinal <= 60;
            else if (precioVal === 'alto') cumplePrecio = pFinal > 60;

            let cumpleMarca = true;
            if (marcaVal !== 'todas') {
                cumpleMarca = (prod.marca || '').trim().toLowerCase() === marcaVal;
            }

            let cumpleColor = true;
            if (colorVal !== 'todos') {
                cumpleColor = (prod.colores || []).some(c => (c.nombre || '').trim().toLowerCase() === colorVal);
            }

            return cumplePrecio && cumpleMarca && cumpleColor;
        });

        if (ordenVal === 'precio-asc') {
            filtrados = [...filtrados].sort((a, b) => (a.precio_final_usd || 0) - (b.precio_final_usd || 0));
        } else if (ordenVal === 'precio-desc') {
            filtrados = [...filtrados].sort((a, b) => (b.precio_final_usd || 0) - (a.precio_final_usd || 0));
        } else if (ordenVal === 'nombre-asc') {
            filtrados = [...filtrados].sort((a, b) => a.nombre.localeCompare(b.nombre));
        }

        if (contadorEl) {
            contadorEl.textContent = `${filtrados.length} producto${filtrados.length === 1 ? '' : 's'}`;
        }

        ultimosFiltrados = filtrados;
        sincronizarUrlPagina = true;
        paginaActual = mantenerPaginaInicial ? obtenerPaginaDesdeUrl() : 1;
        if (!mantenerPaginaInicial) {
            actualizarParamPaginaEnUrl(1);
        }

        renderizarPaginaActual();
    }

    // Hook principal usado por render.js al abrir una categoría
    window.inicializarFiltrosParaLista = function (lista, catParam) {
        listaBaseCategoria = Array.isArray(lista) ? [...lista] : [];

        const tituloFiltro = document.getElementById('titulo-categoria-activa');
        if (tituloFiltro && window.UryonStore) {
            tituloFiltro.textContent = `Filtrando: ${UryonStore.obtenerTituloCategoria(catParam)}`;
        }

        actualizarOpcionesFiltros(listaBaseCategoria);
        ejecutarFiltros(true);
    };

    // Enganche automático con buscador.js (pagina resultados de búsqueda largos)
    const originalMostrarProductos = window.mostrarProductos;
    window.mostrarProductos = function (lista, tituloOpcional) {
        ultimosFiltrados = Array.isArray(lista) ? [...lista] : [];
        sincronizarUrlPagina = false;
        paginaActual = 1;

        const porPagina = getPorPagina();
        const totalItems = ultimosFiltrados.length;
        const totalPaginas = Math.max(1, Math.ceil(totalItems / porPagina));
        const primeraPagina = ultimosFiltrados.slice(0, porPagina);

        if (typeof originalMostrarProductos === 'function') {
            originalMostrarProductos(primeraPagina, tituloOpcional);
        }
        renderizarControlesPaginacion(totalItems, totalPaginas, 0, porPagina);
    };

    // Enganche automático al volver al Home (oculta la paginación en el inicio)
    const originalRestaurarVista = window.restaurarVistaActual;
    window.restaurarVistaActual = function () {
        const params = new URLSearchParams(window.location.search);
        if (!params.get('cat')) {
            window.ocultarPaginacionCatalogo();
        }
        if (typeof originalRestaurarVista === 'function') {
            originalRestaurarVista();
        }
    };

    // Recalcular si cambia entre móvil y PC
    let ultimoModoPC = window.innerWidth >= 981;
    window.addEventListener('resize', () => {
        const esPC = window.innerWidth >= 981;
        if (esPC !== ultimoModoPC) {
            ultimoModoPC = esPC;
            if (!document.body.classList.contains('pagina-inicio') && ultimosFiltrados.length > 0) {
                renderizarPaginaActual();
            }
        }
    });

    document.addEventListener('DOMContentLoaded', () => {
        const btnToggle = document.getElementById('btn-toggle-filtros');
        const cajaSelects = document.getElementById('caja-selects-filtros');
        const iconoFlecha = document.getElementById('icono-flecha');

        if (btnToggle && cajaSelects) {
            btnToggle.addEventListener('click', () => {
                const abierto = cajaSelects.style.display === 'block';
                cajaSelects.style.display = abierto ? 'none' : 'block';
                if (iconoFlecha) iconoFlecha.textContent = abierto ? '▼' : '▲';
            });
        }

        ['filtro-precio', 'filtro-marca', 'filtro-color', 'filtro-orden'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => ejecutarFiltros(false));
        });

        const btnLimpiar = document.getElementById('btn-limpiar-filtros');
        if (btnLimpiar) {
            btnLimpiar.addEventListener('click', () => {
                const sp = document.getElementById('filtro-precio');
                const sm = document.getElementById('filtro-marca');
                const sc = document.getElementById('filtro-color');
                const so = document.getElementById('filtro-orden');
                if (sp) sp.value = 'todos';
                if (sm) sm.value = 'todas';
                if (sc) sc.value = 'todos';
                if (so) so.value = 'destacados';
                ejecutarFiltros(false);
            });
        }
    });
})();