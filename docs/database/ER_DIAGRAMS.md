# Entity-relationship diagrams

> Generated from the Prisma schema. One diagram per module; cross-module relations point to tables shown in other diagrams.

## Organization & settings

```mermaid
erDiagram
  organizations ||--o{ organization_settings : "organization"
  organizations ||--o{ api_integration_settings : "organization"
  organizations {
    Int id PK
    String publicId UK
    String slug UK
  }
  organization_settings {
    Int id PK
    Int organizationId FK
  }
  system_settings {
    Int id PK
    String key UK
    Int updatedById FK
  }
  api_integration_settings {
    Int id PK
    Int organizationId FK
  }
  integration_health_checks {
    Int id PK
    IntegrationStatus status
  }
```

## Authentication & users

```mermaid
erDiagram
  organizations ||--o{ users : "organization"
  users ||--o{ user_profiles : "user"
  roles ||--o{ role_permissions : "role"
  permissions ||--o{ role_permissions : "permission"
  users ||--o{ user_roles : "user"
  roles ||--o{ user_roles : "role"
  users ||--o{ sessions : "user"
  users ||--o{ email_verification_tokens : "user"
  users ||--o{ password_reset_tokens : "user"
  users {
    Int id PK
    String publicId UK
    Int organizationId FK
    String email UK
    UserStatus status
  }
  user_profiles {
    Int id PK
    Int userId FK
  }
  roles {
    Int id PK
    String key UK
  }
  permissions {
    Int id PK
    String key UK
  }
  role_permissions {
    Int roleId FK
    Int permissionId FK
  }
  user_roles {
    Int userId FK
    Int roleId FK
    Int assignedById FK
  }
  sessions {
    Int id PK
    String publicId UK
    String tokenHash UK
    Int userId FK
  }
  email_verification_tokens {
    Int id PK
    Int userId FK
    String tokenHash UK
  }
  password_reset_tokens {
    Int id PK
    Int userId FK
    String tokenHash UK
  }
  login_attempts {
    Int id PK
  }
```

## Files (shared storage index for public media and private files)

```mermaid
erDiagram
  users |o--o{ files : "uploadedBy"
  projects |o--o{ files : "project"
  clients |o--o{ files : "client"
  files {
    Int id PK
    String publicId UK
    Int organizationId FK
    String storageKey UK
    FileStatus status
    Int uploadedById FK
    Int projectId FK
    Int clientId FK
  }
```

## Website CMS

```mermaid
erDiagram
  pages ||--o{ page_sections : "page"
  menus ||--o{ menu_items : "menu"
  menu_items |o--o{ menu_items : "parent"
  media_folders |o--o{ media_folders : "parent"
  files ||--o{ media_assets : "file"
  media_folders |o--o{ media_assets : "folder"
  pages {
    Int id PK
    Int organizationId FK
    String slug
    ContentStatus status
    Int createdById FK
    Int updatedById FK
  }
  page_sections {
    Int id PK
    Int pageId FK
  }
  content_revisions {
    Int id PK
    Int entityId FK
    Int createdById FK
  }
  menus {
    Int id PK
    Int organizationId FK
  }
  menu_items {
    Int id PK
    Int menuId FK
    Int parentId FK
  }
  faqs {
    Int id PK
    Int organizationId FK
  }
  media_folders {
    Int id PK
    Int organizationId FK
    Int parentId FK
  }
  media_assets {
    Int id PK
    Int organizationId FK
    Int fileId FK
    Int folderId FK
  }
  url_redirects {
    Int id PK
    Int organizationId FK
    Int createdById FK
  }
  industries {
    Int id PK
    Int organizationId FK
    String slug
  }
```

## Location SEO

```mermaid
erDiagram
  countries ||--o{ states : "country"
  countries ||--o{ cities : "country"
  states |o--o{ cities : "state"
  countries ||--o{ location_pages : "country"
  states |o--o{ location_pages : "state"
  cities |o--o{ location_pages : "city"
  location_pages ||--o{ location_page_services : "locationPage"
  services ||--o{ location_page_services : "service"
  location_pages ||--o{ location_page_faqs : "locationPage"
  location_pages ||--o{ location_page_case_studies : "locationPage"
  case_studies ||--o{ location_page_case_studies : "caseStudy"
  location_pages ||--o{ location_page_testimonials : "locationPage"
  testimonials ||--o{ location_page_testimonials : "testimonial"
  location_pages ||--o{ location_page_links : "locationPage"
  countries {
    Int id PK
    String code UK
  }
  states {
    Int id PK
    Int countryId FK
  }
  cities {
    Int id PK
    Int countryId FK
    Int stateId FK
    String slug
  }
  location_pages {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int countryId FK
    Int stateId FK
    Int cityId FK
    String slug
    ContentStatus status
  }
  location_page_services {
    Int locationPageId FK
    Int serviceId FK
  }
  location_page_faqs {
    Int id PK
    Int locationPageId FK
  }
  location_page_case_studies {
    Int locationPageId FK
    Int caseStudyId FK
  }
  location_page_testimonials {
    Int locationPageId FK
    Int testimonialId FK
  }
  location_page_links {
    Int id PK
    Int locationPageId FK
  }
```

## Services & pricing

```mermaid
erDiagram
  service_categories |o--o{ services : "category"
  services ||--o{ service_features : "service"
  services ||--o{ service_faqs : "service"
  services |o--o{ pricing_plans : "service"
  currencies ||--o{ pricing_plans : "currency"
  pricing_plans ||--o{ pricing_plan_features : "plan"
  service_categories {
    Int id PK
    Int organizationId FK
    String slug
  }
  services {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int categoryId FK
    String slug
    ContentStatus status
  }
  service_features {
    Int id PK
    Int serviceId FK
  }
  service_faqs {
    Int id PK
    Int serviceId FK
  }
  pricing_plans {
    Int id PK
    Int organizationId FK
    Int serviceId FK
    String slug
  }
  pricing_plan_features {
    Int id PK
    Int planId FK
  }
```

## Blog

```mermaid
erDiagram
  blog_categories |o--o{ blog_posts : "category"
  users |o--o{ blog_posts : "author"
  blog_posts ||--o{ blog_post_tags : "post"
  blog_tags ||--o{ blog_post_tags : "tag"
  blog_categories {
    Int id PK
    Int organizationId FK
    String slug
  }
  blog_tags {
    Int id PK
    Int organizationId FK
    String slug
  }
  blog_posts {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int categoryId FK
    Int authorId FK
    String slug
    ContentStatus status
  }
  blog_post_tags {
    Int postId FK
    Int tagId FK
  }
```

## Portfolio, case studies, testimonials

```mermaid
erDiagram
  industries |o--o{ portfolio_items : "industry"
  services |o--o{ portfolio_items : "service"
  industries |o--o{ case_studies : "industry"
  services |o--o{ case_studies : "service"
  portfolio_items {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int industryId FK
    Int serviceId FK
    String slug
    ContentStatus status
  }
  case_studies {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int industryId FK
    Int serviceId FK
    String slug
    ContentStatus status
  }
  testimonials {
    Int id PK
    Int organizationId FK
    ContentStatus status
  }
```

## CRM & leads

```mermaid
erDiagram
  lead_sources |o--o{ leads : "source"
  users |o--o{ leads : "assignedTo"
  clients |o--o{ leads : "convertedClient"
  leads ||--o{ lead_activities : "lead"
  leads ||--o{ lead_notes : "lead"
  users ||--o{ lead_notes : "author"
  leads |o--o{ contact_submissions : "lead"
  lead_sources {
    Int id PK
    Int organizationId FK
  }
  leads {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int sourceId FK
    LeadStatus status
    Int assignedToId FK
    Int convertedClientId FK
  }
  lead_activities {
    Int id PK
    Int leadId FK
    Int actorId FK
  }
  lead_notes {
    Int id PK
    Int leadId FK
    Int authorId FK
  }
  contact_submissions {
    Int id PK
    Int organizationId FK
    Int leadId FK
  }
```

## Clients

```mermaid
erDiagram
  industries |o--o{ clients : "industry"
  users |o--o{ clients : "accountManager"
  currencies ||--o{ clients : "currency"
  clients ||--o{ client_contacts : "client"
  users |o--o{ client_contacts : "user"
  clients ||--o{ client_services : "client"
  services ||--o{ client_services : "service"
  pricing_plans |o--o{ client_services : "pricingPlan"
  currencies ||--o{ client_services : "currency"
  clients {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int industryId FK
    Int accountManagerId FK
    ClientStatus status
  }
  client_contacts {
    Int id PK
    Int clientId FK
    Int userId FK
  }
  client_services {
    Int id PK
    String publicId UK
    Int clientId FK
    Int serviceId FK
    Int pricingPlanId FK
    ClientServiceStatus status
    Int confirmedById FK
  }
```

## Projects, tasks, reports

```mermaid
erDiagram
  clients ||--o{ projects : "client"
  client_services |o--o{ projects : "clientService"
  users |o--o{ projects : "manager"
  projects ||--o{ project_members : "project"
  users ||--o{ project_members : "user"
  projects ||--o{ milestones : "project"
  projects ||--o{ tasks : "project"
  milestones |o--o{ tasks : "milestone"
  tasks ||--o{ task_assignments : "task"
  users ||--o{ task_assignments : "user"
  projects ||--o{ project_comments : "project"
  tasks |o--o{ project_comments : "task"
  users ||--o{ project_comments : "author"
  project_comments |o--o{ project_comments : "parent"
  projects ||--o{ reports : "project"
  clients ||--o{ reports : "client"
  reports ||--o{ report_files : "report"
  files ||--o{ report_files : "file"
  projects {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int clientId FK
    Int clientServiceId FK
    String code UK
    ProjectStatus status
    Int managerId FK
  }
  project_members {
    Int projectId FK
    Int userId FK
  }
  milestones {
    Int id PK
    String publicId UK
    Int projectId FK
    MilestoneStatus status
  }
  tasks {
    Int id PK
    String publicId UK
    Int projectId FK
    Int milestoneId FK
    TaskStatus status
    Int createdById FK
  }
  task_assignments {
    Int id PK
    Int taskId FK
    Int userId FK
    Int assignedById FK
  }
  project_comments {
    Int id PK
    String publicId UK
    Int projectId FK
    Int taskId FK
    Int parentId FK
    Int authorId FK
  }
  reports {
    Int id PK
    String publicId UK
    Int projectId FK
    Int clientId FK
    PublishState status
    Int createdById FK
  }
  report_files {
    Int reportId FK
    Int fileId FK
  }
```

## Freelancers

```mermaid
erDiagram
  users ||--o{ freelancer_profiles : "user"
  currencies ||--o{ freelancer_profiles : "currency"
  freelancer_profiles ||--o{ freelancer_skills : "freelancer"
  skills ||--o{ freelancer_skills : "skill"
  freelancer_profiles ||--o{ freelancer_portfolio_items : "freelancer"
  freelancer_profiles {
    Int id PK
    String publicId UK
    Int userId FK
    Int resumeFileId FK
    Int photoFileId FK
    Int approvedById FK
  }
  skills {
    Int id PK
    String name UK
    String slug UK
  }
  freelancer_skills {
    Int freelancerId FK
    Int skillId FK
  }
  freelancer_portfolio_items {
    Int id PK
    Int freelancerId FK
  }
  job_categories {
    Int id PK
    Int organizationId FK
    String slug
  }
```

## Jobs, applications, assignments, contracts

```mermaid
erDiagram
  job_categories ||--o{ jobs : "category"
  projects |o--o{ jobs : "project"
  currencies ||--o{ jobs : "currency"
  jobs ||--o{ job_skills : "job"
  skills ||--o{ job_skills : "skill"
  jobs ||--o{ job_applications : "job"
  freelancer_profiles ||--o{ job_applications : "freelancer"
  job_applications ||--o{ application_status_history : "application"
  freelancer_profiles ||--o{ freelancer_assignments : "freelancer"
  jobs |o--o{ freelancer_assignments : "job"
  job_applications |o--o{ freelancer_assignments : "application"
  projects |o--o{ freelancer_assignments : "project"
  currencies ||--o{ freelancer_assignments : "currency"
  freelancer_assignments ||--o{ freelancer_contracts : "assignment"
  freelancer_profiles ||--o{ freelancer_contracts : "freelancer"
  freelancer_assignments ||--o{ task_submissions : "assignment"
  tasks |o--o{ task_submissions : "task"
  task_submissions ||--o{ task_submission_files : "submission"
  files ||--o{ task_submission_files : "file"
  task_submissions ||--o{ task_revisions : "submission"
  jobs {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int categoryId FK
    Int projectId FK
    String slug
    JobStatus status
    Int createdById FK
  }
  job_skills {
    Int jobId FK
    Int skillId FK
  }
  job_applications {
    Int id PK
    String publicId UK
    Int jobId FK
    Int freelancerId FK
    ApplicationStatus status
  }
  application_status_history {
    Int id PK
    Int applicationId FK
    Int changedById FK
  }
  freelancer_assignments {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int freelancerId FK
    Int jobId FK
    Int applicationId FK
    Int projectId FK
    AssignmentStatus status
  }
  freelancer_contracts {
    Int id PK
    String publicId UK
    Int assignmentId FK
    Int freelancerId FK
    Decimal amount
    ContractStatus status
    Int createdById FK
  }
  task_submissions {
    Int id PK
    String publicId UK
    Int assignmentId FK
    Int taskId FK
    Int submittedById FK
    SubmissionStatus status
    Int reviewedById FK
  }
  task_submission_files {
    Int submissionId FK
    Int fileId FK
  }
  task_revisions {
    Int id PK
    Int submissionId FK
    Int requestedById FK
  }
```

## Finance

```mermaid
erDiagram
  clients ||--o{ invoices : "client"
  projects |o--o{ invoices : "project"
  currencies ||--o{ invoices : "currency"
  invoices ||--o{ invoice_items : "invoice"
  tax_rates |o--o{ invoice_items : "tax"
  invoices ||--o{ invoice_status_history : "invoice"
  invoices ||--o{ payment_orders : "invoice"
  invoices ||--o{ payments : "invoice"
  payment_orders |o--o{ payments : "paymentOrder"
  currencies ||--o{ payments : "currency"
  payments ||--o{ refunds : "payment"
  currencies ||--o{ financial_transactions : "currency"
  invoices |o--o{ financial_transactions : "invoice"
  payments |o--o{ financial_transactions : "payment"
  refunds |o--o{ financial_transactions : "refund"
  freelancer_payouts |o--o{ financial_transactions : "payout"
  financial_transactions |o--o{ financial_transactions : "reverses"
  freelancer_profiles ||--o{ freelancer_payouts : "freelancer"
  currencies ||--o{ freelancer_payouts : "currency"
  freelancer_payouts ||--o{ payout_items : "payout"
  freelancer_assignments ||--o{ payout_items : "assignment"
  currencies {
    String code PK
  }
  tax_rates {
    Int id PK
    Int organizationId FK
  }
  invoice_sequences {
    Int id PK
    Int organizationId FK
  }
  invoices {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int clientId FK
    Int projectId FK
    String invoiceNumber UK
    InvoiceStatus status
    Decimal total
  }
  invoice_items {
    Int id PK
    Int invoiceId FK
    Int taxRateId FK
  }
  invoice_status_history {
    Int id PK
    Int invoiceId FK
    Int changedById FK
  }
  payment_orders {
    Int id PK
    String publicId UK
    Int invoiceId FK
    String providerOrderId FK
    Decimal amount
    PaymentOrderStatus status
    String idempotencyKey UK
    Int createdById FK
  }
  payments {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int invoiceId FK
    Int paymentOrderId FK
    String providerPaymentId FK
    Decimal amount
    PaymentStatus status
  }
  payment_webhook_events {
    Int id PK
    String eventId FK
    WebhookStatus status
  }
  refunds {
    Int id PK
    String publicId UK
    Int paymentId FK
    String providerRefundId FK
    Decimal amount
    RefundStatus status
    Int requestedById FK
  }
  financial_transactions {
    Int id PK
    String publicId UK
    Int organizationId FK
    Decimal amount
    Int invoiceId FK
    Int paymentId FK
    Int refundId FK
    Int payoutId FK
  }
  freelancer_payouts {
    Int id PK
    String publicId UK
    Int organizationId FK
    Int freelancerId FK
    Decimal amount
    PayoutStatus status
    Int createdById FK
    Int approvedById FK
  }
  payout_items {
    Int id PK
    Int payoutId FK
    Int assignmentId FK
    Decimal amount
  }
```

## Support, notifications, email, audit

```mermaid
erDiagram
  users ||--o{ support_tickets : "requester"
  users |o--o{ support_tickets : "assignedTo"
  clients |o--o{ support_tickets : "client"
  projects |o--o{ support_tickets : "project"
  support_tickets ||--o{ ticket_messages : "ticket"
  users ||--o{ ticket_messages : "author"
  users ||--o{ notifications : "user"
  users ||--o{ notification_preferences : "user"
  support_tickets {
    Int id PK
    String publicId UK
    Int organizationId FK
    String ticketNumber UK
    Int requesterId FK
    Int clientId FK
    Int projectId FK
    TicketStatus status
  }
  ticket_messages {
    Int id PK
    Int ticketId FK
    Int authorId FK
  }
  notifications {
    Int id PK
    String publicId UK
    Int userId FK
  }
  notification_preferences {
    Int id PK
    Int userId FK
  }
  email_logs {
    Int id PK
    String providerMessageId FK
    EmailStatus status
    String relatedEntityId FK
  }
  audit_logs {
    Int id PK
    Int organizationId FK
    Int actorId FK
    String entityId FK
    String correlationId FK
  }
```

