const err = (description: string, code: string, message: string) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/ErrorResponse' },
      example: { error: { code, message } },
    },
  },
});

export const storySchemas = {
  StoryAuthor: {
    type: 'object',
    required: ['username', 'displayName', 'avatarUrl'],
    properties: {
      username: { type: 'string', example: 'sara.tehrani' },
      displayName: { type: 'string', nullable: true },
      avatarUrl: { type: 'string', nullable: true },
    },
  },
  StoryTrayUser: {
    type: 'object',
    required: ['username', 'displayName', 'avatarUrl', 'storyCount', 'hasUnseen', 'hasCloseFriends'],
    properties: {
      username: { type: 'string' },
      displayName: { type: 'string', nullable: true },
      avatarUrl: { type: 'string', nullable: true },
      storyCount: { type: 'integer', example: 2 },
      hasUnseen: { type: 'boolean' },
      hasCloseFriends: { type: 'boolean' },
    },
  },
  StoryItem: {
    type: 'object',
    required: ['id', 'createdAt', 'imageUrl', 'caption', 'closeFriendsOnly', 'seen', 'viewCount'],
    properties: {
      id: { type: 'integer' },
      createdAt: { type: 'string', format: 'date-time' },
      imageUrl: { type: 'string', example: '/uploads/stories/2f1c9a7e.webp' },
      caption: { type: 'string', nullable: true, maxLength: 200 },
      closeFriendsOnly: { type: 'boolean' },
      seen: { type: 'boolean' },
      viewCount: { type: 'integer', nullable: true, description: 'Only for the story owner; null for everyone else.' },
    },
  },
};

export const storyPaths = {
  '/stories/tray': {
    get: {
      tags: ['Stories'],
      summary: 'Story tray: people I follow who have active stories I may see',
      security: [{ bearerAuth: [] }],
      responses: {
        200: {
          description: 'Tray (unseen first). `me.storyCount` is my own number of active stories.',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['me', 'users'],
                properties: {
                  me: { type: 'object', properties: { storyCount: { type: 'integer' } } },
                  users: { type: 'array', items: { $ref: '#/components/schemas/StoryTrayUser' } },
                },
              },
            },
          },
        },
        401: err('Missing or invalid token', 'UNAUTHENTICATED', 'ابتدا وارد شوید.'),
        429: err('Too many requests', 'TOO_MANY_REQUESTS', 'درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کن.'),
      },
    },
  },
  '/stories/users/{username}': {
    get: {
      tags: ['Stories'],
      summary: 'Active stories of one user that the signed-in user may see (oldest first)',
      description: '404 for unknown users and for users whose stories the viewer may not see (indistinguishable).',
      security: [{ bearerAuth: [] }],
      parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string' } }],
      responses: {
        200: {
          description: 'Stories',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['author', 'isMine', 'stories'],
                properties: {
                  author: { $ref: '#/components/schemas/StoryAuthor' },
                  isMine: { type: 'boolean' },
                  stories: { type: 'array', items: { $ref: '#/components/schemas/StoryItem' } },
                },
              },
            },
          },
        },
        400: err('Invalid username', 'VALIDATION_ERROR', 'ورودی‌ها معتبر نیستند.'),
        401: err('Missing or invalid token', 'UNAUTHENTICATED', 'ابتدا وارد شوید.'),
        404: err('No stories to show', 'STORY_NOT_FOUND', 'استوری پیدا نشد.'),
      },
    },
  },
  '/stories': {
    post: {
      tags: ['Stories'],
      summary: 'Create a story (one image, active for 24 hours)',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'multipart/form-data': {
            schema: {
              type: 'object',
              required: ['media'],
              properties: {
                media: { type: 'string', format: 'binary', description: 'One JPEG, PNG or WebP image, up to 10 MB.' },
                caption: { type: 'string', maxLength: 200 },
                closeFriendsOnly: { type: 'string', enum: ['true', 'false'], default: 'false' },
              },
            },
          },
        },
      },
      responses: {
        201: { description: 'Story created' },
        400: err('No image, too many files, invalid fields or too many active stories', 'NO_MEDIA', 'یک عکس انتخاب کن.'),
        401: err('Missing or invalid token', 'UNAUTHENTICATED', 'ابتدا وارد شوید.'),
        413: err('Image too large', 'FILE_TOO_LARGE', 'عکس استوری حداکثر ۱۰ مگابایت باشد.'),
        415: err('Not a valid image', 'UNSUPPORTED_MEDIA_TYPE', 'فایل انتخاب‌شده یک عکس معتبر نیست.'),
        429: err('Too many requests', 'TOO_MANY_REQUESTS', 'درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کن.'),
      },
    },
  },
  '/stories/{id}/view': {
    post: {
      tags: ['Stories'],
      summary: 'Mark a story as seen by the signed-in user (idempotent; the owner is not counted)',
      security: [{ bearerAuth: [] }],
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } }],
      responses: {
        204: { description: 'Recorded' },
        400: err('Invalid id', 'VALIDATION_ERROR', 'ورودی‌ها معتبر نیستند.'),
        401: err('Missing or invalid token', 'UNAUTHENTICATED', 'ابتدا وارد شوید.'),
        404: err('Story not found or not visible', 'STORY_NOT_FOUND', 'استوری پیدا نشد.'),
      },
    },
  },
};