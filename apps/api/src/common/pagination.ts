import { paginationSchema, type Paginated, type PaginationQuery } from '@tsr/shared';
import { z } from 'zod';

export { paginationSchema };
export type { PaginationQuery };

/** Extend the base pagination query with module specific filters. */
export const listQuery = <T extends z.ZodRawShape>(shape: T) => paginationSchema.extend(shape);

export function pageArgs(q: PaginationQuery, allowedSort: string[], defaultSort = 'createdAt') {
  const sort = q.sort && allowedSort.includes(q.sort) ? q.sort : defaultSort;
  return {
    skip: (q.page - 1) * q.pageSize,
    take: q.pageSize,
    orderBy: { [sort]: q.order },
  };
}

export function paginated<T>(data: T[], total: number, q: PaginationQuery): Paginated<T> {
  return { data, meta: { page: q.page, pageSize: q.pageSize, total, totalPages: Math.max(1, Math.ceil(total / q.pageSize)) } };
}
