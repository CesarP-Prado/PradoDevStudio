const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { JsonRepository } = require('./repositories/jsonRepository');
const { QuoteService } = require('./services/quoteService');
const { ProjectService } = require('./services/projectService');
const { QualityService } = require('./services/qualityService');
const { ApiController } = require('./controllers/apiController');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

function createApp(options = {}) {
  const publicDir = path.join(__dirname, '..', 'public');
  const repository = new JsonRepository(options);
  const quoteService = new QuoteService(repository, options);
  const projectService = new ProjectService(repository);
  const qualityService = new QualityService(repository, quoteService);
  const apiController = new ApiController({ projectService, quoteService, qualityService });

  const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (urlObj.pathname.startsWith('/api/')) {
      return apiController.handle(req, res, urlObj);
    }

    const reqPath = urlObj.pathname === '/' ? '/index.html' : urlObj.pathname;
    const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
    const fullPath = path.join(publicDir, safePath);

    if (!fullPath.startsWith(publicDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Recurso no encontrado');
    }

    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff'
    });
    fs.createReadStream(fullPath).pipe(res);
  });

  return { server, repository, quoteService, projectService, qualityService };
}

if (require.main === module) {
  const PORT = Number(process.env.PORT || 3000);
  const { server } = createApp();
  server.listen(PORT, () => {
    console.log(`Prado Dev Studio Platform ejecutándose en http://localhost:${PORT}`);
  });
}

module.exports = { createApp };
