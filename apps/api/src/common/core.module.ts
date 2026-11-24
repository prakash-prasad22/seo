import { Global, Module } from '@nestjs/common';
import { SessionService } from './auth/session.service';

@Global()
@Module({ providers: [SessionService], exports: [SessionService] })
export class CoreModule {}
