const fs = require('node:fs');
const path = require('node:path');

/**
 * Capa de Repositorio (Data Access Layer).
 * Encapsula la persistencia en archivo JSON e indexación en memoria mediante Map (O(1))
 * para evitar escaneos completos repetitivos.
 */
class JsonRepository {
  constructor(options = {}) {
    this.seedPath = options.seedPath || path.join(__dirname, '..', '..', 'data', 'seed.json');
    this.dbPath = options.dbPath || path.join(__dirname, '..', '..', 'data', 'runtime-db.json');
    this.state = null;
    this.clientsIndex = new Map();
    this.projectsIndex = new Map();
    this._load();
  }

  _load() {
    const sourcePath = fs.existsSync(this.dbPath) ? this.dbPath : this.seedPath;
    const raw = fs.readFileSync(sourcePath, 'utf-8');
    this.state = JSON.parse(raw);
    if (!fs.existsSync(this.dbPath)) {
      this._persist();
    }
    this._rebuildIndexes();
  }

  _rebuildIndexes() {
    this.clientsIndex = new Map(this.state.clients.map((c) => [c.id, c]));
    this.projectsIndex = new Map(this.state.projects.map((p) => [p.id, p]));
  }

  _persist() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.dbPath, JSON.stringify(this.state, null, 2), 'utf-8');
  }

  getClients() {
    return [...this.state.clients];
  }

  getClientById(id) {
    return this.clientsIndex.get(Number(id)) || null;
  }

  getProjects() {
    return [...this.state.projects];
  }

  getProjectById(id) {
    return this.projectsIndex.get(Number(id)) || null;
  }

  addProject(projectData) {
    const maxId = this.state.projects.reduce((max, p) => Math.max(max, p.id), 0);
    const nextId = maxId + 1;
    const newProject = {
      id: nextId,
      codigo: `PDS-2026-${String(nextId).padStart(3, '0')}`,
      ...projectData
    };
    this.state.projects.push(newProject);
    this.projectsIndex.set(newProject.id, newProject);
    this._persist();
    return newProject;
  }

  updateProjectStatus(id, estado, progreso) {
    const project = this.projectsIndex.get(Number(id));
    if (!project) return null;
    project.estado = estado;
    if (typeof progreso === 'number') {
      project.progreso = Math.max(0, Math.min(100, progreso));
    }
    this._persist();
    return project;
  }

  getQuotes() {
    return [...this.state.quotes];
  }

  addQuote(quote) {
    this.state.quotes.unshift(quote);
    this._persist();
    return quote;
  }

  getValidationChecks() {
    return [...this.state.validationChecks];
  }

  toggleValidationCheck(id, nuevoEstado) {
    const item = this.state.validationChecks.find((v) => v.id === id);
    if (!item) return null;
    item.estado = nuevoEstado;
    this._persist();
    return item;
  }
}

module.exports = { JsonRepository };
