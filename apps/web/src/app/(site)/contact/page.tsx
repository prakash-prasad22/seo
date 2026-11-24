import { Clock, Mail, MessageCircle, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import { ContactForm } from '@/components/site/contact-form';
import { PageHero, Section } from '@/components/site/primitives';
import { publicApi } from '@/lib/api-server';
import { buildMetadata } from '@/lib/seo';
import type { SiteData } from '@/lib/types';

export const revalidate = 300;
export const metadata: Metadata = buildMetadata({ title: 'Contact Us — Free Consultation', description: 'Tell The SEO Rush about your goals. We reply within one business day with next steps.', path: '/contact' });

export default async function ContactPage() {
  const site = await publicApi<SiteData>('/site');
  const contact = site?.contact ?? {};
  const services = (site?.serviceCategories ?? []).flatMap((c) => c.services.map((s) => s.name));
  return (
    <>
      <PageHero eyebrow="Contact" title="Let's talk about your growth" description="Share a few details about your business and goals. A strategist will get back to you within one business day." crumbs={[{ name: 'Contact', path: '/contact' }]} />
      <Section>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <div className="space-y-6">
            {[
              contact.email && { icon: Mail, label: 'Email', value: contact.email, href: `mailto:${contact.email}` },
              contact.phone && { icon: Phone, label: 'Phone', value: contact.phone, href: `tel:${contact.phone.replace(/\s/g, '')}` },
              contact.whatsapp && { icon: MessageCircle, label: 'WhatsApp', value: contact.whatsapp, href: `https://wa.me/${contact.whatsapp.replace(/\D/g, '')}` },
              { icon: Clock, label: 'Response time', value: 'Within one business day' },
            ]
              .filter(Boolean)
              .map((c) => {
                const item = c as { icon: typeof Mail; label: string; value: string; href?: string };
                return (
                  <div key={item.label} className="flex gap-4 rounded-2xl border border-border bg-card p-5">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary-strong"><item.icon className="size-5" /></span>
                    <div>
                      <p className="text-sm text-muted-foreground">{item.label}</p>
                      {item.href ? <a href={item.href} className="font-semibold hover:text-primary-strong">{item.value}</a> : <p className="font-semibold">{item.value}</p>}
                    </div>
                  </div>
                );
              })}
          </div>
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <ContactForm services={services} />
          </div>
        </div>
      </Section>
    </>
  );
}
