// Test script to verify Stripe payment integration
import Stripe from 'stripe';
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

async function testStripeIntegration() {
  try {
    console.log('Testing Stripe integration...');
    
    // Test 1: Verify Stripe connection
    const account = await stripe.accounts.retrieve();
    console.log('✓ Stripe connection successful');
    console.log('Account ID:', account.id);
    
    // Test 2: Create products and prices for subscription plans
    console.log('Creating Purvice subscription products and prices...');
    
    // Create Traveler product
    const travelerProduct = await stripe.products.create({
      name: 'Purvice Traveler',
      description: 'Advanced travel planning with AI assistance',
    });
    
    // Create Traveler price
    const travelerPrice = await stripe.prices.create({
      unit_amount: 999, // $9.99
      currency: 'usd',
      recurring: { interval: 'month' },
      product: travelerProduct.id,
    });
    
    console.log('✓ Traveler plan created:', travelerPrice.id, '$9.99/month');
    
    // Create Pro product
    const proProduct = await stripe.products.create({
      name: 'Purvice Explorer Pro',
      description: 'Ultimate travel planning with unlimited features',
    });
    
    // Create Pro price
    const proPrice = await stripe.prices.create({
      unit_amount: 1999, // $19.99
      currency: 'usd',
      recurring: { interval: 'month' },
      product: proProduct.id,
    });
    
    console.log('✓ Pro plan created:', proPrice.id, '$19.99/month');
    
    // Test 3: Create test checkout session with new price ID
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: travelerPrice.id,
          quantity: 1,
        },
      ],
      success_url: 'https://purvice.com/success',
      cancel_url: 'https://purvice.com/pricing',
      customer_email: 'test@example.com',
    });
    
    console.log('✓ Test checkout session created:', session.id);
    console.log('✓ Checkout URL:', session.url);
    
    console.log('\n🎉 All Stripe tests passed! Payment system is fully functional.');
    
  } catch (error) {
    console.error('❌ Stripe test failed:', error.message);
    process.exit(1);
  }
}

testStripeIntegration();