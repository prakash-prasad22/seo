# Database table reference

> Generated from `packages/db/prisma/schema.prisma`. 97 tables (MySQL 8.4, InnoDB, utf8mb4).

## Organization & settings

### `organizations` (Organization)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| name | String (VarChar(160)) | no |  |
| legalName | String (VarChar(200)) | yes |  |
| slug | String (VarChar(80)) | no | UNIQUE |
| email | String (VarChar(191)) | yes |  |
| phone | String (VarChar(32)) | yes |  |
| website | String (VarChar(255)) | yes |  |
| addressLine1 | String (VarChar(255)) | yes |  |
| addressLine2 | String (VarChar(255)) | yes |  |
| city | String (VarChar(100)) | yes |  |
| state | String (VarChar(100)) | yes |  |
| stateCode | String (VarChar(4)) | yes |  |
| countryCode | String (Char(2)) | yes |  |
| postalCode | String (VarChar(16)) | yes |  |
| gstin | String (VarChar(15)) | yes |  |
| pan | String (VarChar(10)) | yes |  |
| defaultCurrency | String (Char(3)) | no | default "INR" |
| timezone | String (VarChar(64)) | no | default "Asia/Kolkata" |
| logoUrl | String (VarChar(500)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

### `organization_settings` (OrganizationSetting)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| key | String (VarChar(100)) | no |  |
| value | Json | no |  |
| isPublic | Boolean | no | default false |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** organization → `organizations`

**Indexes / constraints:** unique(organizationId, key)

### `system_settings` (SystemSetting)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| key | String (VarChar(100)) | no | UNIQUE |
| value | Json | no |  |
| description | String (VarChar(255)) | yes |  |
| updatedById | Int (UnsignedInt) | yes |  |
| updatedAt | DateTime (DateTime(3)) | no |  |

### `api_integration_settings` (ApiIntegrationSetting)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| provider | String (VarChar(50)) | no |  |
| isEnabled | Boolean | no | default false |
| config | Json | yes |  |
| encryptedSecrets | String (Text) | yes |  |
| lastStatus | IntegrationStatus | no | default UNCONFIGURED |
| lastCheckedAt | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** organization → `organizations`

**Indexes / constraints:** unique(organizationId, provider)

### `integration_health_checks` (IntegrationHealthCheck)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| provider | String (VarChar(50)) | no |  |
| status | IntegrationStatus | no |  |
| latencyMs | Int (UnsignedInt) | yes |  |
| message | String (VarChar(500)) | yes |  |
| checkedAt | DateTime (DateTime(3)) | no | default now() |

**Indexes / constraints:** index(provider, checkedAt)

## Authentication & users

### `users` (User)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| email | String (VarChar(191)) | no | UNIQUE |
| passwordHash | String (VarChar(255)) | no |  |
| fullName | String (VarChar(160)) | no |  |
| phone | String (VarChar(32)) | yes |  |
| avatarUrl | String (VarChar(500)) | yes |  |
| userType | UserType | no |  |
| status | UserStatus | no | default PENDING_VERIFICATION |
| emailVerifiedAt | DateTime (DateTime(3)) | yes |  |
| lastLoginAt | DateTime (DateTime(3)) | yes |  |
| failedLoginCount | Int (UnsignedSmallInt) | no | default 0 |
| lockedUntil | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** organization → `organizations`

**Indexes / constraints:** index(organizationId, userType, status); index(createdAt)

### `user_profiles` (UserProfile)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| userId | Int (UnsignedInt) | no | UNIQUE |
| jobTitle | String (VarChar(120)) | yes |  |
| bio | String (Text) | yes |  |
| country | String (VarChar(100)) | yes |  |
| city | String (VarChar(100)) | yes |  |
| timezone | String (VarChar(64)) | yes |  |
| locale | String (VarChar(10)) | yes |  |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** user → `users`

### `roles` (Role)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| key | String (VarChar(50)) | no | UNIQUE |
| name | String (VarChar(100)) | no |  |
| description | String (VarChar(255)) | yes |  |
| isSystem | Boolean | no | default true |
| createdAt | DateTime (DateTime(3)) | no | default now() |

### `permissions` (Permission)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| key | String (VarChar(100)) | no | UNIQUE |
| module | String (VarChar(50)) | no |  |
| description | String (VarChar(255)) | yes |  |

**Indexes / constraints:** index(module)

### `role_permissions` (RolePermission)

| Column | Type | Null | Key / default |
|---|---|---|---|
| roleId | Int (UnsignedInt) | no |  |
| permissionId | Int (UnsignedInt) | no |  |

**Foreign keys:** role → `roles`; permission → `permissions`

**Indexes / constraints:** id(roleId, permissionId)

### `user_roles` (UserRole)

| Column | Type | Null | Key / default |
|---|---|---|---|
| userId | Int (UnsignedInt) | no |  |
| roleId | Int (UnsignedInt) | no |  |
| assignedById | Int (UnsignedInt) | yes |  |
| assignedAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** user → `users`; role → `roles`

**Indexes / constraints:** id(userId, roleId); index(roleId)

### `sessions` (Session)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| tokenHash | String (Char(64)) | no | UNIQUE |
| userId | Int (UnsignedInt) | no |  |
| ipAddress | String (VarChar(45)) | yes |  |
| userAgent | String (VarChar(500)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| lastSeenAt | DateTime (DateTime(3)) | no | default now() |
| expiresAt | DateTime (DateTime(3)) | no |  |
| revokedAt | DateTime (DateTime(3)) | yes |  |
| revokedReason | String (VarChar(100)) | yes |  |

**Foreign keys:** user → `users`

**Indexes / constraints:** index(userId, revokedAt); index(expiresAt)

### `email_verification_tokens` (EmailVerificationToken)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| userId | Int (UnsignedInt) | no |  |
| tokenHash | String (Char(64)) | no | UNIQUE |
| expiresAt | DateTime (DateTime(3)) | no |  |
| usedAt | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** user → `users`

**Indexes / constraints:** index(userId)

### `password_reset_tokens` (PasswordResetToken)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| userId | Int (UnsignedInt) | no |  |
| tokenHash | String (Char(64)) | no | UNIQUE |
| expiresAt | DateTime (DateTime(3)) | no |  |
| usedAt | DateTime (DateTime(3)) | yes |  |
| ipAddress | String (VarChar(45)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** user → `users`

**Indexes / constraints:** index(userId)

### `login_attempts` (LoginAttempt)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| email | String (VarChar(191)) | no |  |
| ipAddress | String (VarChar(45)) | yes |  |
| success | Boolean | no |  |
| reason | String (VarChar(60)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Indexes / constraints:** index(email, createdAt); index(ipAddress, createdAt)

## Files (shared storage index for public media and private files)

### `files` (StoredFile)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| bucket | String (VarChar(100)) | no |  |
| storageKey | String (VarChar(500)) | no | UNIQUE |
| originalName | String (VarChar(255)) | no |  |
| mimeType | String (VarChar(120)) | no |  |
| sizeBytes | Int (UnsignedInt) | no |  |
| checksumSha256 | String (Char(64)) | no |  |
| visibility | FileVisibility | no |  |
| category | FileCategory | no |  |
| status | FileStatus | no | default AVAILABLE |
| uploadedById | Int (UnsignedInt) | yes |  |
| projectId | Int (UnsignedInt) | yes |  |
| clientId | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** uploadedBy → `users`; project → `projects`; client → `clients`

**Indexes / constraints:** index(projectId, createdAt); index(clientId); index(uploadedById)

## Website CMS

### `pages` (Page)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| slug | String (VarChar(191)) | no |  |
| title | String (VarChar(200)) | no |  |
| pageType | String (VarChar(30)) | no | default "STANDARD" |
| status | ContentStatus | no | default DRAFT |
| excerpt | String (VarChar(500)) | yes |  |
| content | String (LongText) | yes |  |
| seoTitle | String (VarChar(70)) | yes |  |
| metaDescription | String (VarChar(170)) | yes |  |
| canonicalUrl | String (VarChar(500)) | yes |  |
| robotsIndex | Boolean | no | default true |
| robotsFollow | Boolean | no | default true |
| ogImageUrl | String (VarChar(500)) | yes |  |
| isPlaceholder | Boolean | no | default false |
| publishedAt | DateTime (DateTime(3)) | yes |  |
| createdById | Int (UnsignedInt) | yes |  |
| updatedById | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Indexes / constraints:** unique(organizationId, slug); index(organizationId, status)

### `page_sections` (PageSection)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| pageId | Int (UnsignedInt) | no |  |
| sectionKey | String (VarChar(60)) | no |  |
| type | String (VarChar(40)) | no |  |
| title | String (VarChar(200)) | yes |  |
| content | Json | no |  |
| sortOrder | Int | no | default 0 |
| isVisible | Boolean | no | default true |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** page → `pages`

**Indexes / constraints:** unique(pageId, sectionKey)

### `content_revisions` (ContentRevision)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| entityType | String (VarChar(50)) | no |  |
| entityId | Int (UnsignedInt) | no |  |
| version | Int (UnsignedInt) | no |  |
| snapshot | Json | no |  |
| changeSummary | String (VarChar(255)) | yes |  |
| createdById | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Indexes / constraints:** unique(entityType, entityId, version)

### `menus` (Menu)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| key | String (VarChar(50)) | no |  |
| name | String (VarChar(100)) | no |  |

**Indexes / constraints:** unique(organizationId, key)

### `menu_items` (MenuItem)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| menuId | Int (UnsignedInt) | no |  |
| parentId | Int (UnsignedInt) | yes |  |
| label | String (VarChar(100)) | no |  |
| url | String (VarChar(500)) | no |  |
| isExternal | Boolean | no | default false |
| sortOrder | Int | no | default 0 |

**Foreign keys:** menu → `menus`; parent → `menu_items`

**Indexes / constraints:** index(menuId, sortOrder)

### `faqs` (Faq)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| question | String (VarChar(300)) | no |  |
| answer | String (Text) | no |  |
| category | String (VarChar(50)) | no | default "general" |
| sortOrder | Int | no | default 0 |
| isPublished | Boolean | no | default true |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Indexes / constraints:** index(organizationId, category, sortOrder)

### `media_folders` (MediaFolder)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| parentId | Int (UnsignedInt) | yes |  |
| name | String (VarChar(120)) | no |  |

**Foreign keys:** parent → `media_folders`

**Indexes / constraints:** unique(organizationId, parentId, name)

### `media_assets` (MediaAsset)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| fileId | Int (UnsignedInt) | no | UNIQUE |
| folderId | Int (UnsignedInt) | yes |  |
| url | String (VarChar(500)) | no |  |
| altText | String (VarChar(255)) | yes |  |
| title | String (VarChar(200)) | yes |  |
| width | Int (UnsignedInt) | yes |  |
| height | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** file → `files`; folder → `media_folders`

**Indexes / constraints:** index(organizationId, createdAt)

### `url_redirects` (UrlRedirect)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| sourcePath | String (VarChar(500)) | no |  |
| targetUrl | String (VarChar(500)) | no |  |
| statusCode | Int (UnsignedSmallInt) | no | default 301 |
| isActive | Boolean | no | default true |
| hitCount | Int (UnsignedInt) | no | default 0 |
| lastHitAt | DateTime (DateTime(3)) | yes |  |
| note | String (VarChar(255)) | yes |  |
| createdById | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Indexes / constraints:** unique(organizationId, sourcePath)

### `industries` (Industry)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| name | String (VarChar(120)) | no |  |
| slug | String (VarChar(140)) | no |  |
| description | String (Text) | yes |  |
| icon | String (VarChar(60)) | yes |  |
| sortOrder | Int | no | default 0 |
| isPublished | Boolean | no | default true |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Indexes / constraints:** unique(organizationId, slug)

## Location SEO

### `countries` (Country)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| code | String (Char(2)) | no | UNIQUE |
| name | String (VarChar(100)) | no |  |
| currencyCode | String (Char(3)) | yes |  |

### `states` (State)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| countryId | Int (UnsignedInt) | no |  |
| name | String (VarChar(100)) | no |  |
| code | String (VarChar(10)) | yes |  |

**Foreign keys:** country → `countries`

**Indexes / constraints:** unique(countryId, name)

### `cities` (City)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| countryId | Int (UnsignedInt) | no |  |
| stateId | Int (UnsignedInt) | yes |  |
| name | String (VarChar(100)) | no |  |
| slug | String (VarChar(120)) | no |  |

**Foreign keys:** country → `countries`; state → `states`

**Indexes / constraints:** unique(countryId, slug)

### `location_pages` (LocationPage)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| countryId | Int (UnsignedInt) | no |  |
| stateId | Int (UnsignedInt) | yes |  |
| cityId | Int (UnsignedInt) | yes |  |
| slug | String (VarChar(191)) | no |  |
| primaryKeyword | String (VarChar(160)) | no |  |
| secondaryKeywords | Json | yes |  |
| seoTitle | String (VarChar(70)) | no |  |
| metaDescription | String (VarChar(170)) | no |  |
| h1 | String (VarChar(200)) | no |  |
| heroDescription | String (Text) | yes |  |
| introduction | String (LongText) | yes |  |
| localChallenges | String (LongText) | yes |  |
| industryInfo | String (LongText) | yes |  |
| ctaTitle | String (VarChar(200)) | yes |  |
| ctaText | String (Text) | yes |  |
| ctaButtonLabel | String (VarChar(60)) | yes |  |
| ctaButtonUrl | String (VarChar(500)) | yes |  |
| heroImageUrl | String (VarChar(500)) | yes |  |
| galleryImages | Json | yes |  |
| canonicalUrl | String (VarChar(500)) | yes |  |
| robotsIndex | Boolean | no | default false |
| robotsFollow | Boolean | no | default true |
| schemaSettings | Json | yes |  |
| status | ContentStatus | no | default DRAFT |
| qualityScore | Int (UnsignedTinyInt) | yes |  |
| qualityReport | Json | yes |  |
| version | Int (UnsignedInt) | no | default 1 |
| publishedAt | DateTime (DateTime(3)) | yes |  |
| reviewedById | Int (UnsignedInt) | yes |  |
| reviewedAt | DateTime (DateTime(3)) | yes |  |
| createdById | Int (UnsignedInt) | yes |  |
| updatedById | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** country → `countries`; state → `states`; city → `cities`

**Indexes / constraints:** unique(organizationId, slug); index(organizationId, status, updatedAt); index(countryId, cityId)

### `location_page_services` (LocationPageService)

| Column | Type | Null | Key / default |
|---|---|---|---|
| locationPageId | Int (UnsignedInt) | no |  |
| serviceId | Int (UnsignedInt) | no |  |
| customDescription | String (Text) | yes |  |
| sortOrder | Int | no | default 0 |

**Foreign keys:** locationPage → `location_pages`; service → `services`

**Indexes / constraints:** id(locationPageId, serviceId)

### `location_page_faqs` (LocationPageFaq)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| locationPageId | Int (UnsignedInt) | no |  |
| question | String (VarChar(300)) | no |  |
| answer | String (Text) | no |  |
| sortOrder | Int | no | default 0 |

**Foreign keys:** locationPage → `location_pages`

**Indexes / constraints:** index(locationPageId, sortOrder)

### `location_page_case_studies` (LocationPageCaseStudy)

| Column | Type | Null | Key / default |
|---|---|---|---|
| locationPageId | Int (UnsignedInt) | no |  |
| caseStudyId | Int (UnsignedInt) | no |  |

**Foreign keys:** locationPage → `location_pages`; caseStudy → `case_studies`

**Indexes / constraints:** id(locationPageId, caseStudyId)

### `location_page_testimonials` (LocationPageTestimonial)

| Column | Type | Null | Key / default |
|---|---|---|---|
| locationPageId | Int (UnsignedInt) | no |  |
| testimonialId | Int (UnsignedInt) | no |  |

**Foreign keys:** locationPage → `location_pages`; testimonial → `testimonials`

**Indexes / constraints:** id(locationPageId, testimonialId)

### `location_page_links` (LocationPageLink)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| locationPageId | Int (UnsignedInt) | no |  |
| label | String (VarChar(160)) | no |  |
| url | String (VarChar(500)) | no |  |
| sortOrder | Int | no | default 0 |

**Foreign keys:** locationPage → `location_pages`

**Indexes / constraints:** index(locationPageId)

## Services & pricing

### `service_categories` (ServiceCategory)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| name | String (VarChar(120)) | no |  |
| slug | String (VarChar(140)) | no |  |
| description | String (Text) | yes |  |
| sortOrder | Int | no | default 0 |

**Indexes / constraints:** unique(organizationId, slug)

### `services` (Service)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| categoryId | Int (UnsignedInt) | yes |  |
| name | String (VarChar(120)) | no |  |
| slug | String (VarChar(140)) | no |  |
| shortDescription | String (VarChar(500)) | yes |  |
| description | String (LongText) | yes |  |
| icon | String (VarChar(60)) | yes |  |
| heroImageUrl | String (VarChar(500)) | yes |  |
| seoTitle | String (VarChar(70)) | yes |  |
| metaDescription | String (VarChar(170)) | yes |  |
| canonicalUrl | String (VarChar(500)) | yes |  |
| robotsIndex | Boolean | no | default true |
| status | ContentStatus | no | default DRAFT |
| sortOrder | Int | no | default 0 |
| startingPrice | Decimal (Decimal(19, 4)) | yes |  |
| priceCurrency | String (Char(3)) | yes |  |
| publishedAt | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** category → `service_categories`

**Indexes / constraints:** unique(organizationId, slug); index(organizationId, status, sortOrder)

### `service_features` (ServiceFeature)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| serviceId | Int (UnsignedInt) | no |  |
| title | String (VarChar(160)) | no |  |
| description | String (Text) | yes |  |
| icon | String (VarChar(60)) | yes |  |
| sortOrder | Int | no | default 0 |

**Foreign keys:** service → `services`

**Indexes / constraints:** index(serviceId, sortOrder)

### `service_faqs` (ServiceFaq)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| serviceId | Int (UnsignedInt) | no |  |
| question | String (VarChar(300)) | no |  |
| answer | String (Text) | no |  |
| sortOrder | Int | no | default 0 |

**Foreign keys:** service → `services`

**Indexes / constraints:** index(serviceId, sortOrder)

### `pricing_plans` (PricingPlan)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| serviceId | Int (UnsignedInt) | yes |  |
| name | String (VarChar(120)) | no |  |
| slug | String (VarChar(140)) | no |  |
| description | String (Text) | yes |  |
| price | Decimal (Decimal(19, 4)) | no |  |
| currencyCode | String (Char(3)) | no |  |
| billingPeriod | BillingPeriod | no | default MONTHLY |
| isFeatured | Boolean | no | default false |
| isPublished | Boolean | no | default false |
| sortOrder | Int | no | default 0 |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** service → `services`; currency → `currencies`

**Indexes / constraints:** unique(organizationId, slug)

### `pricing_plan_features` (PricingPlanFeature)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| planId | Int (UnsignedInt) | no |  |
| label | String (VarChar(200)) | no |  |
| isIncluded | Boolean | no | default true |
| sortOrder | Int | no | default 0 |

**Foreign keys:** plan → `pricing_plans`

**Indexes / constraints:** index(planId, sortOrder)

## Blog

### `blog_categories` (BlogCategory)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| name | String (VarChar(120)) | no |  |
| slug | String (VarChar(140)) | no |  |
| description | String (Text) | yes |  |

**Indexes / constraints:** unique(organizationId, slug)

### `blog_tags` (BlogTag)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| name | String (VarChar(80)) | no |  |
| slug | String (VarChar(100)) | no |  |

**Indexes / constraints:** unique(organizationId, slug)

### `blog_posts` (BlogPost)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| categoryId | Int (UnsignedInt) | yes |  |
| authorId | Int (UnsignedInt) | yes |  |
| title | String (VarChar(200)) | no |  |
| slug | String (VarChar(191)) | no |  |
| excerpt | String (VarChar(500)) | yes |  |
| content | String (LongText) | no |  |
| coverImageUrl | String (VarChar(500)) | yes |  |
| seoTitle | String (VarChar(70)) | yes |  |
| metaDescription | String (VarChar(170)) | yes |  |
| canonicalUrl | String (VarChar(500)) | yes |  |
| robotsIndex | Boolean | no | default true |
| status | ContentStatus | no | default DRAFT |
| readingMinutes | Int (UnsignedSmallInt) | yes |  |
| publishedAt | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** category → `blog_categories`; author → `users`

**Indexes / constraints:** unique(organizationId, slug); index(organizationId, status, publishedAt)

### `blog_post_tags` (BlogPostTag)

| Column | Type | Null | Key / default |
|---|---|---|---|
| postId | Int (UnsignedInt) | no |  |
| tagId | Int (UnsignedInt) | no |  |

**Foreign keys:** post → `blog_posts`; tag → `blog_tags`

**Indexes / constraints:** id(postId, tagId); index(tagId)

## Portfolio, case studies, testimonials

### `portfolio_items` (PortfolioItem)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| industryId | Int (UnsignedInt) | yes |  |
| serviceId | Int (UnsignedInt) | yes |  |
| title | String (VarChar(200)) | no |  |
| slug | String (VarChar(191)) | no |  |
| clientName | String (VarChar(160)) | yes |  |
| summary | String (VarChar(500)) | yes |  |
| description | String (LongText) | yes |  |
| coverImageUrl | String (VarChar(500)) | yes |  |
| gallery | Json | yes |  |
| projectUrl | String (VarChar(500)) | yes |  |
| isPlaceholder | Boolean | no | default false |
| status | ContentStatus | no | default DRAFT |
| sortOrder | Int | no | default 0 |
| publishedAt | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** industry → `industries`; service → `services`

**Indexes / constraints:** unique(organizationId, slug); index(organizationId, status, sortOrder)

### `case_studies` (CaseStudy)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| industryId | Int (UnsignedInt) | yes |  |
| serviceId | Int (UnsignedInt) | yes |  |
| title | String (VarChar(200)) | no |  |
| slug | String (VarChar(191)) | no |  |
| clientName | String (VarChar(160)) | yes |  |
| summary | String (VarChar(500)) | yes |  |
| challenge | String (LongText) | yes |  |
| solution | String (LongText) | yes |  |
| results | String (LongText) | yes |  |
| metrics | Json | yes |  |
| coverImageUrl | String (VarChar(500)) | yes |  |
| seoTitle | String (VarChar(70)) | yes |  |
| metaDescription | String (VarChar(170)) | yes |  |
| isPlaceholder | Boolean | no | default false |
| isVerified | Boolean | no | default false |
| status | ContentStatus | no | default DRAFT |
| publishedAt | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** industry → `industries`; service → `services`

**Indexes / constraints:** unique(organizationId, slug); index(organizationId, status, publishedAt)

### `testimonials` (Testimonial)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| authorName | String (VarChar(160)) | no |  |
| authorTitle | String (VarChar(160)) | yes |  |
| company | String (VarChar(160)) | yes |  |
| content | String (Text) | no |  |
| rating | Int (UnsignedTinyInt) | yes |  |
| avatarUrl | String (VarChar(500)) | yes |  |
| isVerified | Boolean | no | default false |
| consentObtainedAt | DateTime (DateTime(3)) | yes |  |
| isPlaceholder | Boolean | no | default false |
| status | ContentStatus | no | default DRAFT |
| sortOrder | Int | no | default 0 |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Indexes / constraints:** index(organizationId, status, sortOrder)

## CRM & leads

### `lead_sources` (LeadSource)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| key | String (VarChar(50)) | no |  |
| name | String (VarChar(100)) | no |  |

**Indexes / constraints:** unique(organizationId, key)

### `leads` (Lead)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| sourceId | Int (UnsignedInt) | yes |  |
| fullName | String (VarChar(160)) | no |  |
| email | String (VarChar(191)) | no |  |
| phone | String (VarChar(32)) | yes |  |
| company | String (VarChar(160)) | yes |  |
| website | String (VarChar(255)) | yes |  |
| country | String (VarChar(100)) | yes |  |
| city | String (VarChar(100)) | yes |  |
| serviceInterest | String (VarChar(160)) | yes |  |
| budget | String (VarChar(60)) | yes |  |
| message | String (Text) | yes |  |
| status | LeadStatus | no | default NEW |
| priority | Priority | no | default MEDIUM |
| assignedToId | Int (UnsignedInt) | yes |  |
| convertedClientId | Int (UnsignedInt) | yes |  |
| convertedAt | DateTime (DateTime(3)) | yes |  |
| utmSource | String (VarChar(100)) | yes |  |
| utmMedium | String (VarChar(100)) | yes |  |
| utmCampaign | String (VarChar(100)) | yes |  |
| landingPage | String (VarChar(500)) | yes |  |
| ipAddress | String (VarChar(45)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** source → `lead_sources`; assignedTo → `users`; convertedClient → `clients`

**Indexes / constraints:** index(organizationId, status, createdAt); index(assignedToId, status); index(email)

### `lead_activities` (LeadActivity)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| leadId | Int (UnsignedInt) | no |  |
| type | LeadActivityType | no |  |
| description | String (VarChar(500)) | no |  |
| metadata | Json | yes |  |
| actorId | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** lead → `leads`

**Indexes / constraints:** index(leadId, createdAt)

### `lead_notes` (LeadNote)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| leadId | Int (UnsignedInt) | no |  |
| authorId | Int (UnsignedInt) | no |  |
| content | String (Text) | no |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** lead → `leads`; author → `users`

**Indexes / constraints:** index(leadId, createdAt)

### `contact_submissions` (ContactSubmission)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| leadId | Int (UnsignedInt) | yes |  |
| formKey | String (VarChar(50)) | no |  |
| payload | Json | no |  |
| ipAddress | String (VarChar(45)) | yes |  |
| userAgent | String (VarChar(500)) | yes |  |
| turnstileVerified | Boolean | no | default false |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** lead → `leads`

**Indexes / constraints:** index(organizationId, createdAt)

## Clients

### `clients` (Client)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| companyName | String (VarChar(200)) | no |  |
| legalName | String (VarChar(200)) | yes |  |
| gstin | String (VarChar(15)) | yes |  |
| website | String (VarChar(255)) | yes |  |
| industryId | Int (UnsignedInt) | yes |  |
| email | String (VarChar(191)) | no |  |
| phone | String (VarChar(32)) | yes |  |
| addressLine1 | String (VarChar(255)) | yes |  |
| addressLine2 | String (VarChar(255)) | yes |  |
| city | String (VarChar(100)) | yes |  |
| state | String (VarChar(100)) | yes |  |
| stateCode | String (VarChar(4)) | yes |  |
| countryCode | String (Char(2)) | no | default "IN" |
| postalCode | String (VarChar(16)) | yes |  |
| currencyCode | String (Char(3)) | no | default "INR" |
| accountManagerId | Int (UnsignedInt) | yes |  |
| status | ClientStatus | no | default PROSPECT |
| notes | String (Text) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** industry → `industries`; accountManager → `users`; currency → `currencies`

**Indexes / constraints:** index(organizationId, status, createdAt); index(accountManagerId)

### `client_contacts` (ClientContact)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| clientId | Int (UnsignedInt) | no |  |
| userId | Int (UnsignedInt) | yes |  |
| fullName | String (VarChar(160)) | no |  |
| email | String (VarChar(191)) | no |  |
| phone | String (VarChar(32)) | yes |  |
| designation | String (VarChar(120)) | yes |  |
| isPrimary | Boolean | no | default false |
| canViewBilling | Boolean | no | default true |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** client → `clients`; user → `users`

**Indexes / constraints:** unique(clientId, email); index(userId)

### `client_services` (ClientService)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| clientId | Int (UnsignedInt) | no |  |
| serviceId | Int (UnsignedInt) | no |  |
| pricingPlanId | Int (UnsignedInt) | yes |  |
| status | ClientServiceStatus | no | default PENDING_CONFIRMATION |
| startDate | DateTime (Date) | yes |  |
| endDate | DateTime (Date) | yes |  |
| agreedPrice | Decimal (Decimal(19, 4)) | no |  |
| currencyCode | String (Char(3)) | no |  |
| billingPeriod | BillingPeriod | no | default MONTHLY |
| confirmedAt | DateTime (DateTime(3)) | yes |  |
| confirmedById | Int (UnsignedInt) | yes |  |
| notes | String (Text) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** client → `clients`; service → `services`; pricingPlan → `pricing_plans`; currency → `currencies`

**Indexes / constraints:** index(clientId, status)

## Projects, tasks, reports

### `projects` (Project)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| clientId | Int (UnsignedInt) | no |  |
| clientServiceId | Int (UnsignedInt) | yes |  |
| code | String (VarChar(30)) | no | UNIQUE |
| name | String (VarChar(200)) | no |  |
| description | String (Text) | yes |  |
| status | ProjectStatus | no | default PLANNING |
| priority | Priority | no | default MEDIUM |
| startDate | DateTime (Date) | yes |  |
| dueDate | DateTime (Date) | yes |  |
| completedAt | DateTime (DateTime(3)) | yes |  |
| managerId | Int (UnsignedInt) | yes |  |
| progress | Int (UnsignedTinyInt) | no | default 0 |
| budget | Decimal (Decimal(19, 4)) | yes |  |
| currencyCode | String (Char(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** client → `clients`; clientService → `client_services`; manager → `users`

**Indexes / constraints:** index(organizationId, status, updatedAt); index(clientId, status); index(managerId)

### `project_members` (ProjectMember)

| Column | Type | Null | Key / default |
|---|---|---|---|
| projectId | Int (UnsignedInt) | no |  |
| userId | Int (UnsignedInt) | no |  |
| role | ProjectMemberRole | no | default MEMBER |
| addedAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** project → `projects`; user → `users`

**Indexes / constraints:** id(projectId, userId); index(userId)

### `milestones` (Milestone)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| projectId | Int (UnsignedInt) | no |  |
| title | String (VarChar(200)) | no |  |
| description | String (Text) | yes |  |
| dueDate | DateTime (Date) | yes |  |
| status | MilestoneStatus | no | default PENDING |
| sortOrder | Int | no | default 0 |
| completedAt | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** project → `projects`

**Indexes / constraints:** index(projectId, sortOrder)

### `tasks` (Task)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| projectId | Int (UnsignedInt) | no |  |
| milestoneId | Int (UnsignedInt) | yes |  |
| title | String (VarChar(200)) | no |  |
| description | String (Text) | yes |  |
| status | TaskStatus | no | default TODO |
| priority | Priority | no | default MEDIUM |
| dueDate | DateTime (Date) | yes |  |
| completedAt | DateTime (DateTime(3)) | yes |  |
| isClientVisible | Boolean | no | default true |
| sortOrder | Int | no | default 0 |
| createdById | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** project → `projects`; milestone → `milestones`

**Indexes / constraints:** index(projectId, status, sortOrder); index(milestoneId)

### `task_assignments` (TaskAssignment)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| taskId | Int (UnsignedInt) | no |  |
| userId | Int (UnsignedInt) | no |  |
| assignedById | Int (UnsignedInt) | yes |  |
| assignedAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** task → `tasks`; user → `users`

**Indexes / constraints:** unique(taskId, userId); index(userId)

### `project_comments` (ProjectComment)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| projectId | Int (UnsignedInt) | no |  |
| taskId | Int (UnsignedInt) | yes |  |
| parentId | Int (UnsignedInt) | yes |  |
| authorId | Int (UnsignedInt) | no |  |
| content | String (Text) | no |  |
| isInternal | Boolean | no | default false |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** project → `projects`; task → `tasks`; author → `users`; parent → `project_comments`

**Indexes / constraints:** index(projectId, createdAt); index(taskId)

### `reports` (Report)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| projectId | Int (UnsignedInt) | no |  |
| clientId | Int (UnsignedInt) | no |  |
| type | ReportType | no |  |
| title | String (VarChar(200)) | no |  |
| summary | String (Text) | yes |  |
| periodStart | DateTime (Date) | yes |  |
| periodEnd | DateTime (Date) | yes |  |
| data | Json | yes |  |
| status | PublishState | no | default DRAFT |
| publishedAt | DateTime (DateTime(3)) | yes |  |
| createdById | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** project → `projects`; client → `clients`

**Indexes / constraints:** index(clientId, type, status); index(projectId, createdAt)

### `report_files` (ReportFile)

| Column | Type | Null | Key / default |
|---|---|---|---|
| reportId | Int (UnsignedInt) | no |  |
| fileId | Int (UnsignedInt) | no |  |

**Foreign keys:** report → `reports`; file → `files`

**Indexes / constraints:** id(reportId, fileId)

## Freelancers

### `freelancer_profiles` (FreelancerProfile)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| userId | Int (UnsignedInt) | no | UNIQUE |
| headline | String (VarChar(200)) | yes |  |
| introduction | String (Text) | yes |  |
| country | String (VarChar(100)) | no |  |
| city | String (VarChar(100)) | yes |  |
| experienceYears | Int (UnsignedTinyInt) | no | default 0 |
| availability | Availability | no | default PART_TIME |
| expectedRate | Decimal (Decimal(19, 4)) | yes |  |
| rateUnit | RateUnit | no | default HOURLY |
| currencyCode | String (Char(3)) | no | default "INR" |
| portfolioUrl | String (VarChar(500)) | yes |  |
| resumeFileId | Int (UnsignedInt) | yes |  |
| photoFileId | Int (UnsignedInt) | yes |  |
| approvalStatus | FreelancerApproval | no | default PENDING |
| approvedById | Int (UnsignedInt) | yes |  |
| approvedAt | DateTime (DateTime(3)) | yes |  |
| rejectionReason | String (VarChar(500)) | yes |  |
| payoutDetailsEncrypted | String (Text) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** user → `users`; currency → `currencies`

**Indexes / constraints:** index(approvalStatus, createdAt)

### `skills` (Skill)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| name | String (VarChar(100)) | no | UNIQUE |
| slug | String (VarChar(120)) | no | UNIQUE |

### `freelancer_skills` (FreelancerSkill)

| Column | Type | Null | Key / default |
|---|---|---|---|
| freelancerId | Int (UnsignedInt) | no |  |
| skillId | Int (UnsignedInt) | no |  |
| level | SkillLevel | no | default INTERMEDIATE |

**Foreign keys:** freelancer → `freelancer_profiles`; skill → `skills`

**Indexes / constraints:** id(freelancerId, skillId); index(skillId)

### `freelancer_portfolio_items` (FreelancerPortfolioItem)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| freelancerId | Int (UnsignedInt) | no |  |
| title | String (VarChar(200)) | no |  |
| description | String (Text) | yes |  |
| url | String (VarChar(500)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** freelancer → `freelancer_profiles`

**Indexes / constraints:** index(freelancerId)

### `job_categories` (JobCategory)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| name | String (VarChar(120)) | no |  |
| slug | String (VarChar(140)) | no |  |
| description | String (Text) | yes |  |
| sortOrder | Int | no | default 0 |
| isActive | Boolean | no | default true |

**Indexes / constraints:** unique(organizationId, slug)

## Jobs, applications, assignments, contracts

### `jobs` (Job)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| categoryId | Int (UnsignedInt) | no |  |
| projectId | Int (UnsignedInt) | yes |  |
| title | String (VarChar(200)) | no |  |
| slug | String (VarChar(191)) | no |  |
| description | String (LongText) | no |  |
| requirements | String (Text) | yes |  |
| budgetType | BudgetType | no | default FIXED |
| budgetMin | Decimal (Decimal(19, 4)) | yes |  |
| budgetMax | Decimal (Decimal(19, 4)) | yes |  |
| currencyCode | String (Char(3)) | no | default "INR" |
| experienceLevel | SkillLevel | no | default INTERMEDIATE |
| locationType | String (VarChar(30)) | no | default "REMOTE" |
| status | JobStatus | no | default DRAFT |
| applicationDeadline | DateTime (DateTime(3)) | yes |  |
| maxAssignees | Int (UnsignedSmallInt) | no | default 1 |
| createdById | Int (UnsignedInt) | yes |  |
| publishedAt | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |
| deletedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** category → `job_categories`; project → `projects`; currency → `currencies`

**Indexes / constraints:** unique(organizationId, slug); index(organizationId, status, publishedAt); index(categoryId, status)

### `job_skills` (JobSkill)

| Column | Type | Null | Key / default |
|---|---|---|---|
| jobId | Int (UnsignedInt) | no |  |
| skillId | Int (UnsignedInt) | no |  |

**Foreign keys:** job → `jobs`; skill → `skills`

**Indexes / constraints:** id(jobId, skillId); index(skillId)

### `job_applications` (JobApplication)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| jobId | Int (UnsignedInt) | no |  |
| freelancerId | Int (UnsignedInt) | no |  |
| coverLetter | String (Text) | no |  |
| proposedRate | Decimal (Decimal(19, 4)) | yes |  |
| currencyCode | String (Char(3)) | no |  |
| estimatedDays | Int (UnsignedSmallInt) | yes |  |
| status | ApplicationStatus | no | default SUBMITTED |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** job → `jobs`; freelancer → `freelancer_profiles`

**Indexes / constraints:** unique(jobId, freelancerId); index(freelancerId, createdAt); index(jobId, status)

### `application_status_history` (ApplicationStatusHistory)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| applicationId | Int (UnsignedInt) | no |  |
| fromStatus | ApplicationStatus | yes |  |
| toStatus | ApplicationStatus | no |  |
| note | String (VarChar(500)) | yes |  |
| changedById | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** application → `job_applications`

**Indexes / constraints:** index(applicationId, createdAt)

### `freelancer_assignments` (FreelancerAssignment)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| freelancerId | Int (UnsignedInt) | no |  |
| jobId | Int (UnsignedInt) | yes |  |
| applicationId | Int (UnsignedInt) | yes | UNIQUE |
| projectId | Int (UnsignedInt) | yes |  |
| title | String (VarChar(200)) | no |  |
| description | String (Text) | yes |  |
| agreedAmount | Decimal (Decimal(19, 4)) | no |  |
| currencyCode | String (Char(3)) | no |  |
| dueDate | DateTime (Date) | yes |  |
| status | AssignmentStatus | no | default ASSIGNED |
| assignedById | Int (UnsignedInt) | yes |  |
| startedAt | DateTime (DateTime(3)) | yes |  |
| completedAt | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** freelancer → `freelancer_profiles`; job → `jobs`; application → `job_applications`; project → `projects`; currency → `currencies`

**Indexes / constraints:** index(freelancerId, status); index(projectId)

### `freelancer_contracts` (FreelancerContract)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| assignmentId | Int (UnsignedInt) | no | UNIQUE |
| freelancerId | Int (UnsignedInt) | no |  |
| terms | String (LongText) | no |  |
| amount | Decimal (Decimal(19, 4)) | no |  |
| currencyCode | String (Char(3)) | no |  |
| startDate | DateTime (Date) | yes |  |
| endDate | DateTime (Date) | yes |  |
| status | ContractStatus | no | default DRAFT |
| sentAt | DateTime (DateTime(3)) | yes |  |
| respondedAt | DateTime (DateTime(3)) | yes |  |
| responseIp | String (VarChar(45)) | yes |  |
| createdById | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** assignment → `freelancer_assignments`; freelancer → `freelancer_profiles`

**Indexes / constraints:** index(freelancerId, status)

### `task_submissions` (TaskSubmission)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| assignmentId | Int (UnsignedInt) | no |  |
| taskId | Int (UnsignedInt) | yes |  |
| submittedById | Int (UnsignedInt) | no |  |
| version | Int (UnsignedInt) | no |  |
| notes | String (Text) | yes |  |
| deliverableUrl | String (VarChar(500)) | yes |  |
| status | SubmissionStatus | no | default SUBMITTED |
| reviewedById | Int (UnsignedInt) | yes |  |
| reviewedAt | DateTime (DateTime(3)) | yes |  |
| reviewNote | String (Text) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** assignment → `freelancer_assignments`; task → `tasks`

**Indexes / constraints:** unique(assignmentId, version)

### `task_submission_files` (SubmissionFile)

| Column | Type | Null | Key / default |
|---|---|---|---|
| submissionId | Int (UnsignedInt) | no |  |
| fileId | Int (UnsignedInt) | no |  |

**Foreign keys:** submission → `task_submissions`; file → `files`

**Indexes / constraints:** id(submissionId, fileId)

### `task_revisions` (TaskRevision)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| submissionId | Int (UnsignedInt) | no |  |
| requestedById | Int (UnsignedInt) | no |  |
| reason | String (Text) | no |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| resolvedAt | DateTime (DateTime(3)) | yes |  |

**Foreign keys:** submission → `task_submissions`

**Indexes / constraints:** index(submissionId)

## Finance

### `currencies` (Currency)

| Column | Type | Null | Key / default |
|---|---|---|---|
| code | String (Char(3)) | no | PK |
| name | String (VarChar(60)) | no |  |
| symbol | String (VarChar(8)) | no |  |
| decimals | Int (UnsignedTinyInt) | no | default 2 |
| isActive | Boolean | no | default true |

### `tax_rates` (TaxRate)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| name | String (VarChar(80)) | no |  |
| code | String (VarChar(30)) | no |  |
| rate | Decimal (Decimal(7, 4)) | no |  |
| type | TaxType | no |  |
| isActive | Boolean | no | default true |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Indexes / constraints:** unique(organizationId, code)

### `invoice_sequences` (InvoiceSequence)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | no |  |
| prefix | String (VarChar(20)) | no |  |
| fiscalYear | String (VarChar(9)) | no |  |
| nextNumber | Int (UnsignedInt) | no | default 1 |

**Indexes / constraints:** unique(organizationId, prefix, fiscalYear)

### `invoices` (Invoice)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| clientId | Int (UnsignedInt) | no |  |
| projectId | Int (UnsignedInt) | yes |  |
| invoiceNumber | String (VarChar(40)) | yes | UNIQUE |
| status | InvoiceStatus | no | default DRAFT |
| currencyCode | String (Char(3)) | no |  |
| issueDate | DateTime (Date) | yes |  |
| dueDate | DateTime (Date) | yes |  |
| subtotal | Decimal (Decimal(19, 4)) | no | default 0 |
| discountTotal | Decimal (Decimal(19, 4)) | no | default 0 |
| taxTotal | Decimal (Decimal(19, 4)) | no | default 0 |
| total | Decimal (Decimal(19, 4)) | no | default 0 |
| amountPaid | Decimal (Decimal(19, 4)) | no | default 0 |
| amountRefunded | Decimal (Decimal(19, 4)) | no | default 0 |
| balanceDue | Decimal (Decimal(19, 4)) | no | default 0 |
| placeOfSupply | String (VarChar(100)) | yes |  |
| notes | String (Text) | yes |  |
| terms | String (Text) | yes |  |
| billingSnapshot | Json | yes |  |
| sellerSnapshot | Json | yes |  |
| issuedAt | DateTime (DateTime(3)) | yes |  |
| voidedAt | DateTime (DateTime(3)) | yes |  |
| voidReason | String (VarChar(500)) | yes |  |
| createdById | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** client → `clients`; project → `projects`; currency → `currencies`

**Indexes / constraints:** index(organizationId, status, dueDate); index(clientId, status, createdAt)

### `invoice_items` (InvoiceItem)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| invoiceId | Int (UnsignedInt) | no |  |
| description | String (VarChar(500)) | no |  |
| sacCode | String (VarChar(12)) | yes |  |
| quantity | Decimal (Decimal(12, 3)) | no |  |
| unitPrice | Decimal (Decimal(19, 4)) | no |  |
| discount | Decimal (Decimal(19, 4)) | no | default 0 |
| taxRateId | Int (UnsignedInt) | yes |  |
| taxName | String (VarChar(80)) | yes |  |
| taxType | TaxType | yes |  |
| taxRate | Decimal (Decimal(7, 4)) | no | default 0 |
| taxAmount | Decimal (Decimal(19, 4)) | no | default 0 |
| lineTotal | Decimal (Decimal(19, 4)) | no |  |
| sortOrder | Int | no | default 0 |

**Foreign keys:** invoice → `invoices`; tax → `tax_rates`

**Indexes / constraints:** index(invoiceId, sortOrder)

### `invoice_status_history` (InvoiceStatusHistory)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| invoiceId | Int (UnsignedInt) | no |  |
| fromStatus | InvoiceStatus | yes |  |
| toStatus | InvoiceStatus | no |  |
| note | String (VarChar(500)) | yes |  |
| changedById | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** invoice → `invoices`

**Indexes / constraints:** index(invoiceId, createdAt)

### `payment_orders` (PaymentOrder)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| invoiceId | Int (UnsignedInt) | no |  |
| provider | PaymentProvider | no |  |
| providerOrderId | String (VarChar(191)) | no |  |
| amount | Decimal (Decimal(19, 4)) | no |  |
| currencyCode | String (Char(3)) | no |  |
| status | PaymentOrderStatus | no | default CREATED |
| idempotencyKey | String (VarChar(100)) | no | UNIQUE |
| createdById | Int (UnsignedInt) | yes |  |
| metadata | Json | yes |  |
| expiresAt | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** invoice → `invoices`

**Indexes / constraints:** unique(provider, providerOrderId); index(invoiceId, status)

### `payments` (Payment)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| invoiceId | Int (UnsignedInt) | no |  |
| paymentOrderId | Int (UnsignedInt) | yes |  |
| provider | PaymentProvider | no |  |
| providerPaymentId | String (VarChar(191)) | no |  |
| amount | Decimal (Decimal(19, 4)) | no |  |
| amountRefunded | Decimal (Decimal(19, 4)) | no | default 0 |
| currencyCode | String (Char(3)) | no |  |
| status | PaymentStatus | no |  |
| method | String (VarChar(50)) | yes |  |
| verificationSource | VerificationSource | no |  |
| verifiedAt | DateTime (DateTime(3)) | no |  |
| capturedAt | DateTime (DateTime(3)) | yes |  |
| failureReason | String (VarChar(500)) | yes |  |
| recordedById | Int (UnsignedInt) | yes |  |
| metadata | Json | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** invoice → `invoices`; paymentOrder → `payment_orders`; currency → `currencies`

**Indexes / constraints:** unique(provider, providerPaymentId); index(organizationId, status, capturedAt); index(invoiceId)

### `payment_webhook_events` (PaymentWebhookEvent)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| provider | PaymentProvider | no |  |
| eventId | String (VarChar(191)) | no |  |
| eventType | String (VarChar(100)) | no |  |
| signatureValid | Boolean | no |  |
| payload | Json | no |  |
| status | WebhookStatus | no | default RECEIVED |
| attempts | Int (UnsignedSmallInt) | no | default 0 |
| error | String (Text) | yes |  |
| receivedAt | DateTime (DateTime(3)) | no | default now() |
| processedAt | DateTime (DateTime(3)) | yes |  |

**Indexes / constraints:** unique(provider, eventId); index(status, receivedAt)

### `refunds` (Refund)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| paymentId | Int (UnsignedInt) | no |  |
| provider | PaymentProvider | no |  |
| providerRefundId | String (VarChar(191)) | yes |  |
| amount | Decimal (Decimal(19, 4)) | no |  |
| currencyCode | String (Char(3)) | no |  |
| reason | String (VarChar(500)) | yes |  |
| status | RefundStatus | no | default PENDING |
| requestedById | Int (UnsignedInt) | yes |  |
| processedAt | DateTime (DateTime(3)) | yes |  |
| failureReason | String (VarChar(500)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** payment → `payments`

**Indexes / constraints:** unique(provider, providerRefundId); index(paymentId)

### `financial_transactions` (FinancialTransaction)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| type | TransactionType | no |  |
| direction | TransactionDirection | no |  |
| amount | Decimal (Decimal(19, 4)) | no |  |
| currencyCode | String (Char(3)) | no |  |
| invoiceId | Int (UnsignedInt) | yes |  |
| paymentId | Int (UnsignedInt) | yes |  |
| refundId | Int (UnsignedInt) | yes |  |
| payoutId | Int (UnsignedInt) | yes |  |
| reversesId | Int (UnsignedInt) | yes | UNIQUE |
| description | String (VarChar(500)) | no |  |
| referenceNumber | String (VarChar(191)) | yes |  |
| occurredAt | DateTime (DateTime(3)) | no |  |
| createdById | Int (UnsignedInt) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** currency → `currencies`; invoice → `invoices`; payment → `payments`; refund → `refunds`; payout → `freelancer_payouts`; reverses → `financial_transactions`

**Indexes / constraints:** index(organizationId, occurredAt); index(type, occurredAt)

### `freelancer_payouts` (FreelancerPayout)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| freelancerId | Int (UnsignedInt) | no |  |
| amount | Decimal (Decimal(19, 4)) | no |  |
| currencyCode | String (Char(3)) | no |  |
| status | PayoutStatus | no | default PENDING |
| method | PayoutMethod | no | default BANK_TRANSFER |
| transactionReference | String (VarChar(191)) | yes |  |
| notes | String (Text) | yes |  |
| createdById | Int (UnsignedInt) | yes |  |
| approvedById | Int (UnsignedInt) | yes |  |
| approvedAt | DateTime (DateTime(3)) | yes |  |
| paidAt | DateTime (DateTime(3)) | yes |  |
| verifiedById | Int (UnsignedInt) | yes |  |
| failureReason | String (VarChar(500)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** freelancer → `freelancer_profiles`; currency → `currencies`

**Indexes / constraints:** index(freelancerId, status); index(organizationId, status, createdAt)

### `payout_items` (PayoutItem)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| payoutId | Int (UnsignedInt) | no |  |
| assignmentId | Int (UnsignedInt) | no |  |
| amount | Decimal (Decimal(19, 4)) | no |  |

**Foreign keys:** payout → `freelancer_payouts`; assignment → `freelancer_assignments`

**Indexes / constraints:** index(assignmentId)

## Support, notifications, email, audit

### `support_tickets` (SupportTicket)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| organizationId | Int (UnsignedInt) | no |  |
| ticketNumber | String (VarChar(30)) | no | UNIQUE |
| requesterId | Int (UnsignedInt) | no |  |
| clientId | Int (UnsignedInt) | yes |  |
| projectId | Int (UnsignedInt) | yes |  |
| subject | String (VarChar(200)) | no |  |
| category | TicketCategory | no | default GENERAL |
| priority | Priority | no | default MEDIUM |
| status | TicketStatus | no | default OPEN |
| assignedToId | Int (UnsignedInt) | yes |  |
| closedAt | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| updatedAt | DateTime (DateTime(3)) | no |  |

**Foreign keys:** requester → `users`; assignedTo → `users`; client → `clients`; project → `projects`

**Indexes / constraints:** index(organizationId, status, updatedAt); index(requesterId, status); index(clientId)

### `ticket_messages` (TicketMessage)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| ticketId | Int (UnsignedInt) | no |  |
| authorId | Int (UnsignedInt) | no |  |
| body | String (Text) | no |  |
| isInternal | Boolean | no | default false |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** ticket → `support_tickets`; author → `users`

**Indexes / constraints:** index(ticketId, createdAt)

### `notifications` (Notification)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| publicId | String (Char(36)) | no | UNIQUE, default uuid() |
| userId | Int (UnsignedInt) | no |  |
| type | String (VarChar(60)) | no |  |
| title | String (VarChar(200)) | no |  |
| body | String (VarChar(1000)) | yes |  |
| link | String (VarChar(500)) | yes |  |
| data | Json | yes |  |
| readAt | DateTime (DateTime(3)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Foreign keys:** user → `users`

**Indexes / constraints:** index(userId, readAt, createdAt)

### `notification_preferences` (NotificationPreference)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| userId | Int (UnsignedInt) | no |  |
| channel | NotificationChannel | no |  |
| eventType | String (VarChar(60)) | no |  |
| enabled | Boolean | no | default true |

**Foreign keys:** user → `users`

**Indexes / constraints:** unique(userId, channel, eventType)

### `email_logs` (EmailLog)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| toEmail | String (VarChar(191)) | no |  |
| template | String (VarChar(60)) | no |  |
| subject | String (VarChar(255)) | no |  |
| provider | String (VarChar(30)) | no |  |
| providerMessageId | String (VarChar(191)) | yes |  |
| status | EmailStatus | no | default QUEUED |
| attempts | Int (UnsignedSmallInt) | no | default 0 |
| error | String (Text) | yes |  |
| relatedEntityType | String (VarChar(50)) | yes |  |
| relatedEntityId | String (VarChar(50)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |
| sentAt | DateTime (DateTime(3)) | yes |  |

**Indexes / constraints:** index(toEmail, createdAt); index(status, createdAt)

### `audit_logs` (AuditLog)

| Column | Type | Null | Key / default |
|---|---|---|---|
| id | Int (UnsignedInt) | no | PK, default autoincrement() |
| organizationId | Int (UnsignedInt) | yes |  |
| actorId | Int (UnsignedInt) | yes |  |
| actorType | String (VarChar(20)) | no |  |
| action | String (VarChar(100)) | no |  |
| entityType | String (VarChar(60)) | no |  |
| entityId | String (VarChar(60)) | yes |  |
| changes | Json | yes |  |
| ipAddress | String (VarChar(45)) | yes |  |
| userAgent | String (VarChar(500)) | yes |  |
| correlationId | String (VarChar(64)) | yes |  |
| createdAt | DateTime (DateTime(3)) | no | default now() |

**Indexes / constraints:** index(entityType, entityId); index(actorId, createdAt); index(createdAt)

