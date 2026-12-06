const ESTADOS_VALIDOS = ['COTIZADO', 'EN_DESARROLLO', 'VALIDACION', 'ENTREGADO'];

/**
 * Capa de Servicio: Gestión de Proyectos y Clientes.
 * Implementa el cruce optimizado O(n + m) mediante Map (Act. 3.1) en lugar de O(n * m).
 */
class ProjectService {
  constructor(repository) {
    this.repository = repository;
  }

  /**
   * Cruza proyectos (n) con clientes (m) en complejidad lineal O(n + m).
   */
  listProjectsWithClients(filters = {}) {
    const t0 = performance.now();
    const projects = this.repository.getProjects();
    const clients = this.repository.getClients();

    // Indexación O(m) en Tabla Hash (Map) para búsqueda O(1)
    const mapaClientes = new Map(clients.map((c) => [c.id, c]));

    let enriched = projects.map((proy) => {
      const cliente = mapaClientes.get(proy.clienteId);
      return {
        ...proy,
        nombreCliente: cliente ? cliente.nombre : 'Cliente no asignado',
        sectorCliente: cliente ? cliente.sector : 'N/A'
      };
    });

    if (filters.estado && filters.estado !== 'TODOS') {
      enriched = enriched.filter((p) => p.estado === filters.estado);
    }

    if (filters.q) {
      const term = String(filters.q).trim().toLowerCase();
      enriched = enriched.filter(
        (p) =>
          p.titulo.toLowerCase().includes(term) ||
          p.codigo.toLowerCase().includes(term) ||
          p.nombreCliente.toLowerCase().includes(term)
      );
    }

    const durationMs = Number((performance.now() - t0).toFixed(3));
    return {
      items: enriched,
      meta: {
        total: enriched.length,
        complexity: 'O(n + m)',
        durationMs
      }
    };
  }

  createProject(input = {}) {
    const titulo = String(input.titulo || '').trim();
    const clienteId = Number(input.clienteId);
    const tipo = String(input.tipo || 'WEB_CORPORATIVA').trim();
    const costoEstimado = Number(input.costoEstimado || 0);
    const fechaEntrega = String(input.fechaEntrega || '2026-12-20').trim();

    if (titulo.length < 4) {
      const err = new Error('El título del proyecto debe tener al menos 4 caracteres.');
      err.statusCode = 400;
      throw err;
    }

    const client = this.repository.getClientById(clienteId);
    if (!client) {
      const err = new Error('El cliente seleccionado no existe.');
      err.statusCode = 404;
      throw err;
    }

    if (!Number.isFinite(costoEstimado) || costoEstimado <= 0) {
      const err = new Error('El costo estimado debe ser un monto positivo.');
      err.statusCode = 400;
      throw err;
    }

    const created = this.repository.addProject({
      titulo,
      clienteId,
      tipo,
      estado: 'EN_DESARROLLO',
      progreso: 25,
      costoEstimado,
      latenciaMs: 10,
      fechaEntrega
    });

    return {
      ...created,
      nombreCliente: client.nombre,
      sectorCliente: client.sector
    };
  }

  updateStatus(id, body = {}) {
    const estado = String(body.estado || '').trim();
    if (!ESTADOS_VALIDOS.includes(estado)) {
      const err = new Error(`Estado inválido. Permitidos: ${ESTADOS_VALIDOS.join(', ')}`);
      err.statusCode = 400;
      throw err;
    }
    const progresoMap = {
      COTIZADO: 15,
      EN_DESARROLLO: 65,
      VALIDACION: 90,
      ENTREGADO: 100
    };
    const updated = this.repository.updateProjectStatus(
      id,
      estado,
      typeof body.progreso === 'number' ? body.progreso : progresoMap[estado]
    );
    if (!updated) {
      const err = new Error('Proyecto no encontrado.');
      err.statusCode = 404;
      throw err;
    }
    return updated;
  }

  listClients() {
    return this.repository.getClients();
  }
}

module.exports = { ProjectService, ESTADOS_VALIDOS };
