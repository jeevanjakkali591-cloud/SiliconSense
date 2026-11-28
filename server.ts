import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  generateParetoSweep,
  runFullAnalysis,
  type AnalysisConfig,
  type FullAnalysisResult,
} from './src/engine/vlsiEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HISTORY_FILE = path.join(__dirname, '.siliconsense-history.json');

interface SavedRunSummary {
  id: string;
  timestampIso: string;
  config: AnalysisConfig;
  predictedAreaUm2: number;
  accuracyPct: number;
  nmed: number;
  totalPowerUw: number;
  criticalDelayNs: number;
  wirelengthUm: number;
  edap: number;
  exactProduct: number;
  approxProduct: number;
}

const runHistory: SavedRunSummary[] = [];

function loadHistory(): void {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      const raw = fs.readFileSync(HISTORY_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        runHistory.splice(0, runHistory.length, ...parsed.slice(0, 40));
      }
    }
  } catch {
    // Ignore read errors and fall back to empty in-memory log
  }
}

function saveHistory(): void {
  try {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(runHistory.slice(0, 40), null, 2), 'utf-8');
  } catch {
    // Ignore write errors in read-only environments
  }
}

function summarizeRun(res: FullAnalysisResult): SavedRunSummary {
  return {
    id: res.id,
    timestampIso: res.timestampIso,
    config: res.config,
    predictedAreaUm2: Number(res.mlMetrics.predictedAreaUm2.toFixed(2)),
    accuracyPct: Number(res.exhaustiveAccuracy.accuracyPct.toFixed(4)),
    nmed: res.exhaustiveAccuracy.nmed,
    totalPowerUw: Number(res.mlMetrics.totalPowerUw.toFixed(2)),
    criticalDelayNs: Number(res.mlMetrics.criticalDelayNs.toFixed(3)),
    wirelengthUm: res.openRoad.totalWirelengthUm,
    edap: Number(res.mlMetrics.edap.toFixed(1)),
    exactProduct: res.singleInput.exactProduct,
    approxProduct: res.singleInput.approxProduct,
  };
}

loadHistory();

if (runHistory.length === 0) {
  const seedConfigs: AnalysisConfig[] = [
    {
      operandA: 183,
      operandB: 214,
      topology: 'drum',
      approxDepth: 3,
      processNode: 'sky130hd',
      targetFreqMHz: 400,
      utilization: 0.65,
      vdd: 1.8,
    },
    {
      operandA: 183,
      operandB: 214,
      topology: 'bam',
      approxDepth: 4,
      processNode: 'sky130hd',
      targetFreqMHz: 400,
      utilization: 0.65,
      vdd: 1.8,
    },
    {
      operandA: 183,
      operandB: 214,
      topology: 'exact_array',
      approxDepth: 0,
      processNode: 'sky130hd',
      targetFreqMHz: 400,
      utilization: 0.65,
      vdd: 1.8,
    },
  ];
  for (const cfg of seedConfigs) {
    runHistory.push(summarizeRun(runFullAnalysis(cfg)));
  }
  saveHistory();
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'SiliconSense VLSI & ML Engine' });
  });

  app.post('/api/analyze', (req, res) => {
    try {
      const body = req.body as Partial<AnalysisConfig>;
      const config: AnalysisConfig = {
        operandA: typeof body.operandA === 'number' ? body.operandA : 183,
        operandB: typeof body.operandB === 'number' ? body.operandB : 214,
        topology: body.topology ?? 'drum',
        approxDepth: typeof body.approxDepth === 'number' ? body.approxDepth : 3,
        processNode: body.processNode ?? 'sky130hd',
        targetFreqMHz: typeof body.targetFreqMHz === 'number' ? body.targetFreqMHz : 400,
        utilization: typeof body.utilization === 'number' ? body.utilization : 0.65,
        vdd: typeof body.vdd === 'number' ? body.vdd : 1.8,
      };

      const result = runFullAnalysis(config);
      if (req.query.record !== 'false') {
        runHistory.unshift(summarizeRun(result));
        if (runHistory.length > 40) runHistory.length = 40;
        saveHistory();
      }
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Analysis failed';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/sweep', (req, res) => {
    try {
      const body = req.body as Partial<AnalysisConfig>;
      const baseConfig: AnalysisConfig = {
        operandA: typeof body.operandA === 'number' ? body.operandA : 183,
        operandB: typeof body.operandB === 'number' ? body.operandB : 214,
        topology: body.topology ?? 'drum',
        approxDepth: typeof body.approxDepth === 'number' ? body.approxDepth : 3,
        processNode: body.processNode ?? 'sky130hd',
        targetFreqMHz: typeof body.targetFreqMHz === 'number' ? body.targetFreqMHz : 400,
        utilization: typeof body.utilization === 'number' ? body.utilization : 0.65,
        vdd: typeof body.vdd === 'number' ? body.vdd : 1.8,
      };
      const pareto = generateParetoSweep(baseConfig);
      res.json({ points: pareto });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sweep failed';
      res.status(400).json({ error: message });
    }
  });

  app.get('/api/history', (_req, res) => {
    res.json({ runs: runHistory });
  });

  app.delete('/api/history/:id', (req, res) => {
    const idx = runHistory.findIndex((r) => r.id === req.params.id);
    if (idx !== -1) {
      runHistory.splice(idx, 1);
      saveHistory();
    }
    res.json({ runs: runHistory });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`SiliconSense server listening on http://0.0.0.0:${port}`);
  });
}

createServer();
