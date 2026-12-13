# Prado Dev Studio — Plataforma de Gestión, Cotizaciones y Calidad ISO/IEC 25010

> **Institución:** Centro de Estudios Superiores del Noroeste (CESUN Universidad)  
> **Carrera:** Licenciatura en Ingeniería en Desarrollo de Software  
> **Asignatura:** Calidad y Evaluación en Proyectos de Software  
> **Profesor:** Luis Alfonso Gaxiola Vega  
> **Alumno:** Cesar Enrique Prado Prado (Matrícula: `2402230132`)  
> **Grupo:** `08IDESVA` | **Cuatrimestre:** Octavo | **Unidad:** Unidad 4 (`Act. 4.1 AVANCE 1`)  
> **Demo en Vivo (GitHub Pages):** https://cesarp-prado.github.io/PradoDevStudio/  
> **Repositorio:** https://github.com/CesarP-Prado/PradoDevStudio.git

---

## 1. Panorama General del Proyecto

Esta aplicación materializa la solución de software final para el proyecto continuo **Prado Dev Studio**, integrando los entregables de las Unidades 1, 2, 3 y 4:

- **Identidad y Test de 5 Segundos (Act. 1.2 & 2.1):** Presentación clara de misión, visión, valores, logotipo oficial y propuesta de valor diferenciada.
- **Arquitectura Limpia en Capas (Act. 3.1):** Separación estricta entre `controllers` (Presentación HTTP), `services` (Lógica de negocio) y `repositories` (Persistencia e indexación).
- **Optimización Algorítmica `O(n + m)` y Caché TTL (Act. 3.1):**
  - Cruce de proyectos y clientes mediante Tabla Hash (`Map`) en tiempo lineal `O(n + m)`.
  - Motor de cotizaciones con **memoización en memoria (TTL de 15 minutos)** para respuestas `CACHE HIT` en tiempo constante `O(1)`.
- **Tablero de Validación Final ISO/IEC 25010 (Act. 1.1 & 4.1 Punto 9):** Métricas de latencia, ratio LTV/CAC, tasa de aciertos de caché y lista interactiva de verificación de los 6 pilares de calidad.

---

## 2. Estructura del Repositorio

```text
Prado_Dev_Studio_App/
├── .gitignore
├── package.json
├── README.md
├── data/
│   └── seed.json                  # Datos semilla de clientes, proyectos, cotizaciones y checks ISO 25010
├── src/
│   ├── server.js                  # Servidor HTTP Node.js y enrutador de archivos estáticos + API REST
│   ├── controllers/
│   │   └── apiController.js       # Validación de entradas HTTP y respuestas JSON seguras
│   ├── services/
│   │   ├── quoteService.js        # Motor de cotización con caché TTL
│   │   ├── projectService.js      # Gestión de cartera y cruce O(n+m) con Map
│   │   └── qualityService.js      # Telemetría de calidad ISO/IEC 25010 y KPIs de negocio
│   └── repositories/
│       └── jsonRepository.js      # Persistencia desacoplada e índices en memoria O(1)
├── public/
│   ├── index.html                 # Interfaz web semántica
│   ├── assets/prado_dev_logo.jpg  # Logotipo oficial de Prado Dev Studio
│   ├── css/styles.css             # Diseño institucional responsivo (#014F83)
│   └── js/app.js                  # Cliente SPA conectado vía Fetch API
└── tests/
    ├── quoteService.test.js       # Pruebas unitarias de cotización y caché TTL
    ├── projectService.test.js     # Pruebas unitarias de cruce O(n+m) y CRUD
    └── apiIntegration.test.js     # Pruebas de integración HTTP de extremo a extremo
```

---

## 3. Requisitos e Instrucciones de Ejecución

### Prerrequisitos
- **Node.js** `v18.0.0` o superior (probado en `v24.13.1`). No requiere instalación de dependencias externas (`zero-dependency`).

### Iniciar la aplicación
```bash
git clone https://github.com/CesarP-Prado/PradoDevStudio.git
cd PradoDevStudio
npm start
```
Luego abre en tu navegador: **http://localhost:3000**

### Ejecutar la suite de pruebas automatizadas
```bash
npm test
```
Ejecuta las pruebas unitarias e integración mediante el runner nativo `node --test`.

---

## 4. Endpoints Principales de la API

- `GET /api/health` — Estado operativo del servidor.
- `GET /api/clients` — Lista de clientes registrados.
- `GET /api/projects?estado=...&q=...` — Cartera enriquecida en `O(n + m)` con telemetría.
- `POST /api/projects` — Registro de nuevo proyecto.
- `PATCH /api/projects/:id/status` — Actualización de estado y avance.
- `POST /api/quotes/preview` — Cálculo de cotización con reporte `CACHE HIT / MISS`.
- `POST /api/quotes` — Guardado persistente de cotización.
- `GET /api/metrics` — KPIs de propuesta de valor, arquitectura y validación ISO/IEC 25010.
- `PATCH /api/checks/:id` — Actualización de dictamen en la lista de validación final.
