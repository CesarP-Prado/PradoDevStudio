/**
 * Adaptador estático para GitHub Pages.
 * Cuando no hay servidor Node.js activo, ejecuta en el navegador la misma lógica
 * de Clean Architecture (cruce O(n+m) con Map, caché TTL en memoria y persistencia localStorage).
 */
(function (global) {
  const STORAGE_KEY = 'pds_github_pages_db_v1';

  const SEED_DATA = {
    clients: [
      { id: 101, nombre: 'Baja Fresh Logistics', sector: 'Logística y Transporte', contacto: 'contacto@bajafresh.mx', ltv: 145000, cac: 4200 },
      { id: 102, nombre: 'Café Artesanal Noroeste', sector: 'Comercio Electrónico', contacto: 'hola@cafeartesanal.mx', ltv: 98000, cac: 3100 },
      { id: 103, nombre: 'Clínica Dental Sonrisa BC', sector: 'Salud', contacto: 'admin@sonrisabc.mx', ltv: 112000, cac: 3600 },
      { id: 104, nombre: 'TechParts Tijuana', sector: 'Manufactura', contacto: 'ti@techparts.mx', ltv: 180000, cac: 4800 }
    ],
    projects: [
      { id: 1, codigo: 'PDS-2026-001', titulo: 'Portal de Rastreo y Cotización Logística', clienteId: 101, tipo: 'SISTEMA_MEDIDA', estado: 'ENTREGADO', progreso: 100, costoEstimado: 68500, latenciaMs: 11, fechaEntrega: '2026-11-28' },
      { id: 2, codigo: 'PDS-2026-002', titulo: 'Tienda Online y Catálogo Artesanal', clienteId: 102, tipo: 'ECOMMERCE', estado: 'VALIDACION', progreso: 92, costoEstimado: 54000, latenciaMs: 9, fechaEntrega: '2026-12-10' },
      { id: 3, codigo: 'PDS-2026-003', titulo: 'Agenda Clínica y Expediente Digital', clienteId: 103, tipo: 'WEB_CORPORATIVA', estado: 'EN_DESARROLLO', progreso: 78, costoEstimado: 42000, latenciaMs: 12, fechaEntrega: '2026-12-18' },
      { id: 4, codigo: 'PDS-2026-004', titulo: 'API REST de Inventario en Tiempo Real', clienteId: 104, tipo: 'API_BACKEND', estado: 'ENTREGADO', progreso: 100, costoEstimado: 61200, latenciaMs: 8, fechaEntrega: '2026-11-30' }
    ],
    quotes: [
      { id: 'COT-9001', clienteNombre: 'Café Artesanal Noroeste', solucion: 'ECOMMERCE', solucionNombre: 'Tienda Online / Marketplace', modulos: ['pagos', 'inventario', 'panel_metricas'], nivelSeguridad: 'ALTO', urgencia: 'ESTANDAR', costoTotal: 54000, semanasEstimadas: 7, fecha: '2026-12-01T18:30:00.000Z' }
    ],
    validationChecks: [
      { id: 'ISO-FUNC-01', pilar: 'Funcionalidad', criterio: 'Cotizador dinámico y persistencia de proyectos sin errores de cálculo', estado: 'APROBADO', evidencia: 'Pruebas unitarias e integración HTTP 100% aprobadas' },
      { id: 'ISO-PERF-02', pilar: 'Eficiencia de Desempeño', criterio: 'Complejidad O(n+m) con Map y caché TTL en memoria (< 15 ms por respuesta)', estado: 'APROBADO', evidencia: 'Latencia promedio medida < 4 ms en caché HIT' },
      { id: 'ISO-RELI-03', pilar: 'Confiabilidad', criterio: 'Validación estricta de entradas HTTP 400/404 y manejo seguro de fallos', estado: 'APROBADO', evidencia: 'Controlador desacoplado con respuestas JSON estandarizadas' },
      { id: 'ISO-USAB-04', pilar: 'Usabilidad y UX', criterio: 'Test de los 5 segundos superado y diseño responsivo multi-dispositivo', estado: 'APROBADO', evidencia: 'Interfaz clara con identidad institucional Prado Dev Studio' },
      { id: 'ISO-SEC-05', pilar: 'Seguridad', criterio: 'Sanitización XSS en DOM, cabeceras de seguridad HTTP y sin SQL/JSON injection', estado: 'APROBADO', evidencia: 'Cabeceras X-Content-Type-Options y escape estricto en cliente' },
      { id: 'ISO-MAINT-06', pilar: 'Mantenibilidad', criterio: 'Clean Architecture (Controller - Service - Repository) y suite de pruebas automatizadas', estado: 'APROBADO', evidencia: 'Módulos independientes con cobertura funcional verificada' }
    ]
  };

  const SOLUCIONES = {
    WEB_CORPORATIVA: { nombre: 'Sitio Web Corporativo', baseCosto: 22000, semanasBase: 3 },
    ECOMMERCE: { nombre: 'Tienda Online / Marketplace', baseCosto: 38000, semanasBase: 5 },
    API_BACKEND: { nombre: 'API REST & Microservicios', baseCosto: 34000, semanasBase: 4 },
    SISTEMA_MEDIDA: { nombre: 'Sistema Empresarial a Medida', baseCosto: 52000, semanasBase: 6 }
  };

  const MODULOS = {
    auth_jwt: { nombre: 'Autenticación Segura & Roles', costo: 5500, semanas: 1 },
    pagos: { nombre: 'Pasarela de Pagos & Facturación', costo: 8500, semanas: 1 },
    inventario: { nombre: 'Control de Inventarios en Tiempo Real', costo: 7000, semanas: 1 },
    panel_metricas: { nombre: 'Dashboard Analítico KPIs', costo: 6500, semanas: 1 },
    notificaciones: { nombre: 'Alertas Correo & WebSockets', costo: 4500, semanas: 0.5 }
  };

  const SEGURIDAD = { ESTANDAR: 1.0, ALTO: 1.12, ENTERPRISE: 1.25 };
  const URGENCIA = {
    ESTANDAR: { factorCosto: 1.0, factorTiempo: 1.0 },
    PRIORITARIO: { factorCosto: 1.18, factorTiempo: 0.75 }
  };

  const quoteCache = new Map();
  const cacheStats = { hits: 0, misses: 0 };
  const TTL_MS = 15 * 60 * 1000;

  function loadState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) { /* ignore storage errors */ }
    return JSON.parse(JSON.stringify(SEED_DATA));
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) { /* ignore storage errors */ }
  }

  function calculateQuote(input = {}) {
    const t0 = performance.now();
    const sol = SOLUCIONES[input.solucion];
    if (!sol) throw new Error('Tipo de solución inválido o no especificado.');
    const modulos = Array.isArray(input.modulos) ? [...new Set(input.modulos)] : [];
    const nivelSeguridad = input.nivelSeguridad || 'ESTANDAR';
    const urgencia = input.urgencia || 'ESTANDAR';
    const clienteNombre = String(input.clienteNombre || 'Cliente Prospecto').trim().slice(0, 80);

    const cacheKey = JSON.stringify({
      solucion: input.solucion,
      modulos: [...modulos].sort(),
      nivelSeguridad,
      urgencia
    });
    const now = Date.now();
    const cached = quoteCache.get(cacheKey);
    if (cached && now - cached.timestamp < TTL_MS) {
      cacheStats.hits += 1;
      return {
        ...cached.result,
        clienteNombre,
        telemetria: {
          cacheHit: true,
          tiempoComputoMs: Number((performance.now() - t0).toFixed(3)),
          ttlSegundos: 900,
          complejidad: 'O(1) Cache Lookup'
        }
      };
    }

    cacheStats.misses += 1;
    let subtotal = sol.baseCosto;
    let semanas = sol.semanasBase;
    const detalleModulos = modulos.map((k) => {
      const m = MODULOS[k];
      subtotal += m.costo;
      semanas += m.semanas;
      return { codigo: k, nombre: m.nombre, costo: m.costo };
    });

    const factorSeg = SEGURIDAD[nivelSeguridad] || 1.0;
    const factorUrg = URGENCIA[urgencia] || URGENCIA.ESTANDAR;
    const costoTotal = Math.round(subtotal * factorSeg * factorUrg.factorCosto);
    const semanasEstimadas = Math.max(2, Math.ceil(semanas * factorUrg.factorTiempo));

    const result = {
      solucion: input.solucion,
      solucionNombre: sol.nombre,
      modulos,
      detalleModulos,
      nivelSeguridad,
      urgencia,
      subtotalBase: subtotal,
      costoTotal,
      semanasEstimadas
    };
    quoteCache.set(cacheKey, { timestamp: now, result });

    return {
      ...result,
      clienteNombre,
      telemetria: {
        cacheHit: false,
        tiempoComputoMs: Number((performance.now() - t0).toFixed(3)),
        ttlSegundos: 900,
        complejidad: 'O(k) Cálculo + Almacenamiento Map'
      }
    };
  }

  async function handle(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const body = options.body ? JSON.parse(options.body) : {};
    const parsedUrl = new URL(url, 'https://cesarp-prado.github.io');
    const path = parsedUrl.pathname;
    const state = loadState();

    if (method === 'GET' && path === '/api/clients') {
      return { items: state.clients };
    }

    if (method === 'GET' && path === '/api/projects') {
      const t0 = performance.now();
      const mapaClientes = new Map(state.clients.map((c) => [c.id, c]));
      let items = state.projects.map((p) => {
        const cli = mapaClientes.get(p.clienteId);
        return {
          ...p,
          nombreCliente: cli ? cli.nombre : 'Cliente no asignado',
          sectorCliente: cli ? cli.sector : 'N/A'
        };
      });
      const estado = parsedUrl.searchParams.get('estado');
      const q = parsedUrl.searchParams.get('q');
      if (estado && estado !== 'TODOS') items = items.filter((p) => p.estado === estado);
      if (q) {
        const term = q.toLowerCase();
        items = items.filter((p) =>
          p.titulo.toLowerCase().includes(term) ||
          p.codigo.toLowerCase().includes(term) ||
          p.nombreCliente.toLowerCase().includes(term)
        );
      }
      return {
        items,
        meta: {
          total: items.length,
          complexity: 'O(n + m)',
          durationMs: Number((performance.now() - t0).toFixed(3))
        }
      };
    }

    if (method === 'POST' && path === '/api/projects') {
      const maxId = state.projects.reduce((m, p) => Math.max(m, p.id), 0);
      const nextId = maxId + 1;
      const newProj = {
        id: nextId,
        codigo: `PDS-2026-${String(nextId).padStart(3, '0')}`,
        titulo: String(body.titulo || '').trim(),
        clienteId: Number(body.clienteId),
        tipo: 'WEB_CORPORATIVA',
        estado: 'EN_DESARROLLO',
        progreso: 25,
        costoEstimado: Number(body.costoEstimado || 45000),
        latenciaMs: 10,
        fechaEntrega: '2026-12-20'
      };
      state.projects.push(newProj);
      saveState(state);
      return { item: newProj };
    }

    const patchProj = path.match(/^\/api\/projects\/(\d+)\/status$/);
    if (method === 'PATCH' && patchProj) {
      const id = Number(patchProj[1]);
      const progMap = { COTIZADO: 15, EN_DESARROLLO: 65, VALIDACION: 90, ENTREGADO: 100 };
      const proj = state.projects.find((p) => p.id === id);
      if (!proj) throw new Error('Proyecto no encontrado.');
      proj.estado = body.estado;
      proj.progreso = progMap[body.estado] ?? proj.progreso;
      saveState(state);
      return { item: proj };
    }

    if (method === 'GET' && path === '/api/quotes') {
      return { items: state.quotes };
    }

    if (method === 'POST' && path === '/api/quotes/preview') {
      return calculateQuote(body);
    }

    if (method === 'POST' && path === '/api/quotes') {
      const computed = calculateQuote(body);
      const quote = {
        id: `COT-${Math.floor(1000 + Math.random() * 9000)}`,
        clienteNombre: computed.clienteNombre,
        solucion: computed.solucion,
        solucionNombre: computed.solucionNombre,
        modulos: computed.modulos,
        nivelSeguridad: computed.nivelSeguridad,
        urgencia: computed.urgencia,
        costoTotal: computed.costoTotal,
        semanasEstimadas: computed.semanasEstimadas,
        fecha: new Date().toISOString()
      };
      state.quotes.unshift(quote);
      saveState(state);
      return { quote, detalleModulos: computed.detalleModulos, subtotalBase: computed.subtotalBase, telemetria: computed.telemetria };
    }

    if (method === 'GET' && path === '/api/metrics') {
      const avgCac = Math.round(state.clients.reduce((a, c) => a + c.cac, 0) / state.clients.length);
      const avgLtv = Math.round(state.clients.reduce((a, c) => a + c.ltv, 0) / state.clients.length);
      const avgLat = Number((state.projects.reduce((a, p) => a + (p.latenciaMs || 10), 0) / state.projects.length).toFixed(1));
      const aprobados = state.validationChecks.filter((c) => c.estado === 'APROBADO').length;
      const totalCache = cacheStats.hits + cacheStats.misses;
      return {
        propuestaValor: {
          test5SegundosAprobacionPct: 94,
          ctrVsCompetenciaPct: 18.4,
          cacPromedioMxn: avgCac,
          ltvPromedioMxn: avgLtv,
          ratioLtvCac: Number((avgLtv / avgCac).toFixed(1))
        },
        rendimientoArquitectura: {
          latenciaPromedioMs: avgLat,
          mejoraLatenciaSqlPct: 97.1,
          complejidadCruce: 'O(n + m)',
          cache: {
            hits: cacheStats.hits,
            misses: cacheStats.misses,
            entries: quoteCache.size,
            hitRatePct: totalCache === 0 ? 0 : Number(((cacheStats.hits / totalCache) * 100).toFixed(1))
          }
        },
        validacionFinal: {
          totalCriterios: state.validationChecks.length,
          aprobados,
          cumplimientoPct: Math.round((aprobados / state.validationChecks.length) * 100)
        },
        checks: state.validationChecks
      };
    }

    const patchCheck = path.match(/^\/api\/checks\/([A-Za-z0-9-]+)$/);
    if (method === 'PATCH' && patchCheck) {
      const chk = state.validationChecks.find((v) => v.id === patchCheck[1]);
      if (!chk) throw new Error('Criterio no encontrado.');
      chk.estado = body.estado;
      saveState(state);
      return { item: chk };
    }

    throw new Error('Operación no soportada en modo estático.');
  }

  global.StaticBackendAdapter = { handle };
})(window);
