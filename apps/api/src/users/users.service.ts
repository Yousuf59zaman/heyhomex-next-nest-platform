import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CmsOptionType,
  Prisma,
  RoleSlug,
  SubscriptionStatus,
  UserStatus,
} from '@prisma/client';
import { compare, hash } from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { paginationMeta } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type { ProfileUpdateDto } from './dto/profile.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async profile(user: AuthenticatedUser) {
    const profile = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        countryCode: true,
        phone: true,
        avatarUrl: true,
        profession: true,
        bio: true,
        coverImageUrl: true,
        otherPictures: true,
        profileVideos: true,
        licenseNumber: true,
        brokerId: true,
        phoneExtension: true,
        presentCity: true,
        presentPostalCode: true,
        createdAt: true,
        roles: { select: { role: true } },
        subscriptions: {
          where: {
            status: {
              in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING],
            },
            currentPeriodEnd: { gt: new Date() },
            plan: {
              OR: [
                { role: user.currentRole },
                { availableRoles: { has: user.currentRole } },
              ],
            },
          },
          select: { id: true },
          take: 1,
        },
      },
    });
    const profession = profile.profession
      ? await this.prisma.cmsOption.findFirst({
          where: {
            type: CmsOptionType.PROFESSION,
            normalizedValue: profile.profession.trim().toLowerCase(),
            active: true,
            deletedAt: null,
          },
          select: { id: true, value: true },
        })
      : null;
    return {
      status: true,
      data: {
        id: profile.id,
        email: profile.email,
        name: `${profile.firstName} ${profile.lastName}`,
        photo: profile.avatarUrl,
        profile_pic: profile.avatarUrl,
        cover_pic: profile.coverImageUrl,
        ccode: profile.countryCode ?? '+1',
        other_pic: this.mediaRecords(profile.otherPictures, 'photo'),
        profile_video: this.mediaRecords(profile.profileVideos, 'video'),
        user_type: profile.roles.map(({ role }) => this.roleDto(role)),
        current_user_type: this.roleDto(user.currentRole),
        premium_profile_access:
          user.currentRole === RoleSlug.AGENT &&
          profile.subscriptions.length > 0,
        user_info: {
          first_name: profile.firstName,
          last_name: profile.lastName,
          mobile: profile.phone,
          occupation: profile.profession,
          profession_id: profession,
          license_number: profile.licenseNumber,
          broker_id: profile.brokerId,
          extension: profile.phoneExtension,
          pre_city: profile.presentCity,
          zip_code: profile.presentPostalCode,
          about: profile.bio,
          created_at: profile.createdAt,
        },
      },
    };
  }

  async activeProfessions() {
    const professions = await this.prisma.cmsOption.findMany({
      where: {
        type: CmsOptionType.PROFESSION,
        active: true,
        deletedAt: null,
      },
      select: { id: true, value: true },
      orderBy: { value: 'asc' },
    });
    return {
      status: true,
      data: professions.map((profession) => ({
        id: profession.id,
        name: profession.value,
      })),
    };
  }

  async updateProfile(user: AuthenticatedUser, dto: ProfileUpdateDto) {
    const existing = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: {
        passwordHash: true,
        otherPictures: true,
        profileVideos: true,
        subscriptions: {
          where: {
            status: {
              in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING],
            },
            currentPeriodEnd: { gt: new Date() },
            plan: {
              OR: [
                { role: user.currentRole },
                { availableRoles: { has: user.currentRole } },
              ],
            },
          },
          select: { id: true },
          take: 1,
        },
      },
    });
    const agentOnlyRequested =
      dto.about !== undefined ||
      dto.cover_pic !== undefined ||
      dto.other_pic !== undefined ||
      dto.profile_video !== undefined;
    if (agentOnlyRequested && user.currentRole !== RoleSlug.AGENT) {
      throw new ForbiddenException(
        'Profile media and bio are available in the Agent workspace',
      );
    }
    if (agentOnlyRequested && existing.subscriptions.length === 0) {
      throw new ForbiddenException(
        'An active Agent subscription is required for profile media and bio',
      );
    }
    if (dto.about && this.bioContainsContactDetails(dto.about)) {
      throw new BadRequestException(
        'Email addresses and URLs are not allowed in the bio',
      );
    }

    const passwordRequested = [
      dto.old_password,
      dto.password,
      dto.password_confirmation,
    ].some((value) => value !== undefined);
    let passwordHash: string | undefined;
    if (passwordRequested) {
      if (!dto.old_password || !dto.password || !dto.password_confirmation) {
        throw new BadRequestException(
          'Current password, new password, and confirmation are required',
        );
      }
      if (dto.password !== dto.password_confirmation) {
        throw new BadRequestException('Password confirmation does not match');
      }
      if (!(await compare(dto.old_password, existing.passwordHash))) {
        throw new BadRequestException('Current password is incorrect');
      }
      if (await compare(dto.password, existing.passwordHash)) {
        throw new BadRequestException(
          'New password must be different from the current password',
        );
      }
      passwordHash = await hash(dto.password, 12);
    }

    let profession: string | null | undefined;
    if (dto.profession_id) {
      const option = await this.prisma.cmsOption.findFirst({
        where: {
          id: dto.profession_id,
          type: CmsOptionType.PROFESSION,
          active: true,
          deletedAt: null,
        },
        select: { value: true },
      });
      if (!option) throw new BadRequestException('Active profession not found');
      profession = option.value;
    } else if (dto.occupation !== undefined) {
      profession = this.nullableText(dto.occupation);
    }

    const otherPictures = dto.other_pic
      ? [
          ...this.mediaRecords(existing.otherPictures, 'photo'),
          ...dto.other_pic.map((url) => ({ id: randomUUID(), url })),
        ]
      : undefined;
    const profileVideos = dto.profile_video
      ? [
          ...this.mediaRecords(existing.profileVideos, 'video'),
          ...dto.profile_video.map((url) => ({ id: randomUUID(), url })),
        ]
      : undefined;
    const changedFields = Object.entries(dto)
      .filter(([, value]) => value !== undefined)
      .map(([field]) =>
        ['old_password', 'password', 'password_confirmation'].includes(field)
          ? 'password'
          : field,
      )
      .filter((field, index, fields) => fields.indexOf(field) === index);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          ...(dto.first_name !== undefined && {
            firstName: this.requiredText(dto.first_name, 'First name'),
          }),
          ...(dto.last_name !== undefined && {
            lastName: this.requiredText(dto.last_name, 'Last name'),
          }),
          ...(dto.mobile !== undefined && {
            phone: this.nullableText(dto.mobile),
          }),
          ...(dto.ccode !== undefined && {
            countryCode: this.nullableText(dto.ccode),
          }),
          ...(dto.pre_city !== undefined && {
            presentCity: this.nullableText(dto.pre_city),
          }),
          ...(dto.zip_code !== undefined && {
            presentPostalCode: this.nullableText(dto.zip_code),
          }),
          ...(profession !== undefined && { profession }),
          ...(dto.license_number !== undefined && {
            licenseNumber: this.nullableText(dto.license_number),
          }),
          ...(dto.broker_id !== undefined && {
            brokerId: this.nullableText(dto.broker_id),
          }),
          ...(dto.extension !== undefined && {
            phoneExtension: this.nullableText(dto.extension),
          }),
          ...(dto.about !== undefined && {
            bio: this.nullableText(dto.about),
          }),
          ...(dto.profile_pic !== undefined && { avatarUrl: dto.profile_pic }),
          ...(dto.cover_pic !== undefined && {
            coverImageUrl: dto.cover_pic,
          }),
          ...(otherPictures !== undefined && { otherPictures }),
          ...(profileVideos !== undefined && { profileVideos }),
          ...(passwordHash && { passwordHash }),
        },
      }),
      this.prisma.auditLog.create({
        data: {
          userId: user.id,
          action: passwordRequested ? 'update-profile-and-password' : 'update',
          entityType: 'UserProfile',
          entityId: user.id,
          metadata: { fields: changedFields },
        },
      }),
    ]);
    const refreshed = await this.profile(user);
    return {
      status: 'success',
      message: passwordRequested
        ? 'Profile and password updated successfully'
        : 'Profile updated successfully',
      data: refreshed.data,
    };
  }

  async deleteProfileMedia(user: AuthenticatedUser, mediaId: string) {
    if (user.currentRole !== RoleSlug.AGENT) {
      throw new ForbiddenException(
        'Profile media is available in the Agent workspace',
      );
    }
    const profile = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { otherPictures: true, profileVideos: true },
    });
    const photos = this.mediaRecords(profile.otherPictures, 'photo');
    const videos = this.mediaRecords(profile.profileVideos, 'video');
    const photoIndex = photos.findIndex((item) => item.id === mediaId);
    const videoIndex = videos.findIndex((item) => item.id === mediaId);
    if (photoIndex < 0 && videoIndex < 0) {
      throw new NotFoundException('Profile media not found');
    }
    const mediaType = photoIndex >= 0 ? 'photo' : 'video';
    const nextPhotos = photos.filter((item) => item.id !== mediaId);
    const nextVideos = videos.filter((item) => item.id !== mediaId);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          otherPictures: nextPhotos,
          profileVideos: nextVideos,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'delete-media',
          entityType: 'UserProfile',
          entityId: user.id,
          metadata: { mediaId, mediaType },
        },
      }),
    ]);
    return {
      status: 'success',
      message: 'Profile media deleted successfully',
      data: { other_pic: nextPhotos, profile_video: nextVideos },
    };
  }

  async agents(
    page: number,
    perPage: number,
    search?: string,
    isRegistered?: number,
  ) {
    const now = new Date();
    const where: Prisma.UserWhereInput = {
      roles: { some: { role: RoleSlug.AGENT } },
      status: UserStatus.ACTIVE,
      deletedAt: null,
      ...(isRegistered !== undefined && {
        isRegisteredAgent: isRegistered === 1,
      }),
      ...(search && {
        OR: [
          { firstName: { contains: search, mode: 'insensitive' as const } },
          { lastName: { contains: search, mode: 'insensitive' as const } },
          { profession: { contains: search, mode: 'insensitive' as const } },
        ],
      }),
    };
    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          avatarUrl: true,
          profession: true,
          isRegisteredAgent: true,
          roles: { select: { role: true } },
          subscriptions: {
            where: {
              status: {
                in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING],
              },
              currentPeriodEnd: { gt: now },
            },
            select: { id: true },
            take: 1,
          },
          _count: { select: { ownedProperties: true, assignedLeads: true } },
        },
        orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      status: true,
      data: {
        data: users.map((user) => ({
          id: user.id,
          name: `${user.firstName} ${user.lastName}`,
          email: user.email,
          phone: user.phone,
          profile_pic: user.avatarUrl,
          profession: user.profession,
          user_type: user.roles.map(({ role }) => this.roleDto(role)),
          is_register: user.isRegisteredAgent ? 1 : 0,
          subscription_status: user.subscriptions.length > 0,
          property_count: user._count.ownedProperties,
          lead_count: user._count.assignedLeads,
        })),
        meta: paginationMeta(page, perPage, total),
      },
    };
  }

  async agentDetail(id: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        id,
        status: UserStatus.ACTIVE,
        deletedAt: null,
        roles: { some: { role: RoleSlug.AGENT } },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        avatarUrl: true,
        profession: true,
        bio: true,
        coverImageUrl: true,
        otherPictures: true,
        profileVideos: true,
        licenseNumber: true,
        isRegisteredAgent: true,
        roles: { select: { role: true } },
        subscriptions: {
          where: {
            status: {
              in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING],
            },
            currentPeriodEnd: { gt: new Date() },
          },
          select: { id: true },
          take: 1,
        },
        _count: { select: { ownedProperties: true, assignedLeads: true } },
      },
    });
    if (!user) throw new NotFoundException('Agent not found');

    const name = `${user.firstName} ${user.lastName}`;
    const bio = user.bio ?? 'Bio coming soon.';
    return {
      status: true,
      data: {
        id: user.id,
        name,
        email: user.email,
        phone: user.phone,
        photo: user.avatarUrl,
        profile_pic: user.avatarUrl,
        profession: user.profession,
        agent_type: user.profession ?? 'Agent',
        bio,
        cover_pic: user.coverImageUrl,
        other_pic: this.stringList(user.otherPictures),
        profile_video: this.videoList(user.profileVideos, name),
        license_number: user.licenseNumber,
        is_register: user.isRegisteredAgent ? 1 : 0,
        subscription_status: user.subscriptions.length > 0,
        property_count: user._count.ownedProperties,
        lead_count: user._count.assignedLeads,
        user_type: user.roles.map(({ role }) => this.roleDto(role)),
        user_info: {
          about: bio,
          bio,
          mobile: user.phone,
          license_number: user.licenseNumber,
        },
      },
    };
  }

  private roleDto(role: RoleSlug) {
    return {
      id: role,
      slug: role.toLowerCase().replaceAll('_', '-'),
      name: role.replaceAll('_', ' '),
    };
  }

  private stringList(value: Prisma.JsonValue | null) {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item) => {
      if (typeof item === 'string') return [item];
      if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
      return typeof item.url === 'string' ? [item.url] : [];
    });
  }

  private videoList(value: Prisma.JsonValue | null, agentName: string) {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item, index) => {
      if (typeof item === 'string') {
        return [
          {
            id: `profile-video-${index + 1}`,
            title: `${agentName}'s profile video`,
            url: item,
            thumbnail: null,
            duration: null,
          },
        ];
      }
      if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
      if (typeof item.url !== 'string') return [];
      return [
        {
          id:
            typeof item.id === 'string'
              ? item.id
              : `profile-video-${index + 1}`,
          title:
            typeof item.title === 'string'
              ? item.title
              : `${agentName}'s profile video`,
          url: item.url,
          thumbnail: typeof item.thumbnail === 'string' ? item.thumbnail : null,
          duration: typeof item.duration === 'string' ? item.duration : null,
        },
      ];
    });
  }

  private mediaRecords(
    value: Prisma.JsonValue | null,
    type: 'photo' | 'video',
  ) {
    if (!Array.isArray(value)) return [];
    return value.flatMap((item, index) => {
      if (typeof item === 'string') {
        return [{ id: `profile-${type}-${index + 1}`, url: item }];
      }
      if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
      if (typeof item.url !== 'string') return [];
      return [
        {
          id:
            typeof item.id === 'string'
              ? item.id
              : `profile-${type}-${index + 1}`,
          url: item.url,
        },
      ];
    });
  }

  private requiredText(value: string, label: string) {
    const normalized = value.trim();
    if (!normalized) throw new BadRequestException(`${label} is required`);
    return normalized;
  }

  private nullableText(value: string | null) {
    if (value === null) return null;
    return value.trim() || null;
  }

  private bioContainsContactDetails(value: string) {
    return (
      /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(value) ||
      /https?:\/\/[^\s]+|www\.[^\s]+/i.test(value)
    );
  }
}
