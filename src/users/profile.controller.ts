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
import { TigrisStorage } from '../common/tigris-storage';
import type { Request, Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { CurrentUser as User } from '../auth/interfaces/current-user.interface';
import { PrismaService } from '../prisma/prisma.service';
import { validFileName, writeUpload } from '../common/upload-files';
import { hasPrismaCode } from '../common/serializable';
import { avatarPrefix, avatarUrl, avatarFile } from './avatar-files';
import { ProfileDto } from './dto/profile.dto';

const profileSelect = {
  name: true,
  username: true,
  lastName: true,
  maidenName: true,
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly tigris: TigrisStorage,
  ) {}

  @Get('summary')
  @Header('Cache-Control', 'private, no-store')
  async summary(@CurrentUser() user: User) {
    const now = new Date();
    const { username, name, subscriptions } =
      await this.prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: {
          username: true,
          name: true,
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
      displayName: username ?? name,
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
    return { name, profile };
  }

  @Put('profile')
  async save(@CurrentUser() user: User, @Body() dto: ProfileDto) {
    const birthday = dto.birthday ? new Date(dto.birthday) : null;
    if (birthday && birthday > new Date())
      throw new BadRequestException('Fecha de nacimiento futura');
    const profile = {
      name: dto.name.trim(),
      lastName: dto.lastName ?? null,
      maidenName: dto.maidenName ?? null,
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
        data: profile,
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
    const prefix = avatarPrefix(user.id);
    const { image } = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { image: true },
    });
    const file = await writeUpload(request, this.tigris, prefix, 'image');
    try {
      await this.prisma.user.update({
        where: { id: user.id, image },
        data: { image: file.name },
        select: { image: true },
      });
      const old = avatarFile(image);
      if (old)
        await this.tigris.remove(`${prefix}/${old}`).catch(() => undefined);
      return { image: avatarUrl(file.name) };
    } catch (error) {
      await this.tigris.remove(file.key).catch(() => undefined);
      throw error;
    }
  }

  @Get('avatar/:file')
  async read(
    @CurrentUser() user: User,
    @Param('file') file: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!validFileName(file)) throw new NotFoundException();
    const { image } = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { image: true },
    });
    if (avatarFile(image) !== file) throw new NotFoundException();
    return this.tigris.serve(
      `${avatarPrefix(user.id)}/${file}`,
      request,
      response,
    );
  }
}
