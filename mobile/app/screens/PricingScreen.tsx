import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Feature {
  name: string;
  included: boolean;
  icon: string;
}

interface Plan {
  name: string;
  price: string;
  period?: string;
  description: string;
  features: Feature[];
  buttonText: string;
  popular: boolean;
  priceId: string | null;
}

const plans: Plan[] = [
  {
    name: "Explorer",
    price: "Free",
    description: "Perfect for casual travelers",
    features: [
      { name: "Voice AI assistance", included: false, icon: "mic" },
      { name: "PDF export", included: false, icon: "download" },
      { name: "Email itineraries", included: false, icon: "mail" },
      { name: "Advanced AI planning", included: false, icon: "flash" },
      { name: "Import bookings", included: false, icon: "airplane" },
      { name: "Share itineraries", included: false, icon: "share" }
    ],
    buttonText: "Get Started",
    popular: false,
    priceId: null
  },
  {
    name: "Traveler",
    price: "$9.99",
    period: "/month",
    description: "For frequent travelers who need more",
    features: [
      { name: "Voice AI assistance", included: true, icon: "mic" },
      { name: "PDF export", included: true, icon: "download" },
      { name: "Email itineraries", included: true, icon: "mail" },
      { name: "Advanced AI planning", included: false, icon: "flash" },
      { name: "Import bookings", included: true, icon: "airplane" },
      { name: "Share itineraries", included: true, icon: "share" }
    ],
    buttonText: "Upgrade to Traveler",
    popular: true,
    priceId: "price_1RbVewKYcFQYka6ABNwL6Mvk"
  },
  {
    name: "Explorer Pro",
    price: "$19.99",
    period: "/month",
    description: "Ultimate travel planning experience",
    features: [
      { name: "Voice AI assistance", included: true, icon: "mic" },
      { name: "PDF export", included: true, icon: "download" },
      { name: "Email itineraries", included: true, icon: "mail" },
      { name: "Advanced AI planning", included: true, icon: "flash" },
      { name: "Import bookings", included: true, icon: "airplane" },
      { name: "Share itineraries", included: true, icon: "share" }
    ],
    buttonText: "Go Pro",
    popular: false,
    priceId: "price_1RbVewKYcFQYka6AiT4sRaJC"
  }
];

export default function PricingScreen() {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');

  const handlePlanSelection = async (plan: Plan) => {
    if (plan.priceId === null) {
      Alert.alert(
        "Get Started",
        "You're already on the free Explorer plan. Start exploring destinations!",
        [{ text: "OK" }]
      );
      return;
    }

    // Open web checkout in browser since mobile doesn't have native Stripe yet
    const checkoutUrl = `https://purvice.com/checkout?plan=${plan.name}&priceId=${plan.priceId}`;
    
    Alert.alert(
      "Complete Purchase",
      "You'll be redirected to our secure web checkout to complete your subscription.",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Continue", 
          onPress: () => Linking.openURL(checkoutUrl)
        }
      ]
    );
  };

  const renderFeature = (feature: Feature) => (
    <View key={feature.name} style={styles.featureRow}>
      <Ionicons
        name={feature.included ? "checkmark-circle" : "close-circle"}
        size={20}
        color={feature.included ? "#10b981" : "#6b7280"}
        style={styles.featureIcon}
      />
      <Ionicons
        name={feature.icon as any}
        size={16}
        color="#9ca3af"
        style={styles.featureTypeIcon}
      />
      <Text style={[
        styles.featureText,
        { color: feature.included ? "#ffffff" : "#9ca3af" }
      ]}>
        {feature.name}
      </Text>
    </View>
  );

  const renderPlan = (plan: Plan) => (
    <View key={plan.name} style={[
      styles.planCard,
      plan.popular && styles.popularPlan
    ]}>
      {plan.popular && (
        <View style={styles.popularBadge}>
          <Ionicons name="star" size={14} color="#ffffff" />
          <Text style={styles.popularText}>Most Popular</Text>
        </View>
      )}
      
      <View style={styles.planHeader}>
        <Text style={styles.planName}>{plan.name}</Text>
        <View style={styles.priceContainer}>
          <Text style={styles.planPrice}>{plan.price}</Text>
          {plan.period && (
            <Text style={styles.planPeriod}>{plan.period}</Text>
          )}
        </View>
        <Text style={styles.planDescription}>{plan.description}</Text>
      </View>

      <View style={styles.featuresContainer}>
        {plan.features.map(renderFeature)}
      </View>

      <TouchableOpacity
        style={[
          styles.planButton,
          plan.popular ? styles.popularButton : styles.defaultButton
        ]}
        onPress={() => handlePlanSelection(plan)}
      >
        <Text style={[
          styles.buttonText,
          plan.popular ? styles.popularButtonText : styles.defaultButtonText
        ]}>
          {plan.buttonText}
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Choose Your Journey</Text>
        <Text style={styles.subtitle}>
          From casual exploration to professional travel planning, we have a plan that fits your adventure style.
        </Text>
        
        {/* Billing Toggle */}
        <View style={styles.billingToggle}>
          <Text style={[
            styles.billingText,
            billingCycle === 'monthly' && styles.activeBillingText
          ]}>
            Monthly
          </Text>
          <TouchableOpacity
            style={styles.toggleSwitch}
            onPress={() => setBillingCycle(billingCycle === 'monthly' ? 'yearly' : 'monthly')}
          >
            <View style={[
              styles.toggleKnob,
              billingCycle === 'yearly' && styles.toggleKnobActive
            ]} />
          </TouchableOpacity>
          <Text style={[
            styles.billingText,
            billingCycle === 'yearly' && styles.activeBillingText
          ]}>
            Yearly
          </Text>
          {billingCycle === 'yearly' && (
            <View style={styles.saveBadge}>
              <Text style={styles.saveText}>Save 20%</Text>
            </View>
          )}
        </View>
      </View>

      {/* Pricing Plans */}
      <View style={styles.plansContainer}>
        {plans.map(renderPlan)}
      </View>

      {/* FAQ Section */}
      <View style={styles.faqSection}>
        <Text style={styles.faqTitle}>Frequently Asked Questions</Text>
        
        <View style={styles.faqItem}>
          <Text style={styles.faqQuestion}>Can I change plans anytime?</Text>
          <Text style={styles.faqAnswer}>
            Yes, you can upgrade or downgrade your plan at any time. Changes take effect immediately, and billing is prorated.
          </Text>
        </View>
        
        <View style={styles.faqItem}>
          <Text style={styles.faqQuestion}>Is there a free trial for paid plans?</Text>
          <Text style={styles.faqAnswer}>
            Yes! All paid plans come with a 7-day free trial. Cancel anytime during the trial with no charges.
          </Text>
        </View>
        
        <View style={styles.faqItem}>
          <Text style={styles.faqQuestion}>What payment methods do you accept?</Text>
          <Text style={styles.faqAnswer}>
            We accept all major credit cards, PayPal, and Apple Pay. All transactions are secured with 256-bit SSL encryption.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  content: {
    paddingBottom: 40,
  },
  header: {
    padding: 24,
    alignItems: 'center',
    backgroundColor: 'rgba(185, 28, 28, 0.1)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(185, 28, 28, 0.3)',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#cbd5e1',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 24,
  },
  billingToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  billingText: {
    fontSize: 14,
    color: '#9ca3af',
  },
  activeBillingText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  toggleSwitch: {
    width: 44,
    height: 24,
    backgroundColor: '#374151',
    borderRadius: 12,
    marginHorizontal: 12,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleKnob: {
    width: 16,
    height: 16,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    transform: [{ translateX: 2 }],
  },
  toggleKnobActive: {
    transform: [{ translateX: 24 }],
  },
  saveBadge: {
    backgroundColor: '#10b981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 8,
  },
  saveText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  plansContainer: {
    padding: 16,
  },
  planCard: {
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    marginBottom: 16,
    overflow: 'hidden',
  },
  popularPlan: {
    borderColor: '#3b82f6',
    borderWidth: 2,
    transform: [{ scale: 1.02 }],
  },
  popularBadge: {
    backgroundColor: '#3b82f6',
    paddingVertical: 8,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  popularText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  planHeader: {
    padding: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#374151',
  },
  planName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 8,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  planPrice: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  planPeriod: {
    fontSize: 16,
    color: '#9ca3af',
    marginLeft: 4,
  },
  planDescription: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
  },
  featuresContainer: {
    padding: 20,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  featureIcon: {
    marginRight: 8,
  },
  featureTypeIcon: {
    marginRight: 8,
  },
  featureText: {
    fontSize: 14,
    flex: 1,
  },
  planButton: {
    margin: 20,
    marginTop: 0,
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  defaultButton: {
    backgroundColor: '#374151',
  },
  popularButton: {
    backgroundColor: '#3b82f6',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  defaultButtonText: {
    color: '#ffffff',
  },
  popularButtonText: {
    color: '#ffffff',
  },
  faqSection: {
    padding: 24,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  faqTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 20,
    textAlign: 'center',
  },
  faqItem: {
    marginBottom: 20,
  },
  faqQuestion: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 8,
  },
  faqAnswer: {
    fontSize: 14,
    color: '#9ca3af',
    lineHeight: 20,
  },
});