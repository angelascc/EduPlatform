import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUser as AuthUser } from '../auth/interfaces/current-user.interface';
import { FindCertificatesQueryDto } from './dto/find-certificates-query.dto';
import { CertificatesService } from './certificates.service';

@Controller()
export class CertificatesController {
  constructor(private readonly certificates: CertificatesService) {}

  @Get('certificates')
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: FindCertificatesQueryDto,
  ) {
    return this.certificates.list(user.id, query);
  }

  @Post('courses/:id/certificate')
  issue(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.certificates.issue(user.id, id);
  }

  @Get('certificates/verify/:code')
  @AllowAnonymous()
  verify(@Param('code') code: string) {
    return this.certificates.verify(code);
  }
}