import { Link } from "wouter";
import { TripziLogo } from "@/components/tripzi-logo";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export default function Terms() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-50 dark:from-gray-900 dark:via-blue-950 dark:to-gray-900">
      {/* Header */}
      <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-b border-gray-200 dark:border-gray-800 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <TripziLogo size="md" />
          <Link href="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </Link>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 md:p-12">
          <h1 className="text-3xl md:text-4xl font-bold mb-2 bg-gradient-to-r from-sky-500 to-blue-600 bg-clip-text text-transparent">
            Terms of Service
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mb-8">
            Last updated: November 24, 2025
          </p>

          <div className="space-y-8 text-gray-700 dark:text-gray-300">
            {/* Agreement to Terms */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                1. Agreement to Terms
              </h2>
              <p>
                By accessing or using Tripzi ("Service", "Platform", or "App"), you agree to be bound by these Terms of Service ("Terms"). If you disagree with any part of these terms, you may not access the Service.
              </p>
            </section>

            {/* Description of Service */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                2. Description of Service
              </h2>
              <p>
                Tripzi is an AI-powered travel planning platform that provides trip organization, booking management, real-time flight tracking, AI travel assistance, location sharing, expense tracking, and related travel services. We offer both free and premium subscription tiers.
              </p>
            </section>

            {/* User Accounts */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                3. User Accounts
              </h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    3.1 Account Creation
                  </h3>
                  <p>
                    You may create an account using Google Sign-In, Apple Sign-In, or email/password authentication. You must provide accurate and complete information and keep your account credentials secure.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    3.2 Account Responsibility
                  </h3>
                  <p>
                    You are responsible for all activities that occur under your account. Notify us immediately of any unauthorized access or security breaches.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    3.3 Age Requirement
                  </h3>
                  <p>
                    You must be at least 13 years old to use Tripzi. Users under 18 must have parental or guardian consent.
                  </p>
                </div>
              </div>
            </section>

            {/* Gmail Integration */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                4. Gmail Integration
              </h2>
              <p className="mb-4">
                Tripzi offers an optional Gmail integration feature that allows us to automatically extract travel booking information from your emails.
              </p>
              <ul className="list-disc list-inside space-y-2">
                <li>You must explicitly authorize Gmail access through Google's OAuth consent screen</li>
                <li>We only access emails containing travel booking information</li>
                <li>You can revoke access at any time through Google Account settings or Tripzi settings</li>
                <li>We comply with Google API Services User Data Policy</li>
                <li>We do not access, store, or share non-travel-related emails</li>
              </ul>
            </section>

            {/* Subscriptions and Payments */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                5. Subscriptions and Payments
              </h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    5.1 Free and Premium Tiers
                  </h3>
                  <p>
                    Tripzi offers both free and paid subscription plans. Premium features include advanced location sharing, expense tracking, priority AI assistance, and more.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    5.2 Billing
                  </h3>
                  <p>
                    Subscription fees are billed in advance on a recurring basis (monthly or annually). You authorize us to charge your payment method on file.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    5.3 Cancellation and Refunds
                  </h3>
                  <p>
                    You may cancel your subscription at any time. Cancellations take effect at the end of the current billing period. We do not provide refunds for partial subscription periods unless required by law.
                  </p>
                </div>
              </div>
            </section>

            {/* User Content */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                6. User Content and Data
              </h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    6.1 Your Content
                  </h3>
                  <p>
                    You retain ownership of all content you submit, including trip itineraries, bookings, expenses, and conversations with the AI assistant. You grant us a license to use this content to provide and improve our services.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    6.2 Prohibited Content
                  </h3>
                  <p>
                    You may not use Tripzi to store, share, or transmit illegal, harmful, threatening, abusive, harassing, defamatory, or otherwise objectionable content.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    6.3 Data Accuracy
                  </h3>
                  <p>
                    While we strive to provide accurate flight tracking, AI recommendations, and booking information, we cannot guarantee 100% accuracy. Always verify critical information with official sources (airlines, hotels, etc.).
                  </p>
                </div>
              </div>
            </section>

            {/* AI Assistant */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                7. AI Travel Assistant (Rachel)
              </h2>
              <p className="mb-4">
                Our AI assistant provides travel recommendations, booking assistance, and trip planning support. Please note:
              </p>
              <ul className="list-disc list-inside space-y-2">
                <li>AI recommendations are for informational purposes only and should not be considered professional travel advice</li>
                <li>We are not responsible for decisions made based on AI recommendations</li>
                <li>Always verify important information with official sources</li>
                <li>AI conversations may be reviewed to improve service quality</li>
              </ul>
            </section>

            {/* Location Sharing */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                8. Location Sharing
              </h2>
              <p className="mb-4">
                Our real-time location sharing feature allows you to share your GPS location with trip participants:
              </p>
              <ul className="list-disc list-inside space-y-2">
                <li>Location sharing is optional and can be disabled at any time</li>
                <li>You control who can see your location</li>
                <li>Shared locations are only visible to authorized trip participants</li>
                <li>We are not responsible for misuse of location data by authorized recipients</li>
              </ul>
            </section>

            {/* Third-Party Services */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                9. Third-Party Services and Bookings
              </h2>
              <p className="mb-4">
                Tripzi integrates with third-party booking platforms, airlines, hotels, and other travel services. We are not responsible for:
              </p>
              <ul className="list-disc list-inside space-y-2">
                <li>The quality, accuracy, or availability of third-party services</li>
                <li>Third-party terms of service, cancellation policies, or refunds</li>
                <li>Disputes between you and third-party providers</li>
                <li>Flight delays, cancellations, or other travel disruptions</li>
              </ul>
            </section>

            {/* Affiliate Disclosure */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                10. Affiliate Disclosure
              </h2>
              <p>
                Tripzi participates in affiliate programs with travel booking platforms. We may earn commissions when you book travel through our affiliate links. This does not affect the price you pay.
              </p>
            </section>

            {/* Intellectual Property */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                11. Intellectual Property
              </h2>
              <p>
                The Tripzi platform, including all content, features, functionality, trademarks, logos, and designs, is owned by Tripzi and protected by copyright, trademark, and other intellectual property laws.
              </p>
            </section>

            {/* Limitation of Liability */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                12. Limitation of Liability
              </h2>
              <p className="mb-4">
                TO THE MAXIMUM EXTENT PERMITTED BY LAW, TRIPZI SHALL NOT BE LIABLE FOR:
              </p>
              <ul className="list-disc list-inside space-y-2">
                <li>Indirect, incidental, special, consequential, or punitive damages</li>
                <li>Loss of profits, revenue, data, or business opportunities</li>
                <li>Travel delays, cancellations, or disruptions</li>
                <li>Inaccurate flight tracking or AI recommendations</li>
                <li>Third-party service failures or errors</li>
                <li>Unauthorized access to your account due to your negligence</li>
              </ul>
            </section>

            {/* Service Availability */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                13. Service Availability
              </h2>
              <p>
                We strive to maintain 24/7 service availability but do not guarantee uninterrupted access. We may suspend or terminate the Service for maintenance, updates, or unforeseen circumstances without liability.
              </p>
            </section>

            {/* Termination */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                14. Termination
              </h2>
              <p>
                We may terminate or suspend your account immediately, without prior notice, for violations of these Terms, fraudulent activity, or any other reason at our discretion. You may terminate your account at any time through account settings.
              </p>
            </section>

            {/* Changes to Terms */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                15. Changes to Terms
              </h2>
              <p>
                We reserve the right to modify these Terms at any time. We will notify you of material changes via email or in-app notification. Continued use of the Service after changes constitutes acceptance of the new Terms.
              </p>
            </section>

            {/* Governing Law */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                16. Governing Law
              </h2>
              <p>
                These Terms shall be governed by and construed in accordance with the laws of the United States, without regard to its conflict of law provisions.
              </p>
            </section>

            {/* Contact */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                17. Contact Information
              </h2>
              <p>
                For questions about these Terms of Service, please contact us at:
              </p>
              <p className="mt-4">
                <strong>Email:</strong>{" "}
                <a 
                  href="mailto:support@tripzi.com" 
                  className="text-blue-600 dark:text-blue-400 hover:underline"
                >
                  support@tripzi.com
                </a>
              </p>
            </section>

            {/* Acceptance */}
            <section className="border-t border-gray-200 dark:border-gray-700 pt-8">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                By using Tripzi, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service and our Privacy Policy.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
