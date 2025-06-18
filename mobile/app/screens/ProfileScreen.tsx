import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Image,
  Switch,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { useLocation } from '../../hooks/useLocation';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const { location, getCurrentLocation } = useLocation();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [locationEnabled, setLocationEnabled] = useState(true);

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: signOut },
      ]
    );
  };

  const profileSections = [
    {
      title: 'Account',
      items: [
        {
          icon: 'person',
          title: 'Personal Information',
          subtitle: 'Name, email, phone',
          action: () => console.log('Edit profile'),
        },
        {
          icon: 'card',
          title: 'Subscription',
          subtitle: user?.plan ? `${user.plan.charAt(0).toUpperCase() + user.plan.slice(1)} Plan` : 'Explorer Plan',
          action: () => console.log('Manage subscription'),
        },
        {
          icon: 'shield-checkmark',
          title: 'Privacy & Security',
          subtitle: 'Password, two-factor authentication',
          action: () => console.log('Security settings'),
        },
      ],
    },
    {
      title: 'Preferences',
      items: [
        {
          icon: 'notifications',
          title: 'Notifications',
          subtitle: 'Travel alerts and reminders',
          toggle: notificationsEnabled,
          onToggle: setNotificationsEnabled,
        },
        {
          icon: 'location',
          title: 'Location Services',
          subtitle: 'For personalized recommendations',
          toggle: locationEnabled,
          onToggle: setLocationEnabled,
        },
        {
          icon: 'language',
          title: 'Language & Region',
          subtitle: 'English (US)',
          action: () => console.log('Language settings'),
        },
        {
          icon: 'moon',
          title: 'Theme',
          subtitle: 'System default',
          action: () => console.log('Theme settings'),
        },
      ],
    },
    {
      title: 'Support',
      items: [
        {
          icon: 'help-circle',
          title: 'Help Center',
          subtitle: 'FAQs and guides',
          action: () => console.log('Help center'),
        },
        {
          icon: 'chatbubble',
          title: 'Contact Support',
          subtitle: 'Get help from our team',
          action: () => console.log('Contact support'),
        },
        {
          icon: 'star',
          title: 'Rate App',
          subtitle: 'Share your feedback',
          action: () => console.log('Rate app'),
        },
        {
          icon: 'information-circle',
          title: 'About',
          subtitle: 'Version 1.0.0',
          action: () => console.log('About'),
        },
      ],
    },
  ];

  const renderProfileItem = (item: any) => (
    <TouchableOpacity
      key={item.title}
      style={styles.profileItem}
      onPress={item.action}
      disabled={!!item.toggle !== undefined}
    >
      <View style={styles.itemLeft}>
        <View style={styles.itemIcon}>
          <Ionicons name={item.icon} size={20} color="#1e40af" />
        </View>
        <View style={styles.itemText}>
          <Text style={styles.itemTitle}>{item.title}</Text>
          <Text style={styles.itemSubtitle}>{item.subtitle}</Text>
        </View>
      </View>
      <View style={styles.itemRight}>
        {item.toggle !== undefined ? (
          <Switch
            value={item.toggle}
            onValueChange={item.onToggle}
            trackColor={{ false: '#e5e7eb', true: '#1e40af' }}
            thumbColor={item.toggle ? '#ffffff' : '#f4f3f4'}
          />
        ) : (
          <Ionicons name="chevron-forward" size={16} color="#9ca3af" />
        )}
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <View style={styles.profileImageContainer}>
            {user?.profileImageUrl ? (
              <Image source={{ uri: user.profileImageUrl }} style={styles.profileImage} />
            ) : (
              <View style={styles.profilePlaceholder}>
                <Ionicons name="person" size={40} color="#1e40af" />
              </View>
            )}
          </View>
          <Text style={styles.profileName}>
            {user?.displayName || 'Travel Explorer'}
          </Text>
          <Text style={styles.profileEmail}>{user?.email || 'demo@purvice.travel'}</Text>
          
          {location && (
            <View style={styles.locationInfo}>
              <Ionicons name="location" size={14} color="#666" />
              <Text style={styles.locationText}>
                {location.city}, {location.country}
              </Text>
            </View>
          )}
        </View>

        {/* Profile Sections */}
        {profileSections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <View style={styles.sectionContent}>
              {section.items.map(renderProfileItem)}
            </View>
          </View>
        ))}

        {/* Sign Out Button */}
        <View style={styles.signOutContainer}>
          <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
            <Ionicons name="log-out-outline" size={20} color="#ef4444" />
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        {/* App Version */}
        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Purvice v1.0.0</Text>
          <Text style={styles.versionSubtext}>AI Travel Companion</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  scrollView: {
    flex: 1,
  },
  profileHeader: {
    alignItems: 'center',
    backgroundColor: 'white',
    paddingVertical: 30,
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  profileImageContainer: {
    marginBottom: 15,
  },
  profileImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  profilePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f0f4ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e40af',
    marginBottom: 5,
  },
  profileEmail: {
    fontSize: 16,
    color: '#666',
    marginBottom: 10,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    marginLeft: 5,
    fontSize: 14,
    color: '#666',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginLeft: 20,
    marginBottom: 10,
  },
  sectionContent: {
    backgroundColor: 'white',
  },
  profileItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  itemIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f4ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
  },
  itemText: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  itemSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  itemRight: {
    marginLeft: 10,
  },
  signOutContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    paddingVertical: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  signOutText: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '600',
    color: '#ef4444',
  },
  versionContainer: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingBottom: 40,
  },
  versionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9ca3af',
  },
  versionSubtext: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
});