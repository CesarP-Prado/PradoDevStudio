const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { JsonRepository } = require('../src/repositories/jsonRepository');
const { QuoteService } = require('../src/services/quoteService');

function createTempRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pds-quote-'));
  const dbPath = path.join(tmpDir, 'runtime-db.json');
  return new JsonRepository({ dbPath });
}

test('QuoteService calcula costo correctamente y aprovecha caché TTL (MISS -> HIT)', () => {
  const repo = createTempRepo();
  const service = new QuoteService(repo);

  const payload = {
    clienteNombre: 'Empresa Demo',
    solucion: 'ECOMMERCE',
    modulos: ['pagos', 'inventario'],
    nivelSeguridad: 'ALTO',
    urgencia: 'ESTANDAR'
  };

  const first = service.calculateQuote(payload);
  assert.equal(first.telemetria.cacheHit, false);
  // Base 38000 + pagos 8500 + inventario 7000 = 53500; * 1.12 = 59920
  assert.equal(first.costoTotal, 59920);
  assert.equal(first.semanasEstimadas, 7);

  // Segunda consulta con módulos en distinto orden debe golpear caché (HIT)
  const second = service.calculateQuote({
    ...payload,
    modulos: ['inventario', 'pagos']
  });
  assert.equal(second.telemetria.cacheHit, true);
  assert.equal(second.costoTotal, 59920);

  const stats = service.getCacheStats();
  assert.equal(stats.hits, 1);
  assert.equal(stats.misses, 1);
  assert.equal(stats.hitRatePct, 50);
});

test('QuoteService rechaza solución inválida con código 400', () => {
  const repo = createTempRepo();
  const service = new QuoteService(repo);

  assert.throws(
    () => service.calculateQuote({ solucion: 'INEXISTENTE', modulos: [] }),
    (err) => err.statusCode === 400
  );
});

test('QuoteService persiste cotización generada en repositorio', () => {
  const repo = createTempRepo();
  const service = new QuoteService(repo);
  const initialCount = service.listQuotes().length;

  const saved = service.createAndSaveQuote({
    clienteNombre: 'Grupo Pacífico',
    solucion: 'API_BACKEND',
    modulos: ['auth_jwt'],
    nivelSeguridad: 'ESTANDAR',
    urgencia: 'PRIORITARIO'
  });

  assert.ok(saved.quote.id.startsWith('COT-'));
  assert.equal(service.listQuotes().length, initialCount + 1);
});
