import type { Express, Request, Response } from "express";
import { stripe, STRIPE_PRICES, PLAN_MAPPING } from "./stripe-config";
import { isAuthenticated } from "./replitAuth";
import { storage } from "./storage";

export function registerSubscriptionRoutes(app: Express) {
  // Create checkout session for subscription
  app.post('/api/subscriptions/create-checkout', isAuthenticated, async (req: any, res: Response) => {
    try {
      const { priceId, billingCycle } = req.body;
      const userId = req.user.claims.sub;
      
      if (!priceId) {
        return res.status(400).json({ error: 'Price ID is required' });
      }

      // Get or create Stripe customer
      const user = await storage.getUser(userId);
      let customerId = user?.stripeCustomerId;

      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user?.email || '',
          metadata: {
            userId: userId,
          },
        });
        customerId = customer.id;
        
        // Update user with Stripe customer ID
        await storage.updateUserStripeInfo(userId, { stripeCustomerId: customerId });
      }

      // Create checkout session
      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        payment_method_types: ['card'],
        line_items: [
          {
            price: priceId,
            quantity: 1,
          },
        ],
        mode: 'subscription',
        success_url: `${req.headers.origin}/subscription-success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${req.headers.origin}/pricing?canceled=true`,
        metadata: {
          userId: userId,
          priceId: priceId,
          billingCycle: billingCycle,
        },
      });

      res.json({ url: session.url });
    } catch (error: any) {
      console.error('Error creating checkout session:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Handle successful subscription
  app.get('/api/subscriptions/success', isAuthenticated, async (req: any, res: Response) => {
    try {
      const { session_id } = req.query;
      const userId = req.user.claims.sub;

      if (!session_id) {
        return res.status(400).json({ error: 'Session ID is required' });
      }

      const session = await stripe.checkout.sessions.retrieve(session_id as string, {
        expand: ['subscription'],
      });

      if (session.payment_status === 'paid' && session.subscription) {
        const subscription = session.subscription as Stripe.Subscription;
        const priceId = subscription.items.data[0].price.id;
        const planInfo = PLAN_MAPPING[priceId];

        if (planInfo) {
          await storage.updateUserSubscription(userId, {
            plan: planInfo.plan,
            stripeSubscriptionId: subscription.id,
            status: subscription.status,
            currentPeriodEnd: new Date(subscription.current_period_end * 1000),
          });
        }
      }

      res.json({ success: true, subscription: session.subscription });
    } catch (error: any) {
      console.error('Error handling subscription success:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get current subscription status
  app.get('/api/subscriptions/status', isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user?.stripeSubscriptionId) {
        return res.json({ plan: 'explorer', status: 'active' });
      }

      const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
      
      res.json({
        plan: user.plan || 'explorer',
        status: subscription.status,
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      });
    } catch (error: any) {
      console.error('Error getting subscription status:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Cancel subscription
  app.post('/api/subscriptions/cancel', isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user?.stripeSubscriptionId) {
        return res.status(400).json({ error: 'No active subscription found' });
      }

      const subscription = await stripe.subscriptions.update(user.stripeSubscriptionId, {
        cancel_at_period_end: true,
      });

      res.json({ success: true, cancelAtPeriodEnd: subscription.cancel_at_period_end });
    } catch (error: any) {
      console.error('Error canceling subscription:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Reactivate subscription
  app.post('/api/subscriptions/reactivate', isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user?.stripeSubscriptionId) {
        return res.status(400).json({ error: 'No subscription found' });
      }

      const subscription = await stripe.subscriptions.update(user.stripeSubscriptionId, {
        cancel_at_period_end: false,
      });

      res.json({ success: true, cancelAtPeriodEnd: subscription.cancel_at_period_end });
    } catch (error: any) {
      console.error('Error reactivating subscription:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Webhook for Stripe events
  app.post('/api/webhooks/stripe', async (req: Request, res: Response) => {
    const sig = req.headers['stripe-signature'];
    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(req.body, sig as string, process.env.STRIPE_WEBHOOK_SECRET || '');
    } catch (err: any) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      switch (event.type) {
        case 'subscription.updated':
        case 'subscription.deleted':
          const subscription = event.data.object as Stripe.Subscription;
          const customerId = subscription.customer as string;
          
          // Find user by Stripe customer ID
          const user = await storage.getUserByStripeCustomerId(customerId);
          if (user) {
            const priceId = subscription.items.data[0].price.id;
            const planInfo = PLAN_MAPPING[priceId];
            
            await storage.updateUserSubscription(user.id, {
              plan: subscription.status === 'active' ? (planInfo?.plan || 'explorer') : 'explorer',
              status: subscription.status,
              currentPeriodEnd: new Date(subscription.current_period_end * 1000),
            });
          }
          break;

        case 'invoice.payment_failed':
          // Handle failed payments
          const invoice = event.data.object as Stripe.Invoice;
          console.log('Payment failed for customer:', invoice.customer);
          break;

        default:
          console.log(`Unhandled event type: ${event.type}`);
      }

      res.json({ received: true });
    } catch (error: any) {
      console.error('Error processing webhook:', error);
      res.status(500).json({ error: error.message });
    }
  });
}