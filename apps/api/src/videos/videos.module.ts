import { Module } from '@nestjs/common';
import {
  AdminVideosController,
  FavoriteVideosController,
  MemberVideosController,
  VideosController,
} from './videos.controller';
import { VideosService } from './videos.service';

@Module({
  controllers: [
    VideosController,
    FavoriteVideosController,
    MemberVideosController,
    AdminVideosController,
  ],
  providers: [VideosService],
})
export class VideosModule {}
