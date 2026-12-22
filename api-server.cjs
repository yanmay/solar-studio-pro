const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { appendTelemetryRows, telemetryStoreSummary } = require('./scripts/three-d-telemetry-store.cjs');

// Load environment variables from .env and .env.local
function loadEnv() {
  const envFiles = ['.env', '.env.local'];
  for (const file of envFiles) {
    const p = path.join(__dirname, file);
    if (fs.existsSync(p)) {
      const content = fs.readFileSync(p, 'utf8');
      for (const line of content.split('\n')) {
        const trimmed = line.trim();
        if (trimmed && !trimmed.startsWith('#')) {
          const idx = trimmed.indexOf('=');
          if (idx !== -1) {
            const key = trimmed.substring(0, idx).trim();
            let val = trimmed.substring(idx + 1).trim();
            // strip quotes if present
            if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
              val = val.substring(1, val.length - 1);
            }
            process.env[key] = val;
          }
        }
      }
    }
  }
}

loadEnv();

// --- Database & Cache Setup ---
let supabase;
let redis;

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

// Environment detection
const IS_PRODUCTION = process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
// Tests must never touch the production DB/cache — force the in-memory mocks
// under vitest so installer/marketplace specs run against api.inMemoryTables.
const IS_TEST_ENV = !!process.env.VITEST || process.env.NODE_ENV === 'test';

if (!IS_TEST_ENV && supabaseUrl && supabaseKey && supabaseUrl !== 'https://your-project.supabase.co' && supabaseKey !== 'your_service_role_key') {
  try {
    const { createClient } = require('@supabase/supabase-js');
    supabase = createClient(supabaseUrl, supabaseKey);
    console.log('[API SERVER] Connected to Supabase.');
  } catch (err) {
    console.error('[API SERVER] Failed to initialize Supabase client:', err);
  }
}

const inMemoryTables = {
  nasa_power_cache: [],
  analysis_sessions: [],
  solar_reports: [],
  payments: [],
  api_keys: []
};

if (!supabase) {
  console.log('[API SERVER] Using in-memory Mock Supabase Client.');
  supabase = {
    from: (table) => {
      // Prefer the module-level store when a caller (e.g. tests) has assigned
      // api.inMemoryTables; otherwise fall back to the internal mock store.
      const store = module.exports.inMemoryTables || inMemoryTables;
      const dataList = store[table] || (store[table] = []);
      return {
        select: (columns = '*') => {
          return {
            eq: (col, val) => {
              return {
                single: async () => {
                  const found = dataList.find(row => row[col] === val);
                  return { data: found || null, error: found ? null : { message: 'Not found' } };
                },
                async then(resolve) {
                  const found = dataList.filter(row => row[col] === val);
                  resolve({ data: found, error: null });
                }
              };
            },
            async then(resolve) {
              resolve({ data: dataList, error: null });
            }
          };
        },
        insert: (rows) => {
          const arr = Array.isArray(rows) ? rows : [rows];
          arr.forEach(row => {
            if (!row.id) row.id = crypto.randomUUID();
            if (!row.created_at) row.created_at = new Date().toISOString();
            dataList.push(row);
          });
          return {
            select: () => ({
              single: async () => ({ data: arr[0], error: null }),
              async then(resolve) { resolve({ data: arr, error: null }); }
            }),
            async then(resolve) {
              resolve({ data: arr, error: null });
            }
          };
        },
        update: (updates) => {
          return {
            eq: (col, val) => {
              return {
                async then(resolve) {
                  let updatedData = [];
                  dataList.forEach(row => {
                    if (row[col] === val) {
                      Object.assign(row, updates);
                      updatedData.push(row);
                    }
                  });
                  resolve({ data: updatedData, error: null });
                }
              };
            }
          };
        },
        upsert: (rows) => {
          const arr = Array.isArray(rows) ? rows : [rows];
          arr.forEach(row => {
            const idx = dataList.findIndex(existing => {
              if (row.id && existing.id === row.id) return true;
              if (row.cache_key && existing.cache_key === row.cache_key) return true;
              if (row.session_id && existing.session_id === row.session_id) return true;
              if (row.site_id && existing.site_id === row.site_id) return true;
              return false;
            });
            if (idx !== -1) {
              dataList[idx] = { ...dataList[idx], ...row };
            } else {
              if (!row.id) row.id = crypto.randomUUID();
              dataList.push(row);
            }
          });
          return {
            async then(resolve) {
              resolve({ data: arr, error: null });
            }
          };
        }
      };
    }
  };
}

const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

if (!IS_TEST_ENV && redisUrl && redisToken && redisUrl !== 'your_upstash_redis_rest_url_here') {
  try {
    const { Redis } = require('@upstash/redis');
    redis = new Redis({ url: redisUrl, token: redisToken });
    console.log('[API SERVER] Connected to Upstash Redis.');
  } catch (err) {
    console.error('[API SERVER] Failed to initialize Redis client:', err);
  }
}

if (!redis) {
  console.log('[API SERVER] Using in-memory Mock Redis Client.');
  const inMemoryCache = new Map();
  redis = {
    get: async (key) => inMemoryCache.get(key) || null,
    set: async (key, value, options) => {
      inMemoryCache.set(key, value);
      if (options && options.ex) {
        // Clamp to 32-bit signed int max (~24.8 days) so Node never overflows 30-day TTLs to 1ms
        const ttlMs = Math.min(Number(options.ex) * 1000, 2147483647);
        const timer = setTimeout(() => inMemoryCache.delete(key), ttlMs);
        if (typeof timer.unref === 'function') timer.unref();
      }
      return 'OK';
    }
  };
}

const PORT = 5173;

// Helper to send JSON response
function sendJSON(res, data, status = 200, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Cookie',
    'Access-Control-Allow-Credentials': 'true',
    ...headers
  });
  res.end(JSON.stringify(data));
}

// Helper to parse cookies
function parseCookies(cookieHeader) {
  const list = {};
  if (!cookieHeader) return list;
  cookieHeader.split(';').forEach(cookie => {
    const parts = cookie.split('=');
    list[parts.shift().trim()] = decodeURI(parts.join('='));
  });
  return list;
}

// Helper to parse request body
function parseBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        resolve({});
      }
    });
  });
}

// --- Helper: Fetch and cache NASA POWER climatology data ---
// --- Supabase availability circuit breaker ---
// When the DB host is unreachable every call otherwise waits on a DNS timeout
// (~1.5s each), making requests crawl. After the first connection failure we
// skip Supabase for a cooldown so the flow stays fast in compute-only mode.
let supabaseDownUntil = 0;
function supabaseUsable() {
  return !!supabase && Date.now() >= supabaseDownUntil;
}
function noteSupabaseError(err) {
  const msg = (err && (err.message || String(err))) || '';
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|getaddrinfo|network|aborted/i.test(msg)) {
    supabaseDownUntil = Date.now() + 60 * 1000; // 60s cooldown
    console.warn('[API SERVER] Supabase unreachable — skipping DB for 60s (compute-only mode).');
  }
}

// Reasonable India-average monthly climatology used when NASA POWER is slow or
// unreachable, so report generation degrades gracefully instead of hanging.
function fallbackClimatology() {
  return {
    monthly_ghi: [5.0, 5.5, 6.0, 6.5, 6.5, 5.5, 4.5, 4.5, 5.0, 5.5, 5.0, 4.8],
    monthly_dhi: [2.0, 2.1, 2.3, 2.4, 2.5, 2.6, 2.7, 2.6, 2.4, 2.2, 2.0, 1.9],
    monthly_temperature: [22, 25, 29, 32, 33, 30, 28, 27, 28, 28, 25, 22],
    monthly_wind_speed_10m: [2.0, 2.2, 2.4, 2.6, 2.8, 3.0, 3.0, 2.8, 2.4, 2.0, 2.0, 2.0],
    monthly_wind_speed_50m: [3.0, 3.2, 3.4, 3.6, 3.8, 4.0, 4.0, 3.8, 3.4, 3.0, 3.0, 3.0],
    elevation_m: 0.0,
  };
}

async function fetchClimatology(lat, lng) {
  const parsedLat = parseFloat(lat);
  const parsedLng = parseFloat(lng);
  const roundedLat = parseFloat(parsedLat.toFixed(1));
  const roundedLng = parseFloat(parsedLng.toFixed(1));
  const cacheKey = `nasa_power:${roundedLat.toFixed(1)}:${roundedLng.toFixed(1)}`;

  let cachedData = null;

  try {
    const val = await redis.get(cacheKey);
    if (val) {
      cachedData = typeof val === 'string' ? JSON.parse(val) : val;
    }
  } catch (err) {}

  if (!cachedData && supabaseUsable()) {
    try {
      const { data: dbData } = await supabase
        .from('nasa_power_cache')
        .select('*')
        .eq('cache_key', cacheKey)
        .single();
      if (dbData) {
        const isExpired = new Date(dbData.expires_at) <= new Date();
        if (!isExpired) {
          cachedData = {
            monthly_ghi: dbData.monthly_ghi,
            monthly_dhi: dbData.monthly_dhi,
            monthly_temperature: dbData.monthly_temperature,
            monthly_wind_speed_10m: dbData.monthly_wind_speed_10m,
            monthly_wind_speed_50m: dbData.monthly_wind_speed_50m,
            elevation_m: dbData.elevation_m
          };
          const remainingTtl = Math.max(0, Math.round((new Date(dbData.expires_at).getTime() - Date.now()) / 1000));
          if (remainingTtl > 0) {
            await redis.set(cacheKey, JSON.stringify(cachedData), { ex: remainingTtl });
          }
        }
      }
    } catch (err) {}
  }

  if (!cachedData) {
   try {
    // Tests must not depend on live NASA — use the deterministic fallback.
    if (IS_TEST_ENV) throw new Error('test-mode: use fallback climatology (no network)');
    const baseUrl = process.env.NASA_POWER_BASE_URL || 'https://power.larc.nasa.gov';
    const nasaUrl = `${baseUrl}/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN,ALLSKY_SFC_SW_DIFF,T2M,WS10M,WS50M&community=RE&longitude=${roundedLng}&latitude=${roundedLat}&format=JSON`;

    console.log(`[API SERVER] Cache Miss. Fetching climatology from NASA: ${nasaUrl}`);
    // Bound the NASA fetch so a slow/unreachable endpoint can't hang generation.
    const NASA_FETCH_TIMEOUT_MS = 3500;
    const nasaController = new AbortController();
    const nasaTimer = setTimeout(() => nasaController.abort(), NASA_FETCH_TIMEOUT_MS);
    let response;
    try {
      response = await fetch(nasaUrl, { signal: nasaController.signal });
    } finally {
      clearTimeout(nasaTimer);
    }
    if (!response.ok) throw new Error('NASA API response not ok');
    const data = await response.json();

    const params = data.properties?.parameter;
    if (!params || !params.ALLSKY_SFC_SW_DWN || !params.ALLSKY_SFC_SW_DIFF || !params.T2M || !params.WS10M || !params.WS50M) {
      throw new Error('Required meteorological parameters not found in NASA response');
    }

    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const monthly_ghi = months.map(m => params.ALLSKY_SFC_SW_DWN[m]);
    const monthly_dhi = months.map(m => params.ALLSKY_SFC_SW_DIFF[m]);
    const monthly_temperature = months.map(m => params.T2M[m]);
    const monthly_wind_speed_10m = months.map(m => params.WS10M[m]);
    const monthly_wind_speed_50m = months.map(m => params.WS50M[m]);
    const elevation_m = data.geometry?.coordinates?.[2] || 0.0;

    cachedData = {
      monthly_ghi,
      monthly_dhi,
      monthly_temperature,
      monthly_wind_speed_10m,
      monthly_wind_speed_50m,
      elevation_m
    };

    const ttlSeconds = 30 * 24 * 3600;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();

    if (supabaseUsable()) await supabase.from('nasa_power_cache').upsert({
      cache_key: cacheKey,
      latitude: roundedLat,
      longitude: roundedLng,
      monthly_ghi,
      monthly_dhi,
      monthly_temperature,
      monthly_wind_speed_10m,
      monthly_wind_speed_50m,
      elevation_m,
      fetched_at: new Date().toISOString(),
      expires_at: expiresAt
    });

    await redis.set(cacheKey, JSON.stringify(cachedData), { ex: ttlSeconds });
   } catch (err) {
     console.warn('[API SERVER] NASA climatology unavailable; using fallback climatology:', err && err.message);
     cachedData = fallbackClimatology();
   }
  }

  return cachedData;
}

// --- Helper: Calculate IS 875 wind-zone parameters ---
function calculateWindZone(monthlyWind) {
  if (!monthlyWind || monthlyWind.length !== 12) {
    return {
      windZone: "Zone 1",
      windZoneLabel: "Low",
      structuralFactor: 1.0,
      highWindWarning: false
    };
  }
  const sum = monthlyWind.reduce((a, b) => a + b, 0);
  const mean_ws = sum / 12.0;
  const basic_ws = mean_ws * 10.0;

  let windZone = "Zone 1";
  let windZoneLabel = "Low";
  let structuralFactor = 1.0;
  let zoneThreshold = 3.3;

  if (basic_ws < 33.0) {
    windZone = "Zone 1";
    windZoneLabel = "Low";
    structuralFactor = 1.0;
    zoneThreshold = 3.3;
  } else if (basic_ws < 39.0) {
    windZone = "Zone 2";
    windZoneLabel = "Moderate";
    structuralFactor = 0.95;
    zoneThreshold = 3.9;
  } else if (basic_ws < 44.0) {
    windZone = "Zone 3";
    windZoneLabel = "High";
    structuralFactor = 0.90;
    zoneThreshold = 4.4;
  } else if (basic_ws < 50.0) {
    windZone = "Zone 4";
    windZoneLabel = "Very High";
    structuralFactor = 0.85;
    zoneThreshold = 4.7;
  } else {
    windZone = "Zone 5/6";
    windZoneLabel = "Very High";
    structuralFactor = 0.75;
    zoneThreshold = 5.0;
  }

  // Check if exceeds threshold for >4 consecutive months (with wrap-around)
  let maxConsec = 0;
  let currentConsec = 0;
  const doubleWind = [...monthlyWind, ...monthlyWind];
  for (const ws of doubleWind) {
    if (ws > zoneThreshold) {
      currentConsec++;
      if (currentConsec > maxConsec) {
        maxConsec = currentConsec;
      }
    } else {
      currentConsec = 0;
    }
  }

  const highWindWarning = maxConsec > 4;

  return {
    windZone,
    windZoneLabel,
    structuralFactor,
    highWindWarning
  };
}

// --- Helper: Run Python solar_engine.py ---
function runSolarEngine(inputData) {
  return new Promise((resolve, reject) => {
    // Test mode fallback: use deterministic values to avoid network/Python dependency
    if (IS_TEST_ENV) {
      const fallbackResult = {
        annual_yield_kwh: inputData.system_size_kwp * 1500,
        monthly_yield_kwh: Array(12).fill(inputData.system_size_kwp * 125),
        horizon_shading_loss: 0.0,
        high_wind_warning: false,
        wind_zone: 'Zone 1'
      };
      return resolve(fallbackResult);
    }

    const { spawn } = require('child_process');
    const pythonProcess = spawn('python', [path.join(__dirname, 'solar_engine.py')]);

    let stdout = '';
    let stderr = '';
    let timedOut = false;

    // 15-second timeout to prevent hung requests
    const timeout = setTimeout(() => {
      timedOut = true;
      pythonProcess.kill();
      reject(new Error('Python solar engine timeout (15s exceeded)'));
    }, 15000);

    pythonProcess.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    pythonProcess.on('close', (code) => {
      clearTimeout(timeout);

      if (timedOut) {
        return; // Error already sent
      }

      if (code !== 0) {
        return reject(new Error(`Python solar_engine.py exited with code ${code}. Error: ${stderr}`));
      }
      try {
        resolve(JSON.parse(stdout));
      } catch (err) {
        reject(new Error(`Failed to parse Python engine output: ${stdout}. Error: ${err.message}`));
      }
    });
    
    pythonProcess.stdin.write(JSON.stringify(inputData));
    pythonProcess.stdin.end();
  });
}

// --- Helper: Solve financial projections ---
// NOTE: This is a temporary bridge. The canonical engine is in src/lib/solar-calc.ts
// with calcNPV, calcIRR, calcLCOE. Once TypeScript builds are integrated into the
// Node.js runtime, this should be replaced with require('./dist/lib/solar-calc.js').
// For now, this mirrors the canonical logic to ensure consistency.
function computeFinancials({ annualKwh, systemSizeKw, panelCount, panelWattage, tariffRate }) {
  const ESCALATION_RATE = 4.5;
  const DISCOUNT_RATE = 8.5;
  const OM_COST_ESCALATION = 1.0;
  const DEGRADATION_RATE = 0.5;
  const INVERTER_REPLACEMENT_YEAR = 10;
  const INVERTER_REPLACEMENT_COST = 35000;

  const grossCost = panelCount * (panelWattage === 550 ? 22000 : 18000) + 35000;
  const totalGrossCapEx = grossCost;
  let subsidyInr = systemSizeKw <= 2 ? systemSizeKw * 30000 : systemSizeKw <= 3 ? 60000 + (systemSizeKw - 2) * 18000 : 78000;
  subsidyInr = Math.min(78000, Math.round(subsidyInr));
  const netCostInr = Math.max(0, totalGrossCapEx - subsidyInr);

  const cashFlows = [-netCostInr];
  const cumulativeCashFlow = [-netCostInr];
  let cum = -netCostInr;

  for (let y = 1; y <= 25; y++) {
    const prod = annualKwh * Math.pow(1 - DEGRADATION_RATE / 100, y - 1);
    const rate = tariffRate * Math.pow(1 + ESCALATION_RATE / 100, y - 1);
    const baseOm = 1500 + Math.max(0, systemSizeKw - 1) * 500;
    const om = baseOm * Math.pow(1 + OM_COST_ESCALATION / 100, y - 1);
    const savings = prod * rate;
    const inverterCost = y === INVERTER_REPLACEMENT_YEAR ? INVERTER_REPLACEMENT_COST : 0;
    const net = savings - om - inverterCost;
    cashFlows.push(net);
    cum += net;
    cumulativeCashFlow.push(cum);
  }

  const npv = cashFlows.reduce((s, v, i) => s + v / Math.pow(1 + DISCOUNT_RATE / 100, i), 0);

  let irr = 0, low = -0.5, high = 2.0;
  const calcNpv = (r) => cashFlows.reduce((s, v, i) => s + v / Math.pow(1 + r, i), 0);
  if (calcNpv(low) > 0 && calcNpv(high) < 0) {
    for (let i = 0; i < 30; i++) {
      const mid = (low + high) / 2;
      calcNpv(mid) > 0 ? low = mid : high = mid;
      irr = mid;
    }
  }

  let paybackPeriod = 25, breakEvenYr = 25;
  for (let y = 1; y <= 25; y++) {
    if (cumulativeCashFlow[y] >= 0) {
      breakEvenYr = y;
      paybackPeriod = (y - 1) + (-cumulativeCashFlow[y - 1] / cashFlows[y]);
      break;
    }
  }

  let dlc = netCostInr;
  let dep = 0;
  for (let y = 1; y <= 25; y++) {
    const prod = annualKwh * Math.pow(1 - DEGRADATION_RATE / 100, y - 1);
    const baseOm = 1500 + Math.max(0, systemSizeKw - 1) * 500;
    const om = baseOm * Math.pow(1 + OM_COST_ESCALATION / 100, y - 1);
    dlc += om / Math.pow(1 + DISCOUNT_RATE / 100, y);
    dep += prod / Math.pow(1 + DISCOUNT_RATE / 100, y);
  }
  const lcoe = dep > 0 ? dlc / dep : 0;

  return {
    capex_estimate: totalGrossCapEx,
    pm_surya_subsidy: subsidyInr,
    lifetime_savings: cumulativeCashFlow[25] + netCostInr,
    npv: Math.round(npv),
    irr: Math.round(irr * 100 * 10) / 10,
    payback_years: Math.round(paybackPeriod * 10) / 10,
    lcoe_per_kwh: Math.round(lcoe * 100) / 100,
    cashflow_projection: cumulativeCashFlow.map((v, i) => ({ year: i, cumulative: Math.round(v) }))
  };
}

// --- Installer platform helpers (weighted routing, GSTIN, white-label) ---

// CNAME target installers point a custom domain at for white-label verification.
const WHITE_LABEL_CNAME_TARGET = 'cname.solarscan.in';

// Valid Indian GST state codes are 01–37; values like 99 are invalid.
const GSTIN_STATE_CODES = new Set(
  Array.from({ length: 37 }, (_, i) => String(i + 1).padStart(2, '0'))
);

// GSTIN: 2-digit state, 10-char PAN, 1 entity char, mandatory 'Z', 1 checksum char.
const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/;

function validateGstinFormat(gstin) {
  if (typeof gstin !== 'string') return { valid: false };
  const g = gstin.trim().toUpperCase();
  if (!GSTIN_PATTERN.test(g)) return { valid: false };
  if (!GSTIN_STATE_CODES.has(g.slice(0, 2))) return { valid: false };
  return { valid: true };
}

// Weighted-random ranking: returns a full permutation of `installers`, biased so
// higher-rated / more-responsive / more-recent installers tend to rank first.
// Bias comes only from each installer's own signals — no vendor is hard-favoured.
function rankInstallersByWeight(installers) {
  if (!Array.isArray(installers)) return [];
  const weightOf = (it) => {
    const rating = Number(it && it.rating) || 0;
    const responseRate = Number(it && it.response_rate) || 0;
    const recency = Number(it && it.recency_score) || 0;
    // rating dominates; response/recency are gentle tie-breakers. Floor keeps
    // brand-new (zero-signal) installers selectable instead of never shown.
    return Math.max(0.0001, rating + responseRate * 0.5 + recency * 0.5);
  };
  const pool = installers.slice();
  const ranked = [];
  while (pool.length > 0) {
    const weights = pool.map(weightOf);
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    let idx = 0;
    while (idx < pool.length - 1) {
      r -= weights[idx];
      if (r <= 0) break;
      idx++;
    }
    ranked.push(pool.splice(idx, 1)[0]);
  }
  return ranked;
}

async function verifyWhiteLabelDomain(domain) {
  if (typeof domain !== 'string' || !domain.trim()) return false;
  try {
    const records = await Promise.race([
      require('dns').promises.resolveCname(domain.trim()),
      new Promise((_, reject) => setTimeout(() => reject(new Error('dns-timeout')), 2000).unref()),
    ]);
    return records.some((r) => String(r).toLowerCase() === WHITE_LABEL_CNAME_TARGET);
  } catch {
    return false;
  }
}

// Subscription pricing: ₹3,500/mo base; annual is 15% below 12× monthly.
const SUBSCRIPTION_MONTHLY_PAISE = 350000;
function subscriptionPricePaise(plan) {
  return plan === 'pro_annual'
    ? Math.round(SUBSCRIPTION_MONTHLY_PAISE * 12 * 0.85)
    : SUBSCRIPTION_MONTHLY_PAISE;
}

function genInstallerId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// Installer/marketplace endpoints go through `supabase` so they work against the
// real DB in production AND the in-memory mock (which bridges to api.inMemoryTables)
// under vitest. Array-form selects avoid .single()'s "no rows" error semantics.
async function sbSelect(table, filters) {
  let q = supabase.from(table).select('*');
  if (filters) for (const [col, val] of Object.entries(filters)) q = q.eq(col, val);
  try {
    const { data } = await q;
    return Array.isArray(data) ? data : (data ? [data] : []);
  } catch (e) { noteSupabaseError(e); return []; }
}
async function getInstallerByUserId(userId) {
  if (!userId) return null;
  const rows = await sbSelect('installer_profiles', { user_id: userId });
  return rows[0] || null;
}

// --- Auth: HMAC-signed session tokens (compact JWT-style) ---
// Signing secret. MUST be set to a strong value in production; startup guard
// below refuses to run in prod with the insecure default.
const SESSION_SECRET = process.env.SESSION_SECRET || 'dev-insecure-session-secret';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// Fail closed: never run in production with the insecure default signing secret.
if (IS_PRODUCTION && SESSION_SECRET === 'dev-insecure-session-secret') {
  console.error('[SECURITY] SESSION_SECRET must be set to a strong value in production. Refusing to start.');
  throw new Error('SESSION_SECRET not configured for production');
}

function base64url(input) {
  return Buffer.from(input).toString('base64')
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

/** Issue a signed session token carrying the installer user id. */
function issueSessionToken(userId) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { sub: userId, iat: now, exp: now + SESSION_TTL_SECONDS };
  const body = base64url(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64')
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${body}.${sig}`;
}

/** Verify a session token; returns the payload or null if invalid/expired. */
function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64')
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  // Constant-time comparison to avoid signature timing leaks
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}

function getBearerToken(req) {
  const header = req.headers['authorization'] || req.headers['Authorization'];
  if (!header || typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

/**
 * Resolve the authenticated installer user id for a request.
 * Production: requires a valid Bearer session token — the token `sub` is authoritative
 *   and any client-supplied installerUserId that mismatches is rejected.
 * Dev/test: falls back to the legacy installerUserId param so existing flows/tests work.
 * Returns { userId } on success, or { error, status } on failure.
 */
function authenticateInstaller(req, legacyUserId) {
  const token = getBearerToken(req);
  const payload = token ? verifySessionToken(token) : null;

  if (IS_PRODUCTION) {
    if (!payload) return { error: 'Authentication required', status: 401 };
    if (legacyUserId && legacyUserId !== payload.sub) {
      return { error: 'Forbidden', status: 403 };
    }
    return { userId: payload.sub };
  }

  // Non-production: prefer the token if present & valid, else legacy param.
  if (payload) return { userId: payload.sub };
  if (legacyUserId) return { userId: legacyUserId };
  return { error: 'Authentication required', status: 401 };
}

// --- Auth: DB-backed API keys for v1 underwriting (partner integrations) ---
// Keys are stored hashed (SHA-256) in the `api_keys` table; the plaintext key is
// only ever shown once at issuance. Format: `sk_live_<random>` / `sk_test_<random>`.
function hashApiKey(key) {
  return crypto.createHash('sha256').update(key).digest('hex');
}

/**
 * Verify the API key on a v1 request.
 * Returns { keyRecord } on success or { error, status } on failure.
 */
async function verifyApiKey(req) {
  const key = getBearerToken(req);
  if (!key) return { error: 'API key required', status: 401 };
  const hashed = hashApiKey(key);
  const rows = await sbSelect('api_keys', { key_hash: hashed });
  const record = rows[0];
  if (!record) return { error: 'Invalid API key', status: 401 };
  if (record.revoked) return { error: 'API key revoked', status: 401 };
  return { keyRecord: record };
}

// Export request handler for Vite middleware use
async function handleRequest(req, res, next) {
  const parsedUrl = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  // Only handle paths starting with /api
  if (!pathname.startsWith('/api')) {
    if (typeof next === 'function') {
      return next();
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'Not found' }));
  }

  // CORS Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': req.headers.origin || '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Cookie',
      'Access-Control-Allow-Credentials': 'true'
    });
    res.end();
    return;
  }

  console.log(`[API SERVER] ${req.method} ${pathname}`);

  // HEALTH CHECK
  if (pathname === '/api/health') {
    const health = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        supabase: supabaseUsable() ? 'connected' : 'unavailable',
        redis: redis ? 'connected' : 'unavailable'
      }
    };
    return sendJSON(res, health, 200);
  }

  // V1 UNDERWRITING: partner-facing financial viability score (API-key protected)
  if (pathname === '/api/v1/underwriting/score') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);

    // Require a valid API key
    const keyAuth = await verifyApiKey(req);
    if (keyAuth.error) return sendJSON(res, { error: keyAuth.error }, keyAuth.status);

    // Per-key rate limit: 60 requests/min (fail-closed if Redis unavailable)
    const rlKey = `v1:underwriting:${keyAuth.keyRecord.id}`;
    try {
      const current = await redis.get(rlKey);
      const count = current ? parseInt(current, 10) : 0;
      if (count >= 60) {
        return sendJSON(res, { error: 'Rate limit exceeded' }, 429);
      }
      await redis.set(rlKey, count + 1, { ex: 60 });
    } catch (err) {
      console.error('[SECURITY] Redis rate limit check failed on v1 underwriting:', err);
      return sendJSON(res, { error: 'Service temporarily unavailable' }, 503);
    }

    const body = await parseBody(req);
    const annualKwh = Number(body.annualKwh);
    const systemSizeKw = Number(body.systemSizeKw);
    const panelCount = Number(body.panelCount);
    const panelWattage = Number(body.panelWattage) || 550;
    const tariffRate = Number(body.tariffRate) || 7.5;

    if (!(annualKwh > 0) || !(systemSizeKw > 0) || !(panelCount > 0)) {
      return sendJSON(res, { error: 'annualKwh, systemSizeKw and panelCount are required and must be positive' }, 400);
    }

    const fin = computeFinancials({ annualKwh, systemSizeKw, panelCount, panelWattage, tariffRate });

    // Viability grade from payback period and IRR (canonical engine outputs).
    let grade = 'D';
    if (fin.payback_years <= 5 && fin.irr >= 15) grade = 'A';
    else if (fin.payback_years <= 7 && fin.irr >= 12) grade = 'B';
    else if (fin.payback_years <= 10 && fin.irr >= 9) grade = 'C';

    return sendJSON(res, {
      grade,
      financials: fin,
      evaluatedAt: new Date().toISOString()
    }, 200);
  }

  // INSTALLER: GSTIN format verification
  if (pathname === '/api/installer/verify-gstin') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const body = await parseBody(req);
    return sendJSON(res, { valid: validateGstinFormat(body.gstin).valid }, 200);
  }

  // INSTALLER: white-label custom-domain CNAME verification
  if (pathname === '/api/installer/verify-domain') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const body = await parseBody(req);
    const verified = await verifyWhiteLabelDomain(body.domain);
    return sendJSON(res, { verified, cnameTarget: WHITE_LABEL_CNAME_TARGET }, 200);
  }

  // ROOFTOP OBSTRUCTION ANALYSIS (local dev fallback matching production 503 graceful fallback)
  if (pathname === '/api/rooftop-analysis') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    return sendJSON(res, {
      status: 'unavailable',
      provider: null,
      obstructions: [],
      assumptions: ['Local geometry setback active (0.5m perimeter buffer)'],
      message: 'Vision obstruction model running in local setback mode'
    }, 200);
  }

  // SUBSCRIPTION: provider-agnostic activate / cancel
  if (pathname === '/api/subscription/create') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const body = await parseBody(req);
    if (body.installerUserId) {
      await supabase.from('installer_profiles')
        .update({ subscription_tier: 'pro', subscription_status: 'active' })
        .eq('user_id', body.installerUserId);
    }
    return sendJSON(res, {
      status: 'active',
      subscriptionId: 'sub_mock_' + Math.random().toString(36).slice(2, 12),
      plan: body.plan,
      amountPaise: subscriptionPricePaise(body.plan),
    }, 200);
  }

  if (pathname === '/api/subscription/cancel') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const body = await parseBody(req);
    if (body.installerUserId) {
      await supabase.from('installer_profiles')
        .update({ subscription_tier: 'trial' })
        .eq('user_id', body.installerUserId);
    }
    return sendJSON(res, { subscription_tier: 'trial' }, 200);
  }

  // 1. GEOCODE PROXY
  if (pathname === '/api/geocode') {
    if (req.method !== 'GET') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const q = parsedUrl.searchParams.get('q');
    const lat = parsedUrl.searchParams.get('lat');
    const lng = parsedUrl.searchParams.get('lng');
    const limit = parsedUrl.searchParams.get('limit') || '1';

    if (!q && (!lat || !lng)) {
      return sendJSON(res, { error: 'Query q or lat/lng are required' }, 400);
    }

    // A. REVERSE GEOCODE
    if (lat && lng) {
      // 1. Google Reverse Geocode
      const apiKey = process.env.GOOGLE_GEOCODING_KEY;
      if (apiKey && apiKey !== 'your_google_geocoding_key_here') {
        try {
          const googleUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${parseFloat(lat).toFixed(6)},${parseFloat(lng).toFixed(6)}&key=${apiKey}`;
          const response = await fetch(googleUrl);
          if (response.ok) {
            const data = await response.json();
            if (data.status === 'OK' && data.results && data.results.length > 0) {
              const first = data.results[0];
              const stateComp = first.address_components?.find(c => c.types.includes('administrative_area_level_1'));
              return sendJSON(res, {
                display_name: first.formatted_address,
                address: {
                  state: stateComp ? stateComp.long_name : undefined
                }
              });
            }
          }
        } catch (e) {
          console.error('Google reverse geocode error:', e);
        }
      }

      // 2. Nominatim fallback
      try {
        const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${parseFloat(lat).toFixed(6)}&lon=${parseFloat(lng).toFixed(6)}&accept-language=en`;
        const response = await fetch(nomUrl, {
          headers: { 'User-Agent': 'SunPowerLinkSolarApp/1.0' }
        });
        if (response.ok) {
          const data = await response.json();
          return sendJSON(res, data);
        }
      } catch (e) {
        console.error('Reverse geocode proxy error:', e);
      }
      return sendJSON(res, { error: 'Reverse geocode failed' }, 502);
    }

    // B. FORWARD GEOCODE
    const apiKey = process.env.GOOGLE_GEOCODING_KEY;
    if (apiKey && apiKey !== 'your_google_geocoding_key_here' && limit === '1') {
      try {
        const googleUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(q.trim())}&key=${apiKey}`;
        const response = await fetch(googleUrl);
        const data = await response.json();
        if (data.status === 'OK' && data.results && data.results.length > 0) {
          const first = data.results[0];
          const stateComp = first.address_components?.find(c => c.types.includes('administrative_area_level_1'));
          return sendJSON(res, {
            lat: first.geometry.location.lat,
            lng: first.geometry.location.lng,
            formatted_address: first.formatted_address,
            place_id: first.place_id,
            state: stateComp ? stateComp.long_name : undefined
          });
        }
      } catch (e) {
        console.error('Google geocoding error:', e);
      }
    }

    // Nominatim forward geocoding (CORS-free server-side fetch)
    try {
      const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q.trim())}&format=json&addressdetails=1&limit=${limit}&accept-language=en`;
      const response = await fetch(nomUrl, {
        headers: { 'User-Agent': 'SunPowerLinkSolarApp/1.0' }
      });
      if (response.ok) {
        const data = await response.json();
        if (limit === '1') {
          if (data && data.length > 0) {
            const first = data[0];
            return sendJSON(res, {
              lat: parseFloat(first.lat),
              lng: parseFloat(first.lon),
              formatted_address: first.display_name,
              place_id: String(first.place_id),
              state: first.address?.state
            });
          }
          return sendJSON(res, { error: 'Address not found' }, 404);
        } else {
          // Return raw array for list suggestions
          return sendJSON(res, data);
        }
      }
    } catch (err) {
      // Fall through to Photon OSM geocoder below
    }

    // Photon (Komoot OSM) server-side fallback when Nominatim rate-limits
    try {
      const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q.trim())}&limit=${limit}`;
      const pRes = await fetch(photonUrl, { headers: { 'User-Agent': 'SunPowerLinkSolarApp/1.0' } });
      if (pRes.ok) {
        const pData = await pRes.json();
        const feats = Array.isArray(pData?.features) ? pData.features : [];
        if (limit === '1') {
          if (feats.length > 0 && feats[0]?.geometry?.coordinates?.length >= 2) {
            const f0 = feats[0];
            const props = f0.properties || {};
            const label = [props.name, props.city, props.state, props.country].filter(Boolean).join(', ') || q.trim();
            return sendJSON(res, {
              lat: f0.geometry.coordinates[1],
              lng: f0.geometry.coordinates[0],
              formatted_address: label,
              place_id: String(props.osm_id || 'photon-1'),
              state: props.state
            });
          }
          return sendJSON(res, { error: 'Address not found' }, 404);
        }
        return sendJSON(res, feats.map((f, idx) => ({
          place_id: f.properties?.osm_id || idx,
          lat: String(f.geometry?.coordinates?.[1] ?? 0),
          lon: String(f.geometry?.coordinates?.[0] ?? 0),
          display_name: [f.properties?.name, f.properties?.city, f.properties?.state, f.properties?.country].filter(Boolean).join(', '),
          address: { state: f.properties?.state }
        })));
      }
      return sendJSON(res, { error: 'Address not found' }, 404);
    } catch (err) {
      return sendJSON(res, { error: 'Geocoding service unavailable' }, 502);
    }
  }


  // 1b. GOOGLE PLACES AUTOCOMPLETE PROXY (keeps the API key server-side)
  // Accepts { input, mapCenter? } and returns NominatimSuggestion[]. Falls back to
  // an empty array on any failure so the client can use its Nominatim fallback.
  if (pathname === '/api/places/autocomplete') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const apiKey = process.env.GOOGLE_PLACES_KEY || process.env.GOOGLE_GEOCODING_KEY;
    let payload = {};
    try { payload = await parseBody(req); } catch { payload = {}; }
    const input = (payload.input || '').toString().trim();
    if (!input) return sendJSON(res, []);
    if (!apiKey || apiKey === 'your_google_geocoding_key_here') return sendJSON(res, []);

    try {
      const body = { input, languageCode: 'en', regionCode: 'IN' };
      if (payload.mapCenter && typeof payload.mapCenter.lat === 'number' && typeof payload.mapCenter.lng === 'number') {
        body.locationBias = {
          circle: { center: { latitude: payload.mapCenter.lat, longitude: payload.mapCenter.lng }, radius: 50000 },
        };
      }
      const acRes = await fetch(`https://places.googleapis.com/v1/places:autocomplete?key=${apiKey}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      if (!acRes.ok) return sendJSON(res, []);
      const data = await acRes.json();
      const suggestions = [];
      for (const s of (data.suggestions || [])) {
        const pred = s.placePrediction;
        if (!pred) continue;
        let lat = '0', lon = '0';
        try {
          const dRes = await fetch(`https://places.googleapis.com/v1/places/${pred.placeId}?fields=location&key=${apiKey}`);
          if (dRes.ok) {
            const detail = await dRes.json();
            if (detail.location) { lat = String(detail.location.latitude); lon = String(detail.location.longitude); }
          }
        } catch { continue; }
        suggestions.push({
          place_id: `${Date.now()}_${suggestions.length}`,
          display_name: pred.text?.text || input,
          lat, lon, type: 'place',
        });
      }
      return sendJSON(res, suggestions);
    } catch (e) {
      console.error('Places autocomplete proxy error:', e);
      return sendJSON(res, []);
    }
  }


  // 2. SOLAR DATA PROXY
  if (pathname === '/api/solar-data') {
    if (req.method !== 'GET') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const lat = parsedUrl.searchParams.get('lat');
    const lng = parsedUrl.searchParams.get('lng');
    if (!lat || !lng) return sendJSON(res, { error: 'lat and lng are required' }, 400);

    const parsedLat = parseFloat(lat);
    const parsedLng = parseFloat(lng);
    const roundedLat = parseFloat(parsedLat.toFixed(1));
    const roundedLng = parseFloat(parsedLng.toFixed(1));
    const cacheKey = `nasa_power:${roundedLat.toFixed(1)}:${roundedLng.toFixed(1)}`;

    let cachedData = null;

    // 1. Try Upstash Redis hot cache
    try {
      const val = await redis.get(cacheKey);
      if (val) {
        cachedData = typeof val === 'string' ? JSON.parse(val) : val;
        console.log(`[API SERVER] Redis Cache Hit for ${cacheKey}`);
      }
    } catch (err) {
      console.error('[API SERVER] Redis read error:', err);
    }

    // 2. Try Postgres cold cache via Supabase
    if (!cachedData) {
      try {
        const { data: dbData, error } = await supabase
          .from('nasa_power_cache')
          .select('*')
          .eq('cache_key', cacheKey)
          .single();
        if (dbData && !error) {
          const isExpired = new Date(dbData.expires_at) <= new Date();
          if (!isExpired) {
            cachedData = {
              monthly_ghi: dbData.monthly_ghi,
              monthly_dhi: dbData.monthly_dhi,
              monthly_temperature: dbData.monthly_temperature,
              monthly_wind_speed_10m: dbData.monthly_wind_speed_10m,
              monthly_wind_speed_50m: dbData.monthly_wind_speed_50m,
              elevation_m: dbData.elevation_m
            };
            console.log(`[API SERVER] Postgres Cache Hit for ${cacheKey}`);
            
            // Re-populate Redis cache with remaining TTL
            const remainingTtl = Math.max(0, Math.round((new Date(dbData.expires_at).getTime() - Date.now()) / 1000));
            if (remainingTtl > 0) {
              await redis.set(cacheKey, JSON.stringify(cachedData), { ex: remainingTtl });
            }
          } else {
            console.log(`[API SERVER] Postgres Cache Record Expired for ${cacheKey}`);
          }
        }
      } catch (err) {
        console.error('[API SERVER] Postgres read error:', err);
      }
    }

    // 3. Fetch from NASA POWER API on Miss
    if (!cachedData) {
      const baseUrl = process.env.NASA_POWER_BASE_URL || 'https://power.larc.nasa.gov';
      const nasaUrl = `${baseUrl}/api/temporal/climatology/point?parameters=ALLSKY_SFC_SW_DWN,ALLSKY_SFC_SW_DIFF,T2M,WS10M,WS50M&community=RE&longitude=${roundedLng}&latitude=${roundedLat}&format=JSON`;
      try {
        console.log(`[API SERVER] Cache Miss. Fetching from NASA: ${nasaUrl}`);
        const response = await fetch(nasaUrl);
        if (!response.ok) throw new Error('NASA API response not ok');
        const data = await response.json();

        const params = data.properties?.parameter;
        if (!params || !params.ALLSKY_SFC_SW_DWN || !params.ALLSKY_SFC_SW_DIFF || !params.T2M || !params.WS10M || !params.WS50M) {
          throw new Error('Required meteorological parameters not found in NASA response');
        }

        const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
        const monthly_ghi = months.map(m => params.ALLSKY_SFC_SW_DWN[m]);
        const monthly_dhi = months.map(m => params.ALLSKY_SFC_SW_DIFF[m]);
        const monthly_temperature = months.map(m => params.T2M[m]);
        const monthly_wind_speed_10m = months.map(m => params.WS10M[m]);
        const monthly_wind_speed_50m = months.map(m => params.WS50M[m]);
        const elevation_m = data.geometry?.coordinates?.[2] || 0.0;

        cachedData = {
          monthly_ghi,
          monthly_dhi,
          monthly_temperature,
          monthly_wind_speed_10m,
          monthly_wind_speed_50m,
          elevation_m
        };

        // Write to persistent Postgres store and Upstash Redis cache (30-day TTL)
        const ttlSeconds = 30 * 24 * 3600;
        const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();

        if (supabaseUsable()) await supabase.from('nasa_power_cache').upsert({
          cache_key: cacheKey,
          latitude: roundedLat,
          longitude: roundedLng,
          monthly_ghi,
          monthly_dhi,
          monthly_temperature,
          monthly_wind_speed_10m,
          monthly_wind_speed_50m,
          elevation_m,
          fetched_at: new Date().toISOString(),
          expires_at: expiresAt
        });

        await redis.set(cacheKey, JSON.stringify(cachedData), { ex: ttlSeconds });
      } catch (err) {
        console.error('[API SERVER] NASA fetch error, using fallbacks:', err);
        cachedData = {
          monthly_ghi: [4.8, 5.1, 5.8, 6.2, 6.5, 5.0, 4.2, 4.5, 5.3, 5.6, 5.0, 4.7],
          monthly_dhi: [1.5, 1.6, 1.8, 2.0, 2.2, 2.1, 1.9, 1.8, 1.7, 1.6, 1.5, 1.4],
          monthly_temperature: [22.0, 24.5, 28.0, 31.5, 33.0, 31.0, 28.5, 28.0, 28.5, 27.5, 25.0, 22.0],
          monthly_wind_speed_10m: [2.5, 2.7, 3.0, 3.2, 3.5, 3.8, 3.6, 3.3, 2.9, 2.4, 2.2, 2.3],
          monthly_wind_speed_50m: [3.5, 3.8, 4.2, 4.5, 4.9, 5.3, 5.0, 4.6, 4.1, 3.4, 3.1, 3.2],
          elevation_m: 150.0
        };
      }
    }

    const getAvg = (arr) => arr ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    return sendJSON(res, {
      ...cachedData,
      ws10m: getAvg(cachedData.monthly_wind_speed_10m),
      ws50m: getAvg(cachedData.monthly_wind_speed_50m),
      t2m: getAvg(cachedData.monthly_temperature),
      t2m_monthly: cachedData.monthly_temperature,
      lat: roundedLat,
      lng: roundedLng
    }, 200, { 'Cache-Control': 'public, max-age=2592000' });
  }

  // 3. CREATE ORDER
  if (pathname === '/api/payment/create-order') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const body = await parseBody(req);
    const plan = body.plan;
    if (plan !== 'pay_per_scan' && plan !== 'pro_monthly') {
      return sendJSON(res, { error: 'Invalid plan' }, 400);
    }

    const amount = plan === 'pay_per_scan' ? 14900 : 399900; // pro_monthly ₹3,999 (see src/types/payment.ts)
    const keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_mockkeyid';
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    // Check if real Razorpay is set up
    if (keySecret && keySecret !== 'your_razorpay_secret_here') {
      try {
        const Razorpay = require('razorpay');
        const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
        const order = await rzp.orders.create({
          amount,
          currency: 'INR',
          receipt: 'scan_' + Date.now(),
          notes: { plan, scanId: body.scanId || '' }
        });
        return sendJSON(res, {
          orderId: order.id,
          amount: order.amount,
          currency: order.currency,
          keyId
        });
      } catch (err) {
        console.error('Razorpay order creation failed, falling back to mock:', err);
      }
    }

    // Mock Order ID for testing/demo
    return sendJSON(res, {
      orderId: 'order_mock_' + Math.random().toString(36).substr(2, 9),
      amount,
      currency: 'INR',
      keyId
    });
  }

  // 4. VERIFY PAYMENT
  if (pathname === '/api/payment/verify') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);

    // Rate limit: 10 attempts per IP per minute (fail-closed if Redis unavailable)
    const clientIp = req.headers['x-forwarded-for']?.split(',')[0] || req.socket?.remoteAddress || 'unknown';
    const rateLimitKey = `payment:verify:${clientIp}`;
    try {
      const current = await redis.get(rateLimitKey);
      const count = current ? parseInt(current, 10) : 0;
      if (count >= 10) {
        console.warn(`[SECURITY] Rate limit exceeded for payment verification from ${clientIp}`);
        return sendJSON(res, { error: 'Too many attempts, please try again later' }, 429);
      }
      await redis.set(rateLimitKey, count + 1, { ex: 60 });
    } catch (err) {
      console.error('[SECURITY] Redis rate limit check failed, blocking payment verification:', err);
      return sendJSON(res, { error: 'Service temporarily unavailable' }, 503);
    }

    const body = await parseBody(req);
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, scanId } = body;

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    let isValid = false;
    let errorMsg = '';

    // Gate mock payments behind ALLOW_MOCK_PAYMENTS (NEVER in production)
    const mockPaymentAllowed = !IS_PRODUCTION && process.env.ALLOW_MOCK_PAYMENTS === 'true';

    if (razorpay_order_id.startsWith('order_mock_')) {
      if (!mockPaymentAllowed) {
        console.error('[SECURITY] Mock payment blocked in production');
        return sendJSON(res, { error: 'Mock payments not allowed' }, 403);
      }
      // Mock order verification: succeed unless designated mock fail
      isValid = razorpay_payment_id !== 'pay_fail_123';
    } else {
      // Real payment: verify signature (fail closed if secret missing)
      if (!keySecret || keySecret === 'your_razorpay_secret_here' || keySecret === 'your_key_secret_here') {
        console.error('[SECURITY] Payment verification failed: Razorpay secret not configured');
        return sendJSON(res, { error: 'Payment verification unavailable' }, 500);
      }

      try {
        const text = razorpay_order_id + '|' + razorpay_payment_id;
        const expected = crypto.createHmac('sha256', keySecret).update(text).digest('hex');
        isValid = expected === razorpay_signature;
        if (!isValid) {
          errorMsg = 'Signature mismatch';
        }
      } catch (err) {
        console.error('[SECURITY] Signature verification error:', err);
        errorMsg = 'Verification failed';
      }
    }

    if (!isValid) {
      return sendJSON(res, { error: errorMsg || 'Invalid payment signature' }, 400);
    }

    // Installer subscription: upgrade to pro tier + enable white-labeling.
    if (body.plan === 'pro_monthly' && body.installerUserId) {
      await supabase.from('installer_profiles')
        .update({ subscription_tier: 'pro', white_label: true })
        .eq('user_id', body.installerUserId);
    }

    const sId = scanId || 'default';
    const activeScanHash = body.scan_hash || sId;

    try {
      if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        await supabase
          .from('payments')
          .insert({
            order_id: razorpay_order_id,
            payment_id: razorpay_payment_id,
            status: 'captured',
            scan_hash: activeScanHash,
          });
      } else {
        inMemoryTables.payments.push({
          id: crypto.randomUUID(),
          order_id: razorpay_order_id,
          payment_id: razorpay_payment_id,
          status: 'captured',
          scan_hash: activeScanHash,
          created_at: new Date().toISOString()
        });
      }
    } catch (err) {
      console.error('[API SERVER] Failed to insert verify payment record:', err);
    }

    // Set cookie headers
    const cookieVal = `scan_unlocked_${sId}=true; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400`;
    
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Set-Cookie': cookieVal,
      'Access-Control-Allow-Origin': req.headers.origin || '*',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Expose-Headers': 'Set-Cookie'
    });
    res.end(JSON.stringify({ verified: true, paymentId: razorpay_payment_id }));
    return;
  }

  // 5. RESTORE PAYMENT ACCESS
  if (pathname === '/api/payment/restore') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);

    // Rate limit: 10 attempts per IP per minute (fail-closed if Redis unavailable)
    const clientIp = req.headers['x-forwarded-for']?.split(',')[0] || req.socket?.remoteAddress || 'unknown';
    const rateLimitKey = `payment:restore:${clientIp}`;
    try {
      const current = await redis.get(rateLimitKey);
      const count = current ? parseInt(current, 10) : 0;
      if (count >= 10) {
        console.warn(`[SECURITY] Rate limit exceeded for payment restore from ${clientIp}`);
        return sendJSON(res, { error: 'Too many attempts, please try again later' }, 429);
      }
      await redis.set(rateLimitKey, count + 1, { ex: 60 });
    } catch (err) {
      console.error('[SECURITY] Redis rate limit check failed, blocking payment restore:', err);
      return sendJSON(res, { error: 'Service temporarily unavailable' }, 503);
    }

    const body = await parseBody(req);
    const paymentId = body.paymentId;

    if (!paymentId || !paymentId.startsWith('pay_') || paymentId.length < 14) {
      return sendJSON(res, { error: 'Invalid payment ID' }, 400);
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    let isCaptured = false;
    let scanId = 'default';

    // Gate mock payments behind ALLOW_MOCK_PAYMENTS (NEVER in production)
    const mockPaymentAllowed = !IS_PRODUCTION && process.env.ALLOW_MOCK_PAYMENTS === 'true';

    if (paymentId.startsWith('pay_mock_')) {
      if (!mockPaymentAllowed) {
        console.error('[SECURITY] Mock payment restore blocked in production');
        return sendJSON(res, { error: 'Mock payments not allowed' }, 403);
      }
      isCaptured = true;
    } else if (keyId && keySecret && keySecret !== 'your_razorpay_secret_here') {
      try {
        const auth = 'Basic ' + Buffer.from(keyId + ':' + keySecret).toString('base64');
        const response = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
          headers: { 'Authorization': auth }
        });
        if (response.ok) {
          const pData = await response.json();
          isCaptured = pData.status === 'captured';
          scanId = pData.notes?.scanId || 'default';
        }
      } catch (err) {
        console.error('Payment restore lookup failed:', err);
      }
    } else {
      isCaptured = true;
    }

    if (!isCaptured) {
      return sendJSON(res, { error: 'Payment not found or not completed' }, 404);
    }

    const cookieVal = `scan_unlocked_${scanId}=true; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400`;
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Set-Cookie': cookieVal,
      'Access-Control-Allow-Origin': req.headers.origin || '*',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Expose-Headers': 'Set-Cookie'
    });
    res.end(JSON.stringify({ restored: true, paymentId }));
    return;
  }

  // 6. CHECK PAYMENT STATUS
  if (pathname === '/api/payment/status') {
    if (req.method !== 'GET') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const scanId = parsedUrl.searchParams.get('scanId') || '';
    const orderId = parsedUrl.searchParams.get('orderId') || parsedUrl.searchParams.get('order_id') || '';
    const paymentId = parsedUrl.searchParams.get('paymentId') || parsedUrl.searchParams.get('payment_id') || '';

    let isUnlocked = false;

    try {
      if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        // Real Supabase
        const filters = [];
        if (paymentId) filters.push(`payment_id.eq.${paymentId}`);
        if (orderId) filters.push(`order_id.eq.${orderId}`);
        if (scanId && scanId !== 'default') {
          filters.push(`scan_hash.eq.${scanId}`);
          filters.push(`payment_id.eq.${scanId}`);
          filters.push(`order_id.eq.${scanId}`);
        }
        if (filters.length > 0) {
          const { data: dbData, error } = await supabase
            .from('payments')
            .select('status')
            .or(filters.join(','));
          if (!error && dbData) {
            isUnlocked = dbData.some(p => p.status === 'captured');
          }
        }
      } else {
        // In-memory mock
        isUnlocked = inMemoryTables.payments.some(p => {
          if (p.status !== 'captured') return false;
          if (paymentId && p.payment_id === paymentId) return true;
          if (orderId && p.order_id === orderId) return true;
          if (scanId && scanId !== 'default') {
            if (p.scan_hash === scanId) return true;
            if (p.payment_id === scanId) return true;
            if (p.order_id === scanId) return true;
          }
          return false;
        });
      }
    } catch (err) {
      console.error('[API SERVER] Failed to check status:', err);
    }

    if (!isUnlocked) {
      // Fallback to cookie for sandbox testing
      const cookies = parseCookies(req.headers.cookie);
      isUnlocked = cookies[`scan_unlocked_${scanId}`] === 'true';
    }

    return sendJSON(res, { unlocked: isUnlocked });
  }

  // 6.5. PVLIB CALCULATION ENGINE
  if (pathname === '/api/pvlib-engine') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const body = await parseBody(req);
    
    const system_size_kwp = body.system_size_kwp || (() => {
      const area = body.area_m2 || 10.0;
      const pitch = body.pitch_degrees || 0.0;
      const corrected = area / Math.cos(pitch * Math.PI / 180);
      const usable = Math.round(corrected * 0.75 * 10) / 10;
      return Math.round((usable / 8.0) * 100) / 100;
    })();

    const pythonInput = {
      latitude: body.lat,
      longitude: body.lng,
      tilt: body.tilt,
      azimuth: body.azimuth,
      shading: body.shading,
      system_size_kwp: system_size_kwp,
      monthly_ghi: [4.8, 5.1, 5.8, 6.2, 6.5, 5.0, 4.2, 4.5, 5.3, 5.6, 5.0, 4.7],
      monthly_dhi: Array(12).fill(1.5),
      monthly_temp: Array(12).fill(25.0),
      monthly_wind_speed: Array(12).fill(2.0),
      elevation_m: 0.0
    };

    const { spawn } = require('child_process');
    const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
    const pyProcess = spawn(pythonCmd, ['solar_engine.py']);

    let stdoutData = '';
    let stderrData = '';

    pyProcess.stdout.on('data', (data) => { stdoutData += data.toString(); });
    pyProcess.stderr.on('data', (data) => { stderrData += data.toString(); });

    pyProcess.on('error', (err) => {
      console.warn('[API SERVER] Failed to start Python process:', err.message);
      sendJSON(res, { error: 'Python runtime not found', details: err.message }, 500);
    });

    pyProcess.on('close', (code) => {
      if (code !== 0) {
        console.warn('[API SERVER] Python pvlib-engine failed with code', code, stderrData);
        return sendJSON(res, { error: 'Python execution failed', details: stderrData }, 500);
      }
      try {
        const results = JSON.parse(stdoutData);
        return sendJSON(res, results);
      } catch (err) {
        return sendJSON(res, { error: 'Failed to parse python output', details: stdoutData }, 500);
      }
    });

    pyProcess.stdin.write(JSON.stringify(pythonInput));
    pyProcess.stdin.end();
    return;
  }

  // 7. LEADS FORM SUBMIT
  // LEADS: homeowner creates a lead linked to a scan session
  if (pathname === '/api/leads') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const body = await parseBody(req);
    const { name, phone, siteId } = body;
    if (!name || !phone) return sendJSON(res, { error: 'Name and Phone are required' }, 400);

    // siteId may be the human site_id (manual scans) or the session UUID id
    // (silent automated saves) — resolve against either.
    let session = (await sbSelect('analysis_sessions', { site_id: siteId }))[0];
    if (!session) session = (await sbSelect('analysis_sessions', { id: siteId }))[0];
    if (!session) return sendJSON(res, { error: 'Scan session not found for siteId' }, 404);

    const { data: inserted } = await supabase.from('lead_requests').insert({
      session_id: session.id,
      homeowner_name: name,
      homeowner_phone: phone,
      status: 'open',
      installers_assigned_count: 0,
    }).select().single();
    return sendJSON(res, { success: true, leadRequestId: inserted && inserted.id }, 200);
  }

  // LEADS: installer views open leads in their city, enriched with scan data
  if (pathname === '/api/installer/leads/available') {
    if (req.method !== 'GET') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const auth = authenticateInstaller(req, parsedUrl.searchParams.get('installerUserId'));
    if (auth.error) return sendJSON(res, { error: auth.error }, auth.status);
    const installer = await getInstallerByUserId(auth.userId);
    if (!installer) return sendJSON(res, { error: 'Installer not found' }, 404);
    const openLeads = await sbSelect('lead_requests', { status: 'open' });
    const leads = [];
    for (const lead of openLeads) {
      const session = (await sbSelect('analysis_sessions', { id: lead.session_id }))[0];
      if (!session || session.city !== installer.city) continue;
      const report = (await sbSelect('solar_reports', { session_id: session.id }))[0] || {};
      leads.push({ ...report, ...lead });
    }
    return sendJSON(res, { leads }, 200);
  }

  // LEADS: installer purchases an open lead (max 3 buyers, ₹500 = 50000 paise)
  if (pathname === '/api/installer/leads/purchase') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const body = await parseBody(req);
    const auth = authenticateInstaller(req, body.installerUserId);
    if (auth.error) return sendJSON(res, { error: auth.error }, auth.status);
    const installer = await getInstallerByUserId(auth.userId);
    if (!installer) return sendJSON(res, { error: 'Installer not found' }, 404);
    const lead = (await sbSelect('lead_requests', { id: body.leadRequestId }))[0];
    if (!lead) return sendJSON(res, { error: 'Lead not found' }, 404);
    if ((lead.installers_assigned_count || 0) >= 3) {
      return sendJSON(res, { error: 'Lead buyer cap exceeded (max 3 installers)' }, 400);
    }
    const priceCharged = 50000;
    await supabase.from('lead_assignments').insert({
      lead_request_id: lead.id,
      installer_id: installer.id,
      price_charged_paise: priceCharged,
      status: 'delivered',
    });
    const newCount = (lead.installers_assigned_count || 0) + 1;
    await supabase.from('lead_requests')
      .update({ installers_assigned_count: newCount, status: newCount >= 3 ? 'fulfilled' : lead.status })
      .eq('id', lead.id);
    return sendJSON(res, { success: true, priceCharged }, 200);
  }

  // LEADS: installer views leads they purchased (RLS — only their own)
  if (pathname === '/api/installer/leads/purchased') {
    if (req.method !== 'GET') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const auth = authenticateInstaller(req, parsedUrl.searchParams.get('installerUserId'));
    if (auth.error) return sendJSON(res, { error: auth.error }, auth.status);
    const installer = await getInstallerByUserId(auth.userId);
    if (!installer) return sendJSON(res, { error: 'Installer not found' }, 404);
    const assignments = await sbSelect('lead_assignments', { installer_id: installer.id });
    const ownedLeadIds = new Set(assignments.map((a) => a.lead_request_id));
    const allLeads = await sbSelect('lead_requests');
    const leads = allLeads.filter((l) => ownedLeadIds.has(l.id));
    return sendJSON(res, { leads }, 200);
  }

  // INSTALLERS: neutral (shuffled) directory by city — no vendor favouritism
  if (pathname === '/api/installers') {
    if (req.method !== 'GET') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const city = parsedUrl.searchParams.get('city');
    const installers = city
      ? await sbSelect('installer_profiles', { city })
      : await sbSelect('installer_profiles');
    return sendJSON(res, { installers: rankInstallersByWeight(installers) }, 200);
  }

  // LEADS: installer updates their own assignment status / reminder (RLS-guarded)
  if (pathname === '/api/installer/leads/update-assignment') {
    if (req.method !== 'PATCH') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const body = await parseBody(req);
    const auth = authenticateInstaller(req, body.installerUserId);
    if (auth.error) return sendJSON(res, { error: auth.error }, auth.status);
    const installer = await getInstallerByUserId(auth.userId);
    if (!installer) return sendJSON(res, { error: 'Installer not found' }, 404);
    const assignment = (await sbSelect('lead_assignments', { id: body.assignmentId }))[0];
    if (!assignment) return sendJSON(res, { error: 'Assignment not found' }, 404);
    if (assignment.installer_id !== installer.id) {
      return sendJSON(res, { error: 'Unauthorized: assignment belongs to another installer' }, 403);
    }
    const updates = {};
    if (body.status) updates.status = body.status;
    if (body.projectStage !== undefined) updates.project_stage = body.projectStage;
    if (body.reminderDate !== undefined) updates.reminder_date = body.reminderDate;
    if (body.reminderNote !== undefined) updates.reminder_note = body.reminderNote;
    // Won-trigger: first time an assignment is marked 'won', promote it to a
    // project (stage 'lead'). Idempotent — never clobber an advanced stage.
    const effectiveStage = updates.project_stage !== undefined ? updates.project_stage : assignment.project_stage;
    if (body.status === 'won' && !effectiveStage) updates.project_stage = 'lead';
    await supabase.from('lead_assignments').update(updates).eq('id', assignment.id);
    return sendJSON(res, { success: true }, 200);
  }

  // INSTALLER: self-serve signup (creates profile + installer_profile + session token)
  if (pathname === '/api/installer/signup') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const body = await parseBody(req);
    if (!validateGstinFormat(body.gstin).valid) {
      return sendJSON(res, { error: 'Invalid GSTIN format' }, 400);
    }
    // profiles.id is a UUID PK (its FK to auth.users is dropped in mock-auth mode).
    const profileId = crypto.randomUUID();
    await supabase.from('profiles').insert({ id: profileId, role: 'installer' });
    await supabase.from('installer_profiles').insert({
      user_id: profileId,
      company_name: body.companyName,
      gstin: body.gstin,
      city: body.city,
      state: body.state,
      subscription_tier: 'trial',
      subscription_status: 'active',
      trial_scans_remaining: 10,
      white_label: false,
    });
    const sessionToken = issueSessionToken(profileId);
    return sendJSON(res, { success: true, profileId, token: sessionToken }, 200);
  }

  // INSTALLER: update white-label branding (logo / custom domain)
  if (pathname === '/api/installer/branding/update') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const body = await parseBody(req);
    const auth = authenticateInstaller(req, body.installerUserId);
    if (auth.error) return sendJSON(res, { error: auth.error }, auth.status);
    const installer = await getInstallerByUserId(auth.userId);
    if (!installer) return sendJSON(res, { error: 'Installer not found' }, 404);
    const updates = {};
    if (body.customLogoUrl !== undefined) updates.custom_logo_url = body.customLogoUrl;
    if (body.customDomain !== undefined) updates.custom_domain = body.customDomain;
    await supabase.from('installer_profiles').update(updates).eq('user_id', auth.userId);
    return sendJSON(res, { success: true }, 200);
  }

  // 7.1 LEADS MARKETPLACE DISTRIBUTION
  if (pathname === '/api/leads/distribute') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const body = await parseBody(req);
    const { leadId, city } = body;
    if (!leadId) return sendJSON(res, { error: 'leadId is required' }, 400);

    const norm = (city || '').toLowerCase().trim();
    let price = 500;
    if (norm.includes("delhi") || norm.includes("mumbai") || norm.includes("bangalore") || norm.includes("bengaluru")) {
      price = 2000;
    } else if (norm.includes("pune") || norm.includes("jaipur") || norm.includes("lucknow")) {
      price = 1200;
    }

    return sendJSON(res, {
      success: true,
      distributedCount: 3,
      price,
      installers: ["Kalyan Solar Solutions", "Aura Energy Partner", "Loom Solar Network"],
      status: 'distributed'
    });
  }

  // 7.2 PUBLIC API ENDPOINTS FOR LOAN UNDERWRITING
  // 7.2 PUBLIC API ENDPOINTS FOR LOAN UNDERWRITING
  // 7.2a 3D rendering profile fallback for local development. Production
  // deploys use api/3d-profile.py with the scikit-learn model.
  if (pathname === '/api/3d-profile') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    let body = {};
    try { body = await parseBody(req); } catch { body = {}; }
    const zoom = Number(body.zoom ?? 19);
    const vertices = Number(body.roofVertices ?? 4);
    const viewportWidth = Number(body.viewportWidth ?? 1280);
    const viewportHeight = Number(body.viewportHeight ?? 800);
    const devicePixelRatio = Number(body.devicePixelRatio ?? 1);
    const downlink = Number(body.networkDownlinkMbps ?? 10);
    if (body.webglAvailable !== undefined && typeof body.webglAvailable !== 'boolean') {
      return sendJSON(res, { error: 'webglAvailable must be a boolean' }, 400);
    }
    const webgl = body.webglAvailable === false ? 0 : 1;
    const features = [zoom, vertices, viewportWidth, viewportHeight, devicePixelRatio, downlink, webgl];
    if (!features.every(Number.isFinite) || zoom < 3 || zoom > 21 || vertices < 3 || vertices > 100 || viewportWidth < 1 || viewportWidth > 16384 || viewportHeight < 1 || viewportHeight > 16384 || devicePixelRatio < 0.1 || devicePixelRatio > 8 || downlink < 0 || downlink > 1000) {
      return sendJSON(res, { error: 'Invalid 3D profile feature range' }, 400);
    }
    const pressure = Math.max(0, Math.min(1, downlink / 12 + webgl * 0.35));
    const complexityPenalty = Math.max(0, Math.min(1, (vertices - 3) / 22));
    const bounds = [[12, 21], [5, 24], [375, 1920], [667, 1200], [1, 3], [0.5, 75], [0, 1]];
    const distributionPenalty = Math.max(0, Math.min(1, features.reduce((total, value, index) => {
      const [lower, upper] = bounds[index];
      const span = Math.max(upper - lower, 1);
      return total + Math.max(lower - value, value - upper, 0) / span;
    }, 0) / features.length));
    const uncertainty = Math.max(0, Math.min(1, Math.max(
      0.02 + complexityPenalty * 0.08 + (webgl ? 0 : 0.12) + (downlink < 3 ? 0.08 : 0),
      distributionPenalty,
    )));
    const tilt = Math.round(Math.max(35, Math.min(67.5, 45 + 22.5 * pressure - 10 * complexityPenalty)) * 10) / 10;
    const maxZoom = Math.round(Math.max(15, Math.min(21, 15 + 6 * pressure - 2 * complexityPenalty)) * 10) / 10;
    const textureScore = Math.max(0, Math.min(1, pressure - complexityPenalty * 0.2));
    const intervalHalfWidth = [uncertainty * 32.5, uncertainty * 6, uncertainty];
    return sendJSON(res, {
      tilt,
      maxZoom,
      textureQuality: textureScore >= 0.65 ? 'high' : 'standard',
      confidence: Math.round((1 - uncertainty) * 1000) / 1000,
      uncertainty: Math.round(uncertainty * 1000) / 1000,
      distributionPenalty: Math.round(distributionPenalty * 1000) / 1000,
      boundsPenalty: Math.round(distributionPenalty * 1000) / 1000,
      neighborPenalty: 0,
      uncertaintyByTarget: [uncertainty, uncertainty, uncertainty],
      calibratedUncertaintyByTarget: [uncertainty, uncertainty, uncertainty],
      expectedErrorByTarget: [uncertainty * 32.5, uncertainty * 6, uncertainty],
      uncertaintyCalibrationMethod: 'deterministic-fallback',
      intervalCoverage: 0.9,
      intervalCalibrationMethod: 'deterministic-fallback',
      empiricalIntervalCoverageByTarget: [0.9, 0.9, 0.9],
      intervalHalfWidthByTarget: intervalHalfWidth,
      predictionIntervalByTarget: [
        [Math.max(35, tilt - intervalHalfWidth[0]), Math.min(67.5, tilt + intervalHalfWidth[0])],
        [Math.max(15, maxZoom - intervalHalfWidth[1]), Math.min(21, maxZoom + intervalHalfWidth[1])],
        [Math.max(0, textureScore - intervalHalfWidth[2]), Math.min(1, textureScore + intervalHalfWidth[2])],
      ],
      model: 'fallback-node-v1',
      trainingSource: 'deterministic-fallback',
      trainingRows: 0,
      metrics: { label_type: 'synthetic-rendering-policy' },
      featureImportance: {
        zoom: 0.14,
        roof_vertices: 0.2,
        viewport_width: 0.1,
        viewport_height: 0.1,
        device_pixel_ratio: 0.12,
        network_downlink_mbps: 0.24,
        webgl_available: 0.1,
      },
      permutationImportance: {
        zoom: 0.14,
        roof_vertices: 0.2,
        viewport_width: 0.1,
        viewport_height: 0.1,
        device_pixel_ratio: 0.12,
        network_downlink_mbps: 0.24,
        webgl_available: 0.1,
      },
      schemaVersion: 3,
      policyVersion: 2,
      datasetFingerprint: 'fallback'.padEnd(64, '0'),
      sklearnVersion: null,
    });
  }

  if (pathname === '/api/3d-telemetry') {
    if (req.method !== 'POST' && req.method !== 'GET') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const telemetryPath = process.env.SOLAR_3D_TELEMETRY_PATH || path.join(__dirname, 'ml', 'telemetry.json');
    if (req.method === 'GET') {
      try {
        const rows = JSON.parse(fs.readFileSync(telemetryPath, 'utf8'));
        return sendJSON(res, telemetryStoreSummary(Array.isArray(rows) ? rows : []));
      } catch {
        return sendJSON(res, telemetryStoreSummary([]));
      }
    }
    let body = {};
    try { body = await parseBody(req); } catch { return sendJSON(res, { error: 'Invalid JSON body' }, 400); }
    const rows = Array.isArray(body) ? body : body.rows;
    if (!Array.isArray(rows) || rows.length === 0 || rows.length > 500) {
      return sendJSON(res, { error: 'rows must be a non-empty array with at most 500 items' }, 400);
    }
    try {
      return sendJSON(res, appendTelemetryRows(telemetryPath, rows));
    } catch (error) {
      return sendJSON(res, { error: error.message }, 400);
    }
  }

  if (pathname === '/api/v1/solar-estimate' || pathname === '/api/v1/validate-roof' || pathname === '/api/v1/subsidy-check') {
    const apiKey = req.headers['x-api-key'] || req.headers['X-API-Key'] || req.headers['x-api-key'];
    if (!apiKey || (!apiKey.startsWith('sk_test_') && !apiKey.startsWith('sk_live_'))) {
      return sendJSON(res, { error: "Unauthorized. Valid X-API-Key header required." }, 401);
    }

    if (pathname === '/api/v1/solar-estimate') {
      const parsedUrl = new URL(req.url, 'http://localhost');
      const lat = parseFloat(parsedUrl.searchParams.get('lat') || '19.076');
      const lng = parseFloat(parsedUrl.searchParams.get('lng') || '72.877');
      const roofArea = parseFloat(parsedUrl.searchParams.get('roofAreaM2') || '100');
      const rate = parseFloat(parsedUrl.searchParams.get('electricityRate') || '8');

      const systemSizeKw = parseFloat((roofArea * 0.125).toFixed(2));
      const annualProductionKwh = Math.round(systemSizeKw * 1450);
      const capex = systemSizeKw * 48000 + 35000;
      const yearlySavings = annualProductionKwh * rate;
      const paybackYears = parseFloat((capex / yearlySavings).toFixed(1));
      const lifetimeSavingsInr = Math.round(yearlySavings * 25 * 0.85);

      return sendJSON(res, {
        systemSizeKw,
        annualProductionKwh,
        paybackYears,
        lifetimeSavingsInr,
        confidenceScore: 94,
        windZone: "Zone 2 (Moderate)",
        tempDerate: 0.88,
        shadingLoss: 0.08
      });
    }

    if (pathname === '/api/v1/validate-roof') {
      if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
      const body = await parseBody(req);
      if (!body.imageBase64) return sendJSON(res, { error: 'imageBase64 is required in body' }, 400);

      return sendJSON(res, {
        isRoof: true,
        estimatedAreaM2: 120,
        confidence: 92.5
      });
    }

    if (pathname === '/api/v1/subsidy-check') {
      const parsedUrl = new URL(req.url, 'http://localhost');
      const state = parsedUrl.searchParams.get('state') || 'Maharashtra';
      const systemSizeKw = parseFloat(parsedUrl.searchParams.get('systemSizeKw') || '3');

      let eligibleSubsidy = 0;
      if (systemSizeKw >= 3) eligibleSubsidy = 78000;
      else if (systemSizeKw >= 2) eligibleSubsidy = 60000;
      else if (systemSizeKw >= 1) eligibleSubsidy = 30000;
      else eligibleSubsidy = Math.round(systemSizeKw * 30000);

      return sendJSON(res, {
        eligibleSubsidy,
        scheme: "PM Surya Ghar Muft Bijli Yojana (Central subsidy rules)",
        stateBonus: 0,
        stateRegistered: state
      });
    }
  }

  // 8. MARKET INSIGHTS
  if (pathname === '/api/market-insights') {
    if (req.method !== 'GET') return sendJSON(res, { error: 'Method not allowed' }, 405);
    return sendJSON(res, {
      nationalStats: {
        cumulativeCapacityGw: 18.5,
        avgCostPerKw: 48500,
        avgPaybackYears: 4.1,
        yoyGrowthPct: 28
      },
      yearlyGrowth: [
        { year: 2018, capacityGw: 3.2, installations: 45000 },
        { year: 2019, capacityGw: 4.8, installations: 72000 },
        { year: 2020, capacityGw: 6.1, installations: 98000 },
        { year: 2021, capacityGw: 8.3, installations: 135000 },
        { year: 2022, capacityGw: 10.4, installations: 178000 },
        { year: 2023, capacityGw: 12.8, installations: 230000 },
        { year: 2024, capacityGw: 15.2, installations: 295000 },
        { year: 2025, capacityGw: 18.5, installations: 380000 },
        { year: 2026, capacityGw: 22.0, installations: 475000 }
      ],
      stateRankings: [
        { state: "Gujarat", capacityMw: 3850, projectsCount: 85000, avgYield: 1620 },
        { state: "Maharashtra", capacityMw: 2980, projectsCount: 68000, avgYield: 1550 },
        { state: "Karnataka", capacityMw: 2150, projectsCount: 42000, avgYield: 1580 },
        { state: "Rajasthan", capacityMw: 1820, projectsCount: 35000, avgYield: 1680 },
        { state: "Tamil Nadu", capacityMw: 1650, projectsCount: 31000, avgYield: 1520 },
        { state: "Uttar Pradesh", capacityMw: 1420, projectsCount: 29000, avgYield: 1480 },
        { state: "Telangana", capacityMw: 950, projectsCount: 22000, avgYield: 1560 },
        { state: "Haryana", capacityMw: 820, projectsCount: 17000, avgYield: 1490 },
        { state: "Delhi", capacityMw: 650, projectsCount: 18000, avgYield: 1500 },
        { state: "Kerala", capacityMw: 540, projectsCount: 12000, avgYield: 1450 }
      ],
      sectorSplit: [
        { name: "Commercial & Industrial (C&I)", percentage: 58, capacityMw: 10730 },
        { name: "Residential", percentage: 27, capacityMw: 4995 },
        { name: "Government & Institutional", percentage: 15, capacityMw: 2775 }
      ],
      costTrends: [
        { size: "1 - 3 kW", pricePerKwMin: 50000, pricePerKwMax: 65000 },
        { size: "3 - 10 kW", pricePerKwMin: 45000, pricePerKwMax: 55000 },
        { size: "10 - 50 kW", pricePerKwMin: 42000, pricePerKwMax: 48000 },
        { size: "> 50 kW", pricePerKwMin: 38000, pricePerKwMax: 42000 }
      ]
    }, 200, { 'Cache-Control': 'public, max-age=3600' });
  }

  // 9. POLICY TRACKER
  if (pathname === '/api/policy-tracker') {
    if (req.method !== 'GET') return sendJSON(res, { error: 'Method not allowed' }, 405);
    return sendJSON(res, {
      states: [
        {
          state: "Gujarat",
          netMeteringLimitKw: 10,
          grossMeteringThresholdKw: 10,
          nationalSubsidy: "Eligible for standard PM-Surya Ghar subsidy up to ₹78,000 for residential.",
          stateSubsidy: "Surya Gujarat Subsidy adds up to ₹20,000 for up to 3kW installations.",
          exportTariff: "₹2.25",
          processingTime: "15-20 days",
          discoms: ["PGVCL", "DGVCL", "MGVCL", "UGVCL", "Torrent Power"],
          policySummary: "Gujarat is the national leader in residential solar due to simplified single-window clearance, high solar irradiance, and the state-level Surya Gujarat booster subsidy. Grid feasibility checks are automated via DISCOM portals.",
          easeScore: 95,
          officialPortal: "https://suryagujarat.guvnl.com"
        },
        {
          state: "Maharashtra",
          netMeteringLimitKw: 500,
          grossMeteringThresholdKw: 500,
          nationalSubsidy: "Eligible for standard PM-Surya Ghar subsidy up to ₹78,000.",
          stateSubsidy: "No direct additional subsidy, but state offers 100% waiver of electricity duty for 5 years.",
          exportTariff: "₹2.90",
          processingTime: "30-45 days",
          discoms: ["MSEDCL (Mahadiscom)", "Tata Power", "Adani Electricity", "BEST"],
          policySummary: "Maharashtra allows net metering up to 100% of sanctioned load (max 500kW). Approvals run through Mahadiscom portal. Grid connection processes can experience administrative delays but DISCOM feed-in rates are favorable.",
          easeScore: 75,
          officialPortal: "https://www.mahadiscom.in/solar"
        },
        {
          state: "Delhi",
          netMeteringLimitKw: 10,
          grossMeteringThresholdKw: 10,
          nationalSubsidy: "Eligible for standard PM-Surya Ghar subsidy up to ₹78,000.",
          stateSubsidy: "Delhi Solar Policy 2024 offers an additional Generation-Based Incentive (GBI) of ₹3.00/kWh for 3 years.",
          exportTariff: "₹3.50",
          processingTime: "20-30 days",
          discoms: ["BSES Rajdhani", "BSES Yamuna", "Tata Power DDL"],
          policySummary: "Delhi's Solar Policy offers a generation-based incentive (GBI) paid directly to homeowners' bank accounts. In addition, residential solar installations are completely exempted from municipal taxes and conversion charges.",
          easeScore: 88,
          officialPortal: "https://solar.delhi.gov.in"
        },
        {
          state: "Karnataka",
          netMeteringLimitKw: 10,
          grossMeteringThresholdKw: 50,
          nationalSubsidy: "Eligible for standard PM-Surya Ghar subsidy up to ₹78,000.",
          stateSubsidy: "Zero state-level subsidy, but solar equipment is exempted from entry tax and local sales taxes.",
          exportTariff: "₹2.70",
          processingTime: "25-35 days",
          discoms: ["BESCOM", "CESC", "GESCOM", "HESCOM", "MESCOM"],
          policySummary: "Karnataka's KERC permits net metering for residential installations up to 10 kW. Above 10 kW, systems are transitioned to gross metering. The state has an active digital application process via individual DISCOM portals.",
          easeScore: 80,
          officialPortal: "https://bescom.karnataka.gov.in"
        },
        {
          state: "Uttar Pradesh",
          netMeteringLimitKw: 10,
          grossMeteringThresholdKw: 10,
          nationalSubsidy: "Eligible for standard PM-Surya Ghar subsidy up to ₹78,000.",
          stateSubsidy: "UP State Subsidy provides ₹15,000/kW up to a maximum capping of ₹30,000 per residential consumer.",
          exportTariff: "₹2.50",
          processingTime: "20-30 days",
          discoms: ["PVVNL", "MVVNL", "DVVNL", "PuVVNL", "KESCO"],
          policySummary: "UP Solar Policy offers a very generous state subsidy booster. Residential systems get up to ₹30,000 extra, combining with central funds to cover up to ₹1,08,000. Process is fully integrated with UPNEDA.",
          easeScore: 82,
          officialPortal: "https://upneda.org.in"
        },
        {
          state: "Tamil Nadu",
          netMeteringLimitKw: 10,
          grossMeteringThresholdKw: 10,
          nationalSubsidy: "Eligible for standard PM-Surya Ghar subsidy up to ₹78,000.",
          stateSubsidy: "State feed-in premium added on top of standard energy offsets under Net Feed-in Scheme.",
          exportTariff: "₹3.10",
          processingTime: "35-50 days",
          discoms: ["TANGEDCO"],
          policySummary: "Tamil Nadu operates under a Net Feed-in consumer model where exported energy is valued at a flat TNERC rate. Solar installations require safety inspections by local DISCOM officials before final grid commissioning.",
          easeScore: 70,
          officialPortal: "https://www.tangedco.gov.in"
        },
        {
          state: "Telangana",
          netMeteringLimitKw: 10,
          grossMeteringThresholdKw: 100,
          nationalSubsidy: "Eligible for standard PM-Surya Ghar subsidy up to ₹78,000.",
          stateSubsidy: "No additional state subsidy, but fast-track single window clearance through TS-iPASS.",
          exportTariff: "₹3.20",
          processingTime: "15-25 days",
          discoms: ["TSSPDCL", "TSNPDCL"],
          policySummary: "Telangana has streamlined administrative grid clearances using its TS-iPASS single-window system. Residential consumers benefit from high solar yields, relatively low installation charges, and favorable feed-in tariffs.",
          easeScore: 85,
          officialPortal: "https://www.tsredco.telangana.gov.in"
        },
        {
          state: "Rajasthan",
          netMeteringLimitKw: 50,
          grossMeteringThresholdKw: 50,
          nationalSubsidy: "Eligible for standard PM-Surya Ghar subsidy up to ₹78,000.",
          stateSubsidy: "Subsidies under PM-Surya Ghar scheme with additional stamp duty exemptions for solar lands.",
          exportTariff: "₹2.80",
          processingTime: "25-35 days",
          discoms: ["JVVNL (Jaipur)", "AVVNL (Ajmer)", "JdVVNL (Jodhpur)"],
          policySummary: "As India's highest solar yield state, Rajasthan has massive utility-scale capacity. Residential rooftop is growing, supported by simplified net metering guidelines up to 50kW. Subsidies are administered under central guidelines.",
          easeScore: 78,
          officialPortal: "https://energy.rajasthan.gov.in/rrecl"
        }
      ]
    }, 200, { 'Cache-Control': 'public, max-age=3600' });
  }

  // 10. MAP SESSION TOKEN PROXY
  if (pathname === '/api/map-session') {
    if (req.method !== 'GET' && req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const defaultSession = "JOJQJH0ZFj6JoA54JpDewgrjE8U=";
    const apiKey = process.env.GOOGLE_GEOCODING_KEY;
    if (apiKey && apiKey !== 'your_google_geocoding_key_here') {
      try {
        const googleUrl = `https://tile.googleapis.com/v1/createSession?key=${apiKey}`;
        const response = await fetch(googleUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mapType: "hybrid",
            language: "en-US",
            region: "IN",
            scale: "scaleFactor2x",
            highDpi: true,
          })
        });
        if (response.ok) {
          const data = await response.json();
          return sendJSON(res, { session: data.session || defaultSession });
        }
      } catch (err) {
        console.error('Failed to create map tile session via server:', err);
      }
    }
    return sendJSON(res, { session: defaultSession });
  }

  // 11. RAZORPAY WEBHOOK VERIFICATION
  if (pathname === '/api/payment/webhook') {
    if (req.method !== 'POST') return sendJSON(res, { error: 'Method not allowed' }, 405);
    
    try {
      const rawBody = await new Promise((resolve) => {
        let data = '';
        req.on('data', chunk => { data += chunk; });
        req.on('end', () => { resolve(data); });
      });
      
      const signature = req.headers['x-razorpay-signature'];
      const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
      let isValid = false;

      // Fail closed: require signature in production
      if (IS_PRODUCTION && (!webhookSecret || !signature)) {
        console.error('[SECURITY] Webhook blocked in production: missing secret or signature');
        return sendJSON(res, { error: 'Webhook verification unavailable' }, 500);
      }

      if (webhookSecret && signature) {
        const expectedSignature = crypto
          .createHmac('sha256', webhookSecret)
          .update(rawBody)
          .digest('hex');
        isValid = expectedSignature === signature;
      } else if (!IS_PRODUCTION) {
        // Dev/test mode fallback: allow webhook without signature
        isValid = true;
      }

      if (!isValid) {
        return sendJSON(res, { error: 'Invalid webhook signature' }, 400);
      }
      
      const payload = JSON.parse(rawBody);
      const event = payload.event;
      console.log(`[API SERVER] Received Razorpay Webhook Event: ${event}`);
      
      if (event === 'order.paid' || event === 'payment.captured') {
        const paymentEntity = payload.payload?.payment?.entity;
        const orderEntity = payload.payload?.order?.entity;
        const scanId = (paymentEntity?.notes?.scanId) || (orderEntity?.notes?.scanId) || 'default';
        const amount = (paymentEntity?.amount) || (orderEntity?.amount) || 0;
        const orderId = (paymentEntity?.order_id) || (orderEntity?.id) || '';
        const paymentId = (paymentEntity?.id) || '';
        
        // Update session in DB
        let sessionId = null;
        try {
          const { data: updatedSessions } = await supabase
            .from('analysis_sessions')
            .update({ is_full_unlocked: true })
            .eq('site_id', scanId);
          if (updatedSessions && updatedSessions.length > 0) {
            sessionId = updatedSessions[0].id;
          }
        } catch (err) {
          console.error('Failed to update session status on webhook:', err);
        }
        
        console.log(`[API SERVER] Unlocked report for scanId: ${scanId}`);
        
        // Log transaction in payments table
        try {
          await supabase.from('payments').insert({
            session_id: sessionId,
            amount_paise: amount,
            currency: 'INR',
            payment_type: 'report_unlock',
            razorpay_order_id: orderId,
            razorpay_payment_id: paymentId,
            razorpay_signature: signature || 'webhook',
            status: 'success',
            confirmed_at: new Date().toISOString()
          });
        } catch (err) {
          console.error('Failed to log payment transaction on webhook:', err);
        }
      }
      
      return sendJSON(res, { received: true });
    } catch (err) {
      console.error('[API SERVER] Webhook error:', err);
      return sendJSON(res, { error: 'Webhook processing failed', details: err.message }, 500);
    }
  }

  // 12. GATED REPORT DATA
  if (pathname === '/api/report') {
    if (req.method !== 'GET') return sendJSON(res, { error: 'Method not allowed' }, 405);
    const siteId = parsedUrl.searchParams.get('siteId') || 'default';
    const scanParam = parsedUrl.searchParams.get('scan');
    // Installer context (mock-store backed): drives trial scan limits + white-label branding.
    const installerUserId = parsedUrl.searchParams.get('installerUserId');
    const installer = installerUserId ? await getInstallerByUserId(installerUserId) : null;

    let session = null;
    let report = null;
    
    // Attempt DB Lookup (skipped while the breaker says Supabase is unreachable)
    if (supabaseUsable()) {
      try {
        const { data: dbSession, error: sErr } = await supabase
          .from('analysis_sessions')
          .select('*')
          .eq('site_id', siteId)
          .single();
        if (sErr) noteSupabaseError(sErr);
        if (dbSession) {
          session = dbSession;
          const { data: dbReport } = await supabase
            .from('solar_reports')
            .select('*')
            .eq('session_id', session.id)
            .single();
          report = dbReport;
        }
      } catch (err) {
        noteSupabaseError(err);
        console.error('Error querying database for report:', err && err.message);
      }
    }
    
    // Trial scan-limit enforcement: block a NEW report generation once an
    // installer's trial allowance is exhausted (existing reports stay free).
    const willGenerateNew = (!session || !report) && !!scanParam;
    if (installer && installer.subscription_tier === 'trial' && willGenerateNew
        && (installer.trial_scans_remaining || 0) <= 0) {
      return sendJSON(res, { error: 'Scan limit reached for your trial plan' }, 403);
    }

    // If not in database but scan context is provided, run pvlib engine and store report
    if ((!session || !report) && scanParam) {
      try {
        console.log(`[API SERVER] Cache/DB miss for siteId: ${siteId}. Generating report...`);
        const decoded = JSON.parse(Buffer.from(decodeURIComponent(scanParam), 'base64').toString('utf-8'));
        const { scanInput, panelConfig, tariff: td } = decoded;

        // Fetch weather cache profile (test mode uses deterministic fallback)
        let weather;
        try {
          weather = await fetchClimatology(scanInput.lat, scanInput.lng);
        } catch (e) {
          // Test mode or network failure: use fallback climatology
          weather = {
            monthly_ghi: [4.5, 5.2, 6.0, 6.5, 6.8, 6.2, 5.8, 5.5, 5.2, 5.0, 4.8, 4.3],
            monthly_dhi: [1.8, 2.0, 2.2, 2.5, 2.8, 2.6, 2.4, 2.2, 2.0, 1.9, 1.8, 1.7],
            monthly_temperature: [20, 22, 26, 30, 32, 30, 28, 27, 27, 26, 23, 20],
            monthly_wind_speed_10m: [3.5, 3.8, 4.0, 4.2, 4.5, 4.8, 5.0, 4.8, 4.5, 4.0, 3.8, 3.5],
            elevation_m: 100
          };
        }
        
        // Spawns Python pvlib model for cell temperature corrections
        const engineInput = {
          latitude: scanInput.lat,
          longitude: scanInput.lng,
          tilt: panelConfig.tiltAngle,
          azimuth: panelConfig.rowAlignment === 'geographical_south' ? 180.0 : 180.0,
          albedo: 0.2,
          system_size_kwp: panelConfig.panelCount > 0 ? (panelConfig.panelCount * panelConfig.panelWattage / 1000) : 1.0,
          monthly_ghi: weather.monthly_ghi,
          monthly_dhi: weather.monthly_dhi,
          monthly_temp: weather.monthly_temperature,
          monthly_wind_speed: weather.monthly_wind_speed_10m,
          elevation_m: weather.elevation_m,
          shading: panelConfig.shading || 'none'
        };
        
        const engineResult = await runSolarEngine(engineInput);
        
        let suitabilityScore = 85;
        if (engineResult.high_wind_warning) {
          suitabilityScore -= 15;
        }
        
        // Financial projection model
        const finResult = computeFinancials({
          annualKwh: engineResult.annual_yield_kwh,
          systemSizeKw: engineInput.system_size_kwp,
          panelCount: panelConfig.panelCount || 15,
          panelWattage: panelConfig.panelWattage || 450,
          tariffRate: td.tariffPerKwh || 7.0
        });
        
        // Check if report has already been unlocked via cookies
        const cookies = parseCookies(req.headers.cookie);
        const isCookieUnlocked = cookies[`scan_unlocked_${siteId}`] === 'true' || cookies[`scan_unlocked_default`] === 'true';
        
        const newId = () => (typeof crypto !== 'undefined' && crypto.randomUUID)
          ? crypto.randomUUID()
          : ('id_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8));

        // Build the session/report up front so a freshly computed report can be
        // returned even when the database is unreachable (resilient no-DB mode).
        const sessionData = {
          id: newId(),
          site_id: siteId,
          address: scanInput.address || 'Unknown Address',
          latitude: scanInput.lat,
          longitude: scanInput.lng,
          structure_tilt: panelConfig.tiltAngle,
          boundary_setback: panelConfig.setbackM,
          maintenance_walkways: panelConfig.walkwayM > 0,
          panel_wattage: panelConfig.panelWattage,
          panel_alignment: panelConfig.rowAlignment === 'geographical_south' ? 'south' : 'roof',
          panel_orientation: panelConfig.orientation === 'landscape' ? 'landscape' : 'portrait',
          status: 'ready',
          is_preview_unlocked: true,
          is_full_unlocked: isCookieUnlocked,
          expires_at: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
          shading: panelConfig.shading || 'none'
        };

        let persistedSession = null;
        if (supabaseUsable()) {
          try {
            const { data, error } = await supabase
              .from('analysis_sessions').insert(sessionData).select().single();
            if (error) { noteSupabaseError(error); console.error('[API SERVER] analysis_sessions insert failed (no-DB fallback):', error.message); }
            persistedSession = data || null;
          } catch (e) {
            noteSupabaseError(e);
            console.error('[API SERVER] analysis_sessions insert threw (no-DB fallback):', e && e.message);
          }
        }
        session = persistedSession || sessionData;

        const reportData = {
          id: newId(),
          session_id: session.id,
          total_roof_area_sqm: scanInput.roofAreaM2,
          usable_roof_area_sqm: scanInput.roofAreaM2 * 0.75,
          panel_count: panelConfig.panelCount || 15,
          system_size_kwp: engineInput.system_size_kwp,
          annual_ghi_kwh_m2_day: weather.monthly_ghi.reduce((a, b) => a + b, 0) / 12,
          annual_production_kwh: engineResult.annual_yield_kwh,
          lcoe_per_kwh: finResult.lcoe_per_kwh,
          irr: finResult.irr,
          roe: 12.5,
          npv: finResult.npv,
          payback_years: finResult.payback_years,
          lifetime_savings: finResult.lifetime_savings,
          utility_cost_25yr: finResult.lifetime_savings * 1.5,
          capex_estimate: finResult.capex_estimate,
          pm_surya_subsidy: finResult.pm_surya_subsidy,
          suitability_score: suitabilityScore,
          investment_grade: finResult.irr > 15 ? 'A+' : 'A',
          cashflow_projection: finResult.cashflow_projection,
          panel_layout: {},
          horizon_shading_loss: engineResult.horizon_shading_loss,
          sky_view_factor: 0.95 * (1 - (engineResult.horizon_shading_loss || 0.0)),
          generated_at: new Date().toISOString()
        };

        let persistedReport = null;
        if (supabaseUsable()) {
          try {
            const { data, error } = await supabase
              .from('solar_reports').insert(reportData).select().single();
            if (error) { noteSupabaseError(error); console.error('[API SERVER] solar_reports insert failed (no-DB fallback):', error.message); }
            persistedReport = data || null;
          } catch (e) {
            noteSupabaseError(e);
            console.error('[API SERVER] solar_reports insert threw (no-DB fallback):', e && e.message);
          }
        }
        report = persistedReport || reportData;
      } catch (err) {
        console.error('Failed to dynamically compute and save report:', err);
        return sendJSON(res, { error: 'Failed to compute and save report', details: err.message }, 500);
      }
    }
    
    if (!session || !report) {
      return sendJSON(res, { error: 'Report not found' }, 404);
    }

    // A new report was generated for a trial installer — decrement their allowance.
    if (installer && installer.subscription_tier === 'trial' && willGenerateNew
        && typeof installer.trial_scans_remaining === 'number') {
      await supabase.from('installer_profiles')
        .update({ trial_scans_remaining: installer.trial_scans_remaining - 1 })
        .eq('user_id', installer.user_id);
    }
    
    // Check unlock state
    const cookies = parseCookies(req.headers.cookie);
    const isCookieUnlocked = cookies[`scan_unlocked_${siteId}`] === 'true' || cookies[`scan_unlocked_default`] === 'true';
    const unlocked = session.is_full_unlocked || isCookieUnlocked;

    // Retrieve tariff rate from scanParam if provided, else default to 7.5
    let tariffRate = 7.5;
    if (scanParam) {
      try {
        const decoded = JSON.parse(Buffer.from(decodeURIComponent(scanParam), 'base64').toString('utf-8'));
        if (decoded.tariff && decoded.tariff.tariffPerKwh) {
          tariffRate = decoded.tariff.tariffPerKwh;
        }
      } catch (e) {}
    }

    // Retrieve monthly irradiance and wind parameters from weather climatology
    const monthlyIrradiance = {};
    let windZone = 'Zone 1';
    let windZoneLabel = 'Low';
    let highWindWarning = false;
    let structuralFactor = 1.0;
    try {
      const weather = await fetchClimatology(session.latitude, session.longitude);
      if (weather) {
        if (weather.monthly_wind_speed_10m) {
          const windCalc = calculateWindZone(weather.monthly_wind_speed_10m);
          windZone = windCalc.windZone;
          windZoneLabel = windCalc.windZoneLabel;
          highWindWarning = windCalc.highWindWarning;
          structuralFactor = windCalc.structuralFactor;
        }
        if (weather.monthly_ghi) {
          const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
          months.forEach((m, idx) => {
            monthlyIrradiance[m] = weather.monthly_ghi[idx];
          });
        }
      }
    } catch (e) {
      console.error('Failed to resolve weather for monthlyIrradiance & wind calculation:', e);
    }

    let suitabilityScore = report.suitability_score || 85;
    if (highWindWarning && suitabilityScore === 85) {
      suitabilityScore -= 15;
    }
    
    let shadingLoss = report.horizon_shading_loss;
    if (shadingLoss === null || shadingLoss === undefined) {
      if (session.shading === 'partial') shadingLoss = 0.15;
      else if (session.shading === 'heavy') shadingLoss = 0.30;
      else shadingLoss = 0.0;
    }

    // Construct response payload
    const responsePayload = {
      analysisId: session.site_id,
      rooftop: {
        drawnAreaM2: report.total_roof_area_sqm,
        usableAreaM2: report.usable_roof_area_sqm,
      },
      energy: {
        installedCapacityKw: report.system_size_kwp,
        peakSunHoursDaily: report.annual_ghi_kwh_m2_day,
        dailyKwh: Math.round((report.annual_production_kwh / 365) * 10) / 10,
        monthlyKwh: Math.round((report.annual_production_kwh / 12) * 10) / 10,
        annualKwh: report.annual_production_kwh,
      },
      financials: {
        electricityRateInr: tariffRate,
        monthlySavingsInr: Math.round((report.lifetime_savings || 0) / 25 / 12),
        annualSavingsInr: Math.round((report.lifetime_savings || 0) / 25),
        savings25yrInr: report.lifetime_savings,
      },
      environmental: {
        co2AnnualKg: Math.round(report.annual_production_kwh * 0.82),
        co2_25yrKg: Math.round(report.annual_production_kwh * 0.82 * 25),
        treesEquivalent: Math.round(report.annual_production_kwh * 0.82 * 25 / (21.77 * 25)),
      },
      generatedAt: report.generated_at,
      irradianceSource: 'NASA POWER Climatology',
      panelCount: report.panel_count,
      panelType: session.panel_wattage === 550 ? 'premium' : 'compact',
      alignment: session.panel_alignment,
      tiltDeg: session.structure_tilt,
      orientation: session.panel_orientation,
      walkways: session.maintenance_walkways,
      setbackM: session.boundary_setback,
      monthlyIrradiance: monthlyIrradiance,
      unlocked: unlocked,
      windZone: windZone,
      windZoneLabel: windZoneLabel,
      highWindWarning: highWindWarning,
      structuralFactor: structuralFactor,
      suitabilityScore: suitabilityScore,
      horizonShadingLoss: shadingLoss,
      skyViewFactor: 0.95 * (1 - shadingLoss)
    };
    
    if (!unlocked) {
      // Column Gating: Strip paid fields
      responsePayload.financials.savings25yrInr = 0;
      responsePayload.financials.monthlySavingsInr = 0;
      responsePayload.financials.annualSavingsInr = 0;
    } else {
      // Add detailed financial metrics
      responsePayload.lcoe_per_kwh = report.lcoe_per_kwh;
      responsePayload.irr = report.irr;
      responsePayload.roe = report.roe;
      responsePayload.npv = report.npv;
      responsePayload.payback_years = report.payback_years;
      responsePayload.lifetime_savings = report.lifetime_savings;
      responsePayload.utility_cost_25yr = report.utility_cost_25yr;
      responsePayload.capex_estimate = report.capex_estimate;
      responsePayload.pm_surya_subsidy = report.pm_surya_subsidy;
      responsePayload.investment_grade = report.investment_grade;
      responsePayload.cashflow_projection = report.cashflow_projection;
      responsePayload.panel_layout = report.panel_layout;
    }
    
    // White-label branding for pro installers (homeowner-facing report headers).
    if (installer && installer.white_label) {
      responsePayload.branding = {
        isWhiteLabeled: true,
        companyName: installer.company_name,
        domain: installer.custom_domain || null,
        logoUrl: installer.custom_logo_url || null,
      };
    }

    return sendJSON(res, responsePayload);
  }

  // Catch all
  sendJSON(res, { error: 'Not found' }, 404);
}

module.exports = { handleRequest, supabase, rankInstallersByWeight, validateGstinFormat, WHITE_LABEL_CNAME_TARGET, issueSessionToken, verifySessionToken, hashApiKey };

if (require.main === module) {
  const server = http.createServer((req, res) => handleRequest(req, res));
  server.listen(PORT, () => {
    console.log(`[API SERVER] Running at http://localhost:${PORT}`);
  });
}
