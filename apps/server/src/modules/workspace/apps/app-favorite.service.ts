import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service';
import { AppQueryService } from './app-query.service';

@Injectable()
export class AppFavoriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queries: AppQueryService,
  ) {}
  async setFavorite(userId: string, appId: string, favorite: boolean) {
    const { app } = await this.queries.findAccessible(userId, appId);
    if (favorite) {
      await this.prisma.db.appFavorite.upsert({
        where: { userId_appId: { userId, appId } },
        update: {},
        create: { userId, appId },
      });
    } else {
      await this.prisma.db.appFavorite.deleteMany({ where: { userId, appId } });
    }
    return { appId: app.id, favorite };
  }
}
