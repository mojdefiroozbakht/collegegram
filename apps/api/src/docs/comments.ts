import { errorResponse, idParam, jsonResponse, pageParams, postNotFound, unauthorized, validationError } from './helpers.js';

const commentNotFound = errorResponse('دیدگاه پیدا نشد', 'COMMENT_NOT_FOUND', 'این دیدگاه پیدا نشد.');

export const commentSchemas = {
  Comment: {
    type: 'object',
    properties: {
      id: { type: 'integer', example: 7 },
      parentId: { type: 'integer', nullable: true },
      body: { type: 'string', example: 'این زاویه محشره!' },
      createdAt: { type: 'string', format: 'date-time' },
      author: { $ref: '#/components/schemas/PostAuthor' },
      likesCount: { type: 'integer' },
      viewerHasLiked: { type: 'boolean' },
      canDelete: { type: 'boolean' },
      replies: { type: 'array', items: { type: 'object' } },
    },
  },
};

export const commentPaths = {
  '/posts/{postId}/comments': {
    get: {
      tags: ['Comments'],
      summary: 'دیدگاه‌های اصلی (قدیمی‌ترین اول) با پاسخ‌هایشان',
      security: [{ bearerAuth: [] }],
      parameters: [idParam('postId', 'شناسه‌ی پست'), ...pageParams],
      responses: {
        200: jsonResponse('یک صفحه', {
          type: 'object',
          properties: {
            comments: { type: 'array', items: { $ref: '#/components/schemas/Comment' } },
            hasMore: { type: 'boolean' },
            commentsDisabled: { type: 'boolean' },
          },
        }),
        401: unauthorized,
        404: postNotFound,
      },
    },
    post: {
      tags: ['Comments'],
      summary: 'نوشتن دیدگاه یا پاسخ (پاسخِ پاسخ زیر همان دیدگاه اصلی می‌رود)',
      security: [{ bearerAuth: [] }],
      parameters: [idParam('postId', 'شناسه‌ی پست')],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['body'],
              properties: { body: { type: 'string', maxLength: 1000 }, parentId: { type: 'integer', nullable: true } },
            },
          },
        },
      },
      responses: {
        201: jsonResponse('ساخته شد', { type: 'object', properties: { comment: { $ref: '#/components/schemas/Comment' } } }),
        400: validationError,
        401: unauthorized,
        403: errorResponse('دیدگاه‌ها بسته است', 'COMMENTS_DISABLED', 'دیدگاه‌ها برای این پست بسته شده‌اند.'),
        404: commentNotFound,
      },
    },
  },
  '/comments/{commentId}': {
    delete: {
      tags: ['Comments'],
      summary: 'حذف دیدگاه (نویسنده‌ی دیدگاه یا پست)',
      security: [{ bearerAuth: [] }],
      parameters: [idParam('commentId', 'شناسه‌ی دیدگاه')],
      responses: {
        200: jsonResponse('حذف شد', { type: 'object', properties: { ok: { type: 'boolean' } } }),
        401: unauthorized,
        403: errorResponse('اجازه نداری', 'FORBIDDEN', 'فقط نویسنده‌ی دیدگاه یا پست می‌تواند آن را حذف کند.'),
        404: commentNotFound,
      },
    },
  },
  '/comments/{commentId}/like': {
    put: {
      tags: ['Comments'],
      summary: 'پسندیدن دیدگاه',
      security: [{ bearerAuth: [] }],
      parameters: [idParam('commentId', 'شناسه‌ی دیدگاه')],
      responses: { 200: jsonResponse('وضعیت پسند', { type: 'object' }), 401: unauthorized, 404: commentNotFound },
    },
    delete: {
      tags: ['Comments'],
      summary: 'برداشتن پسند دیدگاه',
      security: [{ bearerAuth: [] }],
      parameters: [idParam('commentId', 'شناسه‌ی دیدگاه')],
      responses: { 200: jsonResponse('وضعیت پسند', { type: 'object' }), 401: unauthorized, 404: commentNotFound },
    },
  },
};
