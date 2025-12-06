import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Image,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigation, useRoute } from '@react-navigation/native';
import { citiesAPI } from '../../services/api';

const { width } = Dimensions.get('window');

export default function CityDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { city } = route.params as { city: any };
  const [selectedTab, setSelectedTab] = useState('destinations');

  const { data: destinations } = useQuery(
    ['destinations', city.id],
    () => citiesAPI.getDestinations(city.id)
  );

  const { data: restaurants } = useQuery(
    ['restaurants', city.id],
    () => citiesAPI.getRestaurants(city.id)
  );

  const { data: weather } = useQuery(
    ['weather', city.name],
    () => citiesAPI.getWeather(city.name)
  );

  const tabs = [
    { id: 'destinations', name: 'Attractions', icon: 'location' },
    { id: 'restaurants', name: 'Restaurants', icon: 'restaurant' },
    { id: 'overview', name: 'Overview', icon: 'information-circle' },
  ];

  const renderTab = (tab: any) => (
    <TouchableOpacity
      key={tab.id}
      style={[styles.tab, selectedTab === tab.id && styles.activeTab]}
      onPress={() => setSelectedTab(tab.id)}
    >
      <Ionicons
        name={tab.icon as any}
        size={20}
        color={selectedTab === tab.id ? '#1e40af' : '#666'}
      />
      <Text style={[
        styles.tabText,
        selectedTab === tab.id && styles.activeTabText
      ]}>
        {tab.name}
      </Text>
    </TouchableOpacity>
  );

  const renderDestination = (destination: any, index: number) => (
    <TouchableOpacity key={index} style={styles.itemCard}>
      <Image
        source={{ uri: destination.imageUrl }}
        style={styles.itemImage}
        defaultSource={require('../../assets/placeholder-destination.png')}
      />
      <View style={styles.itemInfo}>
        <Text style={styles.itemTitle}>{destination.name}</Text>
        <Text style={styles.itemDescription} numberOfLines={2}>
          {destination.description}
        </Text>
        <View style={styles.itemMeta}>
          <View style={styles.metaItem}>
            <Ionicons name="star" size={14} color="#f59e0b" />
            <Text style={styles.metaText}>{destination.rating}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="time" size={14} color="#666" />
            <Text style={styles.metaText}>{destination.estimatedDuration}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="cash" size={14} color="#666" />
            <Text style={styles.metaText}>{destination.cost}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderRestaurant = (restaurant: any, index: number) => (
    <TouchableOpacity key={index} style={styles.itemCard}>
      <Image
        source={{ uri: restaurant.imageUrl }}
        style={styles.itemImage}
        defaultSource={require('../../assets/placeholder-restaurant.png')}
      />
      <View style={styles.itemInfo}>
        <Text style={styles.itemTitle}>{restaurant.name}</Text>
        <Text style={styles.itemDescription} numberOfLines={2}>
          {restaurant.description}
        </Text>
        <View style={styles.itemMeta}>
          <View style={styles.metaItem}>
            <Ionicons name="star" size={14} color="#f59e0b" />
            <Text style={styles.metaText}>{restaurant.rating}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="restaurant" size={14} color="#666" />
            <Text style={styles.metaText}>{restaurant.cuisine}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="cash" size={14} color="#666" />
            <Text style={styles.metaText}>{restaurant.priceLevel}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderOverview = () => (
    <View style={styles.overviewContainer}>
      <View style={styles.weatherCard}>
        <View style={styles.weatherHeader}>
          <Ionicons name="partly-sunny" size={32} color="#f59e0b" />
          <View style={styles.weatherInfo}>
            <Text style={styles.weatherTemp}>
              {weather?.temperature || '--'}°C
            </Text>
            <Text style={styles.weatherDesc}>
              Feels like {weather?.feelsLike || '--'}°C
            </Text>
          </View>
        </View>
        <View style={styles.weatherDetails}>
          <View style={styles.weatherDetail}>
            <Text style={styles.weatherDetailLabel}>Humidity</Text>
            <Text style={styles.weatherDetailValue}>
              {weather?.humidity || '--'}%
            </Text>
          </View>
          <View style={styles.weatherDetail}>
            <Text style={styles.weatherDetailLabel}>Wind</Text>
            <Text style={styles.weatherDetailValue}>
              {weather?.windSpeed || '--'} km/h
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>About {city.name}</Text>
        <Text style={styles.infoText}>
          {city.description || `${city.name} is a vibrant destination offering unique cultural experiences, stunning attractions, and delicious cuisine. Explore its rich history, modern amenities, and welcoming atmosphere.`}
        </Text>
      </View>

      <View style={styles.quickStats}>
        <View style={styles.statCard}>
          <Ionicons name="location" size={24} color="#1e40af" />
          <Text style={styles.statNumber}>{destinations?.length || 0}</Text>
          <Text style={styles.statLabel}>Attractions</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="restaurant" size={24} color="#1e40af" />
          <Text style={styles.statNumber}>{restaurants?.length || 0}</Text>
          <Text style={styles.statLabel}>Restaurants</Text>
        </View>
        <View style={styles.statCard}>
          <Ionicons name="time" size={24} color="#1e40af" />
          <Text style={styles.statNumber}>{city.timezone || 'UTC'}</Text>
          <Text style={styles.statLabel}>Timezone</Text>
        </View>
      </View>
    </View>
  );

  const renderContent = () => {
    switch (selectedTab) {
      case 'destinations':
        return (
          <View style={styles.content}>
            {destinations?.map(renderDestination)}
          </View>
        );
      case 'restaurants':
        return (
          <View style={styles.content}>
            {restaurants?.map(renderRestaurant)}
          </View>
        );
      case 'overview':
        return renderOverview();
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>{city.name}</Text>
          <Text style={styles.headerSubtitle}>{city.country}</Text>
        </View>
        <TouchableOpacity style={styles.favoriteButton}>
          <Ionicons name="heart-outline" size={24} color="white" />
        </TouchableOpacity>
      </View>

      {/* Hero Image */}
      <View style={styles.heroContainer}>
        <Image
          source={{ uri: city.imageUrl }}
          style={styles.heroImage}
          defaultSource={require('../../assets/placeholder-city.png')}
        />
      </View>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        {tabs.map(renderTab)}
      </View>

      {/* Content */}
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {renderContent()}
      </ScrollView>

      {/* Action Button */}
      <View style={styles.actionContainer}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => navigation.navigate('AI Assistant' as never)}
        >
          <Ionicons name="chatbubble-ellipses" size={20} color="white" />
          <Text style={styles.actionButtonText}>Plan Trip to {city.name}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#1e40af',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  favoriteButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroContainer: {
    height: 200,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#1e40af',
  },
  tabText: {
    marginLeft: 5,
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  activeTabText: {
    color: '#1e40af',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  itemCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  itemImage: {
    width: '100%',
    height: 150,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  itemInfo: {
    padding: 15,
  },
  itemTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e40af',
    marginBottom: 5,
  },
  itemDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 10,
  },
  itemMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  metaText: {
    marginLeft: 4,
    fontSize: 12,
    color: '#666',
  },
  overviewContainer: {
    padding: 20,
  },
  weatherCard: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  weatherHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  weatherInfo: {
    marginLeft: 15,
  },
  weatherTemp: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e40af',
  },
  weatherDesc: {
    fontSize: 14,
    color: '#666',
  },
  weatherDetails: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  weatherDetail: {
    alignItems: 'center',
  },
  weatherDetailLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  weatherDetailValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  infoCard: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e40af',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 22,
  },
  quickStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e40af',
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  actionContainer: {
    padding: 20,
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  actionButton: {
    backgroundColor: '#1e40af',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 12,
  },
  actionButtonText: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
  },
});