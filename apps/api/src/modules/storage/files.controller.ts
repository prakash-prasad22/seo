import { Controller, Delete, Get, Global, Module, Param, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { FILE_CATEGORIES } from '@tsr/shared';
import { memoryStorage } from 'multer';
import { env } from '../../config/env';
import { Actor, CurrentActor, Perms } from '../../common/auth/actor';
import { paginated, paginationSchema, PaginationQuery } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { ZodValidationPipe, ZQuery, z } from '../../common/zod';
import { FilesService } from './files.service';
import { StorageService } from './storage.service';

const uploadQuery = z.object({
  category: z.enum(FILE_CATEGORIES),
  projectId: z.string().uuid().optional(),
  clientId: z.string().uuid().optional(),
});

@ApiTags('Files')
@Controller({ path: 'files', version: '1' })
export class FilesController {
  constructor(
    private readonly files: FilesService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 } }))
  upload(@CurrentActor() actor: Actor, @UploadedFile() file: Express.Multer.File, @Query(new ZodValidationPipe(uploadQuery)) q: z.infer<typeof uploadQuery>) {
    return this.files.upload(actor, file, q);
  }

  @Get(':id/download')
  download(@CurrentActor() actor: Actor, @Param('id') id: string) {
    return this.files.downloadUrl(actor, id);
  }

  @Get('project/:projectId')
  forProject(@CurrentActor() actor: Actor, @Param('projectId') projectId: string) {
    return this.files.listForProject(actor, projectId);
  }

  @Delete(':id')
  remove(@CurrentActor() actor: Actor, @Param('id') id: string) {
    return this.files.remove(actor, id);
  }

  /** Media library (public assets). */
  @Get('media')
  @Perms('media.read')
  async media(@CurrentActor() actor: Actor, @ZQuery(paginationSchema) q: PaginationQuery) {
    const where = {
      organizationId: actor.orgId,
      ...(q.search ? { OR: [{ title: { contains: q.search } }, { altText: { contains: q.search } }] } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.mediaAsset.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: { file: { select: { publicId: true, mimeType: true, sizeBytes: true, originalName: true } } },
      }),
      this.prisma.mediaAsset.count({ where }),
    ]);
    return paginated(data, total, q);
  }
}

@Global()
@Module({ controllers: [FilesController], providers: [StorageService, FilesService], exports: [StorageService, FilesService] })
export class FilesModule {}
