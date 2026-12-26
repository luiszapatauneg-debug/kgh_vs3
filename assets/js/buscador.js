/**
 * Buscador en tiempo real sin recargas (Uryon Web v4.0)
 * Busca por nombre, código de modelo, SKU, marca, categoría, sección, color y talla.
 */
document.addEventListener('DOMContentLoaded', () => {
    const inputBusqueda = document.getElementById('query');
    const formulario = inputBusqueda ? inputBusqueda.closest('form') : null;
    if (!inputBusqueda) return;

    function cerrarSidebarEnMovil() {
        inputBusqueda.blur();
        const sidebar = document.getElementById('sidebar');
        if (sidebar && window.innerWidth <= 1280) {
            sidebar.classList.add('inactive');
        }
    }

    if (formulario) {
        formulario.addEventListener('submit', (e) => {
            e.preventDefault();
            cerrarSidebarEnMovil();
        });
    }

    inputBusqueda.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            cerrarSidebarEnMovil();
        }
    });

    inputBusqueda.addEventListener('input', (e) => {
        const termino = e.target.value.toLowerCase().trim();
        const panelFiltros = document.getElementById('panel-filtros-categoria');

        if (!termino) {
            if (typeof window.restaurarVistaActual === 'function') {
                window.restaurarVistaActual();
            }
            return;
        }

        if (!window.UryonStore || !UryonStore.cargado) return;

        const filtrados = UryonStore.productos.filter(prod => {
            const skusYVars = (prod.variantes || [])
                .map(v => `${v.sku} ${v.color} ${v.talla} ${v.variante}`)
                .join(' ');
            const bolsa = `${prod.nombre} ${prod.codigo_modelo} ${prod.descripcion} ${prod.marca} ${prod.categoria} ${prod.seccion} ${skusYVars}`.toLowerCase();
            return bolsa.includes(termino);
        });

        if (panelFiltros) panelFiltros.style.display = 'none';

        if (typeof window.mostrarProductos === 'function') {
            window.mostrarProductos(filtrados, `🔍 Resultados para "${e.target.value.trim()}" (${filtrados.length})`);
        }
    });
});
