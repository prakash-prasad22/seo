import { Injectable } from '@nestjs/common';
import type { FileCategory, StoredFile } from '@tsr/db';
import { randomUUID } from 'crypto';
import { env } from '../../config/env';
import { AuditService } from '../../common/audit.service';
import { Actor, can } from '../../common/auth/actor';
import { projectScope } from '../../common/auth/scope';
import { sha256 } from '../../common/crypto.util';
import { BadRequest, Forbidden, NotFound } from '../../common/errors';
import { PrismaService } from '../../common/prisma.service';
import { CATEGORY_KINDS, detectFile } from './file-validation';
import { StorageService } from './storage.service';

export interface UploadInput {
  category: FileCategory;
  projectId?: string; // public id
  clientId?: string; // public id
}

@Injectable()
export class FilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  /** Who may upload what — enforced before anything touches storage. */
  private async resolveUploadTarget(actor: Actor, input: UploadInput) {
    let projectId: number | undefined;
    let clientId: number | undefined;

    if (input.projectId) {
      const project = await this.prisma.project.findFirst({ where: { publicId: input.projectId, ...projectScope(actor) }, select: { id: true, clientId: true } });
      if (!project) throw NotFound('Project');
      projectId = project.id;
      clientId = project.clientId;
    } else if (input.clientId) {
      if (!can(actor, 'client.manage', 'file.manage')) throw Forbidden();
      const client = await this.prisma.client.findFirst({ where: { publicId: input.clientId, organizationId: actor.orgId } });
      if (!client) throw NotFound('Client');
      clientId = client.id;
    }

    switch (input.category) {
      case 'MEDIA':
        if (!can(actor, 'media.manage')) throw Forbidden();
        break;
      case 'REPORT':
        if (!can(actor, 'report.manage')) throw Forbidden();
        break;
      case 'PROJECT_FILE':
        if (!projectId) throw BadRequest('projectId is required for project files');
        if (!can(actor, 'file.manage', 'project.manage', 'file.own')) throw Forbidden();
        break;
      case 'SUBMISSION':
        if (!can(actor, 'assignment.own', 'assignment.manage')) throw Forbidden();
        break;
      case 'RESUME':
      case 'PORTFOLIO':
        if (actor.userType !== 'FREELANCER' && !can(actor, 'freelancer.manage')) throw Forbidden();
        break;
      case 'AVATAR':
      case 'TICKET_ATTACHMENT':
        break;
      default:
        if (!can(actor, 'file.manage')) throw Forbidden();
    }
    return { projectId, clientId };
  }

  async upload(actor: Actor, file: Express.Multer.File | undefined, input: UploadInput) {
    if (!file) throw BadRequest('No file uploaded (field name must be "file")');
    if (file.size > env.MAX_UPLOAD_MB * 1024 * 1024) throw BadRequest(`File exceeds ${env.MAX_UPLOAD_MB} MB`);
    const detected = detectFile(file.buffer, file.originalname);
    if (!detected) throw BadRequest('Unsupported or mismatched file type');
    if (!CATEGORY_KINDS[input.category]?.includes(detected.kind)) throw BadRequest(`${detected.kind} files are not allowed for ${input.category}`);

    const { projectId, clientId } = await this.resolveUploadTarget(actor, input);
    const isPublic = input.category === 'MEDIA' || input.category === 'AVATAR';
    const bucket = isPublic ? this.storage.publicBucket : this.storage.privateBucket;
    const now = new Date();
    const key = `${input.category.toLowerCase()}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomUUID()}.${detected.ext}`;

    await this.storage.put(bucket, key, file.buffer, detected.mime, isPublic ? 'public, max-age=31536000, immutable' : 'private, no-store');

    const stored = await this.prisma.storedFile.create({
      data: {
        organizationId: actor.orgId,
        bucket,
        storageKey: key,
        originalName: file.originalname.slice(0, 255),
        mimeType: detected.mime,
        sizeBytes: file.size,
        checksumSha256: sha256(file.buffer),
        visibility: isPublic ? 'PUBLIC' : 'PRIVATE',
        category: input.category,
        uploadedById: actor.userId,
        projectId,
        clientId,
      },
    });

    if (input.category === 'MEDIA') {
      await this.prisma.mediaAsset.create({ data: { organizationId: actor.orgId, fileId: stored.id, url: this.storage.publicUrl(key), title: file.originalname } });
    }
    if (input.category === 'AVATAR') {
      await this.prisma.user.update({ where: { id: actor.userId }, data: { avatarUrl: this.storage.publicUrl(key) } });
    }
    if (actor.userType === 'FREELANCER' && actor.freelancerId && (input.category === 'RESUME' || input.category === 'AVATAR')) {
      await this.prisma.freelancerProfile.update({
        where: { id: actor.freelancerId },
        data: input.category === 'RESUME' ? { resumeFileId: stored.id } : { photoFileId: stored.id },
      });
    }
    await this.audit.log(actor, 'file.upload', 'file', stored.publicId, { category: input.category, size: file.size });
    return this.present(stored);
  }

  present(f: StoredFile) {
    return {
      id: f.publicId,
      name: f.originalName,
      mimeType: f.mimeType,
      size: f.sizeBytes,
      category: f.category,
      visibility: f.visibility,
      url: f.visibility === 'PUBLIC' ? this.storage.publicUrl(f.storageKey) : null,
      createdAt: f.createdAt,
    };
  }

  /** Central read authorization for private files. */
  async canRead(actor: Actor, f: StoredFile): Promise<boolean> {
    if (f.status !== 'AVAILABLE' || f.organizationId !== actor.orgId) return false;
    if (f.visibility === 'PUBLIC') return true;
    if (can(actor, 'file.read')) return true;
    if (f.uploadedById === actor.userId) return true;
    if ((f.category === 'RESUME' || f.category === 'PORTFOLIO') && can(actor, 'freelancer.read')) return true;
    if (f.category === 'REPORT' && can(actor, 'report.read')) return true;

    if (actor.userType === 'CLIENT') {
      if (f.category === 'SUBMISSION') return false; // internal deliverables are reviewed by staff first
      if (f.clientId && actor.clientIds.includes(f.clientId)) {
        if (f.category === 'REPORT') {
          const link = await this.prisma.reportFile.findFirst({ where: { fileId: f.id, report: { status: 'PUBLISHED' } } });
          return !!link;
        }
        return true;
      }
      return false;
    }
    if (actor.userType === 'FREELANCER' && actor.freelancerId) {
      if (f.projectId && f.category === 'PROJECT_FILE') {
        const visible = await this.prisma.project.count({ where: { id: f.projectId, ...projectScope(actor) } });
        return visible > 0;
      }
      if (f.category === 'SUBMISSION') {
        const owns = await this.prisma.submissionFile.count({ where: { fileId: f.id, submission: { assignment: { freelancerId: actor.freelancerId } } } });
        return owns > 0;
      }
    }
    if (can(actor, 'project.read') && f.projectId) return true;
    return false;
  }

  async downloadUrl(actor: Actor, publicId: string) {
    const f = await this.prisma.storedFile.findUnique({ where: { publicId } });
    // Return 404 (not 403) so existence is not leaked across tenants
    if (!f || !(await this.canRead(actor, f))) throw NotFound('File');
    await this.audit.log(actor, 'file.download', 'file', f.publicId);
    if (f.visibility === 'PUBLIC') return { url: this.storage.publicUrl(f.storageKey), expiresIn: null };
    return { url: await this.storage.signedDownloadUrl(f.bucket, f.storageKey, f.originalName), expiresIn: 300 };
  }

  async listForProject(actor: Actor, projectPublicId: string) {
    const project = await this.prisma.project.findFirst({ where: { publicId: projectPublicId, ...projectScope(actor) }, select: { id: true } });
    if (!project) throw NotFound('Project');
    const files = await this.prisma.storedFile.findMany({
      where: { projectId: project.id, status: 'AVAILABLE', category: 'PROJECT_FILE' },
      orderBy: { createdAt: 'desc' },
      include: { uploadedBy: { select: { fullName: true } } },
    });
    return files.map((f) => ({ ...this.present(f), uploadedBy: f.uploadedBy?.fullName ?? null }));
  }

  async remove(actor: Actor, publicId: string) {
    const f = await this.prisma.storedFile.findUnique({ where: { publicId } });
    if (!f || f.organizationId !== actor.orgId || f.status !== 'AVAILABLE') throw NotFound('File');
    if (f.uploadedById !== actor.userId && !can(actor, 'file.manage', 'media.manage')) throw Forbidden();
    await this.prisma.storedFile.update({ where: { id: f.id }, data: { status: 'DELETED', deletedAt: new Date() } });
    await this.storage.remove(f.bucket, f.storageKey).catch(() => undefined);
    if (f.category === 'MEDIA') await this.prisma.mediaAsset.deleteMany({ where: { fileId: f.id } });
    await this.audit.log(actor, 'file.delete', 'file', f.publicId);
    return { ok: true };
  }

  /** Resolve file public ids the actor uploaded (used when attaching files to submissions/reports). */
  async ownedFileIds(actor: Actor, publicIds: string[]) {
    if (!publicIds.length) return [];
    const files = await this.prisma.storedFile.findMany({
      where: { publicId: { in: publicIds }, status: 'AVAILABLE', organizationId: actor.orgId, ...(can(actor, 'file.manage') ? {} : { uploadedById: actor.userId }) },
      select: { id: true },
    });
    if (files.length !== publicIds.length) throw BadRequest('One or more files are invalid');
    return files.map((f) => f.id);
  }
}
