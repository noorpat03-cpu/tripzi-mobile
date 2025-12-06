import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Image,
  TextInput,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { citiesAPI } from '../../services/api';

export default function DestinationsScreen() {
  const navigation = useNavigation();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const { data: cities, isLoading } = useQuery('cities', citiesAPI.getAll);

  const categories = [
    { id: 'all', name: 'All', icon: 'earth' },
    { id: 'popular', name: 'Popular', icon: 'star' },
    { id: 'beach', name: 'Beach', icon: 'water' },
    { id: 'city', name: 'City', icon: 'business' },
    { id: 'mountain', name: 'Mountain', icon: 'triangle' },
  ];

  const filteredCities = cities?.filter((city: any) => {
    const matchesSearch = city.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         city.country.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || city.category === selectedCategory;
    return matchesSearch && matchesCategory;
  }) || [];

  const renderCategoryTab = (category: any) => (
    <TouchableOpacity
      key={category.id}
      style={[
        styles.categoryTab,
        selectedCategory === category.id && styles.activeCategoryTab
      ]}
      onPress={() => setSelectedCategory(category.id)}
    >
      <Ionicons
        name={category.icon as any}
        size={20}
        color={selectedCategory === category.id ? 'white' : '#1e40af'}
      />
      <Text style={[
        styles.categoryText,
        selectedCategory === category.id && styles.activeCategoryText
      ]}>
        {category.name}
      </Text>
    </TouchableOpacity>
  );

  const renderDestinationCard = ({ item: city }: { item: any }) => (
    <TouchableOpacity
      style={styles.destinationCard}
      onPress={() => navigation.navigate('CityDetail' as never, { city } as never)}
    >
      <Image
        source={{ uri: city.imageUrl }}
        style={styles.destinationImage}
        defaultSource={require('../../assets/placeholder-city.png')}
      />
      <View style={styles.destinationInfo}>
        <View style={styles.destinationHeader}>
          <Text style={styles.destinationName}>{city.name}</Text>
          <View style={styles.ratingContainer}>
            <Ionicons name="star" size={14} color="#f59e0b" />
            <Text style={styles.ratingText}>4.{Math.floor(Math.random() * 9) + 1}</Text>
          </View>
        </View>
        <Text style={styles.destinationCountry}>{city.country}</Text>
        <View style={styles.destinationStats}>
          <View style={styles.statChip}>
            <Ionicons name="thermometer" size={12} color="#1e40af" />
            <Text style={styles.statChipText}>{city.temperature || '--'}°C</Text>
          </View>
          <View style={styles.statChip}>
            <Ionicons name="time" size={12} color="#1e40af" />
            <Text style={styles.statChipText}>{city.timezone || 'UTC'}</Text>
          </View>
        </View>
        <Text style={styles.destinationDescription} numberOfLines={2}>
          {city.description || 'Discover this amazing destination with its unique culture, attractions, and experiences.'}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Search Header */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color="#666" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search destinations..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color="#666" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Category Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoriesContainer}
        contentContainerStyle={styles.categoriesContent}
      >
        {categories.map(renderCategoryTab)}
      </ScrollView>

      {/* Results Header */}
      <View style={styles.resultsHeader}>
        <Text style={styles.resultsText}>
          {filteredCities.length} destinations found
        </Text>
        <TouchableOpacity style={styles.filterButton}>
          <Ionicons name="options" size={20} color="#1e40af" />
        </TouchableOpacity>
      </View>

      {/* Destinations List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading destinations...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredCities}
          renderItem={renderDestinationCard}
          keyExtractor={(item) => item.id.toString()}
          style={styles.destinationsList}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.destinationsContent}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  searchContainer: {
    backgroundColor: 'white',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    paddingHorizontal: 15,
    height: 45,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: '#333',
  },
  categoriesContainer: {
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  categoriesContent: {
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  categoryTab: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f4ff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 10,
  },
  activeCategoryTab: {
    backgroundColor: '#1e40af',
  },
  categoryText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#1e40af',
  },
  activeCategoryText: {
    color: 'white',
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
  },
  resultsText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  filterButton: {
    padding: 5,
  },
  destinationsList: {
    flex: 1,
  },
  destinationsContent: {
    padding: 20,
  },
  destinationCard: {
    backgroundColor: 'white',
    borderRadius: 15,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  destinationImage: {
    width: '100%',
    height: 200,
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
  },
  destinationInfo: {
    padding: 15,
  },
  destinationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  destinationName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e40af',
    flex: 1,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    marginLeft: 4,
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  destinationCountry: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  destinationStats: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f4ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
  },
  statChipText: {
    marginLeft: 4,
    fontSize: 12,
    color: '#1e40af',
    fontWeight: '500',
  },
  destinationDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
});