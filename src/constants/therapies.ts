export interface Therapy {
  id: string;
  name: string;
  description: string;
  shortDescription: string;
  price: number;
  duration: string;
  benefits: string[];
  category: 'Wellness' | 'Recovery' | 'Beauty' | 'Energy';
  image: string;
}

export const THERAPIES: Therapy[] = [
  {
    id: 'recovery-drip',
    name: 'The Recovery Drip',
    description: 'Perfect for post-party recovery or athletic exhaustion. Rehydrate and replenish essential electrolytes and vitamins.',
    shortDescription: 'Instant rehydration and hangover relief.',
    price: 8500,
    duration: '45 mins',
    benefits: ['Hydration', 'Electrolyte balance', 'Anti-nausea'],
    category: 'Recovery',
    image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800&q=80'
  },
  {
    id: 'glow-drip',
    name: 'The Glow Drip',
    description: 'Biotin and Glutathione combined for skin brightening, hair strength, and an overall youthful radiance.',
    shortDescription: 'Beauty from within for skin and hair.',
    price: 12000,
    duration: '60 mins',
    benefits: ['Skin brightening', 'Anti-aging', 'Hair & Nail strength'],
    category: 'Beauty',
    image: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=800&q=80'
  },
  {
    id: 'immunity-boost',
    name: 'Immunity Boost',
    description: 'High-dose Vitamin C and Zinc to fortify your immune system against seasonal viruses and fatigue.',
    shortDescription: 'Strengthen your natural defenses.',
    price: 9500,
    duration: '45 mins',
    benefits: ['Immune support', 'Chronic fatigue relief', 'Viral defense'],
    category: 'Wellness',
    image: 'https://images.unsplash.com/photo-1616671276441-2f2c277b8bf4?w=800&q=80'
  },
  {
    id: 'energy-surge',
    name: 'Energy Surge',
    description: 'B-Complex and NAD+ precursor to boost mitochondrial function and mental clarity.',
    shortDescription: 'Combat brain fog and physical lethargy.',
    price: 15000,
    duration: '60 mins',
    benefits: ['Mental clarity', 'Metabolic boost', 'Physical energy'],
    category: 'Energy',
    image: 'https://images.unsplash.com/photo-1518314916381-77a37c2a49ae?w=800&q=80'
  }
];
