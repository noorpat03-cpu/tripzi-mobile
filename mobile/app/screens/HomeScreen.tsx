import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Image,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { citiesAPI } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useLocation } from '../../hooks/useLocation';

const { width } = Dimensions.get('window');

export default function HomeScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const { location, getCurrentLocation } = useLocation();
  const [refreshing, setRefreshing] = useState(false);

  const { data: cities, isLoading, refetch } = useQuery(
    'cities',
    citiesAPI.getAll,
    {
      staleTime: 10 * 60 * 1000, // 10 minutes
    }
  );

  const featuredCities = cities?.slice(0, 6) || [];

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    await getCurrentLocation();
    setRefreshing(false);
  };

  const renderCityCard = (city: any) => (
    <TouchableOpacity
      key={city.id}
      style={styles.cityCard}
      onPress={() => navigation.navigate('CityDetail' as never, { city } as never)}
    >
      <Image
        source={{ uri: city.imageUrl }}
        style={styles.cityImage}
        defaultSource={require('../../assets/placeholder-city.png')}
      />
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.8)']}
        style={styles.cityOverlay}
      >
        <View style={styles.cityInfo}>
          <Text style={styles.cityName}>{city.name}</Text>
          <Text style={styles.cityCountry}>{city.country}</Text>
          <View style={styles.cityStats}>
            <View style={styles.statItem}>
              <Ionicons name="thermometer-outline" size={14} color="white" />
              <Text style={styles.statText}>{city.temperature || '--'}°</Text>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="time-outline" size={14} color="white" />
              <Text style={styles.statText}>{city.timezone || 'UTC'}</Text>
            </View>
          </View>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );

  const renderQuickAction = (icon: string, title: string, onPress: () => void) => (
    <TouchableOpacity style={styles.quickAction} onPress={onPress}>
      <View style={styles.quickActionIcon}>
        <Ionicons name={icon as any} size={24} color="#1e40af" />
      </View>
      <Text style={styles.quickActionTitle}>{title}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>
              {user?.displayName ? `Welcome back, ${user.displayName.split(' ')[0]}!` : 'Welcome to Purvice!'}
            </Text>
            <Text style={styles.subtitle}>Discover your next adventure</Text>
          </View>
          <TouchableOpacity
            style={styles.profileButton}
            onPress={() => navigation.navigate('Profile' as never)}
          >
            {user?.profileImageUrl ? (
              <Image source={{ uri: user.profileImageUrl }} style={styles.profileImage} />
            ) : (
              <Ionicons name="person" size={24} color="#1e40af" />
            )}
          </TouchableOpacity>
        </View>

        {/* Location Info */}
        {location && (
          <View style={styles.locationCard}>
            <View style={styles.locationInfo}>
              <Ionicons name="location" size={16} color="#1e40af" />
              <Text style={styles.locationText}>
                {location.city || 'Current Location'}, {location.country}
              </Text>
            </View>
            <TouchableOpacity onPress={getCurrentLocation}>
              <Ionicons name="refresh" size={16} color="#666" />
            </TouchableOpacity>
          </View>
        )}

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickActions}>
            {renderQuickAction('chatbubble-ellipses', 'AI Assistant', () => 
              navigation.navigate('AI Assistant' as never)
            )}
            {renderQuickAction('calendar', 'My Trips', () => 
              navigation.navigate('Trips' as never)
            )}
            {renderQuickAction('earth', 'Explore', () => 
              navigation.navigate('Destinations' as never)
            )}
            {renderQuickAction('add-circle', 'Plan Trip', () => 
              navigation.navigate('AI Assistant' as never)
            )}
          </View>
        </View>

        {/* Featured Destinations */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Featured Destinations</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Destinations' as never)}>
              <Text style={styles.seeAllText}>See All</Text>
            </TouchableOpacity>
          </View>
          
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading destinations...</Text>
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.citiesScroll}>
              {featuredCities.map(renderCityCard)}
            </ScrollView>
          )}
        </View>

        {/* Travel Tips */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Travel Tips</Text>
          <View style={styles.tipCard}>
            <Ionicons name="bulb" size={24} color="#f59e0b" />
            <View style={styles.tipContent}>
              <Text style={styles.tipTitle}>Use our AI Assistant</Text>
              <Text style={styles.tipText}>
                Get personalized recommendations and instant travel advice
              </Text>
            </View>
          </View>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'white',
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e40af',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginTop: 4,
  },
  profileButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f0f4ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  locationCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'white',
    margin: 20,
    padding: 15,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#333',
  },
  section: {
    marginBottom: 30,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e40af',
  },
  seeAllText: {
    fontSize: 14,
    color: '#1e40af',
    fontWeight: '500',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 20,
  },
  quickAction: {
    alignItems: 'center',
    flex: 1,
  },
  quickActionIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#f0f4ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickActionTitle: {
    fontSize: 12,
    color: '#333',
    textAlign: 'center',
  },
  citiesScroll: {
    paddingLeft: 20,
  },
  cityCard: {
    width: width * 0.7,
    height: 200,
    marginRight: 15,
    borderRadius: 15,
    overflow: 'hidden',
  },
  cityImage: {
    width: '100%',
    height: '100%',
  },
  cityOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '50%',
    justifyContent: 'flex-end',
  },
  cityInfo: {
    padding: 15,
  },
  cityName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
  },
  cityCountry: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 8,
  },
  cityStats: {
    flexDirection: 'row',
    gap: 15,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
    color: 'white',
  },
  loadingContainer: {
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#666',
    fontSize: 16,
  },
  tipCard: {
    flexDirection: 'row',
    backgroundColor: 'white',
    margin: 20,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tipContent: {
    flex: 1,
    marginLeft: 15,
  },
  tipTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  tipText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
});