const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { JsonRepository } = require('../src/repositories/jsonRepository');
const { ProjectService } = require('../src/services/projectService');

function createTempRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pds-proj-'));
  const dbPath = path.join(tmpDir, 'runtime-db.json');
  return new JsonRepository({ dbPath });
}

test('ProjectService realiza cruce O(n+m) con clientes y reporta telemetría', () => {
  const repo = createTempRepo();
  const service = new ProjectService(repo);

  const res = service.listProjectsWithClients();
  assert.equal(res.meta.complexity, 'O(n + m)');
  assert.ok(res.items.length >= 4);
  assert.equal(res.items[0].nombreCliente, 'Baja Fresh Logistics');
});

test('ProjectService filtra por estado y búsqueda textual', () => {
  const repo = createTempRepo();
  const service = new ProjectService(repo);

  const delivered = service.listProjectsWithClients({ estado: 'ENTREGADO' });
  assert.ok(delivered.items.every((p) => p.estado === 'ENTREGADO'));

  const searched = service.listProjectsWithClients({ q: 'Artesanal' });
  assert.equal(searched.items.length, 1);
  assert.equal(searched.items[0].codigo, 'PDS-2026-002');
});

test('ProjectService crea y actualiza estado de proyecto validando entradas', () => {
  const repo = createTempRepo();
  const service = new ProjectService(repo);

  const created = service.createProject({
    titulo: 'Plataforma E-Learning CESUN',
    clienteId: 101,
    costoEstimado: 75000
  });
  assert.equal(created.estado, 'EN_DESARROLLO');
  assert.equal(created.nombreCliente, 'Baja Fresh Logistics');

  const updated = service.updateStatus(created.id, { estado: 'ENTREGADO' });
  assert.equal(updated.estado, 'ENTREGADO');
  assert.equal(updated.progreso, 100);

  assert.throws(
    () => service.createProject({ titulo: 'Ab', clienteId: 101, costoEstimado: 1000 }),
    (err) => err.statusCode === 400
  );
});
