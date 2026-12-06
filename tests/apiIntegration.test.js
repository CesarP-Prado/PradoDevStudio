const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/server');

async function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pds-int-'));
  const dbPath = path.join(tmpDir, 'runtime-db.json');
  const { server } = createApp({ dbPath });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`
  };
}

test('Integración HTTP: health, métricas ISO 25010, cotizaciones y flujo completo', async (t) => {
  const { server, baseUrl } = await startTestServer();
  t.after(() => server.close());

  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, 'OK');

  // Preview 1 (MISS) y Preview 2 (HIT)
  const quoteBody = {
    clienteNombre: 'Test Integración',
    solucion: 'SISTEMA_MEDIDA',
    modulos: ['auth_jwt', 'panel_metricas'],
    nivelSeguridad: 'ALTO',
    urgencia: 'ESTANDAR'
  };
  const prev1 = await (await fetch(`${baseUrl}/api/quotes/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(quoteBody)
  })).json();
  assert.equal(prev1.telemetria.cacheHit, false);

  const prev2 = await (await fetch(`${baseUrl}/api/quotes/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(quoteBody)
  })).json();
  assert.equal(prev2.telemetria.cacheHit, true);

  // Guardar cotización
  const saveRes = await fetch(`${baseUrl}/api/quotes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(quoteBody)
  });
  assert.equal(saveRes.status, 201);

  // Consultar métricas globales
  const metricsRes = await fetch(`${baseUrl}/api/metrics`);
  assert.equal(metricsRes.status, 200);
  const metrics = await metricsRes.json();
  assert.equal(metrics.validacionFinal.cumplimientoPct, 100);
  assert.ok(metrics.rendimientoArquitectura.cache.hits >= 1);

  // Error controlado 400
  const badRes = await fetch(`${baseUrl}/api/quotes/preview`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ solucion: 'NO_EXISTE' })
  });
  assert.equal(badRes.status, 400);
});
