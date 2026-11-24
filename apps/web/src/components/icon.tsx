import {
  BarChart3, Briefcase, Building2, Cloud, Code, Cpu, Eye, Factory, FileSearch, GraduationCap, HeartPulse, Landmark, Layers, Layout, LineChart, Link as LinkIcon,
  Map, MapPin, Megaphone, Palette, PenTool, Plane, Rocket, Search, Share2, ShieldCheck, ShoppingBag, ShoppingCart, Sparkles, Store, Target, Users, UtensilsCrossed, Video,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  BarChart3, Briefcase, Building2, Cloud, Code, Cpu, Eye, Factory, FileSearch, GraduationCap, HeartPulse, Landmark, Layers, Layout, LineChart, Link: LinkIcon,
  Map, MapPin, Megaphone, Palette, PenTool, Plane, Rocket, Search, Share2, ShieldCheck, ShoppingBag, ShoppingCart, Sparkles, Store, Target, Users, UtensilsCrossed, Video,
};

/** Render a CMS-selected icon by name (falls back to Sparkles). */
export function Icon({ name, className }: { name?: string | null; className?: string }) {
  const C = (name && ICONS[name]) || Sparkles;
  return <C className={className} aria-hidden />;
}

export const ICON_NAMES = Object.keys(ICONS);
