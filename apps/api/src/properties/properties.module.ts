import { Module } from '@nestjs/common';
import {
  AgentPropertiesController,
  FavoritePropertiesController,
  MemberPropertiesController,
  PropertiesController,
} from './properties.controller';
import { PropertiesService } from './properties.service';

@Module({
  controllers: [
    PropertiesController,
    FavoritePropertiesController,
    MemberPropertiesController,
    AgentPropertiesController,
  ],
  providers: [PropertiesService],
  exports: [PropertiesService],
})
export class PropertiesModule {}
