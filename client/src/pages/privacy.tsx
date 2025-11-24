import { Link } from "wouter";
import { TripziLogo } from "@/components/tripzi-logo";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export default function Privacy() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-50 dark:from-gray-900 dark:via-blue-950 dark:to-gray-900">
      {/* Header */}
      <div className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm border-b border-gray-200 dark:border-gray-800 sticky top-0 z-10">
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
            Privacy Policy
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mb-8">
            Last updated: November 24, 2025
          </p>

          <div className="space-y-8 text-gray-700 dark:text-gray-300">
            {/* Introduction */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                Introduction
              </h2>
              <p>
                Welcome to Tripzi ("we," "our," or "us"). We are committed to protecting your privacy and handling your data in an open and transparent manner. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our travel planning platform.
              </p>
            </section>

            {/* Information We Collect */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                Information We Collect
              </h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    Account Information
                  </h3>
                  <p>
                    When you create an account, we collect your name, email address, and authentication credentials through Firebase Auth (Google Sign-In, Apple Sign-In, or email/password).
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    Trip and Booking Information
                  </h3>
                  <p>
                    We collect travel itineraries, flight details, hotel reservations, expenses, and other trip-related information you provide or share with us.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    Gmail Access (Optional)
                  </h3>
                  <p>
                    <strong>With your explicit consent</strong>, we may access your Gmail account to automatically extract travel-related booking confirmations (flights, hotels, car rentals, etc.). We only read emails that contain booking information and do not access any other personal emails.
                  </p>
                  <p className="mt-2">
                    <strong>What we access:</strong> Email subject lines, sender information, and message content from booking confirmation emails (e.g., airlines, hotels, travel agencies).
                  </p>
                  <p className="mt-2">
                    <strong>What we DON'T access:</strong> Personal correspondence, non-travel emails, or any emails unrelated to travel bookings.
                  </p>
                  <p className="mt-2">
                    <strong>Your control:</strong> You can revoke Gmail access at any time through your Google Account settings or in Tripzi's settings.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    Location Information
                  </h3>
                  <p>
                    When using real-time location sharing features, we collect and share your GPS coordinates with authorized trip participants only. Location sharing is optional and can be disabled at any time.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-medium mb-2 text-gray-900 dark:text-white">
                    AI Assistant Conversations
                  </h3>
                  <p>
                    Your conversations with Rachel (our AI travel assistant) are stored to provide personalized recommendations and improve service quality.
                  </p>
                </div>
              </div>
            </section>

            {/* How We Use Your Information */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                How We Use Your Information
              </h2>
              <ul className="list-disc list-inside space-y-2">
                <li>Provide and maintain our travel planning services</li>
                <li>Automatically extract and organize your travel bookings from email confirmations (with your consent)</li>
                <li>Send you trip notifications, flight updates, and travel reminders</li>
                <li>Enable real-time location sharing with your trip participants</li>
                <li>Provide AI-powered travel assistance through Rachel</li>
                <li>Process payments and manage subscriptions</li>
                <li>Improve our services and develop new features</li>
                <li>Comply with legal obligations</li>
              </ul>
            </section>

            {/* Data Sharing */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                How We Share Your Information
              </h2>
              <p className="mb-4">
                We do not sell your personal information. We may share your information in the following circumstances:
              </p>
              <ul className="list-disc list-inside space-y-2">
                <li><strong>With Your Consent:</strong> When you explicitly authorize sharing (e.g., trip sharing, location sharing)</li>
                <li><strong>Service Providers:</strong> Third-party services that help us operate (AI providers, email services, payment processors, hosting providers)</li>
                <li><strong>Business Partners:</strong> Travel booking platforms and affiliate partners to facilitate bookings</li>
                <li><strong>Legal Compliance:</strong> When required by law or to protect rights and safety</li>
              </ul>
            </section>

            {/* Google API Services */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                Google API Services User Data Policy
              </h2>
              <p className="mb-4">
                Tripzi's use of information received from Google APIs adheres to the{" "}
                <a 
                  href="https://developers.google.com/terms/api-services-user-data-policy" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Google API Services User Data Policy
                </a>, including the Limited Use requirements.
              </p>
              <p>
                Specifically, we use Gmail API data solely to extract travel booking information from your emails. We do not use Gmail data for advertising purposes, and we do not transfer Gmail data to third parties except as necessary to provide our core travel planning functionality.
              </p>
            </section>

            {/* Data Security */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                Data Security
              </h2>
              <p>
                We implement industry-standard security measures to protect your information, including encryption in transit and at rest, secure authentication (Firebase Auth), and regular security audits. However, no method of transmission over the internet is 100% secure.
              </p>
            </section>

            {/* Your Rights */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                Your Rights and Choices
              </h2>
              <ul className="list-disc list-inside space-y-2">
                <li><strong>Access and Update:</strong> View and edit your account information and trip data</li>
                <li><strong>Delete:</strong> Request deletion of your account and associated data</li>
                <li><strong>Revoke Gmail Access:</strong> Disconnect Gmail integration at any time</li>
                <li><strong>Opt-out of Notifications:</strong> Manage email and push notification preferences</li>
                <li><strong>Location Sharing Control:</strong> Enable or disable location sharing anytime</li>
                <li><strong>Export Data:</strong> Request a copy of your data</li>
              </ul>
            </section>

            {/* Third-Party Services */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                Third-Party Services
              </h2>
              <p>
                Our service integrates with third-party services including Firebase (authentication), Anthropic (AI), Google Cloud (text-to-speech), Mapbox (maps), and various travel booking platforms. Each service has its own privacy policy governing their use of your information.
              </p>
            </section>

            {/* Children's Privacy */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                Children's Privacy
              </h2>
              <p>
                Our service is not intended for children under 13. We do not knowingly collect personal information from children under 13. If you believe we have collected such information, please contact us immediately.
              </p>
            </section>

            {/* Changes to Privacy Policy */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                Changes to This Privacy Policy
              </h2>
              <p>
                We may update this Privacy Policy from time to time. We will notify you of any material changes by posting the new policy on this page and updating the "Last updated" date.
              </p>
            </section>

            {/* Contact */}
            <section>
              <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">
                Contact Us
              </h2>
              <p>
                If you have questions about this Privacy Policy or our data practices, please contact us at:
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
          </div>
        </div>
      </div>
    </div>
  );
}
