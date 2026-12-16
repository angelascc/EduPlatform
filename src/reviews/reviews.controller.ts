import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Put,
  Query,
} from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUser as AuthUser } from '../auth/interfaces/current-user.interface';
import { FindReviewsQueryDto } from './dto/find-reviews-query.dto';
import { SaveReviewDto } from './dto/save-review.dto';
import { ReviewsService } from './reviews.service';

@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get('courses/:id/reviews')
  @AllowAnonymous()
  list(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: FindReviewsQueryDto,
  ) {
    return this.reviews.list(id, query);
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