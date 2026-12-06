const crypto = require('node:crypto');

const CATALOGO_SOLUCIONES = {
  WEB_CORPORATIVA: { nombre: 'Sitio Web Corporativo', baseCosto: 22000, semanasBase: 3 },
  ECOMMERCE: { nombre: 'Tienda Online / Marketplace', baseCosto: 38000, semanasBase: 5 },
  API_BACKEND: { nombre: 'API REST & Microservicios', baseCosto: 34000, semanasBase: 4 },
  SISTEMA_MEDIDA: { nombre: 'Sistema Empresarial a Medida', baseCosto: 52000, semanasBase: 6 }
};

const CATALOGO_MODULOS = {
  auth_jwt: { nombre: 'Autenticación Segura & Roles', costo: 5500, semanas: 1 },
  pagos: { nombre: 'Pasarela de Pagos & Facturación', costo: 8500, semanas: 1 },
  inventario: { nombre: 'Control de Inventarios en Tiempo Real', costo: 7000, semanas: 1 },
  panel_metricas: { nombre: 'Dashboard Analítico KPIs', costo: 6500, semanas: 1 },
  notificaciones: { nombre: 'Alertas Correo & WebSockets', costo: 4500, semanas: 0.5 }
};

const MULTIPLICADOR_SEGURIDAD = {
  ESTANDAR: 1.0,
  ALTO: 1.12,
  ENTERPRISE: 1.25
};

const MULTIPLICADOR_URGENCIA = {
  ESTANDAR: { factorCosto: 1.0, factorTiempo: 1.0 },
  PRIORITARIO: { factorCosto: 1.18, factorTiempo: 0.75 }
};

/**
 * Capa de Servicio: Motor de Cotización con Memoización en Memoria (TTL).
 * Reduce el cómputo redundante ante combinaciones repetidas de parámetros (Act. 3.1).
 */
class QuoteService {
  constructor(repository, options = {}) {
    this.repository = repository;
    this.ttlMs = options.ttlMs || 15 * 60 * 1000; // 15 minutos por defecto
    this.cache = new Map();
    this.stats = { hits: 0, misses: 0 };
  }

  _buildCacheKey(params) {
    const modulosOrdenados = [...params.modulos].sort();
    return JSON.stringify({
      solucion: params.solucion,
      modulos: modulosOrdenados,
      nivelSeguridad: params.nivelSeguridad,
      urgencia: params.urgencia
    });
  }

  validateInput(input = {}) {
    const errors = [];
    if (!input.solucion || !CATALOGO_SOLUCIONES[input.solucion]) {
      errors.push('Tipo de solución inválido o no especificado.');
    }
    const modulos = Array.isArray(input.modulos) ? input.modulos : [];
    const invalidMods = modulos.filter((m) => !CATALOGO_MODULOS[m]);
    if (invalidMods.length > 0) {
      errors.push(`Módulos no reconocidos: ${invalidMods.join(', ')}`);
    }
    const nivelSeguridad = input.nivelSeguridad || 'ESTANDAR';
    if (!MULTIPLICADOR_SEGURIDAD[nivelSeguridad]) {
      errors.push('Nivel de seguridad inválido.');
    }
    const urgencia = input.urgencia || 'ESTANDAR';
    if (!MULTIPLICADOR_URGENCIA[urgencia]) {
      errors.push('Nivel de urgencia inválido.');
    }

    return {
      valid: errors.length === 0,
      errors,
      normalized: {
        clienteNombre: String(input.clienteNombre || 'Cliente Prospecto').trim().slice(0, 80),
        solucion: input.solucion,
        modulos: [...new Set(modulos)],
        nivelSeguridad,
        urgencia
      }
    };
  }

  calculateQuote(input) {
    const t0 = performance.now();
    const validation = this.validateInput(input);
    if (!validation.valid) {
      const err = new Error(validation.errors.join(' '));
      err.statusCode = 400;
      throw err;
    }

    const params = validation.normalized;
    const cacheKey = this._buildCacheKey(params);
    const now = Date.now();
    const cached = this.cache.get(cacheKey);

    if (cached && now - cached.timestamp < this.ttlMs) {
      this.stats.hits += 1;
      const elapsed = Number((performance.now() - t0).toFixed(3));
      return {
        ...cached.result,
        clienteNombre: params.clienteNombre,
        telemetria: {
          cacheHit: true,
          tiempoComputoMs: elapsed,
          ttlSegundos: Math.round(this.ttlMs / 1000),
          complejidad: 'O(1) Cache Lookup'
        }
      };
    }

    this.stats.misses += 1;
    const sol = CATALOGO_SOLUCIONES[params.solucion];
    let subtotal = sol.baseCosto;
    let semanas = sol.semanasBase;

    const detalleModulos = params.modulos.map((modKey) => {
      const mod = CATALOGO_MODULOS[modKey];
      subtotal += mod.costo;
      semanas += mod.semanas;
      return { codigo: modKey, nombre: mod.nombre, costo: mod.costo };
    });

    const factorSeg = MULTIPLICADOR_SEGURIDAD[params.nivelSeguridad];
    const factorUrg = MULTIPLICADOR_URGENCIA[params.urgencia];

    const costoTotal = Math.round(subtotal * factorSeg * factorUrg.factorCosto);
    const semanasEstimadas = Math.max(2, Math.ceil(semanas * factorUrg.factorTiempo));

    const result = {
      solucion: params.solucion,
      solucionNombre: sol.nombre,
      modulos: params.modulos,
      detalleModulos,
      nivelSeguridad: params.nivelSeguridad,
      urgencia: params.urgencia,
      subtotalBase: subtotal,
      costoTotal,
      semanasEstimadas
    };

    this.cache.set(cacheKey, { timestamp: now, result });
    const elapsed = Number((performance.now() - t0).toFixed(3));

    return {
      ...result,
      clienteNombre: params.clienteNombre,
      telemetria: {
        cacheHit: false,
        tiempoComputoMs: elapsed,
        ttlSegundos: Math.round(this.ttlMs / 1000),
        complejidad: 'O(k) Cálculo + Almacenamiento Map'
      }
    };
  }

  createAndSaveQuote(input) {
    const computed = this.calculateQuote(input);
    const quoteRecord = {
      id: `COT-${crypto.randomInt(1000, 9999)}`,
      clienteNombre: computed.clienteNombre || 'Cliente Prospecto',
      solucion: computed.solucion,
      solucionNombre: computed.solucionNombre,
      modulos: computed.modulos,
      nivelSeguridad: computed.nivelSeguridad,
      urgencia: computed.urgencia,
      costoTotal: computed.costoTotal,
      semanasEstimadas: computed.semanasEstimadas,
      fecha: new Date().toISOString()
    };

    this.repository.addQuote(quoteRecord);
    return {
      quote: quoteRecord,
      detalleModulos: computed.detalleModulos,
      subtotalBase: computed.subtotalBase,
      telemetria: computed.telemetria
    };
  }

  listQuotes() {
    return this.repository.getQuotes();
  }

  getCacheStats() {
    const total = this.stats.hits + this.stats.misses;
    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      entries: this.cache.size,
      hitRatePct: total === 0 ? 0 : Number(((this.stats.hits / total) * 100).toFixed(1))
    };
  }
}

module.exports = {
  QuoteService,
  CATALOGO_SOLUCIONES,
  CATALOGO_MODULOS
};
