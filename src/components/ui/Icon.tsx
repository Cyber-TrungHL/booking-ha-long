import {
  ArrowUpDown, Bath, BedDouble, BedSingle, Blocks, Bus, Car, Clock, Coffee, ConciergeBell, CookingPot, CreditCard, DoorOpen, Dumbbell, Flame, Flower2, Gift,
  Headset, Luggage, MapPinned, Martini, Mic2, ReceiptText, Sailboat, ShieldCheck, Shirt, SquareParking, Sun, ThermometerSun, Trees, Tv, Umbrella, UtensilsCrossed,
  Waves, WavesLadder, Wifi, Wine, AirVent, Sparkles, type LucideIcon,
} from 'lucide-react';

/** Bộ icon được phép dùng trong CMS / dữ liệu (tên lucide). */
const ICONS: Record<string, LucideIcon> = {
  ArrowUpDown, Bath, BedDouble, BedSingle, Blocks, Bus, Car, Clock, Coffee, ConciergeBell, CookingPot, CreditCard, DoorOpen, Dumbbell, Flame, Flower2, Gift,
  Headset, Luggage, MapPinned, Martini, Mic2, ReceiptText, Sailboat, ShieldCheck, Shirt, SquareParking, Sun, ThermometerSun, Trees, Tv, Umbrella, UtensilsCrossed,
  Waves, WavesLadder, Wifi, Wine, AirVent,
};

export function Icon({ name, className, strokeWidth = 1.6 }: { name: string; className?: string; strokeWidth?: number }) {
  const C = ICONS[name] ?? Sparkles;
  return <C className={className} strokeWidth={strokeWidth} aria-hidden />;
}
