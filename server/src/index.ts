import 'dotenv/config';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { pool } from './db.js';
import authRouter from './routes/auth.js';
import memoriesRouter from './routes/memories.js';
import mobileSyncRouter from './routes/mobileSync.js';
import peopleRouter from './routes/people.js';
import { PhotoStorageError } from './storage/objectStorage.js';

const app = express();
app.disable('x-powered-by');
if (config.isProduction) app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({
  origin: config.webOrigin,
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type', 'X-Photo-Kind', 'X-Photo-Client-Id'],
}));
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());

app.use((request, response, next) => {
  if (['POST', 'PATCH', 'DELETE'].includes(request.method)) {
    const origin = request.get('origin');
    if (origin && origin !== config.webOrigin) {
      response.status(403).json({ error: 'This request origin is not allowed.' });
      return;
    }
  }
  next();
});

app.get('/api/health', async (_request, response) => {
  try {
    await pool.query('SELECT 1');
    response.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    console.error('Health check could not reach PostgreSQL', error);
    response.status(503).json({ status: 'error', database: 'unavailable' });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/people', peopleRouter);
app.use('/api/memories', memoriesRouter);
app.use('/api/mobile', mobileSyncRouter);

app.use((_request, response) => {
  response.status(404).json({ error: 'This API route does not exist.' });
});

const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  if (error instanceof PhotoStorageError) {
    response.status(error.status).json({ error: error.message });
    return;
  }
  if (typeof error === 'object' && error !== null && 'status' in error && error.status === 413) {
    response.status(413).json({ error: 'Photos must be 8 MB or smaller.' });
    return;
  }
  console.error('API request failed', error);
  response.status(500).json({ error: 'Something went wrong. Please try again.' });
};
app.use(errorHandler);

const server = app.listen(config.port, () => {
  console.info(`NeoMemory API listening on http://localhost:${config.port}`);
});

async function shutdown() {
  server.close(() => {
    void pool.end()
      .then(() => process.exit(0))
      .catch((error: unknown) => {
        console.error('Could not close the PostgreSQL connection pool', error);
        process.exit(1);
      });
  });
}

process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
