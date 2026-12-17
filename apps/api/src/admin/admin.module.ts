import { Module } from '@nestjs/common';
import { AdminAnalyticsController } from './admin-analytics.controller';
import { AdminAuthClientsController } from './admin-auth-clients.controller';
import { AdminAuthClientsService } from './admin-auth-clients.service';
import { AdminCompliancesController } from './admin-compliances.controller';
import { AdminCompliancesService } from './admin-compliances.service';
import { AdminPanelUsersController } from './admin-panel-users.controller';
import { AdminPanelUsersService } from './admin-panel-users.service';
import {
  AdminMenuBuilderController,
  FrontendMenuBuilderController,
} from './admin-menu-builders.controller';
import { AdminMenuItemsService } from './admin-menu-items.service';
import { FrontendMenuItemsService } from './frontend-menu-items.service';
import {
  AdminFaqCategoriesController,
  AdminFaqController,
} from './admin-faq.controller';
import { AdminLanguagesController } from './admin-languages.controller';
import { AdminCmsResourcesController } from './admin-cms-resources.controller';
import { AdminCustomerReviewsController } from './admin-customer-reviews.controller';
import { AdminLeadStatusesController } from './admin-lead-statuses.controller';
import { AdminQuestionGroupsController } from './admin-question-groups.controller';
import {
  AdminFeaturesController,
  AdminSocialLinksController,
} from './admin-icon-content.controller';
import {
  AdminPartnersController,
  AdminReleaseNotesController,
  AdminTrustedBrandsController,
} from './admin-brand-content.controller';
import {
  AdminEmailTemplatesController,
  AdminSmsTemplatesController,
} from './admin-message-templates.controller';
import {
  AdminAdPlacementsController,
  AdminAdSettingsController,
} from './admin-ad-administration.controller';
import { AdminFrontendMenuPositionsController } from './admin-frontend-menu-positions.controller';
import { AdminProfileQuestionsController } from './admin-profile-questions.controller';
import { AdminVideoCategoriesController } from './admin-video-categories.controller';
import { AdminSeoMetasController } from './admin-seo-metas.controller';
import { AdminSubscribersController } from './admin-subscribers.controller';
import { AdminRolesController } from './admin-roles.controller';
import { AdminCmsContentController } from './admin-cms-content.controller';
import { AdminCmsContentService } from './admin-cms-content.service';
import {
  AdminQuestionBankController,
  PublicQuestionBankController,
} from './admin-question-bank.controller';
import { AdminQuestionBankService } from './admin-question-bank.service';
import { AdminService } from './admin.service';

@Module({
  controllers: [
    AdminAnalyticsController,
    AdminAuthClientsController,
    AdminCompliancesController,
    AdminPanelUsersController,
    AdminMenuBuilderController,
    FrontendMenuBuilderController,
    AdminLanguagesController,
    AdminFaqCategoriesController,
    AdminFaqController,
    AdminCustomerReviewsController,
    AdminLeadStatusesController,
    AdminQuestionGroupsController,
    AdminFeaturesController,
    AdminSocialLinksController,
    AdminTrustedBrandsController,
    AdminPartnersController,
    AdminReleaseNotesController,
    AdminEmailTemplatesController,
    AdminSmsTemplatesController,
    AdminAdPlacementsController,
    AdminAdSettingsController,
    AdminFrontendMenuPositionsController,
    AdminProfileQuestionsController,
    AdminVideoCategoriesController,
    AdminSeoMetasController,
    AdminSubscribersController,
    AdminRolesController,
    AdminCmsContentController,
    AdminQuestionBankController,
    PublicQuestionBankController,
    AdminCmsResourcesController,
  ],
  providers: [
    AdminService,
    AdminAuthClientsService,
    AdminCompliancesService,
    AdminPanelUsersService,
    AdminMenuItemsService,
    FrontendMenuItemsService,
    AdminCmsContentService,
    AdminQuestionBankService,
  ],
})
export class AdminModule {}
