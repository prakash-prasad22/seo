import { applyDecorators, ArgumentMetadata, Body, Injectable, PipeTransform, Query } from '@nestjs/common';
import { ApiBody, ApiQuery } from '@nestjs/swagger';
import { ZodSchema, ZodTypeAny, z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { AppError } from './errors';
import { HttpStatus } from '@nestjs/common';

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}
  transform(value: unknown, _meta: ArgumentMetadata) {
    const result = this.schema.safeParse(value ?? {});
    if (!result.success) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        'VALIDATION_FAILED',
        'Request validation failed',
        result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      );
    }
    return result.data;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toOpenApi = (schema: ZodTypeAny) => (zodToJsonSchema as any)(schema, { target: 'openApi3', $refStrategy: 'none' }) as Record<string, unknown>;

/** Validated request body + Swagger schema generated from the same Zod schema. */
export const ZBody = (schema: ZodTypeAny) => Body(new ZodValidationPipe(schema));
export const ApiZodBody = (schema: ZodTypeAny) => applyDecorators(ApiBody({ schema: toOpenApi(schema) as never }));

/** Validated query string. */
export const ZQuery = (schema: ZodTypeAny) => Query(new ZodValidationPipe(schema));
export const ApiPagination = () =>
  applyDecorators(
    ApiQuery({ name: 'page', required: false, type: Number }),
    ApiQuery({ name: 'pageSize', required: false, type: Number }),
    ApiQuery({ name: 'search', required: false, type: String }),
    ApiQuery({ name: 'sort', required: false, type: String }),
    ApiQuery({ name: 'order', required: false, enum: ['asc', 'desc'] }),
  );

export const idParam = z.coerce.number().int().positive();
export const uuidParam = z.string().uuid();
export { z };
