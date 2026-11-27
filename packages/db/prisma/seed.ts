/* eslint-disable no-console */
/**
 * Idempotent seed. Safe to run multiple times (upserts on natural keys).
 * Seeds reference data, RBAC, a super-admin and clearly-labelled placeholder
 * content. No fabricated testimonials, statistics or case studies are published.
 */
import { hash } from '@node-rs/argon2';
import { ALL_PERMISSIONS, PERMISSIONS, ROLE_PERMISSIONS, ROLES, JOB_CATEGORY_NAMES } from '@tsr/shared';
import { PrismaClient } from '../generated/client';

const prisma = new PrismaClient();
const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const CURRENCIES = [
  ['INR', 'Indian Rupee', '₹'],
  ['USD', 'US Dollar', '$'],
  ['GBP', 'Pound Sterling', '£'],
  ['AED', 'UAE Dirham', 'AED'],
  ['EUR', 'Euro', '€'],
  ['AUD', 'Australian Dollar', 'A$'],
  ['CAD', 'Canadian Dollar', 'C$'],
  ['SGD', 'Singapore Dollar', 'S$'],
] as const;

const GEO: { code: string; name: string; currency: string; states: { name: string; code?: string; cities: string[] }[] }[] = [
  {
    code: 'IN', name: 'India', currency: 'INR',
    states: [
      { name: 'Bihar', code: '10', cities: ['Patna', 'Gaya', 'Muzaffarpur', 'Bhagalpur'] },
      { name: 'Delhi', code: '07', cities: ['Delhi', 'New Delhi'] },
      { name: 'Maharashtra', code: '27', cities: ['Mumbai', 'Pune', 'Nagpur'] },
      { name: 'Karnataka', code: '29', cities: ['Bangalore', 'Mysore'] },
      { name: 'West Bengal', code: '19', cities: ['Kolkata'] },
      { name: 'Tamil Nadu', code: '33', cities: ['Chennai', 'Coimbatore'] },
      { name: 'Telangana', code: '36', cities: ['Hyderabad'] },
      { name: 'Uttar Pradesh', code: '09', cities: ['Lucknow', 'Noida', 'Varanasi'] },
      { name: 'Jharkhand', code: '20', cities: ['Ranchi', 'Jamshedpur'] },
      { name: 'Gujarat', code: '24', cities: ['Ahmedabad', 'Surat'] },
      { name: 'Rajasthan', code: '08', cities: ['Jaipur'] },
      { name: 'Haryana', code: '06', cities: ['Gurugram'] },
    ],
  },
  { code: 'AE', name: 'United Arab Emirates', currency: 'AED', states: [{ name: 'Dubai', cities: ['Dubai'] }, { name: 'Abu Dhabi', cities: ['Abu Dhabi'] }] },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', states: [{ name: 'England', cities: ['London', 'Manchester', 'Birmingham'] }] },
  { code: 'US', name: 'United States', currency: 'USD', states: [{ name: 'New York', cities: ['New York'] }, { name: 'California', cities: ['San Francisco', 'Los Angeles'] }] },
];

const SERVICE_CATEGORIES: { name: string; description: string; sort: number; services: { name: string; icon: string; short: string }[] }[] = [
  {
    name: 'Search Engine Optimization',
    sort: 0,
    description: 'Earn visibility on Google, Maps and AI-powered search with technical excellence, helpful content and ethical authority building.',
    services: [
      { name: 'SEO Services', icon: 'Search', short: 'Sustainable organic growth through research-led strategy, technical excellence and content that earns rankings.' },
      { name: 'Local SEO', icon: 'MapPin', short: 'Get found by nearby customers with Google Business Profile optimisation, local citations and location-relevant content.' },
      { name: 'Technical SEO', icon: 'Cpu', short: 'Crawlability, indexation, Core Web Vitals, structured data and site architecture fixes that remove ranking blockers.' },
      { name: 'On-Page SEO', icon: 'FileSearch', short: 'Keyword mapping, content optimisation, internal linking and metadata improvements for every important page.' },
      { name: 'Off-Page SEO', icon: 'Link', short: 'Ethical digital PR and relevant link acquisition that builds authority without risky shortcuts.' },
      { name: 'Ecommerce SEO', icon: 'ShoppingCart', short: 'Category, product and faceted-navigation optimisation that turns organic search into revenue.' },
    ],
  },
  {
    name: 'Web Development',
    sort: 1,
    description: 'Fast, secure, conversion-focused websites and web applications — built to rank, load quickly and be easy for your team to manage.',
    services: [
      { name: 'Website Development', icon: 'Code', short: 'Fast, accessible, SEO-ready websites built on modern frameworks.' },
      { name: 'WordPress Development', icon: 'Layout', short: 'Custom WordPress themes, plugins, performance tuning and secure maintenance.' },
      { name: 'Ecommerce Development', icon: 'Store', short: 'WooCommerce and Shopify stores engineered for conversion, speed and easy management.' },
      { name: 'Web Application Development', icon: 'AppWindow', short: 'Custom portals, dashboards and SaaS products with secure logins, integrations and clean APIs.' },
      { name: 'UI/UX Design', icon: 'Figma', short: 'Research-led interface design, wireframes and design systems that make products easy and enjoyable to use.' },
    ],
  },
  {
    name: 'App Development',
    sort: 2,
    description: 'Native and cross-platform mobile apps for Android and iOS — from product design to launch, store optimisation and ongoing support.',
    services: [
      { name: 'Android App Development', icon: 'Smartphone', short: 'Reliable, high-performance Android apps built with modern Kotlin and Jetpack tooling.' },
      { name: 'iOS App Development', icon: 'Tablet', short: 'Polished iPhone and iPad apps that follow Apple design guidelines and pass App Store review smoothly.' },
      { name: 'Cross-Platform App Development', icon: 'Layers', short: 'One codebase for Android and iOS with Flutter or React Native — faster launches, lower maintenance.' },
      { name: 'App UI/UX Design', icon: 'Figma', short: 'Mobile-first user journeys, prototypes and visual design tested with real users before development.' },
      { name: 'App Store Optimization', icon: 'TrendingUp', short: 'Store listings, keywords, screenshots and reviews strategy to grow installs on Google Play and the App Store.' },
    ],
  },
  {
    name: 'Paid Media & Social',
    sort: 3,
    description: 'Performance campaigns on Google, Meta and social platforms — structured testing, clean tracking and reporting tied to leads and revenue.',
    services: [
      { name: 'Google Ads', icon: 'Target', short: 'Search, Performance Max and YouTube campaigns managed against cost-per-acquisition and ROAS goals.' },
      { name: 'Meta Ads', icon: 'Megaphone', short: 'Facebook and Instagram campaigns with structured testing of audiences, creatives and offers.' },
      { name: 'Social Media Marketing', icon: 'Share2', short: 'Consistent brand presence, content calendars and community management across the platforms your audience uses.' },
      { name: 'Lead Generation', icon: 'Users', short: 'Full-funnel campaigns, landing pages and CRM integration designed to deliver qualified enquiries.' },
    ],
  },
  {
    name: 'Content & Creative',
    sort: 4,
    description: 'Content, design and video that make your brand memorable — written for people first and optimised for every channel.',
    services: [
      { name: 'Content Marketing', icon: 'PenTool', short: 'Editorial strategy, SEO content and thought-leadership articles written for people first.' },
      { name: 'Graphic Design', icon: 'Palette', short: 'Brand identity, social creatives, ad assets and marketing collateral with a consistent visual system.' },
      { name: 'Video Editing', icon: 'Video', short: 'Short-form reels, explainer videos and ad edits optimised for each platform.' },
    ],
  },
];

/** [slug, name, icon, description] — existing slugs are kept so older records are updated in place. */
const INDUSTRIES: [string, string, string, string][] = [
  ['healthcare-and-clinics', 'Healthcare & Medical', 'Stethoscope', 'Hospitals, clinics, diagnostic labs and doctors — trustworthy websites, local SEO and appointment-focused campaigns.'],
  ['schools', 'Schools', 'School', 'Admission campaigns, school websites, Google Maps visibility and parent communication for K-12 schools.'],
  ['colleges-and-universities', 'Colleges & Universities', 'GraduationCap', 'Programme pages, admission lead generation and student-recruitment campaigns in India and abroad.'],
  ['education-and-coaching', 'Coaching Institutes', 'BookOpen', 'Lead generation and local visibility for coaching centres, test-prep and skill-training institutes.'],
  ['edtech', 'EdTech', 'MonitorPlay', 'SEO for course platforms, app growth and performance marketing for learning products.'],
  ['fintech', 'FinTech', 'Wallet', 'Compliance-aware content, app marketing and trust-building websites for financial products.'],
  ['finance-and-insurance', 'Banking, Finance & Insurance', 'Landmark', 'Lead generation and content for advisors, NBFCs, insurers and accounting firms.'],
  ['real-estate', 'Real Estate', 'Building2', 'Project launches, property listings and site-visit lead campaigns for developers and brokers.'],
  ['ecommerce-and-retail', 'Ecommerce & Retail', 'ShoppingBag', 'Store development, product SEO and shopping campaigns that grow online revenue.'],
  ['saas-and-technology', 'SaaS & Technology', 'Cloud', 'Product-led content, demo-focused campaigns and fast marketing websites for software companies.'],
  ['hospitality-and-travel', 'Hospitality & Travel', 'Plane', 'Direct-booking websites, local SEO and seasonal campaigns for hotels and travel brands.'],
  ['restaurants-and-food', 'Restaurants & Food', 'UtensilsCrossed', 'Google Maps visibility, social content and online ordering for restaurants and cloud kitchens.'],
  ['manufacturing', 'Manufacturing', 'Factory', 'B2B lead generation, export-focused SEO and product catalogues for manufacturers.'],
  ['professional-services', 'Professional Services', 'Briefcase', 'Authority content and local SEO for law, consulting and other professional firms.'],
  ['startups', 'Startups', 'Rocket', 'Launch websites, MVP apps and lean growth marketing for early-stage teams.'],
  ['automotive', 'Automotive', 'Car', 'Showroom and service-centre visibility, inventory pages and test-drive lead campaigns.'],
];

const SKILLS = [
  'Keyword Research', 'Technical SEO', 'Link Building', 'Google Search Console', 'Google Analytics 4',
  'Content Writing', 'Copywriting', 'Blog Writing', 'Social Media Management', 'Canva', 'Adobe Photoshop',
  'Adobe Illustrator', 'Figma', 'Adobe Premiere Pro', 'After Effects', 'WordPress', 'WooCommerce', 'Shopify',
  'React', 'Next.js', 'HTML/CSS', 'Google Ads', 'Meta Ads', 'Data Entry', 'Lead Generation', 'Email Marketing',
];

const PLACEHOLDER = '[PLACEHOLDER — replace with verified business information before launch]';

async function main() {
  console.log('Seeding…');

  // --- Organization -------------------------------------------------------
  const org = await prisma.organization.upsert({
    where: { slug: 'the-seo-rush' },
    update: {},
    create: {
      name: 'The SEO Rush',
      legalName: null,
      slug: 'the-seo-rush',
      email: 'hello@theseorush.com',
      website: 'https://theseorush.com',
      countryCode: 'IN',
      defaultCurrency: 'INR',
      timezone: 'Asia/Kolkata',
    },
  });
  const orgId = org.id;

  // --- Currencies ------------------------------------------------------------
  for (const [code, name, symbol] of CURRENCIES) {
    await prisma.currency.upsert({ where: { code }, update: { name, symbol }, create: { code, name, symbol } });
  }

  // --- RBAC ------------------------------------------------------------------
  for (const key of ALL_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key },
      update: { description: PERMISSIONS[key] },
      create: { key, module: key.split('.')[0], description: PERMISSIONS[key] },
    });
  }
  const perms = await prisma.permission.findMany();
  const permId = new Map(perms.map((p) => [p.key, p.id]));
  for (const [key, name] of Object.entries(ROLES)) {
    const role = await prisma.role.upsert({ where: { key }, update: { name }, create: { key, name, isSystem: true } });
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: ROLE_PERMISSIONS[key as keyof typeof ROLES].map((p) => ({ roleId: role.id, permissionId: permId.get(p)! })),
      skipDuplicates: true,
    });
  }

  // --- Super admin -----------------------------------------------------------
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@theseorush.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? (process.env.NODE_ENV === 'production' ? '' : 'ChangeMe!2026x');
  if (!adminPassword) throw new Error('SEED_ADMIN_PASSWORD is required in production');
  const superRole = await prisma.role.findUniqueOrThrow({ where: { key: 'SUPER_ADMIN' } });
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const admin = await prisma.user.create({
      data: {
        organizationId: orgId,
        email: adminEmail,
        fullName: 'Super Admin',
        passwordHash: await hash(adminPassword, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 }),
        userType: 'STAFF',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        roles: { create: { roleId: superRole.id } },
      },
    });
    console.log(`Created super admin ${admin.email} (change the password after first login)`);
  }

  // --- Geography ---------------------------------------------------------------
  for (const c of GEO) {
    const country = await prisma.country.upsert({
      where: { code: c.code },
      update: { name: c.name, currencyCode: c.currency },
      create: { code: c.code, name: c.name, currencyCode: c.currency },
    });
    for (const s of c.states) {
      const state = await prisma.state.upsert({
        where: { countryId_name: { countryId: country.id, name: s.name } },
        update: { code: s.code },
        create: { countryId: country.id, name: s.name, code: s.code },
      });
      for (const city of s.cities) {
        await prisma.city.upsert({
          where: { countryId_slug: { countryId: country.id, slug: slugify(city) } },
          update: { stateId: state.id },
          create: { countryId: country.id, stateId: state.id, name: city, slug: slugify(city) },
        });
      }
    }
  }

  // --- Taxes ---------------------------------------------------------------------
  const taxes = [
    { code: 'GST18', name: 'GST 18% (CGST 9% + SGST 9%)', rate: '18', type: 'GST' as const },
    { code: 'IGST18', name: 'IGST 18%', rate: '18', type: 'IGST' as const },
    { code: 'EXPORT0', name: 'Export of services (LUT) 0%', rate: '0', type: 'IGST' as const },
    { code: 'VAT5', name: 'UAE VAT 5%', rate: '5', type: 'VAT' as const },
  ];
  for (const t of taxes) {
    await prisma.taxRate.upsert({
      where: { organizationId_code: { organizationId: orgId, code: t.code } },
      update: {},
      create: { organizationId: orgId, ...t },
    });
  }

  // --- Lead sources, job categories, skills, industries --------------------------
  for (const [key, name] of [['website', 'Website form'], ['referral', 'Referral'], ['ads', 'Paid ads'], ['social', 'Social media'], ['manual', 'Manual entry'], ['location-page', 'Location page']]) {
    await prisma.leadSource.upsert({ where: { organizationId_key: { organizationId: orgId, key } }, update: {}, create: { organizationId: orgId, key, name } });
  }
  for (const [i, name] of JOB_CATEGORY_NAMES.entries()) {
    await prisma.jobCategory.upsert({
      where: { organizationId_slug: { organizationId: orgId, slug: slugify(name) } },
      update: {},
      create: { organizationId: orgId, name, slug: slugify(name), sortOrder: i },
    });
  }
  for (const name of SKILLS) {
    await prisma.skill.upsert({ where: { slug: slugify(name) }, update: {}, create: { name, slug: slugify(name) } });
  }
  for (const [i, [slug, name, icon, description]] of INDUSTRIES.entries()) {
    await prisma.industry.upsert({
      where: { organizationId_slug: { organizationId: orgId, slug } },
      update: { name, icon, description, sortOrder: i, isPublished: true },
      create: { organizationId: orgId, name, slug, icon, description, sortOrder: i },
    });
  }

  // --- Services --------------------------------------------------------------------
  let sort = 0;
  for (const cat of SERVICE_CATEGORIES) {
    const category = await prisma.serviceCategory.upsert({
      where: { organizationId_slug: { organizationId: orgId, slug: slugify(cat.name) } },
      update: { description: cat.description, sortOrder: cat.sort },
      create: { organizationId: orgId, name: cat.name, slug: slugify(cat.name), description: cat.description, sortOrder: cat.sort },
    });
    for (const s of cat.services) {
      const slug = slugify(s.name);
      const exists = await prisma.service.findUnique({ where: { organizationId_slug: { organizationId: orgId, slug } } });
      if (exists) continue;
      await prisma.service.create({
        data: {
          organizationId: orgId,
          categoryId: category.id,
          name: s.name,
          slug,
          icon: s.icon,
          shortDescription: s.short,
          description: `## ${s.name} at The SEO Rush\n\n${s.short}\n\n${PLACEHOLDER}\n\nDescribe your exact process, deliverables, reporting cadence and who this service is for. Avoid claims you cannot verify.`,
          seoTitle: `${s.name} | The SEO Rush`.slice(0, 70),
          metaDescription: s.short.slice(0, 165),
          status: 'PUBLISHED',
          publishedAt: new Date(),
          sortOrder: sort++,
          features: {
            create: [
              { title: 'Discovery & audit', description: 'We start by understanding your business goals, audience and current performance.', icon: 'Search', sortOrder: 0 },
              { title: 'Strategy & roadmap', description: 'A prioritised plan with clear deliverables and timelines.', icon: 'Map', sortOrder: 1 },
              { title: 'Execution', description: 'Our specialists implement the plan with regular check-ins.', icon: 'Rocket', sortOrder: 2 },
              { title: 'Transparent reporting', description: 'Reports in your client dashboard showing what was done and what changed.', icon: 'BarChart3', sortOrder: 3 },
            ],
          },
          faqs: {
            create: [
              { question: `How long does ${s.name.toLowerCase()} take to show results?`, answer: 'Timelines depend on your starting point, competition and scope. We share realistic expectations after an initial audit rather than promising fixed outcomes.', sortOrder: 0 },
              { question: 'How will I track progress?', answer: 'Every client gets access to a private dashboard with tasks, milestones, files and reports for their projects.', sortOrder: 1 },
            ],
          },
        },
      });
    }
  }

  // --- Pricing plans (unpublished placeholders) --------------------------------------
  for (const [i, [name, price]] of ([['Starter', '15000'], ['Growth', '35000'], ['Scale', '75000']] as const).entries()) {
    const slug = slugify(name);
    const exists = await prisma.pricingPlan.findUnique({ where: { organizationId_slug: { organizationId: orgId, slug } } });
    if (exists) continue;
    await prisma.pricingPlan.create({
      data: {
        organizationId: orgId, name, slug, price, currencyCode: 'INR', billingPeriod: 'MONTHLY',
        description: `${PLACEHOLDER} Example plan — set real pricing and publish from Admin → Services → Pricing.`,
        isFeatured: i === 1, isPublished: false, sortOrder: i,
        features: { create: [{ label: 'Example deliverable 1', sortOrder: 0 }, { label: 'Example deliverable 2', sortOrder: 1 }, { label: 'Monthly report in client dashboard', sortOrder: 2 }] },
      },
    });
  }

  // --- CMS pages --------------------------------------------------------------------
  const pages = [
    { slug: 'home', title: 'Home', pageType: 'HOME' },
    { slug: 'about', title: 'About Us', pageType: 'STANDARD' },
    { slug: 'privacy-policy', title: 'Privacy Policy', pageType: 'LEGAL' },
    { slug: 'terms-and-conditions', title: 'Terms and Conditions', pageType: 'LEGAL' },
    { slug: 'refund-policy', title: 'Refund Policy', pageType: 'LEGAL' },
  ];
  for (const p of pages) {
    const exists = await prisma.page.findUnique({ where: { organizationId_slug: { organizationId: orgId, slug: p.slug } } });
    if (exists) continue;
    await prisma.page.create({
      data: {
        organizationId: orgId,
        ...p,
        status: 'PUBLISHED',
        publishedAt: new Date(),
        isPlaceholder: p.slug !== 'home',
        seoTitle: p.slug === 'home' ? 'The SEO Rush — Digital Marketing Agency for SEO, Ads & Web' : `${p.title} | The SEO Rush`,
        metaDescription: p.slug === 'home'
          ? 'The SEO Rush helps businesses in India and worldwide grow with SEO, Google & Meta Ads, social media, content and web development.'
          : `${p.title} of The SEO Rush.`,
        content: p.slug === 'home' ? null : `> ${PLACEHOLDER}\n\n# ${p.title}\n\nThis page must be written or reviewed by the business owner (and, for legal pages, a qualified legal professional) before launch.\n`,
      },
    });
  }
  const home = await prisma.page.findUniqueOrThrow({ where: { organizationId_slug: { organizationId: orgId, slug: 'home' } } });
  const sections = [
    { sectionKey: 'hero', type: 'hero', title: 'Hero', content: {
      eyebrow: 'Digital marketing agency · India & worldwide',
      heading: 'Rank higher. Convert better. Grow faster.',
      subheading: 'The SEO Rush combines technical SEO, performance advertising and conversion-focused websites into one accountable growth team — with every task, report and invoice visible in your client dashboard.',
      primaryCta: { label: 'Get a free consultation', href: '/contact' },
      secondaryCta: { label: 'Explore services', href: '/services' },
    } },
    { sectionKey: 'trust', type: 'stats', title: 'Trust indicators', content: {
      note: 'Only add verified figures. Leave empty to hide this row.',
      items: [] as { label: string; value: number; suffix?: string }[],
      badges: ['Transparent client dashboard', 'No long lock-in contracts', 'Ethical, guideline-compliant SEO', 'India & international clients'],
    } },
    { sectionKey: 'why', type: 'features', title: 'Why choose The SEO Rush', content: {
      heading: 'Why businesses *choose The SEO Rush*',
      items: [
        { icon: 'Eye', title: 'Radical transparency', text: 'See tasks, milestones, files and reports in real time in your private dashboard.' },
        { icon: 'ShieldCheck', title: 'Guideline-compliant work', text: 'No spam links, doorway pages or tactics that put your domain at risk.' },
        { icon: 'Layers', title: 'One integrated team', text: 'SEO, ads, content, design and development working from a single plan.' },
        { icon: 'LineChart', title: 'Outcome-focused', text: 'We tie work to leads, sales and revenue — not vanity metrics.' },
      ],
    } },
    { sectionKey: 'process', type: 'steps', title: 'Working process', content: {
      heading: 'How we *work*',
      steps: [
        { title: 'Discovery', text: 'We learn your goals, market, competitors and current performance.' },
        { title: 'Strategy', text: 'A prioritised roadmap with clear deliverables and KPIs.' },
        { title: 'Execution', text: 'Specialists deliver the work; you track progress in your dashboard.' },
        { title: 'Reporting', text: 'Regular reports on what changed and what we will do next.' },
        { title: 'Optimisation', text: 'We double down on what works and fix what does not.' },
      ],
    } },
    { sectionKey: 'cta', type: 'cta', title: 'Bottom CTA', content: {
      heading: 'Ready to grow your *business online?*',
      text: 'Tell us about your goals. We will reply within one business day with next steps.',
      button: { label: 'Talk to our team', href: '/contact' },
    } },
  ];
  for (const [i, s] of sections.entries()) {
    await prisma.pageSection.upsert({
      where: { pageId_sectionKey: { pageId: home.id, sectionKey: s.sectionKey } },
      update: {},
      create: { pageId: home.id, ...s, sortOrder: i },
    });
  }

  // --- FAQs (generic, honest) -------------------------------------------------------
  if ((await prisma.faq.count({ where: { organizationId: orgId } })) === 0) {
    await prisma.faq.createMany({
      data: [
        { question: 'Which services does The SEO Rush offer?', answer: 'SEO (local, technical, on-page, off-page and ecommerce), Google and Meta Ads, social media marketing, content marketing, website, WordPress and ecommerce development, graphic design, video editing and lead generation.', category: 'home', sortOrder: 0 },
        { question: 'Do you work with clients outside India?', answer: 'Yes. We work with businesses in India and internationally and can invoice in INR, USD, GBP, AED and other currencies.', category: 'home', sortOrder: 1 },
        { question: 'Do you guarantee first-page rankings?', answer: 'No ethical agency can guarantee specific rankings because search engines control their results. We commit to transparent work, clear deliverables and honest reporting.', category: 'home', sortOrder: 2 },
        { question: 'How do I track the work you do?', answer: 'Every client receives a secure dashboard with projects, tasks, milestones, reports, files, messages and invoices.', category: 'home', sortOrder: 3 },
        { question: 'How do I get started?', answer: 'Send us an enquiry through the contact form. We will schedule a discovery call, review your current marketing and send a proposal.', category: 'home', sortOrder: 4 },
      ].map((f) => ({ ...f, organizationId: orgId })),
    });
  }

  // --- Placeholder social proof (DRAFT — never shown publicly until replaced & published) ---
  if ((await prisma.testimonial.count({ where: { organizationId: orgId } })) === 0) {
    await prisma.testimonial.create({
      data: { organizationId: orgId, authorName: 'Placeholder Client', authorTitle: 'Role', company: 'Company', content: `${PLACEHOLDER} Add only genuine testimonials with the client's consent.`, isPlaceholder: true, status: 'DRAFT' },
    });
  }
  if ((await prisma.caseStudy.count({ where: { organizationId: orgId } })) === 0) {
    await prisma.caseStudy.create({
      data: { organizationId: orgId, title: 'Placeholder case study', slug: 'placeholder-case-study', summary: PLACEHOLDER, challenge: PLACEHOLDER, solution: PLACEHOLDER, results: PLACEHOLDER, metrics: [], isPlaceholder: true, status: 'DRAFT' },
    });
  }
  if ((await prisma.portfolioItem.count({ where: { organizationId: orgId } })) === 0) {
    await prisma.portfolioItem.create({
      data: { organizationId: orgId, title: 'Placeholder portfolio item', slug: 'placeholder-portfolio-item', summary: PLACEHOLDER, isPlaceholder: true, status: 'DRAFT' },
    });
  }

  // --- Blog: one genuine educational post ---------------------------------------------
  const blogCat = await prisma.blogCategory.upsert({
    where: { organizationId_slug: { organizationId: orgId, slug: 'seo' } },
    update: {},
    create: { organizationId: orgId, name: 'SEO', slug: 'seo' },
  });
  const postSlug = 'technical-seo-checklist-for-small-business-websites';
  if (!(await prisma.blogPost.findUnique({ where: { organizationId_slug: { organizationId: orgId, slug: postSlug } } }))) {
    await prisma.blogPost.create({
      data: {
        organizationId: orgId,
        categoryId: blogCat.id,
        title: 'A practical technical SEO checklist for small business websites',
        slug: postSlug,
        excerpt: 'Ten technical checks that remove the most common barriers between your website and search visibility.',
        readingMinutes: 6,
        status: 'PUBLISHED',
        publishedAt: new Date(),
        seoTitle: 'Technical SEO Checklist for Small Business Websites',
        metaDescription: 'A practical, ten-point technical SEO checklist covering crawling, indexing, speed, mobile usability, structured data and more.',
        content: [
          'Technical SEO makes sure search engines can **find, crawl, render and index** your pages. Great content cannot rank if these foundations are broken.',
          '## 1. Verify your site in Google Search Console',
          'Search Console shows indexing problems, manual actions and the queries that already bring visitors. Submit your XML sitemap there.',
          '## 2. Check robots.txt and noindex tags',
          'Make sure you are not accidentally blocking important sections. Staging-site `noindex` tags left on a live site are a common cause of lost traffic.',
          '## 3. Use one canonical version of every URL',
          'Pick `https://` and either `www` or non-`www`, redirect everything else with 301s, and add self-referencing canonical tags.',
          '## 4. Improve Core Web Vitals',
          'Optimise images, defer non-critical JavaScript and reserve space for media to reduce layout shift.',
          '## 5. Make every page mobile-friendly',
          'Google indexes the mobile version of your site. Test key templates on real phones.',
          '## 6. Fix broken links and redirect chains',
          'Crawl your site regularly and update internal links that point to redirects or 404s.',
          '## 7. Add structured data where it is accurate',
          'Organization, BreadcrumbList, Article and Product markup help search engines understand your content. Never mark up information that is not visible or true.',
          '## 8. Build a logical internal linking structure',
          'Important pages should be reachable within a few clicks from the homepage and linked with descriptive anchor text.',
          '## 9. Keep your XML sitemap clean',
          'Include only canonical, indexable URLs that return a 200 status.',
          '## 10. Monitor continuously',
          'Technical SEO is not a one-time task. Review Search Console and crawl reports monthly.',
        ].join('\n\n'),
      },
    });
  }

  // --- Sample DRAFT location page (needs human review before publishing) --------------
  const india = await prisma.country.findUniqueOrThrow({ where: { code: 'IN' } });
  const patna = await prisma.city.findUniqueOrThrow({ where: { countryId_slug: { countryId: india.id, slug: 'patna' } } });
  const locSlug = 'digital-marketing-agency-in-patna';
  if (!(await prisma.locationPage.findUnique({ where: { organizationId_slug: { organizationId: orgId, slug: locSlug } } }))) {
    const seoSvc = await prisma.service.findMany({ where: { organizationId: orgId, slug: { in: ['local-seo', 'seo-services', 'google-ads'] } } });
    await prisma.locationPage.create({
      data: {
        organizationId: orgId,
        countryId: india.id,
        stateId: patna.stateId,
        cityId: patna.id,
        slug: locSlug,
        primaryKeyword: 'digital marketing agency in Patna',
        secondaryKeywords: ['SEO company in Patna', 'Google Ads agency Patna'],
        seoTitle: 'Digital Marketing Agency in Patna | The SEO Rush',
        metaDescription: 'Draft sample — replace with unique, accurate information about how The SEO Rush serves businesses in Patna before publishing.',
        h1: 'Digital Marketing Agency in Patna',
        heroDescription: `${PLACEHOLDER} Write a unique description of how you serve businesses in Patna.`,
        introduction: `${PLACEHOLDER} Describe genuine local knowledge: the Patna market, typical customer behaviour and how your services apply. Do not claim a physical office unless one exists.`,
        status: 'DRAFT',
        robotsIndex: false,
        services: { create: seoSvc.map((s, i) => ({ serviceId: s.id, sortOrder: i })) },
      },
    });
  }

  // --- System settings ------------------------------------------------------------------
  const settings: [string, unknown, string][] = [
    ['site.contact', { email: 'hello@theseorush.com', phone: '', whatsapp: '', address: '' }, 'Public contact details (leave empty to hide)'],
    ['site.social', { linkedin: '', instagram: '', facebook: '', x: '', youtube: '' }, 'Social profile URLs'],
    ['invoice.prefix', 'TSR', 'Invoice number prefix'],
    ['invoice.terms', 'Payment due within 15 days of the invoice date.', 'Default invoice terms'],
    ['location.minWords', 600, 'Minimum unique words required to publish an indexable location page'],
    ['location.maxSimilarity', 0.6, 'Maximum shingle similarity allowed between indexable location pages'],
  ];
  for (const [key, value, description] of settings) {
    await prisma.systemSetting.upsert({ where: { key }, update: {}, create: { key, value: value as never, description } });
  }

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
