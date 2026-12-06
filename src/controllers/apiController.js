/**
 * Capa de Presentación (Presentation / Controller Layer).
 * Valida entradas HTTP, delega a la capa de servicios y retorna respuestas JSON estandarizadas.
 */
class ApiController {
  constructor({ projectService, quoteService, qualityService }) {
    this.projectService = projectService;
    this.quoteService = quoteService;
    this.qualityService = qualityService;
  }

  sendJson(res, statusCode, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(statusCode, {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Cache-Control': 'no-store'
    });
    res.end(body);
  }

  async readBody(req) {
    return new Promise((resolve, reject) => {
      let data = '';
      req.on('data', (chunk) => {
        data += chunk;
        if (data.length > 1_000_000) {
          reject(Object.assign(new Error('Payload demasiado grande.'), { statusCode: 413 }));
          req.destroy();
        }
      });
      req.on('end', () => {
        if (!data) return resolve({});
        try {
          resolve(JSON.parse(data));
        } catch {
          reject(Object.assign(new Error('JSON inválido en el cuerpo de la petición.'), { statusCode: 400 }));
        }
      });
      req.on('error', reject);
    });
  }

  async handle(req, res, urlObj) {
    const pathname = urlObj.pathname;
    const method = req.method;

    try {
      if (method === 'GET' && pathname === '/api/health') {
        return this.sendJson(res, 200, {
          status: 'OK',
          service: 'Prado Dev Studio Platform',
          timestamp: new Date().toISOString()
        });
      }

      if (method === 'GET' && pathname === '/api/clients') {
        return this.sendJson(res, 200, { items: this.projectService.listClients() });
      }

      if (method === 'GET' && pathname === '/api/projects') {
        const result = this.projectService.listProjectsWithClients({
          estado: urlObj.searchParams.get('estado'),
          q: urlObj.searchParams.get('q')
        });
        return this.sendJson(res, 200, result);
      }

      if (method === 'POST' && pathname === '/api/projects') {
        const body = await this.readBody(req);
        const created = this.projectService.createProject(body);
        return this.sendJson(res, 201, { item: created });
      }

      const projectStatusMatch = pathname.match(/^\/api\/projects\/(\d+)\/status$/);
      if (method === 'PATCH' && projectStatusMatch) {
        const body = await this.readBody(req);
        const updated = this.projectService.updateStatus(projectStatusMatch[1], body);
        return this.sendJson(res, 200, { item: updated });
      }

      if (method === 'GET' && pathname === '/api/quotes') {
        return this.sendJson(res, 200, {
          items: this.quoteService.listQuotes(),
          cacheStats: this.quoteService.getCacheStats()
        });
      }

      if (method === 'POST' && pathname === '/api/quotes/preview') {
        const body = await this.readBody(req);
        const preview = this.quoteService.calculateQuote(body);
        return this.sendJson(res, 200, preview);
      }

      if (method === 'POST' && pathname === '/api/quotes') {
        const body = await this.readBody(req);
        const saved = this.quoteService.createAndSaveQuote(body);
        return this.sendJson(res, 201, saved);
      }

      if (method === 'GET' && pathname === '/api/metrics') {
        return this.sendJson(res, 200, this.qualityService.getDashboardMetrics());
      }

      const checkMatch = pathname.match(/^\/api\/checks\/([A-Za-z0-9-]+)$/);
      if (method === 'PATCH' && checkMatch) {
        const body = await this.readBody(req);
        const updated = this.qualityService.toggleCheck(checkMatch[1], body.estado);
        return this.sendJson(res, 200, { item: updated });
      }

      return this.sendJson(res, 404, { error: 'Endpoint no encontrado.' });
    } catch (err) {
      const code = err.statusCode || 500;
      return this.sendJson(res, code, { error: err.message || 'Error interno del servidor.' });
    }
  }
}

module.exports = { ApiController };
