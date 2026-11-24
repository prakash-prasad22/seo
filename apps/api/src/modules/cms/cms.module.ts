import { Module } from '@nestjs/common';
import { createCrudController, CrudService } from './crud.factory';
import { RESOURCES } from './resources';

@Module({
  controllers: RESOURCES.map(createCrudController),
  providers: [CrudService],
  exports: [CrudService],
})
export class CmsModule {}
