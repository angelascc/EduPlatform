import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { TigrisStorage } from '../common/tigris-storage';
import type { Request, Response } from 'express';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUser as AuthUser } from '../auth/interfaces/current-user.interface';
import { FindReviewsQueryDto } from './dto/find-reviews-query.dto';
import { SaveReviewDto } from './dto/save-review.dto';
import { ReviewsService } from './reviews.service';

@Controller()
export class ReviewsController {
  constructor(
    private readonly reviews: ReviewsService,
    private readonly tigris: TigrisStorage,
  ) {}

  @Get('courses/:id/reviews')
  @AllowAnonymous()
  list(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: FindReviewsQueryDto,
  ) {
    return this.reviews.list(id, query);
  }

  @Get('reviews/:id/avatar')
  @AllowAnonymous()
  async avatar(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const key = await this.reviews.avatar(id);
    return this.tigris.serve(key, request, response, 'inline', 'no-store');
  }

  @Get('courses/:id/reviews/me')
  @Header('Cache-Control', 'private, no-store')
  mine(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.reviews.mine(user.id, id);
  }

  @Put('courses/:id/reviews/me')
  save(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveReviewDto,
  ) {
    return this.reviews.save(
      user.id,
      id,
      dto.rating,
      dto.comment?.trim() ?? dto.comment,
    );
  }

  @Delete('reviews/:id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.reviews.remove(user, id);
  }
}
