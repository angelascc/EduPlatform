import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUser as AuthUser } from '../auth/interfaces/current-user.interface';
import { FindProgressQueryDto } from './dto/find-progress-query.dto';
import { UpdateProgressDto } from './dto/update-progress.dto';
import { ProgressService } from './progress.service';

@Controller()
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get('courses/:id/progress')
  course(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: FindProgressQueryDto,
  ) {
    return this.progress.course(user.id, id, query);
  }

  @Put('lessons/:id/progress')
  setLesson(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProgressDto,
  ) {
    return this.progress.setLesson(user.id, id, dto.completed);
  }
}
