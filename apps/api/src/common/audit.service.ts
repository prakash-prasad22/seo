import { Global, Injectable, Logger, Module } from '@nestjs/common';
import type { Actor } from './auth/actor';
import { PrismaService } from './prisma.service';
import { ctx } from './request-context';

const REDACT = /password|token|secret|hash|signature|payoutDetails/i;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, REDACT.test(k) ? '[REDACTED]' : redact(v)]));
  }
  return value;
}

/** Compute a shallow before/after diff of changed keys. */
export function diff(before: Record<string, unknown> | null | undefined, after: Record<string, unknown> | null | undefined) {
  if (!before) return { after: redact(after) };
  if (!after) return { before: redact(before) };
  const changed: Record<string, { from: unknown; to: unknown }> = {};
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (k === 'updatedAt') continue;
    const a = JSON.stringify(before[k]);
    const b = JSON.stringify(after[k]);
    if (a !== b) changed[k] = { from: REDACT.test(k) ? '[REDACTED]' : before[k], to: REDACT.test(k) ? '[REDACTED]' : after[k] };
  }
  return changed;
}

/** Append-only audit trail. Failures are logged but never break the business operation. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);
  constructor(private readonly prisma: PrismaService) {}

  async log(actor: Actor | null | undefined, action: string, entityType: string, entityId?: string | number | null, changes?: unknown) {
    const c = ctx();
    try {
      await this.prisma.auditLog.create({
        data: {
          organizationId: actor?.orgId,
          actorId: actor?.userId,
          actorType: actor ? actor.userType : 'SYSTEM',
          action,
          entityType,
          entityId: entityId == null ? null : String(entityId),
          changes: changes === undefined ? undefined : (redact(JSON.parse(JSON.stringify(changes))) as never),
          ipAddress: c?.ip?.slice(0, 45),
          userAgent: c?.userAgent,
          correlationId: c?.correlationId,
        },
      });
    } catch (e) {
      this.logger.error(`audit log failed for ${action}: ${(e as Error).message}`);
    }
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
