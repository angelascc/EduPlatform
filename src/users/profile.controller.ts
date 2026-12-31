import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import { unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Request, Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUser as User } from '../auth/interfaces/current-user.interface';
import { PrismaService } from '../prisma/prisma.service';
import { validFileName, writeUpload } from '../common/upload-files';
import { hasPrismaCode } from '../common/serializable';
import { avatarDirectory, avatarUrl, avatarFile } from './avatar-files';
import { ProfileDto } from './dto/profile.dto';

const profileSelect = {
  name: true,
  username: true,
  firstName: true,
  lastName: true,
  birthday: true,
  jobTitle: true,
  bio: true,
  linkedin: true,
  instagram: true,
  facebook: true,
  github: true,
} as const;

@Controller('users/me')
export class ProfileController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('summary')
  @Header('Cache-Control', 'private, no-store')
  async summary(@CurrentUser() user: User) {
    const now = new Date();
    const { username, firstName, subscriptions } =
      await this.prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: {
          username: true,
          firstName: true,
          subscriptions: {
            where: {
              status: 'ACTIVE',
              startDate: { lte: now },
              endDate: { gt: now },
              purchaseItem: { purchase: { status: 'PAID', userId: user.id } },
            },
            orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
            take: 1,
            select: {
              purchaseItem: {
                select: { membershipPlan: { select: { name: true } } },
              },
            },
          },
        },
      });
    return {
      displayName: username ?? firstName ?? null,
      plan: subscriptions[0]?.purchaseItem.membershipPlan?.name ?? null,
    };
  }

  @Get('profile')
  @Header('Cache-Control', 'private, no-store')
  async profile(@CurrentUser() user: User) {
    const { name, ...profile } = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: profileSelect,
    });
    return { name, profile: profile.firstName === null ? null : profile };
  }

  @Put('profile')
  async save(@CurrentUser() user: User, @Body() dto: ProfileDto) {
    const birthday = dto.birthday ? new Date(dto.birthday) : null;
    if (birthday && birthday > new Date())
      throw new BadRequestException('Fecha de nacimiento futura');
    const profile = {
      firstName: dto.firstName.trim(),
      lastName: dto.lastName ?? null,
      username: dto.username?.toLowerCase() ?? null,
      birthday,
      jobTitle: dto.jobTitle ?? null,
      bio: dto.bio ?? null,
      linkedin: dto.linkedin ?? null,
      instagram: dto.instagram ?? null,
      facebook: dto.facebook ?? null,
      github: dto.github ?? null,
    };
    try {
      const { name, ...saved } = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          name: [profile.firstName, profile.lastName].filter(Boolean).join(' '),
          ...profile,
        },
        select: profileSelect,
      });
      return { name, profile: saved };
    } catch (error) {
      if (hasPrismaCode(error, 'P2002'))
        throw new ConflictException('Nombre de usuario ocupado');
      throw error;
    }
  }

  @Put('avatar')
  async upload(@CurrentUser() user: User, @Req() request: Request) {
    const dir = avatarDirectory(user.id);
    const { image } = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { image: true },
    });
    const file = await writeUpload(request, dir, 'image');
    try {
      const saved = await this.prisma.user.update({
        where: { id: user.id, image },
        data: { image: avatarUrl(file.name) },
        select: { image: true },
      });
      const old = avatarFile(image);
      if (old) await unlink(resolve(dir, old)).catch(() => undefined);
      return saved;
    } catch (error) {
      await unlink(resolve(dir, file.name)).catch(() => undefined);
      throw error;
    }
  }

  @Get('avatar/:file')
  async read(
    @CurrentUser() user: User,
    @Param('file') file: string,
    @Res() response: Response,
  ) {
    if (!validFileName(file)) throw new NotFoundException();
    const { image } = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { image: true },
    });
    if (image !== avatarUrl(file)) throw new NotFoundException();
    response.set({
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.sendFile(file, { root: avatarDirectory(user.id) });
  }
}
