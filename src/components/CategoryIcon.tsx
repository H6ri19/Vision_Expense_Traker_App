import React from 'react';
import {
  Briefcase,
  Car,
  Code2,
  Film,
  Gift,
  HeartPulse,
  Home,
  Laptop,
  MoreHorizontal,
  ShoppingBag,
  TrendingUp,
  Utensils,
  Zap,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Utensils,
  Car,
  ShoppingBag,
  Zap,
  Home,
  HeartPulse,
  Film,
  Laptop,
  MoreHorizontal,
  Briefcase,
  Code2,
  TrendingUp,
  Gift,
};

interface Props {
  name: string;
  className?: string;
}

export const CategoryIcon: React.FC<Props> = ({ name, className = 'w-4 h-4' }) => {
  const Icon = ICON_MAP[name] ?? MoreHorizontal;
  return <Icon className={className} />;
};
