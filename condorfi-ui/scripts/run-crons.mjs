/**
 * ==============================================================================
 * CondorFi - Runner Autónomo de Tareas Programadas en Node.js (GitHub Actions)
 * Archivo: condorfi-ui/scripts/run-crons.mjs
 *
 * Ejecuta directamente los handlers de /api sin pasar por Vercel HTTP, reduciendo
 * a 0 el consumo de Vercel Fluid Active CPU y evitando la dependencia de cron-job.org.
 * También incluye limpieza automática de retención en Supabase (Free Plan < 500 MB).
 *
 * Uso:
 *   node scripts/run-crons.mjs <task>
 *
 * Tareas individuales:
 *   scanner | bot | scrapper-tradfi | insights-tradfi | insights-cripto | cleanup
 * Tareas compuestas:
 *   market  -> scanner, scrapper-tradfi, insights-tradfi
 *   crypto  -> bot, insights-cripto, cleanup
 *   all     -> bot, scrapper-tradfi, insights-tradfi, insights-cripto, scanner, cleanup
 * ==============================================================================
 */

import { createClient } from '@supabase/supabase-js';

if (!globalThis.WebSocket) {
  globalThis.WebSocket = class DummyWebSocket {};
}

const TELEMETRY_KEYS = [
  'ok',
  'status',
  'message',
  'mensaje',
  'aviso',
  'error',
  'activos_procesados',
  'registros_insertados',
  'registrosInsertados',
  'total_solicitados',
  'totalSolicitados',
  'totalExitosos',
  'oportunidadesCalculadas',
  'posiciones_analizadas',
  'posiciones_escaneadas',
  'activos_con_rsi',
  'alertas_detectadas',
  'alertas_disparadas',
  'alertas_persistidas_db',
  'totalAnalizados',
  'alertasGeneradas',
  'alertasPersistidas',
  'fallidos',
  'duracion_ms',
  'duracionMs'
];

function getSupabaseEnv() {
  const rawUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const url = rawUrl ? rawUrl.replace(/\/rest\/v1\/?$/, '').replace(/\/$/, '') : '';
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    '';

  return {
    url,
    key,
    hasServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)
  };
}

function summarizePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return {};
  }

  const summary = {};
  for (const k of TELEMETRY_KEYS) {
    if (payload[k] !== undefined && (typeof payload[k] !== 'object' || payload[k] === null)) {
      summary[k] = payload[k];
    }
  }

  if (payload.despachos_telegram && typeof payload.despachos_telegram === 'object') {
    summary.despachos_telegram = payload.despachos_telegram;
  }

  if (payload.telegram && typeof payload.telegram === 'object') {
    summary.telegram = payload.telegram;
  }

  return summary;
}

/**
 * Invoca un handler Serverless estilo Vercel (req, res) directamente en memoria.
 */
async function invokeHandler(label, handlerFn, { query = {}, body = {} } = {}) {
  const startedAt = performance.now();
  const headers = {};
  if (process.env.CRON_SECRET) {
    headers.authorization = `Bearer ${process.env.CRON_SECRET}`;
    headers['x-cron-secret'] = process.env.CRON_SECRET;
  }

  const req = {
    method: 'GET',
    headers,
    query,
    body
  };

  let statusCode = 200;
  let responsePayload = null;
  let ended = false;

  const res = {
    setHeader() {
      return this;
    },
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      responsePayload = payload;
      ended = true;
      return this;
    },
    end(payload) {
      if (payload !== undefined && responsePayload === null) {
        responsePayload = payload;
      }
      ended = true;
      return this;
    }
  };

  console.log(`\n[CronRunner] >>> Iniciando tarea: ${label}`);
  await handlerFn(req, res);

  const elapsedMs = Math.round(performance.now() - startedAt);
  const summary = summarizePayload(responsePayload);

  console.log(
    `[CronRunner] <<< ${label} finalizado (HTTP ${statusCode}${ended ? '' : ' sin .end()'}, ${elapsedMs}ms):`,
    JSON.stringify(summary)
  );

  return { label, statusCode, elapsedMs, summary };
}

/**
 * Limpieza automática de retención en Supabase para mantener la DB debajo de 500 MB.
 */
async function runCleanup() {
  const startedAt = performance.now();
  console.log('\n[CronRunner] >>> Iniciando tarea: cleanup (Retención Supabase)');

  const { url, key, hasServiceRole } = getSupabaseEnv();
  if (!url || !key) {
    console.warn('[Cleanup] SUPABASE_URL o credenciales no configuradas. Omitiendo limpieza.');
    return { label: 'cleanup', statusCode: 200, elapsedMs: Math.round(performance.now() - startedAt), skipped: true };
  }

  if (!hasServiceRole) {
    console.warn('[Cleanup] Aviso: ejecutando sin SUPABASE_SERVICE_ROLE_KEY; las políticas RLS pueden impedir DELETE.');
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const now = Date.now();
  const cutoff14d = new Date(now - 14 * 24 * 60 * 60 * 1000).toISOString();
  const cutoff30d = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();

  const targets = [
    { table: 'cotizaciones_historicas', cutoff: cutoff14d, label: '14 días' },
    { table: 'cotizaciones_tradfi', cutoff: cutoff14d, label: '14 días' },
    { table: 'alertas_mercado', cutoff: cutoff30d, label: '30 días' },
    { table: 'alertas_historial', cutoff: cutoff30d, label: '30 días' }
  ];

  const results = {};

  for (const target of targets) {
    try {
      const { error, count } = await supabase
        .from(target.table)
        .delete({ count: 'exact' })
        .lt('timestamp', target.cutoff);

      if (error) {
        if (error.code === 'PGRST205' || error.message?.includes('schema cache')) {
          console.warn(`[Cleanup] Tabla '${target.table}' no existe en Supabase. Omitiendo.`);
          results[target.table] = 'missing_table';
        } else if (error.code === '42501' || error.message?.toLowerCase().includes('row-level security')) {
          console.warn(`[Cleanup] RLS bloqueó DELETE en '${target.table}' (se requiere SUPABASE_SERVICE_ROLE_KEY).`);
          results[target.table] = 'rls_blocked';
        } else {
          console.warn(`[Cleanup] Error no fatal limpiando '${target.table}': ${error.message}`);
          results[target.table] = `error: ${error.message}`;
        }
      } else {
        results[target.table] = { deleted: count ?? 0, retention: target.label };
      }
    } catch (err) {
      console.warn(`[Cleanup] Excepción no fatal en '${target.table}': ${err.message}`);
      results[target.table] = `exception: ${err.message}`;
    }
  }

  const elapsedMs = Math.round(performance.now() - startedAt);
  console.log(`[CronRunner] <<< cleanup finalizado (${elapsedMs}ms):`, JSON.stringify(results));

  return { label: 'cleanup', statusCode: 200, elapsedMs, results };
}

const SINGLE_TASKS = {
  scanner: async () => {
    const { default: handler } = await import('../api/cron/scanner.js');
    return invokeHandler('scanner', handler);
  },
  bot: async () => {
    const { default: handler } = await import('../api/bot.js');
    return invokeHandler('bot', handler);
  },
  'scrapper-tradfi': async () => {
    const { default: handler } = await import('../api/scrapper-tradfi.js');
    return invokeHandler('scrapper-tradfi', handler);
  },
  'insights-tradfi': async () => {
    const { default: handler } = await import('../api/generar-insights.js');
    return invokeHandler('insights-tradfi', handler, {
      query: {
        mercado: 'tradfi',
        tickers: 'SPY,QQQ,VIG,NVDA,AAPL,GGAL.BA,AL30.BA',
        wait_telegram: 'true'
      }
    });
  },
  'insights-cripto': async () => {
    const { default: handler } = await import('../api/generar-insights.js');
    return invokeHandler('insights-cripto', handler, {
      query: {
        mercado: 'cripto',
        monedas: 'USDT,BTC,ETH,SOL',
        wait_telegram: 'true'
      }
    });
  },
  cleanup: runCleanup
};

const COMPOSITE_TASKS = {
  market: ['scanner', 'scrapper-tradfi', 'insights-tradfi'],
  crypto: ['bot', 'insights-cripto', 'cleanup'],
  all: ['bot', 'scrapper-tradfi', 'insights-tradfi', 'insights-cripto', 'scanner', 'cleanup']
};

async function main() {
  const requestedTask = (process.argv[2] || 'all').trim();
  const { url, key } = getSupabaseEnv();
  const hasSupabaseConfigured = Boolean(url && key);

  if (!url) {
    console.warn(
      '[CronRunner] ADVERTENCIA: SUPABASE_URL (o VITE_SUPABASE_URL) no está configurada. ' +
      'Configura los GitHub Repository Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TELEGRAM_BOT_TOKEN (y opcionalmente TELEGRAM_CHAT_ID, CRON_SECRET).'
    );
  } else if (!key) {
    console.warn(
      '[CronRunner] ADVERTENCIA: No se detectó SUPABASE_SERVICE_ROLE_KEY ni clave de Supabase. ' +
      'Las operaciones de escritura y lectura protegidas por RLS pueden omitirse o fallar.'
    );
  }

  let taskList;
  if (COMPOSITE_TASKS[requestedTask]) {
    taskList = COMPOSITE_TASKS[requestedTask];
  } else if (SINGLE_TASKS[requestedTask]) {
    taskList = [requestedTask];
  } else {
    console.error(
      `[CronRunner] Tarea desconocida: "${requestedTask}". Opciones válidas: ${[
        ...Object.keys(COMPOSITE_TASKS),
        ...Object.keys(SINGLE_TASKS)
      ].join(', ')}`
    );
    process.exit(1);
  }

  console.log(`[CronRunner] Ejecutando perfil "${requestedTask}" -> [${taskList.join(', ')}]`);

  let hasFatalError = false;

  for (const taskName of taskList) {
    try {
      const outcome = await SINGLE_TASKS[taskName]();
      if (hasSupabaseConfigured && outcome && outcome.statusCode >= 500) {
        console.error(`[CronRunner] Error 500 reportado por "${taskName}" con Supabase configurado.`);
        hasFatalError = true;
      }
    } catch (err) {
      console.error(`[CronRunner] Excepción fatal en "${taskName}":`, err?.message || err);
      if (hasSupabaseConfigured) {
        hasFatalError = true;
      }
    }
  }

  if (hasFatalError) {
    console.error('[CronRunner] Ejecución finalizada con errores fatales.');
    process.exit(1);
  }

  console.log('\n[CronRunner] Todas las tareas completadas.');
  process.exit(0);
}

main().catch((err) => {
  console.error('[CronRunner] Error no controlado en el runner:', err?.message || err);
  process.exit(1);
});
