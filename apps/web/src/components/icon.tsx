import {
  AppWindow, BarChart3, BookOpen, Briefcase, Building2, Car, Cloud, Code, Cpu, Eye, Factory, Figma, FileSearch, GraduationCap, HeartPulse, Landmark, Layers, Layout, LineChart,
  Link as LinkIcon, Map, MapPin, Megaphone, MonitorPlay, Palette, PenTool, Plane, Rocket, School, Search, Share2, ShieldCheck, ShoppingBag, ShoppingCart, Smartphone, Sparkles,
  Stethoscope, Store, Tablet, Target, TrendingUp, Users, UtensilsCrossed, Video, Wallet,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  AppWindow, BarChart3, BookOpen, Briefcase, Building2, Car, Cloud, Code, Cpu, Eye, Factory, Figma, FileSearch, GraduationCap, HeartPulse, Landmark, Layers, Layout, LineChart,
  Link: LinkIcon, Map, MapPin, Megaphone, MonitorPlay, Palette, PenTool, Plane, Rocket, School, Search, Share2, ShieldCheck, ShoppingBag, ShoppingCart, Smartphone, Sparkles,
  Stethoscope, Store, Tablet, Target, TrendingUp, Users, UtensilsCrossed, Video, Wallet,
};

/** Render a CMS-selected icon by name (falls back to Sparkles). */
export function Icon({ name, className }: { name?: string | null; className?: string }) {
  const C = (name && ICONS[name]) || Sparkles;
  return <C className={className} aria-hidden />;
}

export const ICON_NAMES = Object.keys(ICONS);

/** Icon per service category slug (used by the services explorer and mega menu). */
export const CATEGORY_ICON: Record<string, string> = {
  'search-engine-optimization': 'Search',
  'web-development': 'Code',
  'app-development': 'Smartphone',
  'paid-media-and-social': 'Target',
  'content-and-creative': 'Palette',
};

/** Short tab labels for service categories. */
export const CATEGORY_LABEL: Record<string, string> = {
  'search-engine-optimization': 'SEO',
  'web-development': 'Web',
  'app-development': 'Apps',
  'paid-media-and-social': 'Performance Marketing',
  'content-and-creative': 'Content & Creative',
};
