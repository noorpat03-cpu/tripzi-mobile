import { Express, Request, Response } from "express";
import { stripe, STRIPE_PRICES, PLAN_MAPPING, isStripeConfigured } from "./stripe-config";
import { storage } from "./storage";
import { isAuthenticated } from "./replitAuth";

export function registerSubscriptionRoutes(app: Express) {
  // Create Stripe checkout session
  app.post('/api/subscriptions/create-checkout', isAuthenticated, async (req: any, res: Response) => {
    try {
      if (!isStripeConfigured()) {
        return res.status(503).json({ 
          error: 'Payment system temporarily unavailable',
          message: 'Stripe configuration is missing. Please contact support.'
        });
      }

      const { priceId, billingCycle, planName } = req.body;
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Create or retrieve Stripe customer
      let customerId = user.stripeCustomerId;
      if (!customerId) {
        const customer = await stripe!.customers.create({
          email: user.email || undefined,
          metadata: {
            userId: userId,
          },
        });
        customerId = customer.id;
        
        // Update user with Stripe customer ID
        await storage.updateUserStripeInfo(userId, {
          stripeCustomerId: customerId,
        });
      }

      // Create checkout session
      const session = await stripe!.checkout.sessions.create({
        customer: customerId,
        payment_method_types: ['card'],
        line_items: [
          {
            price: priceId,
            quantity: 1,
          },
        ],
        mode: 'subscription',
        success_url: `${req.protocol}://${req.hostname}/subscriptions/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${req.protocol}://${req.hostname}/pricing`,
        metadata: {
          userId: userId,
          planName: planName,
          billingCycle: billingCycle,
        },
      });

      res.json({ url: session.url });
    } catch (error: any) {
      console.error('Stripe checkout error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Handle successful subscription
  app.get('/api/subscriptions/success', isAuthenticated, async (req: any, res: Response) => {
    try {
      const { session_id } = req.query;
      const userId = req.user.claims.sub;

      if (!session_id) {
        return res.status(400).json({ error: 'Session ID required' });
      }

      const session = await stripe.checkout.sessions.retrieve(session_id as string, {
        expand: ['subscription'],
      });

      if (session.metadata?.userId !== userId) {
        return res.status(403).json({ error: 'Unauthorized' });
      }

      const subscription = session.subscription as any;
      const planInfo = PLAN_MAPPING[session.metadata?.planName as keyof typeof PLAN_MAPPING];

      if (subscription && planInfo) {
        // Update user subscription in database
        await storage.updateUserSubscription(userId, {
          subscriptionPlan: planInfo.plan,
          subscriptionStatus: subscription.status,
          subscriptionEndDate: new Date(subscription.current_period_end * 1000),
        });
        
        await storage.updateUserStripeInfo(userId, {
          stripeSubscriptionId: subscription.id,
        });

        // Reset AI message limits for new subscription
        await storage.resetDailyAIMessages(userId);
      }

      res.redirect('/pricing?success=true');
    } catch (error: any) {
      console.error('Subscription success error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get current subscription status
  app.get('/api/subscriptions/status', isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Grant master admin full Pro access automatically
      if (user.email === 'purvicetravel@gmail.com') {
        return res.json({
          plan: 'pro',
          status: 'active',
          isAdmin: true,
          limits: {
            aiMessages: 'unlimited',
            voiceMinutes: 'unlimited',
            pdfExports: 'unlimited',
            emailDeliveries: 'unlimited',
            bookingImports: 'unlimited'
          },
          usage: {
            aiMessages: 0,
            voiceMinutes: 0,
            pdfExports: 0,
            emailDeliveries: 0,
            bookingImports: 0
          }
        });
      }

      let stripeStatus = null;
      if (user.stripeSubscriptionId) {
        try {
          const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
          stripeStatus = subscription;
        } catch (error) {
          console.error('Error fetching Stripe subscription:', error);
        }
      }

      res.json({
        user: {
          subscriptionPlan: user.subscriptionPlan,
          subscriptionStatus: user.subscriptionStatus,
          subscriptionEndDate: user.subscriptionEndDate,
          aiMessagesUsedToday: user.aiMessagesUsedToday,
        },
        stripeStatus,
      });
    } catch (error: any) {
      console.error('Subscription status error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Cancel subscription
  app.post('/api/subscriptions/cancel', isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user?.stripeSubscriptionId) {
        return res.status(404).json({ error: 'No active subscription found' });
      }

      await stripe.subscriptions.update(user.stripeSubscriptionId, {
        cancel_at_period_end: true,
      });

      await storage.updateUserSubscription(userId, {
        subscriptionStatus: 'cancelled',
      });

      res.json({ success: true });
    } catch (error: any) {
      console.error('Subscription cancel error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Reactivate subscription
  app.post('/api/subscriptions/reactivate', isAuthenticated, async (req: any, res: Response) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);

      if (!user?.stripeSubscriptionId) {
        return res.status(404).json({ error: 'No subscription found' });
      }

      await stripe.subscriptions.update(user.stripeSubscriptionId, {
        cancel_at_period_end: false,
      });

      await storage.updateUserSubscription(userId, {
        subscriptionStatus: 'active',
      });

      res.json({ success: true });
    } catch (error: any) {
      console.error('Subscription reactivate error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Stripe webhook handler
  app.post('/api/webhooks/stripe', async (req: Request, res: Response) => {
    const sig = req.headers['stripe-signature'];
    let event;

    try {
      event = stripe.webhooks.constructEvent(req.body, sig!, process.env.STRIPE_WEBHOOK_SECRET!);
    } catch (err: any) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      switch (event.type) {
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted':
          const subscription = event.data.object as any;
          const customer = await stripe.customers.retrieve(subscription.customer);
          
          if ('metadata' in customer && customer.metadata?.userId) {
            const userId = customer.metadata.userId;
            
            await storage.updateUserSubscription(userId, {
              subscriptionStatus: subscription.status,
              subscriptionEndDate: new Date(subscription.current_period_end * 1000),
            });
          }
          break;

        case 'invoice.payment_failed':
          const invoice = event.data.object as any;
          const failedCustomer = await stripe.customers.retrieve(invoice.customer);
          
          if ('metadata' in failedCustomer && failedCustomer.metadata?.userId) {
            const userId = failedCustomer.metadata.userId;
            
            await storage.updateUserSubscription(userId, {
              subscriptionStatus: 'past_due',
            });
          }
          break;

        default:
          console.log(`Unhandled event type ${event.type}`);
      }

      res.json({ received: true });
    } catch (error: any) {
      console.error('Webhook processing error:', error);
      res.status(500).json({ error: error.message });
    }
  });
}