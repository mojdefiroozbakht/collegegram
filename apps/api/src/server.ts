import 'dotenv/config';
import app from './app.js';
import { startStoryCleanup } from './services/storyService.js';

const PORT = Number(process.env.PORT) || 4000;

app.listen(PORT, () => {
  console.log(`API server is running on port ${PORT}`);
  startStoryCleanup();
});
