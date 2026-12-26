/**
 * Uryon Web Adapter v1.1
 * Puente desacoplado entre Uryon Accounting (data/productos_web.json) y la tienda estática.
 * - Multi-rubro: secciones, categorías, marcas y variantes 100% dinámicas.
 * - Agrupa variantes planas de Uryon por `codigo_modelo` (`grupo_padre`).
 * - Replica el motor de promociones, cupones y descuento por pago en divisas (anti-choque) de Uryon.
 * - Si aún no existe `data/productos_web.json`, usa `window.productosData` (productos.js) como respaldo.
 */
(function (global) {
    'use strict';

    const DEFAULT_CONFIG = {
        jsonPath: 'data/productos_web.json',
        negocio: 'KGH Collection',
        telefono: '584121311937',
        tasa_bcv: parseFloat(localStorage.getItem('tasaBCV')) || 45.50,
        secciones: [],
        descuento_divisas_activo: false,
        descuento_divisas_pct: 0,
        descuento_divisas_modo: 'SOLO_100_USD',
        descuento_divisas_canales: ['EFECTIVO_USD', 'ZELLE', 'BINANCE'],
        descuento_divisas_anti_choque: true,
        cupones: []
    };

    const MAPA_COLORES_HEX = {
        'negro': '#111111', 'negra': '#111111', 'negros': '#111111',
        'blanco': '#f8f8f8', 'blanca': '#f8f8f8', 'blancos': '#f8f8f8', 'blanco satinado': '#f0f0f0',
        'rojo': '#c92a2a', 'roja': '#c92a2a', 'rojos': '#c92a2a',
        'vino': '#6b1d2f', 'vinotinto': '#6b1d2f', 'vino tinto': '#6b1d2f',
        'azul': '#1c5db5', 'azul oscuro': '#132a63', 'azul marino': '#132a63',
        'azul claro': '#5ea3e8', 'azul cielo': '#67b7e1', 'azul agua': '#5ac8d8', 'azul agua claro': '#74d4e0',
        'celeste': '#87ceeb', 'turquesa': '#2ec4b6', 'turqueza': '#2ec4b6', 'verde turquesa': '#36b5a5',
        'verde': '#2b7a3d', 'verde militar': '#4b5320', 'verde manzana': '#76c442', 'verde manzana claro': '#7ee97a',
        'amarillo': '#eab308', 'mostaza': '#d4a017', 'dorado': '#d4af37', 'dorada': '#d4af37', 'champagne': '#d6c18b', 'champage': '#d6c18b',
        'plateado': '#9ea3a8', 'plateados': '#9ea3a8', 'plata': '#b5b8bc', 'gris': '#777777', 'plomo': '#56595c', 'gris negro': '#2a2a2d',
        'rosa': '#f4a3b5', 'rosado': '#f4a3b5', 'rosada': '#f4a3b5', 'rosa palo': '#d8a1a6', 'rosa vieja': '#c4848e',
        'fucsia': '#d91b7a', 'lila': '#b87cd6', 'morado': '#6f32a8',
        'naranja': '#e86f2c', 'coral': '#f07167', 'ladrillo': '#b84a39',
        'marron': '#6f4225', 'marrón': '#6f4225', 'cafe': '#5c3a21', 'café': '#5c3a21', 'bronce': '#a96334',
        'beige': '#d2b48c', 'nude': '#dfb8a3', 'crema': '#efe6d5', 'camel': '#c19a6b',
        'tornasol': '#8b6a9e', 'unico': '#888888', 'único': '#888888'
    };

    function round2(n) {
        return Math.round(((Number(n) || 0) + Number.EPSILON) * 100) / 100;
    }

    function hoyLocalISO() {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function slugify(txt) {
        return String(txt || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
    }

    function capitalizarTexto(txt) {
        const s = String(txt || '').trim();
        if (!s) return '';
        return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
    }

    function limpiarTelefonoWA(tel) {
        const soloDigitos = String(tel || '').replace(/\D+/g, '');
        if (!soloDigitos) return DEFAULT_CONFIG.telefono;
        if (soloDigitos.startsWith('580') && soloDigitos.length >= 13) {
            return '58' + soloDigitos.slice(3);
        }
        if (soloDigitos.startsWith('0') && soloDigitos.length === 11) {
            return '58' + soloDigitos.slice(1);
        }
        return soloDigitos;
    }

    function resolverHexColor(nombreColor, hexExplicito) {
        if (hexExplicito && /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(String(hexExplicito).trim())) {
            return String(hexExplicito).trim();
        }
        const clave = String(nombreColor || '').trim().toLowerCase().replace(/\s+\d+$/, '');
        if (MAPA_COLORES_HEX[clave]) return MAPA_COLORES_HEX[clave];
        for (const [k, hex] of Object.entries(MAPA_COLORES_HEX)) {
            if (clave.includes(k)) return hex;
        }
        return '#8a8168';
    }

    function normalizarRutaImagen(ruta) {
        if (!ruta || typeof ruta !== 'string') return '';
        const limpia = ruta.trim();
        if (!limpia) return '';
        if (limpia.startsWith('data:') || limpia.startsWith('http://') || limpia.startsWith('https://')) {
            return limpia;
        }
        return limpia.replace(/^\.\//, '');
    }

    function normalizarCanalesDivisas(raw) {
        const validos = ['EFECTIVO_USD', 'ZELLE', 'BINANCE'];
        const arr = Array.isArray(raw)
            ? raw.map(x => String(x || '').trim().toUpperCase())
            : String(raw || 'EFECTIVO_USD,ZELLE,BINANCE').split(',').map(x => x.trim().toUpperCase());
        return validos.filter(c => arr.includes(c));
    }

    function clasificarCanalDivisa(metodoRaw) {
        const m = String(metodoRaw || '').toUpperCase();
        if (m.includes('ZELLE')) return 'ZELLE';
        if (m.includes('BINANCE') || m.includes('USDT')) return 'BINANCE';
        if ((m.includes('EFECTIVO') && (m.includes('USD') || m.includes('$') || m.includes('DIVISA'))) ||
            (m.includes('DIVISA') && !m.includes('BS'))) {
            return 'EFECTIVO_USD';
        }
        return '';
    }

    function extraerFotosUryon(item) {
        const lista = [];
        const candidatos = [
            ...(Array.isArray(item.fotos_archivos) ? item.fotos_archivos : []),
            ...(Array.isArray(item.fotos_enlaces) ? item.fotos_enlaces : []),
            ...(Array.isArray(item.imagenes) ? item.imagenes : []),
            ...(Array.isArray(item.fotos_base64) ? item.fotos_base64 : []),
            item.imagen_url || item.imagen || ''
        ];
        candidatos.forEach(src => {
            const norm = normalizarRutaImagen(src);
            if (norm && !lista.includes(norm)) lista.push(norm);
        });
        return lista;
    }

    function construirCatalogoDesdeUryon(payload) {
        const hoy = hoyLocalISO();
        const gruposMap = new Map();
        const productosRaw = Array.isArray(payload.productos) ? payload.productos : [];

        productosRaw.forEach((row, idx) => {
            const sku = String(row.sku || `SKU-${idx + 1}`).trim().toUpperCase();
            const codigoModelo = String(row.codigo_modelo || row.grupo_padre || sku).trim().toUpperCase();
            const seccion = String(row.seccion_tipo || row.genero || 'GENERAL').trim().toUpperCase();
            const categoria = String(row.categoria || 'General').trim();
            const marca = String(row.marca || 'Genérica').trim();
            const color = String(row.color || '').trim();
            const talla = String(row.talla_version || row.talla || '').trim();
            const varianteTxt = String(row.variante || row.variante_atributos || '').trim();
            const stock = Math.max(0, parseInt(row.stock, 10) || 0);

            const precioRegular = round2(row.precio_usd ?? row.precio_base_usd ?? 0);
            let promoPct = round2(row.promo_pct || 0);
            let promoNombre = String(row.promo_nombre || '').trim();
            const promoFin = String(row.promo_fecha_fin || '').trim().slice(0, 10);

            if (promoPct > 0 && promoFin && hoy > promoFin) {
                promoPct = 0;
                promoNombre = '';
            }

            const precioFinal = promoPct > 0
                ? round2(precioRegular * (1 - promoPct / 100))
                : round2(row.precio_final_usd ?? precioRegular);

            const fotosVariante = extraerFotosUryon(row);

            const varianteObj = {
                producto_id: row.id ?? sku,
                sku,
                color: color || 'Único',
                colorHex: resolverHexColor(color, row.color_hex),
                talla: talla || (varianteTxt && !color ? varianteTxt : 'Única'),
                variante: varianteTxt,
                stock,
                disponible: stock > 0,
                precio_usd: precioRegular,
                promo_pct: promoPct,
                promo_nombre: promoNombre,
                precio_final_usd: precioFinal,
                iva_pct: round2(row.iva_pct ?? 16),
                fotos: fotosVariante,
                imagen: fotosVariante[0] || ''
            };

            if (!gruposMap.has(codigoModelo)) {
                const catSlug = slugify(categoria);
                const secSlug = slugify(seccion);
                gruposMap.set(codigoModelo, {
                    id: codigoModelo,
                    codigo_modelo: codigoModelo,
                    nombre: String(row.nombre || codigoModelo).trim(),
                    descripcion: String(row.descripcion || row.nombre || '').trim(),
                    marca,
                    categoria,
                    categoria_slug: catSlug,
                    seccion,
                    seccion_slug: secSlug,
                    categoria_compuesta: secSlug && secSlug !== 'general' ? `${secSlug}-${catSlug}` : catSlug,
                    variantes: [],
                    fotos: [],
                    imagen: '',
                    stock_total: 0,
                    precio_usd: precioRegular,
                    precio_final_usd: precioFinal,
                    precioTachado: promoPct > 0 ? precioRegular : null,
                    promo_pct: promoPct,
                    promo_nombre: promoNombre,
                    detalles: []
                });
            }

            const grp = gruposMap.get(codigoModelo);
            grp.variantes.push(varianteObj);
            grp.stock_total += stock;

            fotosVariante.forEach(f => {
                if (!grp.fotos.includes(f)) grp.fotos.push(f);
            });
            if (!grp.imagen && fotosVariante[0]) {
                grp.imagen = fotosVariante[0];
            }

            if (precioFinal > 0 && (grp.precio_final_usd === 0 || precioFinal < grp.precio_final_usd)) {
                grp.precio_final_usd = precioFinal;
                grp.precio_usd = precioRegular;
            }
            if (promoPct > grp.promo_pct) {
                grp.promo_pct = promoPct;
                grp.promo_nombre = promoNombre;
                grp.precioTachado = precioRegular;
            }
        });

        return Array.from(gruposMap.values()).map(grp => {
            if (!grp.imagen) grp.imagen = 'images/default.jpg';

            const coloresUnicos = [];
            const coloresVistos = new Set();
            const tallasUnicas = [];

            grp.variantes.forEach(v => {
                const cKey = v.color.toLowerCase();
                if (!coloresVistos.has(cKey)) {
                    coloresVistos.add(cKey);
                    coloresUnicos.push({
                        nombre: v.color,
                        hex: v.colorHex,
                        foto: v.imagen || grp.imagen
                    });
                }
                if (v.talla && !tallasUnicas.includes(v.talla)) {
                    tallasUnicas.push(v.talla);
                }
            });

            grp.colores = coloresUnicos;
            grp.tallas = tallasUnicas;
            grp.precio = grp.precio_final_usd;
            grp.detalles = [
                `Código: ${grp.codigo_modelo}`,
                `Categoría: ${grp.categoria}`,
                grp.marca && !['sin marca', 'genérica', 'generica'].includes(grp.marca.toLowerCase()) ? `Marca: ${grp.marca}` : null,
                grp.seccion && grp.seccion !== 'GENERAL' ? `Sección: ${capitalizarTexto(grp.seccion)}` : null,
                `Stock disponible: ${grp.stock_total} ud(s)`
            ].filter(Boolean);

            return grp;
        });
    }

    function construirCatalogoDesdeLegacy(listaLegacy) {
        const usados = new Set();
        return (listaLegacy || []).map((p, idx) => {
            let idBase = String(p.id || `LEG-${idx + 1}`).trim();
            if (usados.has(idBase)) idBase = `${idBase}-${idx + 1}`;
            usados.add(idBase);

            const catRaw = String(p.categoria || 'general').trim();
            const partes = catRaw.split('-');
            let seccion = 'GENERAL';
            let categoria = catRaw;
            if (partes.length >= 2) {
                seccion = partes[0].toUpperCase();
                categoria = partes.slice(1).join(' ');
                categoria = capitalizarTexto(categoria);
            } else if (catRaw) {
                categoria = capitalizarTexto(catRaw);
            }

            const precio = round2(p.precio || 0);
            const tachado = p.precioTachado ? round2(p.precioTachado) : null;
            const promoPct = (tachado && tachado > precio) ? Math.round(100 - (precio * 100) / tachado) : 0;

            const fotos = [];
            if (p.imagen) fotos.push(normalizarRutaImagen(p.imagen));
            if (Array.isArray(p.fotosExtras)) {
                p.fotosExtras.forEach(f => {
                    const n = normalizarRutaImagen(f);
                    if (n && !fotos.includes(n)) fotos.push(n);
                });
            }

            const variantes = [];
            const coloresArr = Array.isArray(p.colores) && p.colores.length > 0
                ? p.colores
                : [{ nombre: 'Único', hex: '#8a8168', foto: p.imagen, stock: p.stock || 1 }];

            coloresArr.forEach((c, cIdx) => {
                const cNom = String(c.nombre || 'Único').trim().replace(/^,+/, '');
                const cHex = resolverHexColor(cNom, c.hex);
                const cFoto = normalizarRutaImagen(c.foto || p.imagen || fotos[0] || '');
                if (cFoto && !fotos.includes(cFoto)) fotos.push(cFoto);

                const tallasLista = (Array.isArray(c.tallas) && c.tallas.length > 0)
                    ? c.tallas
                    : (Array.isArray(p.tallas) && p.tallas.length > 0 ? p.tallas : ['Única']);

                tallasLista.forEach((t, tIdx) => {
                    const tNom = (typeof t === 'object' && t !== null) ? String(t.nombre || 'Única').trim() : String(t || 'Única').trim();
                    const stk = (typeof t === 'object' && t !== null && t.stock !== undefined)
                        ? Math.max(0, parseInt(t.stock, 10) || 0)
                        : Math.max(0, parseInt(c.stock ?? p.stock ?? 1, 10) || 0);

                    variantes.push({
                        producto_id: `${idBase}-${cIdx + 1}-${tIdx + 1}`,
                        sku: `${idBase.toUpperCase()}-${slugify(cNom).slice(0, 3).toUpperCase() || 'C' + cIdx}-${slugify(tNom).slice(0, 4).toUpperCase() || 'T' + tIdx}`,
                        color: cNom || 'Único',
                        colorHex: cHex,
                        talla: tNom || 'Única',
                        variante: `${cNom || 'Único'} · ${tNom || 'Única'}`,
                        stock: stk,
                        disponible: stk > 0,
                        precio_usd: tachado || precio,
                        promo_pct: promoPct,
                        promo_nombre: promoPct > 0 ? `Oferta (-${promoPct}%)` : '',
                        precio_final_usd: precio,
                        iva_pct: 16,
                        fotos: cFoto ? [cFoto] : fotos.slice(0, 1),
                        imagen: cFoto || fotos[0] || 'images/default.jpg'
                    });
                });
            });

            const stockTotal = variantes.reduce((acc, v) => acc + v.stock, 0);
            const coloresUnicos = [];
            const vistos = new Set();
            variantes.forEach(v => {
                const k = v.color.toLowerCase();
                if (!vistos.has(k)) {
                    vistos.add(k);
                    coloresUnicos.push({ nombre: v.color, hex: v.colorHex, foto: v.imagen });
                }
            });

            return {
                id: idBase,
                codigo_modelo: idBase.toUpperCase(),
                nombre: String(p.nombre || idBase).trim(),
                descripcion: String(p.descripcion || p.nombre || '').trim(),
                marca: String(p.marca || 'Genérica').trim(),
                categoria,
                categoria_slug: slugify(categoria),
                seccion,
                seccion_slug: slugify(seccion),
                categoria_compuesta: slugify(catRaw),
                variantes,
                colores: coloresUnicos,
                tallas: [...new Set(variantes.map(v => v.talla))],
                fotos,
                imagen: fotos[0] || 'images/default.jpg',
                stock_total: stockTotal,
                precio_usd: tachado || precio,
                precio_final_usd: precio,
                precio,
                precioTachado: tachado,
                promo_pct: promoPct,
                promo_nombre: promoPct > 0 ? `Oferta (-${promoPct}%)` : '',
                detalles: Array.isArray(p.detalles) && p.detalles.length ? p.detalles : [
                    `Categoría: ${categoria}`,
                    `Stock disponible: ${stockTotal} ud(s)`
                ]
            };
        });
    }

    function construirTaxonomia(productos, seccionesConfig) {
        const mapa = new Map();

        (seccionesConfig || []).forEach(sec => {
            const s = String(sec || '').trim().toUpperCase();
            if (s) mapa.set(s, { nombre: s, slug: slugify(s), categorias: new Map(), total: 0 });
        });

        productos.forEach(p => {
            const sec = p.seccion || 'GENERAL';
            if (!mapa.has(sec)) {
                mapa.set(sec, { nombre: sec, slug: slugify(sec), categorias: new Map(), total: 0 });
            }
            const nodoSec = mapa.get(sec);
            nodoSec.total += 1;

            const catKey = p.categoria_slug || 'general';
            if (!nodoSec.categorias.has(catKey)) {
                nodoSec.categorias.set(catKey, {
                    nombre: p.categoria,
                    slug: catKey,
                    paramCat: sec !== 'GENERAL' ? `${nodoSec.slug}-${catKey}` : catKey,
                    imagen: p.imagen,
                    total: 0
                });
            }
            nodoSec.categorias.get(catKey).total += 1;
        });

        return Array.from(mapa.values())
            .filter(s => s.total > 0)
            .map(s => ({
                nombre: s.nombre,
                slug: s.slug,
                total: s.total,
                categorias: Array.from(s.categorias.values()).sort((a, b) => a.nombre.localeCompare(b.nombre))
            }));
    }

    function itemCalificaParaAlcance(meta, alcanceTipo, alcanceValor) {
        const tipo = String(alcanceTipo || 'TODOS').trim().toUpperCase();
        const val = String(alcanceValor || '').trim().toUpperCase();
        if (tipo === 'TODOS' || !val) return true;
        if (tipo === 'CATEGORIA') return String(meta.categoria || '').trim().toUpperCase() === val;
        if (tipo === 'MARCA') return String(meta.marca || '').trim().toUpperCase() === val;
        if (tipo === 'GENERO' || tipo === 'SECCION') {
            return String(meta.seccion || meta.genero || '').trim().toUpperCase() === val;
        }
        if (tipo === 'PRODUCTO') {
            const sku = String(meta.sku || '').trim().toUpperCase();
            const mod = String(meta.codigo_modelo || '').trim().toUpperCase();
            const pid = String(meta.producto_id || meta.id || '').trim().toUpperCase();
            return sku === val || mod === val || pid === val;
        }
        return false;
    }

    const UryonStore = {
        fuente: 'ninguna',
        cargado: false,
        generadoEn: '',
        config: { ...DEFAULT_CONFIG },
        productos: [],
        taxonomia: [],
        _promesaCarga: null,

        slugify,
        capitalizarTexto,
        resolverHexColor,
        limpiarTelefonoWA,
        clasificarCanalDivisa,

        async init(jsonPathPersonalizado) {
            if (this._promesaCarga) return this._promesaCarga;
            const url = jsonPathPersonalizado || this.config.jsonPath;

            this._promesaCarga = (async () => {
                let payloadUryon = null;
                try {
                    const res = await fetch(`${url}?v=${Date.now()}`, { cache: 'no-store' });
                    if (res.ok) {
                        const data = await res.json();
                        if (data && Array.isArray(data.productos) && data.productos.length > 0) {
                            payloadUryon = data;
                        }
                    }
                } catch (err) {
                    // Respaldo automático a productos.js si aún no se ha publicado data/productos_web.json
                }

                if (payloadUryon) {
                    this.fuente = 'uryon_json';
                    this.generadoEn = payloadUryon.generado_en || '';
                    this.config = {
                        ...DEFAULT_CONFIG,
                        negocio: payloadUryon.negocio || DEFAULT_CONFIG.negocio,
                        telefono: limpiarTelefonoWA(payloadUryon.telefono || DEFAULT_CONFIG.telefono),
                        tasa_bcv: parseFloat(payloadUryon.tasa_bcv) > 0
                            ? parseFloat(payloadUryon.tasa_bcv)
                            : DEFAULT_CONFIG.tasa_bcv,
                        secciones: Array.isArray(payloadUryon.secciones) ? payloadUryon.secciones : [],
                        descuento_divisas_activo: Boolean(payloadUryon.descuento_divisas_activo),
                        descuento_divisas_pct: round2(payloadUryon.descuento_divisas_pct || 0),
                        descuento_divisas_modo: String(payloadUryon.descuento_divisas_modo || 'SOLO_100_USD').toUpperCase(),
                        descuento_divisas_canales: normalizarCanalesDivisas(payloadUryon.descuento_divisas_canales),
                        descuento_divisas_anti_choque: payloadUryon.descuento_divisas_anti_choque !== undefined
                            ? Boolean(payloadUryon.descuento_divisas_anti_choque)
                            : true,
                        cupones: Array.isArray(payloadUryon.cupones) ? payloadUryon.cupones : []
                    };
                    this.productos = construirCatalogoDesdeUryon(payloadUryon);
                    localStorage.setItem('tasaBCV', String(this.config.tasa_bcv));
                } else {
                    this.fuente = 'legacy_js';
                    const legacy = Array.isArray(global.productosData) ? global.productosData : [];
                    this.productos = construirCatalogoDesdeLegacy(legacy);
                }

                this.taxonomia = construirTaxonomia(this.productos, this.config.secciones);
                this.cargado = true;
                global.tasaCambioBCV = this.config.tasa_bcv;
                global.dispatchEvent(new CustomEvent('uryon:ready', { detail: this }));
                return this;
            })();

            return this._promesaCarga;
        },

        tieneOfertasActivas() {
            return this.productos.some(p => p.promo_pct > 0 || (p.precioTachado && p.precioTachado > p.precio_final_usd));
        },

        buscarProductoPorId(idOModelo) {
            const buscado = String(idOModelo || '').trim().toLowerCase();
            if (!buscado) return null;
            return this.productos.find(p =>
                String(p.id).toLowerCase() === buscado ||
                String(p.codigo_modelo).toLowerCase() === buscado ||
                p.variantes.some(v => String(v.sku).toLowerCase() === buscado)
            ) || null;
        },

        buscarVariante(producto, color, talla, skuPreferido) {
            if (!producto || !Array.isArray(producto.variantes) || producto.variantes.length === 0) return null;
            if (skuPreferido) {
                const porSku = producto.variantes.find(v => String(v.sku).toLowerCase() === String(skuPreferido).toLowerCase());
                if (porSku) return porSku;
            }
            const c = String(color || '').trim().toLowerCase();
            const t = String(talla || '').trim().toLowerCase();

            return producto.variantes.find(v =>
                (!c || v.color.toLowerCase() === c) &&
                (!t || v.talla.toLowerCase() === t)
            ) || producto.variantes.find(v => !c || v.color.toLowerCase() === c) || producto.variantes[0];
        },

        obtenerTallasPorColor(producto, colorNombre) {
            if (!producto || !Array.isArray(producto.variantes)) return [];
            const c = String(colorNombre || '').trim().toLowerCase();
            const filtradas = c
                ? producto.variantes.filter(v => v.color.toLowerCase() === c)
                : producto.variantes;
            return filtradas.length ? filtradas : producto.variantes;
        },

        filtrarPorParametroCat(catParam) {
            const raw = String(catParam || '').trim();
            if (!raw || ['todo', 'todos'].includes(raw.toLowerCase())) {
                return [...this.productos];
            }
            const slug = slugify(raw);

            if (slug === 'ofertas') {
                return this.productos.filter(p => p.promo_pct > 0 || (p.precioTachado && p.precioTachado > p.precio_final_usd));
            }

            if (slug.endsWith('-ofertas')) {
                const base = slug.slice(0, -'-ofertas'.length);
                return this.productos.filter(p => {
                    const esOferta = p.promo_pct > 0 || (p.precioTachado && p.precioTachado > p.precio_final_usd);
                    if (!esOferta) return false;
                    return p.seccion_slug === base || p.categoria_slug === base || p.categoria_compuesta === base || p.categoria_compuesta.startsWith(base + '-');
                });
            }

            return this.productos.filter(p =>
                p.categoria_compuesta === slug ||
                p.seccion_slug === slug ||
                p.categoria_slug === slug ||
                p.categoria_compuesta.startsWith(slug + '-')
            );
        },

        obtenerTituloCategoria(catParam) {
            const raw = String(catParam || '').trim();
            if (!raw || ['todo', 'todos'].includes(raw.toLowerCase())) return 'Catálogo Completo';
            const slug = slugify(raw);
            if (slug === 'ofertas') return 'Ofertas y Promociones';

            for (const sec of this.taxonomia) {
                if (sec.slug === slug) return capitalizarTexto(sec.nombre);
                if (`${sec.slug}-ofertas` === slug) return `Ofertas · ${capitalizarTexto(sec.nombre)}`;
                for (const cat of sec.categorias) {
                    if (cat.paramCat === slug || cat.slug === slug) {
                        return sec.nombre !== 'GENERAL'
                            ? `${cat.nombre} · ${capitalizarTexto(sec.nombre)}`
                            : cat.nombre;
                    }
                }
            }
            return raw.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        },

        validarCupon(codigoRaw) {
            const codigo = String(codigoRaw || '').trim().toUpperCase().replace(/\s+/g, '');
            if (!codigo) return { ok: false, cupon: null, error: 'Ingresa un código de cupón.' };

            const cupon = (this.config.cupones || []).find(
                c => String(c.codigo || '').trim().toUpperCase() === codigo && (c.activo === undefined || Number(c.activo) === 1)
            );
            if (!cupon) {
                return { ok: false, cupon: null, error: `El cupón '${codigo}' no existe o está inactivo.` };
            }
            const exp = String(cupon.fecha_expiracion || '').trim().slice(0, 10);
            if (exp && exp < hoyLocalISO()) {
                return { ok: false, cupon: null, error: `El cupón '${codigo}' expiró el ${exp}.` };
            }
            return { ok: true, cupon, error: '' };
        },

        calcularResumenCarrito(carritoItems, codigoCupon = '', metodoPago = '') {
            const items = Array.isArray(carritoItems) ? carritoItems : [];
            const tasa = this.config.tasa_bcv || parseFloat(localStorage.getItem('tasaBCV')) || 45.50;

            const detallados = items.map(it => {
                const prod = this.buscarProductoPorId(it.codigo_modelo || it.id || it.sku);
                const vari = prod ? this.buscarVariante(prod, it.color, it.talla, it.sku) : null;
                const cant = Math.max(1, parseInt(it.cantidad, 10) || 1);

                const precioRegular = vari ? vari.precio_usd : round2(it.precio_regular_usd ?? it.precio_usd ?? it.precio ?? 0);
                const precioPromo = vari ? vari.precio_final_usd : round2(it.precio ?? precioRegular);
                const promoPct = vari ? vari.promo_pct : 0;
                const promoMotivo = vari ? vari.promo_nombre : '';

                const bruto = round2(precioRegular * cant);
                const subPreCupon = round2(precioPromo * cant);
                const descPromo = round2(Math.max(0, bruto - subPreCupon));

                return {
                    ...it,
                    id: (prod && prod.id) || it.id,
                    sku: (vari && vari.sku) || it.sku || it.id,
                    codigo_modelo: (prod && prod.codigo_modelo) || it.codigo_modelo || it.id,
                    nombre: (prod && prod.nombre) || it.nombre,
                    descripcion: (prod && prod.descripcion) || it.descripcion || '',
                    categoria: (prod && prod.categoria) || it.categoria || '',
                    marca: (prod && prod.marca) || it.marca || '',
                    seccion: (prod && prod.seccion) || it.seccion || '',
                    color: (vari && vari.color) || it.color || 'Único',
                    colorHex: (vari && vari.colorHex) || resolverHexColor(it.color),
                    talla: (vari && vari.talla) || it.talla || 'Única',
                    stock_disponible: vari ? vari.stock : 99,
                    cantidad: cant,
                    precio_regular_usd: precioRegular,
                    precio_unit_usd: precioPromo,
                    precio: precioPromo,
                    bruto_usd: bruto,
                    subtotal_pre_cupon: subPreCupon,
                    descuento_promo_usd: descPromo,
                    descuento_cupon_usd: 0,
                    descuento_divisa_usd: 0,
                    subtotal_final_usd: subPreCupon,
                    promo_pct: promoPct,
                    promo_motivo: promoMotivo,
                    imagen: it.imagen || (vari && vari.imagen) || (prod && prod.imagen) || 'images/default.jpg'
                };
            });

            const subtotalBrutoUsd = round2(detallados.reduce((a, x) => a + x.bruto_usd, 0));
            const descuentoPromosUsd = round2(detallados.reduce((a, x) => a + x.descuento_promo_usd, 0));

            let cuponAplicado = null;
            let cuponError = '';
            let descuentoCuponUsd = 0;

            if (String(codigoCupon || '').trim()) {
                const val = this.validarCupon(codigoCupon);
                if (!val.ok) {
                    cuponError = val.error;
                } else {
                    const cup = val.cupon;
                    const elegibles = detallados.filter(it =>
                        itemCalificaParaAlcance(it, cup.alcance_tipo, cup.alcance_valor)
                    );
                    if (elegibles.length === 0) {
                        cuponError = `El cupón '${cup.codigo}' aplica solo a ${cup.alcance_tipo} '${cup.alcance_valor}' y ningún producto del carrito califica.`;
                    } else {
                        const baseElegible = round2(elegibles.reduce((a, x) => a + x.subtotal_pre_cupon, 0));
                        if (String(cup.tipo_descuento || '').toUpperCase() === 'MONTO_USD') {
                            descuentoCuponUsd = Math.min(baseElegible, round2(cup.valor || 0));
                        } else {
                            const pctC = Math.max(0, Math.min(100, Number(cup.valor) || 0));
                            descuentoCuponUsd = round2(baseElegible * (pctC / 100));
                        }
                        cuponAplicado = cup;

                        let repartido = 0;
                        elegibles.forEach((it, idx) => {
                            const d = (idx === elegibles.length - 1)
                                ? round2(descuentoCuponUsd - repartido)
                                : round2(descuentoCuponUsd * (it.subtotal_pre_cupon / baseElegible));
                            repartido = round2(repartido + d);
                            it.descuento_cupon_usd = d;
                            it.subtotal_final_usd = round2(Math.max(0, it.subtotal_pre_cupon - d));
                        });
                    }
                }
            }

            let descuentoDivisasUsd = 0;
            const divisaInfo = {
                activo: this.config.descuento_divisas_activo,
                porcentaje_config: this.config.descuento_divisas_pct,
                canales_config: this.config.descuento_divisas_canales,
                aplicado: false,
                porcentaje: 0,
                motivo: '',
                bloqueado_por: ''
            };

            if (this.config.descuento_divisas_activo && this.config.descuento_divisas_pct > 0 && metodoPago) {
                const canal = clasificarCanalDivisa(metodoPago);
                const canalesOk = this.config.descuento_divisas_canales || [];
                const antiChoque = this.config.descuento_divisas_anti_choque;

                if (canal && canalesOk.includes(canal)) {
                    if (antiChoque && cuponAplicado) {
                        divisaInfo.bloqueado_por = 'No acumulable con cupón activo (regla anti-choque).';
                    } else {
                        const elegiblesDiv = detallados.filter(it => {
                            if (antiChoque && it.descuento_promo_usd > 0.005) return false;
                            return it.subtotal_final_usd > 0.005;
                        });
                        if (elegiblesDiv.length === 0) {
                            divisaInfo.bloqueado_por = 'Los artículos del carrito ya tienen promoción activa.';
                        } else {
                            const baseDiv = round2(elegiblesDiv.reduce((a, x) => a + x.subtotal_final_usd, 0));
                            const pctD = this.config.descuento_divisas_pct;
                            descuentoDivisasUsd = round2(baseDiv * (pctD / 100));
                            let rep = 0;
                            elegiblesDiv.forEach((it, idx) => {
                                const d = (idx === elegiblesDiv.length - 1)
                                    ? round2(descuentoDivisasUsd - rep)
                                    : round2(descuentoDivisasUsd * (it.subtotal_final_usd / baseDiv));
                                rep = round2(rep + d);
                                it.descuento_divisa_usd = d;
                                it.subtotal_final_usd = round2(Math.max(0, it.subtotal_final_usd - d));
                            });
                            divisaInfo.aplicado = descuentoDivisasUsd > 0;
                            divisaInfo.porcentaje = pctD;
                            divisaInfo.motivo = `Pago en Divisas (-${pctD}%)`;
                        }
                    }
                }
            }

            const totalUsd = round2(detallados.reduce((a, x) => a + x.subtotal_final_usd, 0));
            const descuentoTotalUsd = round2(descuentoPromosUsd + descuentoCuponUsd + descuentoDivisasUsd);
            const totalBs = round2(totalUsd * tasa);

            return {
                items: detallados,
                subtotalBrutoUsd,
                descuentoPromosUsd,
                descuentoCuponUsd,
                descuentoDivisasUsd,
                descuentoTotalUsd,
                totalUsd,
                totalBs,
                tasaBcv: tasa,
                cuponAplicado,
                cuponError,
                divisaInfo
            };
        }
    };

    global.UryonStore = UryonStore;
})(window);
