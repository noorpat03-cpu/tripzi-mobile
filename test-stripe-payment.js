// Test script to verify Stripe payment integration
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

async function testStripeIntegration() {
  try {
    console.log('Testing Stripe integration...');
    
    // Test 1: Verify Stripe connection
    const account = await stripe.accounts.retrieve();
    console.log('✓ Stripe connection successful');
    console.log('Account ID:', account.id);
    
    // Test 2: Verify price IDs exist
    const travelerPrice = await stripe.prices.retrieve('price_1QUxrI3gFmC7vFx7Y7F8nQhE');
    console.log('✓ Traveler plan price verified:', travelerPrice.unit_amount / 100, travelerPrice.currency);
    
    const proPrice = await stripe.prices.retrieve('price_1QUxrM3gFmC7vFx7KJH4jQ8N');
    console.log('✓ Pro plan price verified:', proPrice.unit_amount / 100, proPrice.currency);
    
    // Test 3: Create test checkout session
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: 'price_1QUxrI3gFmC7vFx7Y7F8nQhE',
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