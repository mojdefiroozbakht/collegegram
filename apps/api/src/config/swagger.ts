
import swaggerJsdoc from 'swagger-jsdoc';
import { postPaths, postSchemas } from '../docs/posts.js';
import { profilePaths, profileSchemas } from '../docs/profile.js';
import { userPaths, userSchemas } from '../docs/users.js';
import { engagementPaths, engagementSchemas } from '../docs/engagement.js';
import { commentPaths, commentSchemas } from '../docs/comments.js';
import { storyPaths, storySchemas } from '../docs/stories.js';
import { notificationPaths, notificationSchemas } from '../docs/notifications.js';
import { chatPaths, chatSchemas } from '../docs/chat.js';


const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',

    info: {
      title: 'CollegeGram API',
      version: '1.0.0',
      description: 'API documentation for CollegeGram',
    },

    servers: [
      {
        url: 'http://localhost:4000/api',
        description: 'Local development server',
      },
    ],

    paths: {
      ...postPaths,
      ...profilePaths,
      ...userPaths,
      ...engagementPaths,
      ...commentPaths,
      ...storyPaths,
      ...notificationPaths,
      ...chatPaths,
    },

    components: {
      schemas: {
        ...postSchemas,
        ...profileSchemas,
        ...userSchemas,
        ...engagementSchemas,
        ...commentSchemas,
        ...storySchemas,
        ...notificationSchemas,
        ...chatSchemas,
      },
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },

  apis: ['./src/routes/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);
