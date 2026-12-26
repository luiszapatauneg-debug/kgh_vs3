document.addEventListener('DOMContentLoaded', () => {
    const sliders = document.querySelectorAll(
        '.billboard-container, .carrusel-productos-container, .categorias-slider-container, .looks-grid, .comfort-grid'
    );

    sliders.forEach(slider => {
        let isDown = false;
        let startX = 0;
        let scrollLeft = 0;
        let moved = false;

        slider.addEventListener('dragstart', (e) => e.preventDefault());

        slider.addEventListener('mousedown', (e) => {
            if (e.target.closest('.carrusel-arrow-btn') || e.target.closest('button')) return;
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
            const walk = (x - startX) * 1.4;
            if (Math.abs(walk) > 8) {
                moved = true;
                e.preventDefault();
                slider.scrollLeft = scrollLeft - walk;
            }
        });

        slider.addEventListener('click', (e) => {
            if (moved) {
                e.preventDefault();
                e.stopPropagation();
                moved = false;
            }
        }, true);
    });

    const carruselesConFlechas = [
        { selector: '#billboard-principal', paso: () => document.getElementById('billboard-principal').clientWidth },
        { selector: '.carrusel-productos-container', paso: () => 560 }
    ];

    carruselesConFlechas.forEach(cfg => {
        const contenedor = document.querySelector(cfg.selector);
        if (!contenedor || contenedor.parentElement.classList.contains('carrusel-wrapper-pc')) return;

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
