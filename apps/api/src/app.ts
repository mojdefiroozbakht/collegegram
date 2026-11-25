
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger.js';
import express from 'express';
import { errorHandler, notFound } from './middleware/errors.js';
import { requireAuth } from './middleware/requireAuth.js';
import authRoutes from './routes/authRoutes.js';
import otpRoutes from './routes/otpRoutes.js';
import registerRoutes from './routes/registerRoutes.js';
import postRoutes from './routes/postRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import closeFriendRoutes from './routes/closeFriendRoutes.js';
import userRoutes from './routes/userRoutes.js';
import followListRoutes from './routes/followListRoutes.js';
import followRequestRoutes from './routes/followRequestRoutes.js';
import followRoutes from './routes/followRoutes.js';
import blockRoutes from './routes/blockRoutes.js';
import { UPLOAD_ROOT } from './services/storageService.js';
import feedRoutes from './routes/feedRoutes.js';
import exploreRoutes from './routes/exploreRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import commentRoutes from './routes/commentRoutes.js';
import postLikeRoutes from './routes/postLikeRoutes.js';
import engagementRoutes from './routes/engagementRoutes.js';
import commentLikeRoutes from './routes/commentLikeRoutes.js';
import storyRoutes from './routes/storyRoutes.js';
import searchHistoryRoutes from './routes/searchHistoryRoutes.js';
import chatRoutes from './routes/chatRoutes.js';


const app = express();

const proxyHops = Number(process.env.TRUST_PROXY ?? 0);
if (Number.isInteger(proxyHops) && proxyHops > 0) app.set('trust proxy', proxyHops);

app.use(express.json());

app.use(
  '/uploads',
  express.static(UPLOAD_ROOT, {
    index: false,
    dotfiles: 'deny',
    maxAge: '7d',
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  }),
);

app.use('/api/auth', authRoutes);
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use('/api/auth', otpRoutes);
app.use('/api/auth', registerRoutes);

app.use('/api', feedRoutes);
app.use('/api', postRoutes);
app.use('/api', commentRoutes);
app.use('/api', engagementRoutes);
app.use('/api', postLikeRoutes);
app.use('/api', commentLikeRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/close-friends', closeFriendRoutes);
app.use('/api/users', userRoutes);
app.use('/api/users', followListRoutes);
app.use('/api/follows', followRoutes);
app.use('/api/blocks', blockRoutes);
app.use('/api/follow-requests', followRequestRoutes);
app.use('/api/explore', exploreRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api', storyRoutes);
app.use('/api/explore/history', searchHistoryRoutes);
app.use('/api/chat', chatRoutes);


app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/protected', requireAuth, (_req, res) => {
  res.json({
    message: 'Authenticated successfully',
    userId: res.locals.userId,
  });
});

app.use(notFound);
app.use(errorHandler);

export default app;
