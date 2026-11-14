document.addEventListener('DOMContentLoaded', () => {
    // 1. Seleccionamos todos los contenedores deslizables
    const sliders = document.querySelectorAll('.billboard-container, .carrusel-productos-container, .categorias-slider-container, .looks-grid, .comfort-grid');

    sliders.forEach(slider => {
        let isDown = false;
        let startX;
        let scrollLeft;
        let moved = false;

        // Evitar que las imágenes internas bloqueen el arrastre con el mouse en PC
        slider.querySelectorAll('img, a').forEach(el => {
            el.setAttribute('draggable', 'false');
        });

        slider.addEventListener('mousedown', (e) => {
            // Ignorar si hizo clic en una flecha de navegación
            if (e.target.closest('.carrusel-arrow-btn')) return;
            isDown = true;
            moved = false;
            slider.classList.add('active');
            startX = e.pageX - slider.offsetLeft;
            scrollLeft = slider.scrollLeft;
        });

        slider.addEventListener('mouseleave', () => {
            isDown = false;
            slider.classList.remove('active');
        });

        slider.addEventListener('mouseup', () => {
            isDown = false;
            slider.classList.remove('active');
        });

        slider.addEventListener('mousemove', (e) => {
            if (!isDown) return;
            const x = e.pageX - slider.offsetLeft;
            const walk = (x - startX) * 1.5;
            if (Math.abs(walk) > 8) {
                moved = true;
                e.preventDefault();
                slider.scrollLeft = scrollLeft - walk;
            }
        });

        // Evitar que al soltar un arrastre se abra el modal por accidente
        slider.addEventListener('click', (e) => {
            if (moved) {
                e.preventDefault();
                e.stopPropagation();
                moved = false;
            }
        }, true);
    });

    // 2. Agregar flechas (< y >) automáticamente en PC para el Billboard y el Carrusel de Productos
    const carruselesConFlechas = [
        { selector: '#billboard-principal', paso: () => document.getElementById('billboard-principal').clientWidth },
        { selector: '.carrusel-productos-container', paso: () => 540 }
    ];

    carruselesConFlechas.forEach(cfg => {
        const contenedor = document.querySelector(cfg.selector);
        if (!contenedor || contenedor.parentElement.classList.contains('carrusel-wrapper-pc')) return;

        // Envolver el carrusel para posicionar las flechas a los lados sin que se muevan con el scroll
        const wrapper = document.createElement('div');
        wrapper.className = 'carrusel-wrapper-pc';
        contenedor.parentNode.insertBefore(wrapper, contenedor);
        wrapper.appendChild(contenedor);

        const btnPrev = document.createElement('button');
        btnPrev.type = 'button';
        btnPrev.className = 'carrusel-arrow-btn prev';
        btnPrev.setAttribute('aria-label', 'Anterior');
        btnPrev.innerHTML = '&#10094;';

        const btnNext = document.createElement('button');
        btnNext.type = 'button';
        btnNext.className = 'carrusel-arrow-btn next';
        btnNext.setAttribute('aria-label', 'Siguiente');
        btnNext.innerHTML = '&#10095;';

        btnPrev.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const delta = cfg.paso();
            if (contenedor.scrollLeft <= 10) {
                contenedor.scrollTo({ left: contenedor.scrollWidth, behavior: 'smooth' });
            } else {
                contenedor.scrollBy({ left: -delta, behavior: 'smooth' });
            }
        });

        btnNext.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const delta = cfg.paso();
            if (contenedor.scrollLeft + contenedor.clientWidth >= contenedor.scrollWidth - 15) {
                contenedor.scrollTo({ left: 0, behavior: 'smooth' });
            } else {
                contenedor.scrollBy({ left: delta, behavior: 'smooth' });
            }
        });

        wrapper.appendChild(btnPrev);
        wrapper.appendChild(btnNext);
    });
});
