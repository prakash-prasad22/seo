-- CreateTable
CREATE TABLE `organizations` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `legalName` VARCHAR(200) NULL,
    `slug` VARCHAR(80) NOT NULL,
    `email` VARCHAR(191) NULL,
    `phone` VARCHAR(32) NULL,
    `website` VARCHAR(255) NULL,
    `addressLine1` VARCHAR(255) NULL,
    `addressLine2` VARCHAR(255) NULL,
    `city` VARCHAR(100) NULL,
    `state` VARCHAR(100) NULL,
    `stateCode` VARCHAR(4) NULL,
    `countryCode` CHAR(2) NULL,
    `postalCode` VARCHAR(16) NULL,
    `gstin` VARCHAR(15) NULL,
    `pan` VARCHAR(10) NULL,
    `defaultCurrency` CHAR(3) NOT NULL DEFAULT 'INR',
    `timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    `logoUrl` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `organizations_publicId_key`(`publicId`),
    UNIQUE INDEX `organizations_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `organization_settings` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `key` VARCHAR(100) NOT NULL,
    `value` JSON NOT NULL,
    `isPublic` BOOLEAN NOT NULL DEFAULT false,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `organization_settings_organizationId_key_key`(`organizationId`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `system_settings` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(100) NOT NULL,
    `value` JSON NOT NULL,
    `description` VARCHAR(255) NULL,
    `updatedById` INTEGER UNSIGNED NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `system_settings_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `api_integration_settings` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `provider` VARCHAR(50) NOT NULL,
    `isEnabled` BOOLEAN NOT NULL DEFAULT false,
    `config` JSON NULL,
    `encryptedSecrets` TEXT NULL,
    `lastStatus` ENUM('HEALTHY', 'DEGRADED', 'DOWN', 'UNCONFIGURED') NOT NULL DEFAULT 'UNCONFIGURED',
    `lastCheckedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `api_integration_settings_organizationId_provider_key`(`organizationId`, `provider`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `integration_health_checks` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `provider` VARCHAR(50) NOT NULL,
    `status` ENUM('HEALTHY', 'DEGRADED', 'DOWN', 'UNCONFIGURED') NOT NULL,
    `latencyMs` INTEGER UNSIGNED NULL,
    `message` VARCHAR(500) NULL,
    `checkedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `integration_health_checks_provider_checkedAt_idx`(`provider`, `checkedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `fullName` VARCHAR(160) NOT NULL,
    `phone` VARCHAR(32) NULL,
    `avatarUrl` VARCHAR(500) NULL,
    `userType` ENUM('STAFF', 'CLIENT', 'FREELANCER') NOT NULL,
    `status` ENUM('PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DISABLED') NOT NULL DEFAULT 'PENDING_VERIFICATION',
    `emailVerifiedAt` DATETIME(3) NULL,
    `lastLoginAt` DATETIME(3) NULL,
    `failedLoginCount` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `lockedUntil` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `users_publicId_key`(`publicId`),
    UNIQUE INDEX `users_email_key`(`email`),
    INDEX `users_organizationId_userType_status_idx`(`organizationId`, `userType`, `status`),
    INDEX `users_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_profiles` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `userId` INTEGER UNSIGNED NOT NULL,
    `jobTitle` VARCHAR(120) NULL,
    `bio` TEXT NULL,
    `country` VARCHAR(100) NULL,
    `city` VARCHAR(100) NULL,
    `timezone` VARCHAR(64) NULL,
    `locale` VARCHAR(10) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_profiles_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` VARCHAR(255) NULL,
    `isSystem` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `roles_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `permissions` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(100) NOT NULL,
    `module` VARCHAR(50) NOT NULL,
    `description` VARCHAR(255) NULL,

    UNIQUE INDEX `permissions_key_key`(`key`),
    INDEX `permissions_module_idx`(`module`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_permissions` (
    `roleId` INTEGER UNSIGNED NOT NULL,
    `permissionId` INTEGER UNSIGNED NOT NULL,

    PRIMARY KEY (`roleId`, `permissionId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_roles` (
    `userId` INTEGER UNSIGNED NOT NULL,
    `roleId` INTEGER UNSIGNED NOT NULL,
    `assignedById` INTEGER UNSIGNED NULL,
    `assignedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `user_roles_roleId_idx`(`roleId`),
    PRIMARY KEY (`userId`, `roleId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sessions` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `userId` INTEGER UNSIGNED NOT NULL,
    `ipAddress` VARCHAR(45) NULL,
    `userAgent` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastSeenAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expiresAt` DATETIME(3) NOT NULL,
    `revokedAt` DATETIME(3) NULL,
    `revokedReason` VARCHAR(100) NULL,

    UNIQUE INDEX `sessions_publicId_key`(`publicId`),
    UNIQUE INDEX `sessions_tokenHash_key`(`tokenHash`),
    INDEX `sessions_userId_revokedAt_idx`(`userId`, `revokedAt`),
    INDEX `sessions_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `email_verification_tokens` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `userId` INTEGER UNSIGNED NOT NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `email_verification_tokens_tokenHash_key`(`tokenHash`),
    INDEX `email_verification_tokens_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `password_reset_tokens` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `userId` INTEGER UNSIGNED NOT NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usedAt` DATETIME(3) NULL,
    `ipAddress` VARCHAR(45) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `password_reset_tokens_tokenHash_key`(`tokenHash`),
    INDEX `password_reset_tokens_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `login_attempts` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(191) NOT NULL,
    `ipAddress` VARCHAR(45) NULL,
    `success` BOOLEAN NOT NULL,
    `reason` VARCHAR(60) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `login_attempts_email_createdAt_idx`(`email`, `createdAt`),
    INDEX `login_attempts_ipAddress_createdAt_idx`(`ipAddress`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `files` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `bucket` VARCHAR(100) NOT NULL,
    `storageKey` VARCHAR(500) NOT NULL,
    `originalName` VARCHAR(255) NOT NULL,
    `mimeType` VARCHAR(120) NOT NULL,
    `sizeBytes` INTEGER UNSIGNED NOT NULL,
    `checksumSha256` CHAR(64) NOT NULL,
    `visibility` ENUM('PUBLIC', 'PRIVATE') NOT NULL,
    `category` ENUM('PROJECT_FILE', 'REPORT', 'SUBMISSION', 'AVATAR', 'RESUME', 'PORTFOLIO', 'MEDIA', 'INVOICE', 'TICKET_ATTACHMENT', 'OTHER') NOT NULL,
    `status` ENUM('AVAILABLE', 'DELETED') NOT NULL DEFAULT 'AVAILABLE',
    `uploadedById` INTEGER UNSIGNED NULL,
    `projectId` INTEGER UNSIGNED NULL,
    `clientId` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `files_publicId_key`(`publicId`),
    UNIQUE INDEX `files_storageKey_key`(`storageKey`),
    INDEX `files_projectId_createdAt_idx`(`projectId`, `createdAt`),
    INDEX `files_clientId_idx`(`clientId`),
    INDEX `files_uploadedById_idx`(`uploadedById`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pages` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `pageType` VARCHAR(30) NOT NULL DEFAULT 'STANDARD',
    `status` ENUM('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `excerpt` VARCHAR(500) NULL,
    `content` LONGTEXT NULL,
    `seoTitle` VARCHAR(70) NULL,
    `metaDescription` VARCHAR(170) NULL,
    `canonicalUrl` VARCHAR(500) NULL,
    `robotsIndex` BOOLEAN NOT NULL DEFAULT true,
    `robotsFollow` BOOLEAN NOT NULL DEFAULT true,
    `ogImageUrl` VARCHAR(500) NULL,
    `isPlaceholder` BOOLEAN NOT NULL DEFAULT false,
    `publishedAt` DATETIME(3) NULL,
    `createdById` INTEGER UNSIGNED NULL,
    `updatedById` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    INDEX `pages_organizationId_status_idx`(`organizationId`, `status`),
    UNIQUE INDEX `pages_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_sections` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `pageId` INTEGER UNSIGNED NOT NULL,
    `sectionKey` VARCHAR(60) NOT NULL,
    `type` VARCHAR(40) NOT NULL,
    `title` VARCHAR(200) NULL,
    `content` JSON NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isVisible` BOOLEAN NOT NULL DEFAULT true,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `page_sections_pageId_sectionKey_key`(`pageId`, `sectionKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `content_revisions` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `entityType` VARCHAR(50) NOT NULL,
    `entityId` INTEGER UNSIGNED NOT NULL,
    `version` INTEGER UNSIGNED NOT NULL,
    `snapshot` JSON NOT NULL,
    `changeSummary` VARCHAR(255) NULL,
    `createdById` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `content_revisions_entityType_entityId_version_key`(`entityType`, `entityId`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menus` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `key` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,

    UNIQUE INDEX `menus_organizationId_key_key`(`organizationId`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_items` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `menuId` INTEGER UNSIGNED NOT NULL,
    `parentId` INTEGER UNSIGNED NULL,
    `label` VARCHAR(100) NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `isExternal` BOOLEAN NOT NULL DEFAULT false,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `menu_items_menuId_sortOrder_idx`(`menuId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `faqs` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `question` VARCHAR(300) NOT NULL,
    `answer` TEXT NOT NULL,
    `category` VARCHAR(50) NOT NULL DEFAULT 'general',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isPublished` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `faqs_organizationId_category_sortOrder_idx`(`organizationId`, `category`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `media_folders` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `parentId` INTEGER UNSIGNED NULL,
    `name` VARCHAR(120) NOT NULL,

    UNIQUE INDEX `media_folders_organizationId_parentId_name_key`(`organizationId`, `parentId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `media_assets` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `fileId` INTEGER UNSIGNED NOT NULL,
    `folderId` INTEGER UNSIGNED NULL,
    `url` VARCHAR(500) NOT NULL,
    `altText` VARCHAR(255) NULL,
    `title` VARCHAR(200) NULL,
    `width` INTEGER UNSIGNED NULL,
    `height` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `media_assets_fileId_key`(`fileId`),
    INDEX `media_assets_organizationId_createdAt_idx`(`organizationId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `url_redirects` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `sourcePath` VARCHAR(500) NOT NULL,
    `targetUrl` VARCHAR(500) NOT NULL,
    `statusCode` SMALLINT UNSIGNED NOT NULL DEFAULT 301,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `hitCount` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `lastHitAt` DATETIME(3) NULL,
    `note` VARCHAR(255) NULL,
    `createdById` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `url_redirects_organizationId_sourcePath_key`(`organizationId`, `sourcePath`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `industries` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `slug` VARCHAR(140) NOT NULL,
    `description` TEXT NULL,
    `icon` VARCHAR(60) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isPublished` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `industries_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `countries` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `code` CHAR(2) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `currencyCode` CHAR(3) NULL,

    UNIQUE INDEX `countries_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `states` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `countryId` INTEGER UNSIGNED NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `code` VARCHAR(10) NULL,

    UNIQUE INDEX `states_countryId_name_key`(`countryId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cities` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `countryId` INTEGER UNSIGNED NOT NULL,
    `stateId` INTEGER UNSIGNED NULL,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,

    UNIQUE INDEX `cities_countryId_slug_key`(`countryId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `location_pages` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `countryId` INTEGER UNSIGNED NOT NULL,
    `stateId` INTEGER UNSIGNED NULL,
    `cityId` INTEGER UNSIGNED NULL,
    `slug` VARCHAR(191) NOT NULL,
    `primaryKeyword` VARCHAR(160) NOT NULL,
    `secondaryKeywords` JSON NULL,
    `seoTitle` VARCHAR(70) NOT NULL,
    `metaDescription` VARCHAR(170) NOT NULL,
    `h1` VARCHAR(200) NOT NULL,
    `heroDescription` TEXT NULL,
    `introduction` LONGTEXT NULL,
    `localChallenges` LONGTEXT NULL,
    `industryInfo` LONGTEXT NULL,
    `ctaTitle` VARCHAR(200) NULL,
    `ctaText` TEXT NULL,
    `ctaButtonLabel` VARCHAR(60) NULL,
    `ctaButtonUrl` VARCHAR(500) NULL,
    `heroImageUrl` VARCHAR(500) NULL,
    `galleryImages` JSON NULL,
    `canonicalUrl` VARCHAR(500) NULL,
    `robotsIndex` BOOLEAN NOT NULL DEFAULT false,
    `robotsFollow` BOOLEAN NOT NULL DEFAULT true,
    `schemaSettings` JSON NULL,
    `status` ENUM('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `qualityScore` TINYINT UNSIGNED NULL,
    `qualityReport` JSON NULL,
    `version` INTEGER UNSIGNED NOT NULL DEFAULT 1,
    `publishedAt` DATETIME(3) NULL,
    `reviewedById` INTEGER UNSIGNED NULL,
    `reviewedAt` DATETIME(3) NULL,
    `createdById` INTEGER UNSIGNED NULL,
    `updatedById` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `location_pages_publicId_key`(`publicId`),
    INDEX `location_pages_organizationId_status_updatedAt_idx`(`organizationId`, `status`, `updatedAt`),
    INDEX `location_pages_countryId_cityId_idx`(`countryId`, `cityId`),
    UNIQUE INDEX `location_pages_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `location_page_services` (
    `locationPageId` INTEGER UNSIGNED NOT NULL,
    `serviceId` INTEGER UNSIGNED NOT NULL,
    `customDescription` TEXT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`locationPageId`, `serviceId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `location_page_faqs` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `locationPageId` INTEGER UNSIGNED NOT NULL,
    `question` VARCHAR(300) NOT NULL,
    `answer` TEXT NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `location_page_faqs_locationPageId_sortOrder_idx`(`locationPageId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `location_page_case_studies` (
    `locationPageId` INTEGER UNSIGNED NOT NULL,
    `caseStudyId` INTEGER UNSIGNED NOT NULL,

    PRIMARY KEY (`locationPageId`, `caseStudyId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `location_page_testimonials` (
    `locationPageId` INTEGER UNSIGNED NOT NULL,
    `testimonialId` INTEGER UNSIGNED NOT NULL,

    PRIMARY KEY (`locationPageId`, `testimonialId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `location_page_links` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `locationPageId` INTEGER UNSIGNED NOT NULL,
    `label` VARCHAR(160) NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `location_page_links_locationPageId_idx`(`locationPageId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `service_categories` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `slug` VARCHAR(140) NOT NULL,
    `description` TEXT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `service_categories_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `services` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `categoryId` INTEGER UNSIGNED NULL,
    `name` VARCHAR(120) NOT NULL,
    `slug` VARCHAR(140) NOT NULL,
    `shortDescription` VARCHAR(500) NULL,
    `description` LONGTEXT NULL,
    `icon` VARCHAR(60) NULL,
    `heroImageUrl` VARCHAR(500) NULL,
    `seoTitle` VARCHAR(70) NULL,
    `metaDescription` VARCHAR(170) NULL,
    `canonicalUrl` VARCHAR(500) NULL,
    `robotsIndex` BOOLEAN NOT NULL DEFAULT true,
    `status` ENUM('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `startingPrice` DECIMAL(19, 4) NULL,
    `priceCurrency` CHAR(3) NULL,
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `services_publicId_key`(`publicId`),
    INDEX `services_organizationId_status_sortOrder_idx`(`organizationId`, `status`, `sortOrder`),
    UNIQUE INDEX `services_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `service_features` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `serviceId` INTEGER UNSIGNED NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `description` TEXT NULL,
    `icon` VARCHAR(60) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `service_features_serviceId_sortOrder_idx`(`serviceId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `service_faqs` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `serviceId` INTEGER UNSIGNED NOT NULL,
    `question` VARCHAR(300) NOT NULL,
    `answer` TEXT NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `service_faqs_serviceId_sortOrder_idx`(`serviceId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pricing_plans` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `serviceId` INTEGER UNSIGNED NULL,
    `name` VARCHAR(120) NOT NULL,
    `slug` VARCHAR(140) NOT NULL,
    `description` TEXT NULL,
    `price` DECIMAL(19, 4) NOT NULL,
    `currencyCode` CHAR(3) NOT NULL,
    `billingPeriod` ENUM('ONE_TIME', 'MONTHLY', 'QUARTERLY', 'YEARLY', 'CUSTOM') NOT NULL DEFAULT 'MONTHLY',
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `isPublished` BOOLEAN NOT NULL DEFAULT false,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `pricing_plans_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pricing_plan_features` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `planId` INTEGER UNSIGNED NOT NULL,
    `label` VARCHAR(200) NOT NULL,
    `isIncluded` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `pricing_plan_features_planId_sortOrder_idx`(`planId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_categories` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `slug` VARCHAR(140) NOT NULL,
    `description` TEXT NULL,

    UNIQUE INDEX `blog_categories_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_tags` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `slug` VARCHAR(100) NOT NULL,

    UNIQUE INDEX `blog_tags_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_posts` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `categoryId` INTEGER UNSIGNED NULL,
    `authorId` INTEGER UNSIGNED NULL,
    `title` VARCHAR(200) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `excerpt` VARCHAR(500) NULL,
    `content` LONGTEXT NOT NULL,
    `coverImageUrl` VARCHAR(500) NULL,
    `seoTitle` VARCHAR(70) NULL,
    `metaDescription` VARCHAR(170) NULL,
    `canonicalUrl` VARCHAR(500) NULL,
    `robotsIndex` BOOLEAN NOT NULL DEFAULT true,
    `status` ENUM('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `readingMinutes` SMALLINT UNSIGNED NULL,
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `blog_posts_publicId_key`(`publicId`),
    INDEX `blog_posts_organizationId_status_publishedAt_idx`(`organizationId`, `status`, `publishedAt`),
    UNIQUE INDEX `blog_posts_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blog_post_tags` (
    `postId` INTEGER UNSIGNED NOT NULL,
    `tagId` INTEGER UNSIGNED NOT NULL,

    INDEX `blog_post_tags_tagId_idx`(`tagId`),
    PRIMARY KEY (`postId`, `tagId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `portfolio_items` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `industryId` INTEGER UNSIGNED NULL,
    `serviceId` INTEGER UNSIGNED NULL,
    `title` VARCHAR(200) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `clientName` VARCHAR(160) NULL,
    `summary` VARCHAR(500) NULL,
    `description` LONGTEXT NULL,
    `coverImageUrl` VARCHAR(500) NULL,
    `gallery` JSON NULL,
    `projectUrl` VARCHAR(500) NULL,
    `isPlaceholder` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `portfolio_items_publicId_key`(`publicId`),
    INDEX `portfolio_items_organizationId_status_sortOrder_idx`(`organizationId`, `status`, `sortOrder`),
    UNIQUE INDEX `portfolio_items_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `case_studies` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `industryId` INTEGER UNSIGNED NULL,
    `serviceId` INTEGER UNSIGNED NULL,
    `title` VARCHAR(200) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `clientName` VARCHAR(160) NULL,
    `summary` VARCHAR(500) NULL,
    `challenge` LONGTEXT NULL,
    `solution` LONGTEXT NULL,
    `results` LONGTEXT NULL,
    `metrics` JSON NULL,
    `coverImageUrl` VARCHAR(500) NULL,
    `seoTitle` VARCHAR(70) NULL,
    `metaDescription` VARCHAR(170) NULL,
    `isPlaceholder` BOOLEAN NOT NULL DEFAULT false,
    `isVerified` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `case_studies_publicId_key`(`publicId`),
    INDEX `case_studies_organizationId_status_publishedAt_idx`(`organizationId`, `status`, `publishedAt`),
    UNIQUE INDEX `case_studies_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `testimonials` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `authorName` VARCHAR(160) NOT NULL,
    `authorTitle` VARCHAR(160) NULL,
    `company` VARCHAR(160) NULL,
    `content` TEXT NOT NULL,
    `rating` TINYINT UNSIGNED NULL,
    `avatarUrl` VARCHAR(500) NULL,
    `isVerified` BOOLEAN NOT NULL DEFAULT false,
    `consentObtainedAt` DATETIME(3) NULL,
    `isPlaceholder` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `testimonials_organizationId_status_sortOrder_idx`(`organizationId`, `status`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lead_sources` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `key` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,

    UNIQUE INDEX `lead_sources_organizationId_key_key`(`organizationId`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `leads` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `sourceId` INTEGER UNSIGNED NULL,
    `fullName` VARCHAR(160) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(32) NULL,
    `company` VARCHAR(160) NULL,
    `website` VARCHAR(255) NULL,
    `country` VARCHAR(100) NULL,
    `city` VARCHAR(100) NULL,
    `serviceInterest` VARCHAR(160) NULL,
    `budget` VARCHAR(60) NULL,
    `message` TEXT NULL,
    `status` ENUM('NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL_SENT', 'NEGOTIATION', 'WON', 'LOST', 'SPAM') NOT NULL DEFAULT 'NEW',
    `priority` ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT') NOT NULL DEFAULT 'MEDIUM',
    `assignedToId` INTEGER UNSIGNED NULL,
    `convertedClientId` INTEGER UNSIGNED NULL,
    `convertedAt` DATETIME(3) NULL,
    `utmSource` VARCHAR(100) NULL,
    `utmMedium` VARCHAR(100) NULL,
    `utmCampaign` VARCHAR(100) NULL,
    `landingPage` VARCHAR(500) NULL,
    `ipAddress` VARCHAR(45) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `leads_publicId_key`(`publicId`),
    INDEX `leads_organizationId_status_createdAt_idx`(`organizationId`, `status`, `createdAt`),
    INDEX `leads_assignedToId_status_idx`(`assignedToId`, `status`),
    INDEX `leads_email_idx`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lead_activities` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `leadId` INTEGER UNSIGNED NOT NULL,
    `type` ENUM('CREATED', 'STATUS_CHANGED', 'NOTE', 'CALL', 'EMAIL', 'MEETING', 'ASSIGNED', 'CONVERTED') NOT NULL,
    `description` VARCHAR(500) NOT NULL,
    `metadata` JSON NULL,
    `actorId` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `lead_activities_leadId_createdAt_idx`(`leadId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lead_notes` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `leadId` INTEGER UNSIGNED NOT NULL,
    `authorId` INTEGER UNSIGNED NOT NULL,
    `content` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `lead_notes_leadId_createdAt_idx`(`leadId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `contact_submissions` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `leadId` INTEGER UNSIGNED NULL,
    `formKey` VARCHAR(50) NOT NULL,
    `payload` JSON NOT NULL,
    `ipAddress` VARCHAR(45) NULL,
    `userAgent` VARCHAR(500) NULL,
    `turnstileVerified` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `contact_submissions_organizationId_createdAt_idx`(`organizationId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `clients` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `companyName` VARCHAR(200) NOT NULL,
    `legalName` VARCHAR(200) NULL,
    `gstin` VARCHAR(15) NULL,
    `website` VARCHAR(255) NULL,
    `industryId` INTEGER UNSIGNED NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(32) NULL,
    `addressLine1` VARCHAR(255) NULL,
    `addressLine2` VARCHAR(255) NULL,
    `city` VARCHAR(100) NULL,
    `state` VARCHAR(100) NULL,
    `stateCode` VARCHAR(4) NULL,
    `countryCode` CHAR(2) NOT NULL DEFAULT 'IN',
    `postalCode` VARCHAR(16) NULL,
    `currencyCode` CHAR(3) NOT NULL DEFAULT 'INR',
    `accountManagerId` INTEGER UNSIGNED NULL,
    `status` ENUM('PROSPECT', 'ACTIVE', 'ON_HOLD', 'INACTIVE', 'CHURNED') NOT NULL DEFAULT 'PROSPECT',
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `clients_publicId_key`(`publicId`),
    INDEX `clients_organizationId_status_createdAt_idx`(`organizationId`, `status`, `createdAt`),
    INDEX `clients_accountManagerId_idx`(`accountManagerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `client_contacts` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `clientId` INTEGER UNSIGNED NOT NULL,
    `userId` INTEGER UNSIGNED NULL,
    `fullName` VARCHAR(160) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(32) NULL,
    `designation` VARCHAR(120) NULL,
    `isPrimary` BOOLEAN NOT NULL DEFAULT false,
    `canViewBilling` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `client_contacts_userId_idx`(`userId`),
    UNIQUE INDEX `client_contacts_clientId_email_key`(`clientId`, `email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `client_services` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `clientId` INTEGER UNSIGNED NOT NULL,
    `serviceId` INTEGER UNSIGNED NOT NULL,
    `pricingPlanId` INTEGER UNSIGNED NULL,
    `status` ENUM('PENDING_CONFIRMATION', 'ACTIVE', 'PAUSED', 'CANCELLED', 'COMPLETED') NOT NULL DEFAULT 'PENDING_CONFIRMATION',
    `startDate` DATE NULL,
    `endDate` DATE NULL,
    `agreedPrice` DECIMAL(19, 4) NOT NULL,
    `currencyCode` CHAR(3) NOT NULL,
    `billingPeriod` ENUM('ONE_TIME', 'MONTHLY', 'QUARTERLY', 'YEARLY', 'CUSTOM') NOT NULL DEFAULT 'MONTHLY',
    `confirmedAt` DATETIME(3) NULL,
    `confirmedById` INTEGER UNSIGNED NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `client_services_publicId_key`(`publicId`),
    INDEX `client_services_clientId_status_idx`(`clientId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `projects` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `clientId` INTEGER UNSIGNED NOT NULL,
    `clientServiceId` INTEGER UNSIGNED NULL,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `status` ENUM('PLANNING', 'IN_PROGRESS', 'CLIENT_REVIEW', 'ON_HOLD', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PLANNING',
    `priority` ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT') NOT NULL DEFAULT 'MEDIUM',
    `startDate` DATE NULL,
    `dueDate` DATE NULL,
    `completedAt` DATETIME(3) NULL,
    `managerId` INTEGER UNSIGNED NULL,
    `progress` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `budget` DECIMAL(19, 4) NULL,
    `currencyCode` CHAR(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `projects_publicId_key`(`publicId`),
    UNIQUE INDEX `projects_code_key`(`code`),
    INDEX `projects_organizationId_status_updatedAt_idx`(`organizationId`, `status`, `updatedAt`),
    INDEX `projects_clientId_status_idx`(`clientId`, `status`),
    INDEX `projects_managerId_idx`(`managerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `project_members` (
    `projectId` INTEGER UNSIGNED NOT NULL,
    `userId` INTEGER UNSIGNED NOT NULL,
    `role` ENUM('MANAGER', 'MEMBER', 'FREELANCER', 'VIEWER') NOT NULL DEFAULT 'MEMBER',
    `addedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `project_members_userId_idx`(`userId`),
    PRIMARY KEY (`projectId`, `userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `milestones` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `projectId` INTEGER UNSIGNED NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `dueDate` DATE NULL,
    `status` ENUM('PENDING', 'IN_PROGRESS', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `milestones_publicId_key`(`publicId`),
    INDEX `milestones_projectId_sortOrder_idx`(`projectId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tasks` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `projectId` INTEGER UNSIGNED NOT NULL,
    `milestoneId` INTEGER UNSIGNED NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `status` ENUM('TODO', 'IN_PROGRESS', 'IN_REVIEW', 'REVISION_REQUESTED', 'DONE', 'CANCELLED') NOT NULL DEFAULT 'TODO',
    `priority` ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT') NOT NULL DEFAULT 'MEDIUM',
    `dueDate` DATE NULL,
    `completedAt` DATETIME(3) NULL,
    `isClientVisible` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdById` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `tasks_publicId_key`(`publicId`),
    INDEX `tasks_projectId_status_sortOrder_idx`(`projectId`, `status`, `sortOrder`),
    INDEX `tasks_milestoneId_idx`(`milestoneId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `task_assignments` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `taskId` INTEGER UNSIGNED NOT NULL,
    `userId` INTEGER UNSIGNED NOT NULL,
    `assignedById` INTEGER UNSIGNED NULL,
    `assignedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `task_assignments_userId_idx`(`userId`),
    UNIQUE INDEX `task_assignments_taskId_userId_key`(`taskId`, `userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `project_comments` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `projectId` INTEGER UNSIGNED NOT NULL,
    `taskId` INTEGER UNSIGNED NULL,
    `parentId` INTEGER UNSIGNED NULL,
    `authorId` INTEGER UNSIGNED NOT NULL,
    `content` TEXT NOT NULL,
    `isInternal` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `project_comments_publicId_key`(`publicId`),
    INDEX `project_comments_projectId_createdAt_idx`(`projectId`, `createdAt`),
    INDEX `project_comments_taskId_idx`(`taskId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reports` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `projectId` INTEGER UNSIGNED NOT NULL,
    `clientId` INTEGER UNSIGNED NOT NULL,
    `type` ENUM('SEO', 'KEYWORD', 'WEBSITE_AUDIT', 'ADS', 'SOCIAL_MEDIA', 'ANALYTICS', 'OTHER') NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `summary` TEXT NULL,
    `periodStart` DATE NULL,
    `periodEnd` DATE NULL,
    `data` JSON NULL,
    `status` ENUM('DRAFT', 'PUBLISHED') NOT NULL DEFAULT 'DRAFT',
    `publishedAt` DATETIME(3) NULL,
    `createdById` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `reports_publicId_key`(`publicId`),
    INDEX `reports_clientId_type_status_idx`(`clientId`, `type`, `status`),
    INDEX `reports_projectId_createdAt_idx`(`projectId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `report_files` (
    `reportId` INTEGER UNSIGNED NOT NULL,
    `fileId` INTEGER UNSIGNED NOT NULL,

    PRIMARY KEY (`reportId`, `fileId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `freelancer_profiles` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `userId` INTEGER UNSIGNED NOT NULL,
    `headline` VARCHAR(200) NULL,
    `introduction` TEXT NULL,
    `country` VARCHAR(100) NOT NULL,
    `city` VARCHAR(100) NULL,
    `experienceYears` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `availability` ENUM('FULL_TIME', 'PART_TIME', 'HOURLY', 'NOT_AVAILABLE') NOT NULL DEFAULT 'PART_TIME',
    `expectedRate` DECIMAL(19, 4) NULL,
    `rateUnit` ENUM('HOURLY', 'DAILY', 'PROJECT', 'MONTHLY') NOT NULL DEFAULT 'HOURLY',
    `currencyCode` CHAR(3) NOT NULL DEFAULT 'INR',
    `portfolioUrl` VARCHAR(500) NULL,
    `resumeFileId` INTEGER UNSIGNED NULL,
    `photoFileId` INTEGER UNSIGNED NULL,
    `approvalStatus` ENUM('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED') NOT NULL DEFAULT 'PENDING',
    `approvedById` INTEGER UNSIGNED NULL,
    `approvedAt` DATETIME(3) NULL,
    `rejectionReason` VARCHAR(500) NULL,
    `payoutDetailsEncrypted` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `freelancer_profiles_publicId_key`(`publicId`),
    UNIQUE INDEX `freelancer_profiles_userId_key`(`userId`),
    INDEX `freelancer_profiles_approvalStatus_createdAt_idx`(`approvalStatus`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `skills` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,

    UNIQUE INDEX `skills_name_key`(`name`),
    UNIQUE INDEX `skills_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `freelancer_skills` (
    `freelancerId` INTEGER UNSIGNED NOT NULL,
    `skillId` INTEGER UNSIGNED NOT NULL,
    `level` ENUM('BEGINNER', 'INTERMEDIATE', 'EXPERT') NOT NULL DEFAULT 'INTERMEDIATE',

    INDEX `freelancer_skills_skillId_idx`(`skillId`),
    PRIMARY KEY (`freelancerId`, `skillId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `freelancer_portfolio_items` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `freelancerId` INTEGER UNSIGNED NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `url` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `freelancer_portfolio_items_freelancerId_idx`(`freelancerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `job_categories` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `slug` VARCHAR(140) NOT NULL,
    `description` TEXT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `job_categories_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `jobs` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `categoryId` INTEGER UNSIGNED NOT NULL,
    `projectId` INTEGER UNSIGNED NULL,
    `title` VARCHAR(200) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `description` LONGTEXT NOT NULL,
    `requirements` TEXT NULL,
    `budgetType` ENUM('FIXED', 'HOURLY') NOT NULL DEFAULT 'FIXED',
    `budgetMin` DECIMAL(19, 4) NULL,
    `budgetMax` DECIMAL(19, 4) NULL,
    `currencyCode` CHAR(3) NOT NULL DEFAULT 'INR',
    `experienceLevel` ENUM('BEGINNER', 'INTERMEDIATE', 'EXPERT') NOT NULL DEFAULT 'INTERMEDIATE',
    `locationType` VARCHAR(30) NOT NULL DEFAULT 'REMOTE',
    `status` ENUM('DRAFT', 'OPEN', 'CLOSED', 'FILLED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `applicationDeadline` DATETIME(3) NULL,
    `maxAssignees` SMALLINT UNSIGNED NOT NULL DEFAULT 1,
    `createdById` INTEGER UNSIGNED NULL,
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `jobs_publicId_key`(`publicId`),
    INDEX `jobs_organizationId_status_publishedAt_idx`(`organizationId`, `status`, `publishedAt`),
    INDEX `jobs_categoryId_status_idx`(`categoryId`, `status`),
    UNIQUE INDEX `jobs_organizationId_slug_key`(`organizationId`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `job_skills` (
    `jobId` INTEGER UNSIGNED NOT NULL,
    `skillId` INTEGER UNSIGNED NOT NULL,

    INDEX `job_skills_skillId_idx`(`skillId`),
    PRIMARY KEY (`jobId`, `skillId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `job_applications` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `jobId` INTEGER UNSIGNED NOT NULL,
    `freelancerId` INTEGER UNSIGNED NOT NULL,
    `coverLetter` TEXT NOT NULL,
    `proposedRate` DECIMAL(19, 4) NULL,
    `currencyCode` CHAR(3) NOT NULL,
    `estimatedDays` SMALLINT UNSIGNED NULL,
    `status` ENUM('SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'SELECTED', 'WITHDRAWN') NOT NULL DEFAULT 'SUBMITTED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `job_applications_publicId_key`(`publicId`),
    INDEX `job_applications_freelancerId_createdAt_idx`(`freelancerId`, `createdAt`),
    INDEX `job_applications_jobId_status_idx`(`jobId`, `status`),
    UNIQUE INDEX `job_applications_jobId_freelancerId_key`(`jobId`, `freelancerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_status_history` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `applicationId` INTEGER UNSIGNED NOT NULL,
    `fromStatus` ENUM('SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'SELECTED', 'WITHDRAWN') NULL,
    `toStatus` ENUM('SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'SELECTED', 'WITHDRAWN') NOT NULL,
    `note` VARCHAR(500) NULL,
    `changedById` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `application_status_history_applicationId_createdAt_idx`(`applicationId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `freelancer_assignments` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `freelancerId` INTEGER UNSIGNED NOT NULL,
    `jobId` INTEGER UNSIGNED NULL,
    `applicationId` INTEGER UNSIGNED NULL,
    `projectId` INTEGER UNSIGNED NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `agreedAmount` DECIMAL(19, 4) NOT NULL,
    `currencyCode` CHAR(3) NOT NULL,
    `dueDate` DATE NULL,
    `status` ENUM('ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'REVISION_REQUESTED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'ASSIGNED',
    `assignedById` INTEGER UNSIGNED NULL,
    `startedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `freelancer_assignments_publicId_key`(`publicId`),
    UNIQUE INDEX `freelancer_assignments_applicationId_key`(`applicationId`),
    INDEX `freelancer_assignments_freelancerId_status_idx`(`freelancerId`, `status`),
    INDEX `freelancer_assignments_projectId_idx`(`projectId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `freelancer_contracts` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `assignmentId` INTEGER UNSIGNED NOT NULL,
    `freelancerId` INTEGER UNSIGNED NOT NULL,
    `terms` LONGTEXT NOT NULL,
    `amount` DECIMAL(19, 4) NOT NULL,
    `currencyCode` CHAR(3) NOT NULL,
    `startDate` DATE NULL,
    `endDate` DATE NULL,
    `status` ENUM('DRAFT', 'SENT', 'ACCEPTED', 'DECLINED', 'TERMINATED', 'COMPLETED') NOT NULL DEFAULT 'DRAFT',
    `sentAt` DATETIME(3) NULL,
    `respondedAt` DATETIME(3) NULL,
    `responseIp` VARCHAR(45) NULL,
    `createdById` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `freelancer_contracts_publicId_key`(`publicId`),
    UNIQUE INDEX `freelancer_contracts_assignmentId_key`(`assignmentId`),
    INDEX `freelancer_contracts_freelancerId_status_idx`(`freelancerId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `task_submissions` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `assignmentId` INTEGER UNSIGNED NOT NULL,
    `taskId` INTEGER UNSIGNED NULL,
    `submittedById` INTEGER UNSIGNED NOT NULL,
    `version` INTEGER UNSIGNED NOT NULL,
    `notes` TEXT NULL,
    `deliverableUrl` VARCHAR(500) NULL,
    `status` ENUM('SUBMITTED', 'APPROVED', 'REVISION_REQUESTED') NOT NULL DEFAULT 'SUBMITTED',
    `reviewedById` INTEGER UNSIGNED NULL,
    `reviewedAt` DATETIME(3) NULL,
    `reviewNote` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `task_submissions_publicId_key`(`publicId`),
    UNIQUE INDEX `task_submissions_assignmentId_version_key`(`assignmentId`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `task_submission_files` (
    `submissionId` INTEGER UNSIGNED NOT NULL,
    `fileId` INTEGER UNSIGNED NOT NULL,

    PRIMARY KEY (`submissionId`, `fileId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `task_revisions` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `submissionId` INTEGER UNSIGNED NOT NULL,
    `requestedById` INTEGER UNSIGNED NOT NULL,
    `reason` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `resolvedAt` DATETIME(3) NULL,

    INDEX `task_revisions_submissionId_idx`(`submissionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `currencies` (
    `code` CHAR(3) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `symbol` VARCHAR(8) NOT NULL,
    `decimals` TINYINT UNSIGNED NOT NULL DEFAULT 2,
    `isActive` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tax_rates` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `rate` DECIMAL(7, 4) NOT NULL,
    `type` ENUM('GST', 'IGST', 'VAT', 'OTHER') NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `tax_rates_organizationId_code_key`(`organizationId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoice_sequences` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `prefix` VARCHAR(20) NOT NULL,
    `fiscalYear` VARCHAR(9) NOT NULL,
    `nextNumber` INTEGER UNSIGNED NOT NULL DEFAULT 1,

    UNIQUE INDEX `invoice_sequences_organizationId_prefix_fiscalYear_key`(`organizationId`, `prefix`, `fiscalYear`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoices` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `clientId` INTEGER UNSIGNED NOT NULL,
    `projectId` INTEGER UNSIGNED NULL,
    `invoiceNumber` VARCHAR(40) NULL,
    `status` ENUM('DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'VOID', 'PARTIALLY_REFUNDED', 'REFUNDED') NOT NULL DEFAULT 'DRAFT',
    `currencyCode` CHAR(3) NOT NULL,
    `issueDate` DATE NULL,
    `dueDate` DATE NULL,
    `subtotal` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `discountTotal` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `taxTotal` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `total` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `amountPaid` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `amountRefunded` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `balanceDue` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `placeOfSupply` VARCHAR(100) NULL,
    `notes` TEXT NULL,
    `terms` TEXT NULL,
    `billingSnapshot` JSON NULL,
    `sellerSnapshot` JSON NULL,
    `issuedAt` DATETIME(3) NULL,
    `voidedAt` DATETIME(3) NULL,
    `voidReason` VARCHAR(500) NULL,
    `createdById` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `invoices_publicId_key`(`publicId`),
    UNIQUE INDEX `invoices_invoiceNumber_key`(`invoiceNumber`),
    INDEX `invoices_organizationId_status_dueDate_idx`(`organizationId`, `status`, `dueDate`),
    INDEX `invoices_clientId_status_createdAt_idx`(`clientId`, `status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoice_items` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `invoiceId` INTEGER UNSIGNED NOT NULL,
    `description` VARCHAR(500) NOT NULL,
    `sacCode` VARCHAR(12) NULL,
    `quantity` DECIMAL(12, 3) NOT NULL,
    `unitPrice` DECIMAL(19, 4) NOT NULL,
    `discount` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `taxRateId` INTEGER UNSIGNED NULL,
    `taxName` VARCHAR(80) NULL,
    `taxType` ENUM('GST', 'IGST', 'VAT', 'OTHER') NULL,
    `taxRate` DECIMAL(7, 4) NOT NULL DEFAULT 0,
    `taxAmount` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `lineTotal` DECIMAL(19, 4) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `invoice_items_invoiceId_sortOrder_idx`(`invoiceId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoice_status_history` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `invoiceId` INTEGER UNSIGNED NOT NULL,
    `fromStatus` ENUM('DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'VOID', 'PARTIALLY_REFUNDED', 'REFUNDED') NULL,
    `toStatus` ENUM('DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'VOID', 'PARTIALLY_REFUNDED', 'REFUNDED') NOT NULL,
    `note` VARCHAR(500) NULL,
    `changedById` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `invoice_status_history_invoiceId_createdAt_idx`(`invoiceId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_orders` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `invoiceId` INTEGER UNSIGNED NOT NULL,
    `provider` ENUM('RAZORPAY', 'STRIPE', 'MANUAL') NOT NULL,
    `providerOrderId` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(19, 4) NOT NULL,
    `currencyCode` CHAR(3) NOT NULL,
    `status` ENUM('CREATED', 'ATTEMPTED', 'PAID', 'FAILED', 'EXPIRED') NOT NULL DEFAULT 'CREATED',
    `idempotencyKey` VARCHAR(100) NOT NULL,
    `createdById` INTEGER UNSIGNED NULL,
    `metadata` JSON NULL,
    `expiresAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payment_orders_publicId_key`(`publicId`),
    UNIQUE INDEX `payment_orders_idempotencyKey_key`(`idempotencyKey`),
    INDEX `payment_orders_invoiceId_status_idx`(`invoiceId`, `status`),
    UNIQUE INDEX `payment_orders_provider_providerOrderId_key`(`provider`, `providerOrderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payments` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `invoiceId` INTEGER UNSIGNED NOT NULL,
    `paymentOrderId` INTEGER UNSIGNED NULL,
    `provider` ENUM('RAZORPAY', 'STRIPE', 'MANUAL') NOT NULL,
    `providerPaymentId` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(19, 4) NOT NULL,
    `amountRefunded` DECIMAL(19, 4) NOT NULL DEFAULT 0,
    `currencyCode` CHAR(3) NOT NULL,
    `status` ENUM('PENDING', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'PARTIALLY_REFUNDED', 'REFUNDED') NOT NULL,
    `method` VARCHAR(50) NULL,
    `verificationSource` ENUM('SIGNATURE', 'WEBHOOK', 'MANUAL') NOT NULL,
    `verifiedAt` DATETIME(3) NOT NULL,
    `capturedAt` DATETIME(3) NULL,
    `failureReason` VARCHAR(500) NULL,
    `recordedById` INTEGER UNSIGNED NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payments_publicId_key`(`publicId`),
    INDEX `payments_organizationId_status_capturedAt_idx`(`organizationId`, `status`, `capturedAt`),
    INDEX `payments_invoiceId_idx`(`invoiceId`),
    UNIQUE INDEX `payments_provider_providerPaymentId_key`(`provider`, `providerPaymentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_webhook_events` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `provider` ENUM('RAZORPAY', 'STRIPE', 'MANUAL') NOT NULL,
    `eventId` VARCHAR(191) NOT NULL,
    `eventType` VARCHAR(100) NOT NULL,
    `signatureValid` BOOLEAN NOT NULL,
    `payload` JSON NOT NULL,
    `status` ENUM('RECEIVED', 'PROCESSED', 'IGNORED', 'FAILED') NOT NULL DEFAULT 'RECEIVED',
    `attempts` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `error` TEXT NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `processedAt` DATETIME(3) NULL,

    INDEX `payment_webhook_events_status_receivedAt_idx`(`status`, `receivedAt`),
    UNIQUE INDEX `payment_webhook_events_provider_eventId_key`(`provider`, `eventId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refunds` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `paymentId` INTEGER UNSIGNED NOT NULL,
    `provider` ENUM('RAZORPAY', 'STRIPE', 'MANUAL') NOT NULL,
    `providerRefundId` VARCHAR(191) NULL,
    `amount` DECIMAL(19, 4) NOT NULL,
    `currencyCode` CHAR(3) NOT NULL,
    `reason` VARCHAR(500) NULL,
    `status` ENUM('PENDING', 'PROCESSED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `requestedById` INTEGER UNSIGNED NULL,
    `processedAt` DATETIME(3) NULL,
    `failureReason` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `refunds_publicId_key`(`publicId`),
    INDEX `refunds_paymentId_idx`(`paymentId`),
    UNIQUE INDEX `refunds_provider_providerRefundId_key`(`provider`, `providerRefundId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `financial_transactions` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `type` ENUM('INVOICE_PAYMENT', 'REFUND', 'PAYOUT', 'ADJUSTMENT', 'REVERSAL') NOT NULL,
    `direction` ENUM('CREDIT', 'DEBIT') NOT NULL,
    `amount` DECIMAL(19, 4) NOT NULL,
    `currencyCode` CHAR(3) NOT NULL,
    `invoiceId` INTEGER UNSIGNED NULL,
    `paymentId` INTEGER UNSIGNED NULL,
    `refundId` INTEGER UNSIGNED NULL,
    `payoutId` INTEGER UNSIGNED NULL,
    `reversesId` INTEGER UNSIGNED NULL,
    `description` VARCHAR(500) NOT NULL,
    `referenceNumber` VARCHAR(191) NULL,
    `occurredAt` DATETIME(3) NOT NULL,
    `createdById` INTEGER UNSIGNED NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `financial_transactions_publicId_key`(`publicId`),
    UNIQUE INDEX `financial_transactions_reversesId_key`(`reversesId`),
    INDEX `financial_transactions_organizationId_occurredAt_idx`(`organizationId`, `occurredAt`),
    INDEX `financial_transactions_type_occurredAt_idx`(`type`, `occurredAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `freelancer_payouts` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `freelancerId` INTEGER UNSIGNED NOT NULL,
    `amount` DECIMAL(19, 4) NOT NULL,
    `currencyCode` CHAR(3) NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'PAID', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `method` ENUM('BANK_TRANSFER', 'UPI', 'PAYPAL', 'WISE', 'OTHER') NOT NULL DEFAULT 'BANK_TRANSFER',
    `transactionReference` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `createdById` INTEGER UNSIGNED NULL,
    `approvedById` INTEGER UNSIGNED NULL,
    `approvedAt` DATETIME(3) NULL,
    `paidAt` DATETIME(3) NULL,
    `verifiedById` INTEGER UNSIGNED NULL,
    `failureReason` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `freelancer_payouts_publicId_key`(`publicId`),
    INDEX `freelancer_payouts_freelancerId_status_idx`(`freelancerId`, `status`),
    INDEX `freelancer_payouts_organizationId_status_createdAt_idx`(`organizationId`, `status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payout_items` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `payoutId` INTEGER UNSIGNED NOT NULL,
    `assignmentId` INTEGER UNSIGNED NOT NULL,
    `amount` DECIMAL(19, 4) NOT NULL,

    INDEX `payout_items_assignmentId_idx`(`assignmentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `support_tickets` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `organizationId` INTEGER UNSIGNED NOT NULL,
    `ticketNumber` VARCHAR(30) NOT NULL,
    `requesterId` INTEGER UNSIGNED NOT NULL,
    `clientId` INTEGER UNSIGNED NULL,
    `projectId` INTEGER UNSIGNED NULL,
    `subject` VARCHAR(200) NOT NULL,
    `category` ENUM('GENERAL', 'TECHNICAL', 'BILLING', 'PROJECT', 'ACCOUNT') NOT NULL DEFAULT 'GENERAL',
    `priority` ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT') NOT NULL DEFAULT 'MEDIUM',
    `status` ENUM('OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED', 'CLOSED') NOT NULL DEFAULT 'OPEN',
    `assignedToId` INTEGER UNSIGNED NULL,
    `closedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `support_tickets_publicId_key`(`publicId`),
    UNIQUE INDEX `support_tickets_ticketNumber_key`(`ticketNumber`),
    INDEX `support_tickets_organizationId_status_updatedAt_idx`(`organizationId`, `status`, `updatedAt`),
    INDEX `support_tickets_requesterId_status_idx`(`requesterId`, `status`),
    INDEX `support_tickets_clientId_idx`(`clientId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ticket_messages` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `ticketId` INTEGER UNSIGNED NOT NULL,
    `authorId` INTEGER UNSIGNED NOT NULL,
    `body` TEXT NOT NULL,
    `isInternal` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ticket_messages_ticketId_createdAt_idx`(`ticketId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `publicId` CHAR(36) NOT NULL,
    `userId` INTEGER UNSIGNED NOT NULL,
    `type` VARCHAR(60) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `body` VARCHAR(1000) NULL,
    `link` VARCHAR(500) NULL,
    `data` JSON NULL,
    `readAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `notifications_publicId_key`(`publicId`),
    INDEX `notifications_userId_readAt_createdAt_idx`(`userId`, `readAt`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notification_preferences` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `userId` INTEGER UNSIGNED NOT NULL,
    `channel` ENUM('EMAIL', 'IN_APP') NOT NULL,
    `eventType` VARCHAR(60) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `notification_preferences_userId_channel_eventType_key`(`userId`, `channel`, `eventType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `email_logs` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `toEmail` VARCHAR(191) NOT NULL,
    `template` VARCHAR(60) NOT NULL,
    `subject` VARCHAR(255) NOT NULL,
    `provider` VARCHAR(30) NOT NULL,
    `providerMessageId` VARCHAR(191) NULL,
    `status` ENUM('QUEUED', 'SENT', 'FAILED') NOT NULL DEFAULT 'QUEUED',
    `attempts` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    `error` TEXT NULL,
    `relatedEntityType` VARCHAR(50) NULL,
    `relatedEntityId` VARCHAR(50) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `sentAt` DATETIME(3) NULL,

    INDEX `email_logs_toEmail_createdAt_idx`(`toEmail`, `createdAt`),
    INDEX `email_logs_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER UNSIGNED NULL,
    `actorId` INTEGER UNSIGNED NULL,
    `actorType` VARCHAR(20) NOT NULL,
    `action` VARCHAR(100) NOT NULL,
    `entityType` VARCHAR(60) NOT NULL,
    `entityId` VARCHAR(60) NULL,
    `changes` JSON NULL,
    `ipAddress` VARCHAR(45) NULL,
    `userAgent` VARCHAR(500) NULL,
    `correlationId` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_entityType_entityId_idx`(`entityType`, `entityId`),
    INDEX `audit_logs_actorId_createdAt_idx`(`actorId`, `createdAt`),
    INDEX `audit_logs_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `organization_settings` ADD CONSTRAINT `organization_settings_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `api_integration_settings` ADD CONSTRAINT `api_integration_settings_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_organizationId_fkey` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_profiles` ADD CONSTRAINT `user_profiles_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_permissionId_fkey` FOREIGN KEY (`permissionId`) REFERENCES `permissions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_roles` ADD CONSTRAINT `user_roles_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `email_verification_tokens` ADD CONSTRAINT `email_verification_tokens_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `password_reset_tokens` ADD CONSTRAINT `password_reset_tokens_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `files` ADD CONSTRAINT `files_uploadedById_fkey` FOREIGN KEY (`uploadedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `files` ADD CONSTRAINT `files_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `files` ADD CONSTRAINT `files_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_sections` ADD CONSTRAINT `page_sections_pageId_fkey` FOREIGN KEY (`pageId`) REFERENCES `pages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_items` ADD CONSTRAINT `menu_items_menuId_fkey` FOREIGN KEY (`menuId`) REFERENCES `menus`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_items` ADD CONSTRAINT `menu_items_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `menu_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_folders` ADD CONSTRAINT `media_folders_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `media_folders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_assets` ADD CONSTRAINT `media_assets_fileId_fkey` FOREIGN KEY (`fileId`) REFERENCES `files`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_assets` ADD CONSTRAINT `media_assets_folderId_fkey` FOREIGN KEY (`folderId`) REFERENCES `media_folders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `states` ADD CONSTRAINT `states_countryId_fkey` FOREIGN KEY (`countryId`) REFERENCES `countries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cities` ADD CONSTRAINT `cities_countryId_fkey` FOREIGN KEY (`countryId`) REFERENCES `countries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cities` ADD CONSTRAINT `cities_stateId_fkey` FOREIGN KEY (`stateId`) REFERENCES `states`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_pages` ADD CONSTRAINT `location_pages_countryId_fkey` FOREIGN KEY (`countryId`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_pages` ADD CONSTRAINT `location_pages_stateId_fkey` FOREIGN KEY (`stateId`) REFERENCES `states`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_pages` ADD CONSTRAINT `location_pages_cityId_fkey` FOREIGN KEY (`cityId`) REFERENCES `cities`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_page_services` ADD CONSTRAINT `location_page_services_locationPageId_fkey` FOREIGN KEY (`locationPageId`) REFERENCES `location_pages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_page_services` ADD CONSTRAINT `location_page_services_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_page_faqs` ADD CONSTRAINT `location_page_faqs_locationPageId_fkey` FOREIGN KEY (`locationPageId`) REFERENCES `location_pages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_page_case_studies` ADD CONSTRAINT `location_page_case_studies_locationPageId_fkey` FOREIGN KEY (`locationPageId`) REFERENCES `location_pages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_page_case_studies` ADD CONSTRAINT `location_page_case_studies_caseStudyId_fkey` FOREIGN KEY (`caseStudyId`) REFERENCES `case_studies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_page_testimonials` ADD CONSTRAINT `location_page_testimonials_locationPageId_fkey` FOREIGN KEY (`locationPageId`) REFERENCES `location_pages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_page_testimonials` ADD CONSTRAINT `location_page_testimonials_testimonialId_fkey` FOREIGN KEY (`testimonialId`) REFERENCES `testimonials`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `location_page_links` ADD CONSTRAINT `location_page_links_locationPageId_fkey` FOREIGN KEY (`locationPageId`) REFERENCES `location_pages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `services` ADD CONSTRAINT `services_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `service_categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_features` ADD CONSTRAINT `service_features_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_faqs` ADD CONSTRAINT `service_faqs_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pricing_plans` ADD CONSTRAINT `pricing_plans_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `services`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pricing_plans` ADD CONSTRAINT `pricing_plans_currencyCode_fkey` FOREIGN KEY (`currencyCode`) REFERENCES `currencies`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pricing_plan_features` ADD CONSTRAINT `pricing_plan_features_planId_fkey` FOREIGN KEY (`planId`) REFERENCES `pricing_plans`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blog_posts` ADD CONSTRAINT `blog_posts_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `blog_categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blog_posts` ADD CONSTRAINT `blog_posts_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blog_post_tags` ADD CONSTRAINT `blog_post_tags_postId_fkey` FOREIGN KEY (`postId`) REFERENCES `blog_posts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blog_post_tags` ADD CONSTRAINT `blog_post_tags_tagId_fkey` FOREIGN KEY (`tagId`) REFERENCES `blog_tags`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `portfolio_items` ADD CONSTRAINT `portfolio_items_industryId_fkey` FOREIGN KEY (`industryId`) REFERENCES `industries`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `portfolio_items` ADD CONSTRAINT `portfolio_items_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `services`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `case_studies` ADD CONSTRAINT `case_studies_industryId_fkey` FOREIGN KEY (`industryId`) REFERENCES `industries`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `case_studies` ADD CONSTRAINT `case_studies_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `services`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leads` ADD CONSTRAINT `leads_sourceId_fkey` FOREIGN KEY (`sourceId`) REFERENCES `lead_sources`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leads` ADD CONSTRAINT `leads_assignedToId_fkey` FOREIGN KEY (`assignedToId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leads` ADD CONSTRAINT `leads_convertedClientId_fkey` FOREIGN KEY (`convertedClientId`) REFERENCES `clients`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lead_activities` ADD CONSTRAINT `lead_activities_leadId_fkey` FOREIGN KEY (`leadId`) REFERENCES `leads`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lead_notes` ADD CONSTRAINT `lead_notes_leadId_fkey` FOREIGN KEY (`leadId`) REFERENCES `leads`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `lead_notes` ADD CONSTRAINT `lead_notes_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contact_submissions` ADD CONSTRAINT `contact_submissions_leadId_fkey` FOREIGN KEY (`leadId`) REFERENCES `leads`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `clients` ADD CONSTRAINT `clients_industryId_fkey` FOREIGN KEY (`industryId`) REFERENCES `industries`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `clients` ADD CONSTRAINT `clients_accountManagerId_fkey` FOREIGN KEY (`accountManagerId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `clients` ADD CONSTRAINT `clients_currencyCode_fkey` FOREIGN KEY (`currencyCode`) REFERENCES `currencies`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `client_contacts` ADD CONSTRAINT `client_contacts_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `client_contacts` ADD CONSTRAINT `client_contacts_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `client_services` ADD CONSTRAINT `client_services_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `client_services` ADD CONSTRAINT `client_services_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `client_services` ADD CONSTRAINT `client_services_pricingPlanId_fkey` FOREIGN KEY (`pricingPlanId`) REFERENCES `pricing_plans`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `client_services` ADD CONSTRAINT `client_services_currencyCode_fkey` FOREIGN KEY (`currencyCode`) REFERENCES `currencies`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `projects` ADD CONSTRAINT `projects_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `projects` ADD CONSTRAINT `projects_clientServiceId_fkey` FOREIGN KEY (`clientServiceId`) REFERENCES `client_services`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `projects` ADD CONSTRAINT `projects_managerId_fkey` FOREIGN KEY (`managerId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_members` ADD CONSTRAINT `project_members_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_members` ADD CONSTRAINT `project_members_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `milestones` ADD CONSTRAINT `milestones_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_milestoneId_fkey` FOREIGN KEY (`milestoneId`) REFERENCES `milestones`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_assignments` ADD CONSTRAINT `task_assignments_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `tasks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_assignments` ADD CONSTRAINT `task_assignments_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_comments` ADD CONSTRAINT `project_comments_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_comments` ADD CONSTRAINT `project_comments_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `tasks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_comments` ADD CONSTRAINT `project_comments_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_comments` ADD CONSTRAINT `project_comments_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `project_comments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reports` ADD CONSTRAINT `reports_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reports` ADD CONSTRAINT `reports_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `report_files` ADD CONSTRAINT `report_files_reportId_fkey` FOREIGN KEY (`reportId`) REFERENCES `reports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `report_files` ADD CONSTRAINT `report_files_fileId_fkey` FOREIGN KEY (`fileId`) REFERENCES `files`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_profiles` ADD CONSTRAINT `freelancer_profiles_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_profiles` ADD CONSTRAINT `freelancer_profiles_currencyCode_fkey` FOREIGN KEY (`currencyCode`) REFERENCES `currencies`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_skills` ADD CONSTRAINT `freelancer_skills_freelancerId_fkey` FOREIGN KEY (`freelancerId`) REFERENCES `freelancer_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_skills` ADD CONSTRAINT `freelancer_skills_skillId_fkey` FOREIGN KEY (`skillId`) REFERENCES `skills`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_portfolio_items` ADD CONSTRAINT `freelancer_portfolio_items_freelancerId_fkey` FOREIGN KEY (`freelancerId`) REFERENCES `freelancer_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `jobs` ADD CONSTRAINT `jobs_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `job_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `jobs` ADD CONSTRAINT `jobs_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `jobs` ADD CONSTRAINT `jobs_currencyCode_fkey` FOREIGN KEY (`currencyCode`) REFERENCES `currencies`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_skills` ADD CONSTRAINT `job_skills_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `jobs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_skills` ADD CONSTRAINT `job_skills_skillId_fkey` FOREIGN KEY (`skillId`) REFERENCES `skills`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_applications` ADD CONSTRAINT `job_applications_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `jobs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_applications` ADD CONSTRAINT `job_applications_freelancerId_fkey` FOREIGN KEY (`freelancerId`) REFERENCES `freelancer_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_status_history` ADD CONSTRAINT `application_status_history_applicationId_fkey` FOREIGN KEY (`applicationId`) REFERENCES `job_applications`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_assignments` ADD CONSTRAINT `freelancer_assignments_freelancerId_fkey` FOREIGN KEY (`freelancerId`) REFERENCES `freelancer_profiles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_assignments` ADD CONSTRAINT `freelancer_assignments_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `jobs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_assignments` ADD CONSTRAINT `freelancer_assignments_applicationId_fkey` FOREIGN KEY (`applicationId`) REFERENCES `job_applications`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_assignments` ADD CONSTRAINT `freelancer_assignments_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_assignments` ADD CONSTRAINT `freelancer_assignments_currencyCode_fkey` FOREIGN KEY (`currencyCode`) REFERENCES `currencies`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_contracts` ADD CONSTRAINT `freelancer_contracts_assignmentId_fkey` FOREIGN KEY (`assignmentId`) REFERENCES `freelancer_assignments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_contracts` ADD CONSTRAINT `freelancer_contracts_freelancerId_fkey` FOREIGN KEY (`freelancerId`) REFERENCES `freelancer_profiles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_submissions` ADD CONSTRAINT `task_submissions_assignmentId_fkey` FOREIGN KEY (`assignmentId`) REFERENCES `freelancer_assignments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_submissions` ADD CONSTRAINT `task_submissions_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `tasks`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_submission_files` ADD CONSTRAINT `task_submission_files_submissionId_fkey` FOREIGN KEY (`submissionId`) REFERENCES `task_submissions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_submission_files` ADD CONSTRAINT `task_submission_files_fileId_fkey` FOREIGN KEY (`fileId`) REFERENCES `files`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_revisions` ADD CONSTRAINT `task_revisions_submissionId_fkey` FOREIGN KEY (`submissionId`) REFERENCES `task_submissions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_currencyCode_fkey` FOREIGN KEY (`currencyCode`) REFERENCES `currencies`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_items` ADD CONSTRAINT `invoice_items_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `invoices`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_items` ADD CONSTRAINT `invoice_items_taxRateId_fkey` FOREIGN KEY (`taxRateId`) REFERENCES `tax_rates`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoice_status_history` ADD CONSTRAINT `invoice_status_history_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `invoices`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_orders` ADD CONSTRAINT `payment_orders_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `invoices`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `invoices`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_paymentOrderId_fkey` FOREIGN KEY (`paymentOrderId`) REFERENCES `payment_orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_currencyCode_fkey` FOREIGN KEY (`currencyCode`) REFERENCES `currencies`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `payments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_transactions` ADD CONSTRAINT `financial_transactions_currencyCode_fkey` FOREIGN KEY (`currencyCode`) REFERENCES `currencies`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_transactions` ADD CONSTRAINT `financial_transactions_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `invoices`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_transactions` ADD CONSTRAINT `financial_transactions_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `payments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_transactions` ADD CONSTRAINT `financial_transactions_refundId_fkey` FOREIGN KEY (`refundId`) REFERENCES `refunds`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_transactions` ADD CONSTRAINT `financial_transactions_payoutId_fkey` FOREIGN KEY (`payoutId`) REFERENCES `freelancer_payouts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `financial_transactions` ADD CONSTRAINT `financial_transactions_reversesId_fkey` FOREIGN KEY (`reversesId`) REFERENCES `financial_transactions`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_payouts` ADD CONSTRAINT `freelancer_payouts_freelancerId_fkey` FOREIGN KEY (`freelancerId`) REFERENCES `freelancer_profiles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `freelancer_payouts` ADD CONSTRAINT `freelancer_payouts_currencyCode_fkey` FOREIGN KEY (`currencyCode`) REFERENCES `currencies`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payout_items` ADD CONSTRAINT `payout_items_payoutId_fkey` FOREIGN KEY (`payoutId`) REFERENCES `freelancer_payouts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payout_items` ADD CONSTRAINT `payout_items_assignmentId_fkey` FOREIGN KEY (`assignmentId`) REFERENCES `freelancer_assignments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_tickets` ADD CONSTRAINT `support_tickets_requesterId_fkey` FOREIGN KEY (`requesterId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_tickets` ADD CONSTRAINT `support_tickets_assignedToId_fkey` FOREIGN KEY (`assignedToId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_tickets` ADD CONSTRAINT `support_tickets_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `clients`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_tickets` ADD CONSTRAINT `support_tickets_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ticket_messages` ADD CONSTRAINT `ticket_messages_ticketId_fkey` FOREIGN KEY (`ticketId`) REFERENCES `support_tickets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ticket_messages` ADD CONSTRAINT `ticket_messages_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notification_preferences` ADD CONSTRAINT `notification_preferences_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
