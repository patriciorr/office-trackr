import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import eventRoutes from './routes/eventRoutes';
import {errorHandler} from './middleware/errorHandler';

const app = express();

const trustProxyHops = process.env.TRUST_PROXY ?? (process.env.RAILWAY_ENVIRONMENT_ID ? '1' : undefined);
if (trustProxyHops !== undefined) {
  const parsedTrustProxyHops = Number(trustProxyHops);
  if (!/^\d+$/.test(trustProxyHops) || !Number.isSafeInteger(parsedTrustProxyHops)) {
    throw new Error('TRUST_PROXY must be a non-negative integer');
  }
  app.set('trust proxy', parsedTrustProxyHops);
}

const origins = [
  'http://localhost',
  'http://localhost:80',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

app.use(
  cors({
    origin: origins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD'],
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'Access-Control-Allow-Origin'],
  })
);
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/events', eventRoutes);

// Global error handler (should be last)
app.use(errorHandler);

export default app;
