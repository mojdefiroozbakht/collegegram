export const errorResponse = (description: string, code: string, message: string) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/ErrorResponse' },
      example: { error: { code, message } },
    },
  },
});

export const jsonResponse = (description: string, schema: object) => ({
  description,
  content: { 'application/json': { schema } },
});

export const idParam = (name: string, description: string) => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'integer', minimum: 1 },
});

export const pageParams = [
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50, default: 12 } },
  { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0, default: 0 } },
];

export const unauthorized = errorResponse('توکن نیست یا معتبر نیست', 'UNAUTHORIZED', 'ابتدا وارد شوید.');
export const validationError = errorResponse('ورودی نامعتبر', 'VALIDATION_ERROR', 'ورودی‌ها معتبر نیستند.');
export const postNotFound = errorResponse('پست پیدا نشد یا اجازه‌ی دیدنش نیست', 'POST_NOT_FOUND', 'این پست پیدا نشد.');
export const privateAccount = errorResponse('حساب خصوصی است', 'PRIVATE_ACCOUNT', 'این حساب خصوصی است.');
