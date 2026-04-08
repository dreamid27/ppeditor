// src/components/editor/gradient-picker.tsx

import type { LinearGradient } from '@/lib/document/types';

export const GRADIENT_PRESETS: { name: string; gradient: LinearGradient }[] = [
  {
    name: 'Ocean',
    gradient: {
      type: 'linear',
      angle: 90,
      stops: [
        { position: 0, color: '#0066ff' },
        { position: 1, color: '#00ccff' },
      ],
    },
  },
  {
    name: 'Sunset',
    gradient: {
      type: 'linear',
      angle: 45,
      stops: [
        { position: 0, color: '#ff6b6b' },
        { position: 1, color: '#ffc93c' },
      ],
    },
  },
  {
    name: 'Purple Haze',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { position: 0, color: '#667eea' },
        { position: 1, color: '#764ba2' },
      ],
    },
  },
  {
    name: 'Mint',
    gradient: {
      type: 'linear',
      angle: 90,
      stops: [
        { position: 0, color: '#11998e' },
        { position: 1, color: '#38ef7d' },
      ],
    },
  },
  {
    name: 'Peach',
    gradient: {
      type: 'linear',
      angle: 45,
      stops: [
        { position: 0, color: '#ff9a9e' },
        { position: 1, color: '#fecfef' },
      ],
    },
  },
  {
    name: 'Steel',
    gradient: {
      type: 'linear',
      angle: 180,
      stops: [
        { position: 0, color: '#485563' },
        { position: 1, color: '#29323c' },
      ],
    },
  },
  {
    name: 'Sky',
    gradient: {
      type: 'linear',
      angle: 90,
      stops: [
        { position: 0, color: '#a1c4fd' },
        { position: 1, color: '#c2e9fb' },
      ],
    },
  },
  {
    name: 'Fire',
    gradient: {
      type: 'linear',
      angle: 45,
      stops: [
        { position: 0, color: '#f12711' },
        { position: 1, color: '#f5af19' },
      ],
    },
  },
  {
    name: 'Forest',
    gradient: {
      type: 'linear',
      angle: 90,
      stops: [
        { position: 0, color: '#134e5e' },
        { position: 1, color: '#71b280' },
      ],
    },
  },
  {
    name: 'Lavender',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { position: 0, color: '#e0c3fc' },
        { position: 1, color: '#8ec5fc' },
      ],
    },
  },
  {
    name: 'Gold',
    gradient: {
      type: 'linear',
      angle: 45,
      stops: [
        { position: 0, color: '#f7971e' },
        { position: 1, color: '#ffd200' },
      ],
    },
  },
  {
    name: 'Charcoal',
    gradient: {
      type: 'linear',
      angle: 135,
      stops: [
        { position: 0, color: '#373b44' },
        { position: 1, color: '#4286f4' },
      ],
    },
  },
];

/**
 * Convert LinearGradient to CSS linear-gradient string for preview
 */
function gradientToCss(gradient: LinearGradient): string {
  const stops = gradient.stops
    .map((stop) => `${stop.color} ${stop.position * 100}%`)
    .join(', ');
  return `linear-gradient(${gradient.angle}deg, ${stops})`;
}
