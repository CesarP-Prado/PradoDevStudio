const formatMxn = (n) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(n);

function escapeText(value) {
  return String(value ?? '');
}

let useStaticMode = false;

async function detectRuntimeMode() {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        useStaticMode = false;
        return;
      }
    }
  } catch (_) { /* Fallback a modo estático */ }

  useStaticMode = true;
  const pill = document.getElementById('api-status-pill');
  if (pill) {
    pill.innerHTML = '<span class="dot"></span><span>GitHub Pages · Demo</span>';
  }
}

async function apiFetch(url, options = {}) {
  if (useStaticMode && window.StaticBackendAdapter) {
    return window.StaticBackendAdapter.handle(url, options);
  }
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Error HTTP ${res.status}`);
  }
  return data;
}

function getQuotePayload() {
  const modulos = Array.from(document.querySelectorAll('input[name="modulos"]:checked')).map((el) => el.value);
  return {
    clienteNombre: document.getElementById('q-cliente').value.trim() || 'Cliente Prospecto',
    solucion: document.getElementById('q-solucion').value,
    nivelSeguridad: document.getElementById('q-seguridad').value,
    urgencia: document.getElementById('q-urgencia').value,
    modulos
  };
}

function renderQuotePreview(data) {
  document.getElementById('summary-price').textContent = `${formatMxn(data.costoTotal)} MXN`;
  document.getElementById('summary-weeks').textContent = `Tiempo estimado: ${data.semanasEstimadas} semanas (${data.solucionNombre})`;

  const list = document.getElementById('summary-modules');
  list.innerHTML = '';
  const baseLi = document.createElement('li');
  baseLi.textContent = `Base (${data.solucionNombre}): ${formatMxn(data.subtotalBase)}`;
  list.appendChild(baseLi);

  (data.detalleModulos || []).forEach((m) => {
    const li = document.createElement('li');
    li.textContent = `+ ${m.nombre}: ${formatMxn(m.costo)}`;
    list.appendChild(li);
  });

  if (data.telemetria) {
    const badge = document.getElementById('quote-telemetry');
    const hitLabel = data.telemetria.cacheHit ? 'CACHE HIT' : 'CACHE MISS';
    badge.textContent = `${hitLabel} · ${data.telemetria.tiempoComputoMs} ms · ${data.telemetria.complejidad}`;
  }
}

async function previewQuote() {
  try {
    const payload = getQuotePayload();
    const preview = await apiFetch('/api/quotes/preview', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    renderQuotePreview(preview);
    await loadMetrics();
  } catch (err) {
    showFeedback(err.message, false);
  }
}

function showFeedback(message, isOk) {
  const el = document.getElementById('quote-feedback');
  el.textContent = message;
  el.className = `feedback ${isOk ? 'ok' : 'err'}`;
}

async function loadQuotes() {
  const data = await apiFetch('/api/quotes');
  const container = document.getElementById('quotes-history');
  container.innerHTML = '';

  data.items.forEach((q) => {
    const row = document.createElement('div');
    row.className = 'history-item';

    const left = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${q.id} · ${escapeText(q.clienteNombre)}`;
    const meta = document.createElement('div');
    meta.style.color = '#64748b';
    meta.textContent = `${q.solucionNombre || q.solucion} · ${q.semanasEstimadas} sem`;
    left.append(title, meta);

    const price = document.createElement('strong');
    price.style.color = '#014f83';
    price.textContent = formatMxn(q.costoTotal);

    row.append(left, price);
    container.appendChild(row);
  });
}

async function loadClientsSelect() {
  const data = await apiFetch('/api/clients');
  const select = document.getElementById('np-cliente');
  select.innerHTML = '';
  data.items.forEach((c) => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = `${c.nombre} (${c.sector})`;
    select.appendChild(opt);
  });
}

async function loadProjects() {
  const q = document.getElementById('search-projects').value;
  const estado = document.getElementById('filter-status').value;
  const params = new URLSearchParams();
  if (estado && estado !== 'TODOS') params.set('estado', estado);
  if (q.trim()) params.set('q', q.trim());

  const data = await apiFetch(`/api/projects?${params.toString()}`);
  document.getElementById('project-telemetry').textContent =
    `Complejidad: ${data.meta.complexity} · ${data.meta.durationMs} ms · ${data.meta.total} proyectos`;

  const tbody = document.getElementById('projects-tbody');
  tbody.innerHTML = '';

  data.items.forEach((p) => {
    const tr = document.createElement('tr');

    const tdCod = document.createElement('td');
    const codStrong = document.createElement('strong');
    codStrong.textContent = escapeText(p.codigo);
    tdCod.appendChild(codStrong);

    const tdTit = document.createElement('td');
    tdTit.textContent = escapeText(p.titulo);

    const tdCli = document.createElement('td');
    tdCli.textContent = `${escapeText(p.nombreCliente)} (${escapeText(p.sectorCliente)})`;

    const tdProg = document.createElement('td');
    const wrap = document.createElement('div');
    wrap.className = 'progress-wrap';
    const bar = document.createElement('div');
    bar.className = 'progress-bar';
    bar.style.width = `${p.progreso}%`;
    wrap.appendChild(bar);
    const pct = document.createElement('span');
    pct.textContent = `${p.progreso}%`;
    tdProg.append(wrap, pct);

    const tdCost = document.createElement('td');
    tdCost.textContent = formatMxn(p.costoEstimado);

    const tdEst = document.createElement('td');
    const sel = document.createElement('select');
    ['COTIZADO', 'EN_DESARROLLO', 'VALIDACION', 'ENTREGADO'].forEach((st) => {
      const opt = document.createElement('option');
      opt.value = st;
      opt.textContent = st;
      if (st === p.estado) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', async () => {
      await apiFetch(`/api/projects/${p.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: sel.value })
      });
      await Promise.all([loadProjects(), loadMetrics()]);
    });
    tdEst.appendChild(sel);

    tr.append(tdCod, tdTit, tdCli, tdProg, tdCost, tdEst);
    tbody.appendChild(tr);
  });
}

async function loadMetrics() {
  const m = await apiFetch('/api/metrics');

  document.getElementById('kpi-cumplimiento').textContent = `${m.validacionFinal.cumplimientoPct}%`;
  document.getElementById('kpi-criterios').textContent =
    `${m.validacionFinal.aprobados} de ${m.validacionFinal.totalCriterios} criterios aprobados`;

  document.getElementById('kpi-latencia').textContent = `${m.rendimientoArquitectura.latenciaPromedioMs} ms`;
  document.getElementById('kpi-ltv-cac').textContent = `${m.propuestaValor.ratioLtvCac}x`;
  document.getElementById('kpi-cac-detail').textContent =
    `CAC promedio: ${formatMxn(m.propuestaValor.cacPromedioMxn)} MXN`;

  const cache = m.rendimientoArquitectura.cache;
  document.getElementById('kpi-cache-rate').textContent = `${cache.hitRatePct}%`;
  document.getElementById('kpi-cache-detail').textContent =
    `${cache.hits} hits / ${cache.hits + cache.misses} consultas`;

  const tbody = document.getElementById('checks-tbody');
  tbody.innerHTML = '';

  m.checks.forEach((chk) => {
    const tr = document.createElement('tr');
    const tdId = document.createElement('td');
    tdId.textContent = chk.id;
    const tdPilar = document.createElement('td');
    const pilarStrong = document.createElement('strong');
    pilarStrong.textContent = escapeText(chk.pilar);
    tdPilar.appendChild(pilarStrong);
    const tdCrit = document.createElement('td');
    tdCrit.textContent = chk.criterio;
    const tdEv = document.createElement('td');
    tdEv.textContent = chk.evidencia;

    const tdState = document.createElement('td');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn btn-sm ${chk.estado === 'APROBADO' ? 'pill-ok' : 'pill-pending'}`;
    btn.textContent = chk.estado;
    btn.addEventListener('click', async () => {
      const next = chk.estado === 'APROBADO' ? 'PENDIENTE' : 'APROBADO';
      await apiFetch(`/api/checks/${chk.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: next })
      });
      await loadMetrics();
    });
    tdState.appendChild(btn);

    tr.append(tdId, tdPilar, tdCrit, tdEv, tdState);
    tbody.appendChild(tr);
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  await detectRuntimeMode();
  document.getElementById('btn-preview-quote').addEventListener('click', previewQuote);

  document.getElementById('quote-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const payload = getQuotePayload();
      const saved = await apiFetch('/api/quotes', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      renderQuotePreview({
        ...saved.quote,
        detalleModulos: saved.detalleModulos || [],
        subtotalBase: saved.subtotalBase || saved.quote.costoTotal,
        telemetria: saved.telemetria
      });
      showFeedback(`Cotización ${saved.quote.id} guardada correctamente.`, true);
      await Promise.all([loadQuotes(), loadMetrics()]);
    } catch (err) {
      showFeedback(err.message, false);
    }
  });

  document.getElementById('search-projects').addEventListener('input', loadProjects);
  document.getElementById('filter-status').addEventListener('change', loadProjects);
  document.getElementById('btn-toggle-new-project').addEventListener('click', () => {
    document.getElementById('new-project-form').classList.toggle('hidden');
  });

  document.getElementById('new-project-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await apiFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        titulo: document.getElementById('np-titulo').value,
        clienteId: Number(document.getElementById('np-cliente').value),
        costoEstimado: Number(document.getElementById('np-costo').value)
      })
    });
    document.getElementById('np-titulo').value = '';
    document.getElementById('new-project-form').classList.add('hidden');
    await Promise.all([loadProjects(), loadMetrics()]);
  });

  await Promise.all([loadClientsSelect(), loadProjects(), loadQuotes(), previewQuote(), loadMetrics()]);
});
