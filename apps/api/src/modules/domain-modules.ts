import { ClientsModule } from './clients/clients.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { FinanceModule } from './finance/finance.module';
import { FreelancersModule } from './freelancers/freelancers.module';
import { JobsModule } from './jobs/jobs.module';
import { ProjectsModule } from './projects/projects.module';
import { ReportsModule } from './reports/reports.module';
import { SettingsModule } from './settings/settings.module';
import { SupportModule } from './support/support.module';
import { UsersModule } from './users/users.module';

/** Business modules registered on the HTTP app. */
export const DOMAIN_MODULES = [
  UsersModule, SettingsModule, ClientsModule, ProjectsModule, ReportsModule, FreelancersModule, JobsModule, FinanceModule, SupportModule, DashboardModule,
];
