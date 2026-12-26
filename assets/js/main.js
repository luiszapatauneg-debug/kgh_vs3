/*
	Editorial by HTML5 UP — Adaptado para KGH Collection / Uryon Web v4.1
	- Mantiene el menú lateral abierto en PC/laptops (>= 981px) al 100% de zoom.
	- Oculta el menú lateral por defecto solo en tablets/móviles (<= 980px).
	- Desactiva el antiguo scroll.sidebar-lock para usar scroll nativo sin trabas.
*/

(function($) {

	var	$window = $(window),
		$body = $('body');

	breakpoints({
		xlarge:   [ '1281px',  '1680px' ],
		large:    [ '981px',   '1280px' ],
		medium:   [ '737px',   '980px'  ],
		small:    [ '481px',   '736px'  ],
		xsmall:   [ '361px',   '480px'  ],
		xxsmall:  [ null,      '360px'  ],
		'xlarge-to-max':    '(min-width: 1681px)',
		'small-to-xlarge':  '(min-width: 481px) and (max-width: 1680px)'
	});

	$window.on('load', function() {
		window.setTimeout(function() {
			$body.removeClass('is-preload');
		}, 100);
	});

	var resizeTimeout;
	$window.on('resize', function() {
		$body.addClass('is-resizing');
		clearTimeout(resizeTimeout);
		resizeTimeout = setTimeout(function() {
			$body.removeClass('is-resizing');
		}, 100);
	});

	if (!browser.canUse('object-fit') || browser.name == 'safari') {
		$('.image.object').each(function() {
			var $this = $(this),
				$img = $this.children('img');
			$img.css('opacity', '0');
			$this
				.css('background-image', 'url("' + $img.attr('src') + '")')
				.css('background-size', $img.css('object-fit') ? $img.css('object-fit') : 'cover')
				.css('background-position', $img.css('object-position') ? $img.css('object-position') : 'center');
		});
	}

	// Sidebar
	var $sidebar = $('#sidebar');

	// Oculto por defecto SOLO en tablets y teléfonos (<= 980px).
	// En PC/laptops (>= 981px) sale abierto al 100% de zoom.
	breakpoints.on('<=medium', function() {
		$sidebar.addClass('inactive');
	});

	breakpoints.on('>medium', function() {
		$sidebar.removeClass('inactive');
	});

	// Botón Toggle
	$('<a href="#sidebar" class="toggle" aria-label="Abrir o cerrar menú">Toggle</a>')
		.appendTo($sidebar)
		.on('click', function(event) {
			event.preventDefault();
			event.stopPropagation();
			$sidebar.toggleClass('inactive');
		});

	// Clic en enlaces dentro del sidebar (solo móvil/tablet)
	$sidebar.on('click', 'a', function(event) {
		if (breakpoints.active('>medium'))
			return;

		var $a = $(this),
			href = $a.attr('href'),
			target = $a.attr('target');

		event.preventDefault();
		event.stopPropagation();

		if (!href || href == '#' || href == '')
			return;

		$sidebar.addClass('inactive');

		setTimeout(function() {
			if (target == '_blank')
				window.open(href);
			else
				window.location.href = href;
		}, 350);
	});

	$sidebar.on('click touchend touchstart touchmove', function(event) {
		if (breakpoints.active('>medium'))
			return;
		event.stopPropagation();
	});

	$body.on('click touchend', function(event) {
		if (breakpoints.active('>medium'))
			return;
		$sidebar.addClass('inactive');
	});

})(jQuery);