import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { tripsAPI } from '../../services/api';
import { format, parseISO, isAfter } from 'date-fns';

export default function TripsScreen() {
  const navigation = useNavigation();
  const [selectedTab, setSelectedTab] = useState('upcoming');

  const { data: trips, isLoading } = useQuery('trips', tripsAPI.getAll);

  const now = new Date();
  const upcomingTrips = trips?.filter((trip: any) => 
    isAfter(parseISO(trip.startDate), now)
  ) || [];
  const pastTrips = trips?.filter((trip: any) => 
    !isAfter(parseISO(trip.startDate), now)
  ) || [];

  const displayTrips = selectedTab === 'upcoming' ? upcomingTrips : pastTrips;

  const renderTripCard = ({ item: trip }: { item: any }) => (
    <TouchableOpacity
      style={styles.tripCard}
      onPress={() => navigation.navigate('TripDetail' as never, { trip } as never)}
    >
      <View style={styles.tripHeader}>
        <View style={styles.tripInfo}>
          <Text style={styles.tripTitle}>{trip.title}</Text>
          <Text style={styles.tripDates}>
            {format(parseISO(trip.startDate), 'MMM dd')} - {format(parseISO(trip.endDate), 'MMM dd, yyyy')}
          </Text>
        </View>
        <View style={styles.tripStatus}>
          <View style={[
            styles.statusBadge,
            { backgroundColor: selectedTab === 'upcoming' ? '#10b981' : '#6b7280' }
          ]}>
            <Text style={styles.statusText}>
              {selectedTab === 'upcoming' ? 'Upcoming' : 'Completed'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.tripDetails}>
        <View style={styles.detailItem}>
          <Ionicons name="location" size={16} color="#666" />
          <Text style={styles.detailText}>{trip.destination || 'Multiple Cities'}</Text>
        </View>
        <View style={styles.detailItem}>
          <Ionicons name="time" size={16} color="#666" />
          <Text style={styles.detailText}>
            {Math.ceil((parseISO(trip.endDate).getTime() - parseISO(trip.startDate).getTime()) / (1000 * 60 * 60 * 24))} days
          </Text>
        </View>
        <View style={styles.detailItem}>
          <Ionicons name="wallet" size={16} color="#666" />
          <Text style={styles.detailText}>{trip.totalCost || 'Budget TBD'}</Text>
        </View>
      </View>

      {trip.activities && trip.activities.length > 0 && (
        <View style={styles.activitiesPreview}>
          <Text style={styles.activitiesCount}>
            {trip.activities.length} planned activities
          </Text>
          <View style={styles.activityIcons}>
            {trip.activities.slice(0, 3).map((activity: any, index: number) => (
              <View key={index} style={styles.activityIcon}>
                <Ionicons 
                  name={getActivityIcon(activity.type)} 
                  size={14} 
                  color="#1e40af" 
                />
              </View>
            ))}
            {trip.activities.length > 3 && (
              <Text style={styles.moreActivities}>+{trip.activities.length - 3}</Text>
            )}
          </View>
        </View>
      )}
    </TouchableOpacity>
  );

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'destination': return 'location';
      case 'restaurant': return 'restaurant';
      case 'activity': return 'play';
      default: return 'calendar';
    }
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons 
        name={selectedTab === 'upcoming' ? 'calendar-outline' : 'checkmark-circle-outline'} 
        size={64} 
        color="#ccc" 
      />
      <Text style={styles.emptyTitle}>
        {selectedTab === 'upcoming' ? 'No upcoming trips' : 'No past trips'}
      </Text>
      <Text style={styles.emptySubtitle}>
        {selectedTab === 'upcoming' 
          ? 'Start planning your next adventure!' 
          : 'Your completed trips will appear here'
        }
      </Text>
      {selectedTab === 'upcoming' && (
        <TouchableOpacity 
          style={styles.planTripButton}
          onPress={() => navigation.navigate('AI Assistant' as never)}
        >
          <Text style={styles.planTripText}>Plan New Trip</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Trips</Text>
        <TouchableOpacity 
          style={styles.addButton}
          onPress={() => navigation.navigate('AI Assistant' as never)}
        >
          <Ionicons name="add" size={24} color="white" />
        </TouchableOpacity>
      </View>

      {/* Tab Selector */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, selectedTab === 'upcoming' && styles.activeTab]}
          onPress={() => setSelectedTab('upcoming')}
        >
          <Text style={[styles.tabText, selectedTab === 'upcoming' && styles.activeTabText]}>
            Upcoming ({upcomingTrips.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, selectedTab === 'past' && styles.activeTab]}
          onPress={() => setSelectedTab('past')}
        >
          <Text style={[styles.tabText, selectedTab === 'past' && styles.activeTabText]}>
            Past ({pastTrips.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Trips List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading trips...</Text>
        </View>
      ) : displayTrips.length === 0 ? (
        renderEmptyState()
      ) : (
        <FlatList
          data={displayTrips}
          renderItem={renderTripCard}
          keyExtractor={(item) => item.id.toString()}
          style={styles.tripsList}
          contentContainerStyle={styles.tripsContent}
          showsVerticalScrollIndicator={false}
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e40af',
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1e40af',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  tab: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#1e40af',
  },
  tabText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  activeTabText: {
    color: '#1e40af',
  },
  tripsList: {
    flex: 1,
  },
  tripsContent: {
    padding: 20,
  },
  tripCard: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 15,
  },
  tripInfo: {
    flex: 1,
  },
  tripTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e40af',
    marginBottom: 5,
  },
  tripDates: {
    fontSize: 14,
    color: '#666',
  },
  tripStatus: {
    marginLeft: 10,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'white',
  },
  tripDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  detailText: {
    marginLeft: 5,
    fontSize: 12,
    color: '#666',
  },
  activitiesPreview: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  activitiesCount: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  activityIcons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activityIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#f0f4ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 5,
  },
  moreActivities: {
    marginLeft: 8,
    fontSize: 12,
    color: '#666',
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
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 20,
    marginBottom: 10,
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 30,
  },
  planTripButton: {
    backgroundColor: '#1e40af',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
  },
  planTripText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});