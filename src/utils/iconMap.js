import {
  Award,
  BadgeCheck,
  Sparkles,
  Wallet,
  Heart,
  ShieldCheck,
  Star,
  Gem,
  Users,
  ThumbsUp,
  Crown,
  Clock,
  Scissors,
  Flower2,
  Palette,
  Smile,
  Leaf,
  Gift,
  CheckCircle,
  Zap,
} from 'lucide-react'

/**
 * Icon names are free-text on the CMS side (any string an admin types), but
 * the bundle can't ship every lucide icon — this is the curated set actually
 * offered/supported. `getIcon()` below falls back to Sparkles for anything
 * outside it, so an unrecognized name never breaks the render.
 */
const ICON_MAP = {
  award: Award,
  'badge-check': BadgeCheck,
  sparkles: Sparkles,
  wallet: Wallet,
  heart: Heart,
  'shield-check': ShieldCheck,
  star: Star,
  gem: Gem,
  users: Users,
  'thumbs-up': ThumbsUp,
  crown: Crown,
  clock: Clock,
  scissors: Scissors,
  flower: Flower2,
  palette: Palette,
  smile: Smile,
  leaf: Leaf,
  gift: Gift,
  'check-circle': CheckCircle,
  zap: Zap,
}

/** @param {string} [name] a CMS-entered icon name, e.g. "shield-check" or "Shield Check" */
export function getIcon(name) {
  if (!name) return Sparkles
  const key = name.trim().toLowerCase().replace(/[\s_]+/g, '-')
  return ICON_MAP[key] ?? Sparkles
}
