import Stripe from 'stripe';

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required Stripe secret: STRIPE_SECRET_KEY');
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2025-05-28.basil',
});

// Stripe Price IDs - these need to be created in Stripe Dashboard
export const STRIPE_PRICES = {
  traveler_monthly: process.env.STRIPE_TRAVELER_MONTHLY_PRICE_ID || 'price_traveler_monthly',
  traveler_yearly: process.env.STRIPE_TRAVELER_YEARLY_PRICE_ID || 'price_traveler_yearly',
  pro_monthly: process.env.STRIPE_PRO_MONTHLY_PRICE_ID || 'price_pro_monthly',
  pro_yearly: process.env.STRIPE_PRO_YEARLY_PRICE_ID || 'price_pro_yearly',
};

export const PLAN_MAPPING = {
  [STRIPE_PRICES.traveler_monthly]: { plan: 'traveler', interval: 'monthly' },
  [STRIPE_PRICES.traveler_yearly]: { plan: 'traveler', interval: 'yearly' },
  [STRIPE_PRICES.pro_monthly]: { plan: 'pro', interval: 'yearly' },
  [STRIPE_PRICES.pro_yearly]: { plan: 'pro', interval: 'yearly' },
};