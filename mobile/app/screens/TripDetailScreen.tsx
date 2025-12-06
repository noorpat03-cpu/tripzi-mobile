import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  RefreshControl,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useRoute, useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { format, parseISO, isAfter, isBefore, differenceInMinutes } from 'date-fns';
import { tripsAPI, locationAPI } from '../../services/api';
import { colors, gradients, shadows, borderRadius, spacing, typography } from '../../theme/design-tokens';
import { triggerHaptic } from '../../theme/useTheme';
import { useLocation } from '../../hooks/useLocation';

interface Booking {
  id: number;
  type: 'flight' | 'hotel' | 'train' | 'car' | 'activity';
  title: string;
  startDate: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  location?: string;
  confirmationNumber?: string;
  details?: any;
}

export default function TripDetailScreen() {
  const route = useRoute();
  const navigation = useNavigation<any>();
  const { trip: initialTrip } = route.params as { trip: any };
  const [refreshing, setRefreshing] = useState(false);
  const { isSharing, activeSessionId } = useLocation();

  const { data: trip, refetch } = useQuery(
    ['trip', initialTrip.id],
    () => tripsAPI.getById(initialTrip.id),
    { initialData: initialTrip }
  );

  const { data: bookings = [] } = useQuery(
    ['tripBookings', initialTrip.id],
    () => tripsAPI.getBookings(initialTrip.id)
  );

  // Create location sharing session for this trip
  const createSessionMutation = useMutation(
    () => locationAPI.createSession({
      name: `${trip?.name || trip?.title || 'Trip'} Location Sharing`,
      tripId: initialTrip.id,
    }),
    {
      onSuccess: (session: any) => {
        triggerHaptic('success');
        navigation.navigate('LocationSharing', { sessionId: session.id });
      },
      onError: () => {
        triggerHaptic('error');
        Alert.alert('Error', 'Failed to create location sharing session');
      },
    }
  );

  const handleLocationSharing = () => {
    triggerHaptic('medium');
    
    if (isSharing && activeSessionId) {
      // Already sharing - go to existing session
      navigation.navigate('LocationSharing', { sessionId: activeSessionId });
    } else {
      // Create new session
      Alert.alert(
        'Share Location',
        'Start sharing your location with trip participants?',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Start Sharing', 
            onPress: () => createSessionMutation.mutate(),
          },
        ]
      );
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await triggerHaptic('light');
    await refetch();
    setRefreshing(false);
  };

  const sortedBookings = [...bookings].sort((a, b) => {
    const dateA = new Date(`${a.startDate}T${a.startTime || '00:00'}`);
    const dateB = new Date(`${b.startDate}T${b.startTime || '00:00'}`);
    return dateA.getTime() - dateB.getTime();
  });

  const groupedByDate = sortedBookings.reduce((acc, booking) => {
    const date = booking.startDate;
    if (!acc[date]) acc[date] = [];
    acc[date].push(booking);
    return acc;
  }, {} as Record<string, Booking[]>);

  const renderFlightCard = (booking: Booking) => {
    const details = booking.details || {};
    const departure = details.departure || {};
    const arrival = details.arrival || {};
    const isInFlight = false; // TODO: Calculate based on times
    const status = details.flightStatus || 'scheduled';

    return (
      <TouchableOpacity 
        style={[styles.bookingCard, styles.flightCard]}
        onPress={() => triggerHaptic('light')}
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <View style={styles.bookingTypeTag}>
            <Text style={styles.bookingTypeEmoji}>✈️</Text>
            <Text style={styles.bookingTypeText}>Flight</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(status) }]}>
            <Text style={styles.statusText}>{getStatusLabel(status)}</Text>
          </View>
        </View>

        <View style={styles.flightRoute}>
          <View style={styles.flightEndpoint}>
            <Text style={styles.airportCode}>{departure.airport || 'DEP'}</Text>
            <Text style={styles.flightTime}>{formatTime(booking.startTime)}</Text>
            <Text style={styles.cityName}>{departure.city || 'Departure'}</Text>
          </View>

          <View style={styles.flightPath}>
            <View style={styles.flightLine} />
            <Ionicons name="airplane" size={20} color={colors.primary[600]} />
            <View style={styles.flightLine} />
          </View>

          <View style={[styles.flightEndpoint, styles.arrivalEndpoint]}>
            <Text style={styles.airportCode}>{arrival.airport || 'ARR'}</Text>
            <Text style={styles.flightTime}>{formatTime(booking.endTime)}</Text>
            <Text style={styles.cityName}>{arrival.city || 'Arrival'}</Text>
          </View>
        </View>

        <View style={styles.flightDetails}>
          <View style={styles.flightDetail}>
            <Ionicons name="ticket-outline" size={14} color={colors.gray[500]} />
            <Text style={styles.flightDetailText}>{details.flightNumber || 'N/A'}</Text>
          </View>
          <View style={styles.flightDetail}>
            <Ionicons name="business-outline" size={14} color={colors.gray[500]} />
            <Text style={styles.flightDetailText}>{details.airline || 'Airline'}</Text>
          </View>
          {booking.confirmationNumber && (
            <View style={styles.flightDetail}>
              <Ionicons name="document-text-outline" size={14} color={colors.gray[500]} />
              <Text style={styles.flightDetailText}>{booking.confirmationNumber}</Text>
            </View>
          )}
        </View>

        {isInFlight && (
          <View style={styles.inFlightIndicator}>
            <View style={styles.progressBar}>
              <LinearGradient
                colors={gradients.primary}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.progressFill, { width: '60%' }]}
              />
            </View>
            <Text style={styles.progressText}>In Flight • 2h 15m remaining</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderHotelCard = (booking: Booking) => {
    const details = booking.details || {};

    return (
      <TouchableOpacity 
        style={[styles.bookingCard, styles.hotelCard]}
        onPress={() => triggerHaptic('light')}
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.bookingTypeTag, { backgroundColor: colors.accent[50] }]}>
            <Text style={styles.bookingTypeEmoji}>🏨</Text>
            <Text style={[styles.bookingTypeText, { color: colors.accent[700] }]}>Hotel</Text>
          </View>
        </View>

        <Text style={styles.bookingTitle}>{booking.title}</Text>
        
        <View style={styles.hotelDates}>
          <View style={styles.hotelDate}>
            <Text style={styles.hotelDateLabel}>Check-in</Text>
            <Text style={styles.hotelDateValue}>{formatDate(booking.startDate)}</Text>
            <Text style={styles.hotelTime}>{details.checkInTime || '3:00 PM'}</Text>
          </View>
          <View style={styles.hotelDateDivider}>
            <Ionicons name="moon-outline" size={16} color={colors.gray[400]} />
            <Text style={styles.nightsText}>
              {calculateNights(booking.startDate, booking.endDate)} nights
            </Text>
          </View>
          <View style={[styles.hotelDate, styles.hotelDateRight]}>
            <Text style={styles.hotelDateLabel}>Check-out</Text>
            <Text style={styles.hotelDateValue}>{formatDate(booking.endDate)}</Text>
            <Text style={styles.hotelTime}>{details.checkOutTime || '11:00 AM'}</Text>
          </View>
        </View>

        {booking.location && (
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={14} color={colors.gray[500]} />
            <Text style={styles.locationText} numberOfLines={1}>{booking.location}</Text>
          </View>
        )}

        {booking.confirmationNumber && (
          <View style={styles.confirmationRow}>
            <Text style={styles.confirmationLabel}>Confirmation:</Text>
            <Text style={styles.confirmationValue}>{booking.confirmationNumber}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderTrainCard = (booking: Booking) => {
    const details = booking.details || {};

    return (
      <TouchableOpacity 
        style={[styles.bookingCard, styles.trainCard]}
        onPress={() => triggerHaptic('light')}
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.bookingTypeTag, { backgroundColor: '#f5f3ff' }]}>
            <Text style={styles.bookingTypeEmoji}>🚄</Text>
            <Text style={[styles.bookingTypeText, { color: '#7c3aed' }]}>Train</Text>
          </View>
        </View>

        <Text style={styles.bookingTitle}>{booking.title}</Text>
        
        <View style={styles.trainRoute}>
          <View style={styles.trainStation}>
            <View style={styles.stationDot} />
            <Text style={styles.stationName}>{details.departureStation || 'Departure'}</Text>
            <Text style={styles.stationTime}>{formatTime(booking.startTime)}</Text>
          </View>
          <View style={styles.trainLine} />
          <View style={styles.trainStation}>
            <View style={[styles.stationDot, { backgroundColor: '#7c3aed' }]} />
            <Text style={styles.stationName}>{details.arrivalStation || 'Arrival'}</Text>
            <Text style={styles.stationTime}>{formatTime(booking.endTime)}</Text>
          </View>
        </View>

        {booking.confirmationNumber && (
          <View style={styles.confirmationRow}>
            <Text style={styles.confirmationLabel}>Confirmation:</Text>
            <Text style={styles.confirmationValue}>{booking.confirmationNumber}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderCarCard = (booking: Booking) => {
    const details = booking.details || {};

    return (
      <TouchableOpacity 
        style={[styles.bookingCard, styles.carCard]}
        onPress={() => triggerHaptic('light')}
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.bookingTypeTag, { backgroundColor: '#fdf2f8' }]}>
            <Text style={styles.bookingTypeEmoji}>🚗</Text>
            <Text style={[styles.bookingTypeText, { color: '#db2777' }]}>Rental Car</Text>
          </View>
        </View>

        <Text style={styles.bookingTitle}>{booking.title || details.carType || 'Rental Car'}</Text>
        
        <View style={styles.carDates}>
          <View style={styles.carDateBlock}>
            <Text style={styles.carDateLabel}>Pick-up</Text>
            <Text style={styles.carDateValue}>{formatDate(booking.startDate)}</Text>
            <Text style={styles.carTime}>{formatTime(booking.startTime)}</Text>
            {details.pickupLocation && (
              <Text style={styles.carLocation} numberOfLines={1}>{details.pickupLocation}</Text>
            )}
          </View>
          <Ionicons name="arrow-forward" size={20} color={colors.gray[400]} />
          <View style={[styles.carDateBlock, styles.carDateRight]}>
            <Text style={styles.carDateLabel}>Drop-off</Text>
            <Text style={styles.carDateValue}>{formatDate(booking.endDate)}</Text>
            <Text style={styles.carTime}>{formatTime(booking.endTime)}</Text>
            {details.dropoffLocation && (
              <Text style={styles.carLocation} numberOfLines={1}>{details.dropoffLocation}</Text>
            )}
          </View>
        </View>

        {booking.confirmationNumber && (
          <View style={styles.confirmationRow}>
            <Text style={styles.confirmationLabel}>Confirmation:</Text>
            <Text style={styles.confirmationValue}>{booking.confirmationNumber}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderActivityCard = (booking: Booking) => {
    return (
      <TouchableOpacity 
        style={[styles.bookingCard, styles.activityCard]}
        onPress={() => triggerHaptic('light')}
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.bookingTypeTag, { backgroundColor: colors.success[50] }]}>
            <Text style={styles.bookingTypeEmoji}>🎯</Text>
            <Text style={[styles.bookingTypeText, { color: colors.success[700] }]}>Activity</Text>
          </View>
        </View>

        <Text style={styles.bookingTitle}>{booking.title}</Text>
        
        <View style={styles.activityDetails}>
          {booking.startTime && (
            <View style={styles.activityDetail}>
              <Ionicons name="time-outline" size={14} color={colors.gray[500]} />
              <Text style={styles.activityDetailText}>{formatTime(booking.startTime)}</Text>
            </View>
          )}
          {booking.location && (
            <View style={styles.activityDetail}>
              <Ionicons name="location-outline" size={14} color={colors.gray[500]} />
              <Text style={styles.activityDetailText} numberOfLines={1}>{booking.location}</Text>
            </View>
          )}
        </View>

        {booking.confirmationNumber && (
          <View style={styles.confirmationRow}>
            <Text style={styles.confirmationLabel}>Confirmation:</Text>
            <Text style={styles.confirmationValue}>{booking.confirmationNumber}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderBookingCard = (booking: Booking) => {
    switch (booking.type) {
      case 'flight':
        return renderFlightCard(booking);
      case 'hotel':
        return renderHotelCard(booking);
      case 'train':
        return renderTrainCard(booking);
      case 'car':
        return renderCarCard(booking);
      case 'activity':
      default:
        return renderActivityCard(booking);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Trip Header */}
        <LinearGradient
          colors={gradients.primary}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <Text style={styles.tripName}>{trip?.name || trip?.title}</Text>
          <Text style={styles.tripDates}>
            {formatDate(trip?.startDate)} - {formatDate(trip?.endDate)}
          </Text>
          <View style={styles.headerActions}>
            {trip?.cityName && (
              <View style={styles.locationBadge}>
                <Ionicons name="location" size={14} color="white" />
                <Text style={styles.locationBadgeText}>{trip.cityName}</Text>
              </View>
            )}
            <TouchableOpacity
              style={[
                styles.shareLocationButton,
                isSharing && styles.shareLocationButtonActive,
              ]}
              onPress={handleLocationSharing}
            >
              <Ionicons 
                name={isSharing ? 'location' : 'location-outline'} 
                size={16} 
                color={isSharing ? colors.success[500] : 'white'} 
              />
              <Text style={[
                styles.shareLocationButtonText,
                isSharing && styles.shareLocationButtonTextActive,
              ]}>
                {isSharing ? 'Sharing' : 'Share Location'}
              </Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Bookings by Date */}
        <View style={styles.bookingsContainer}>
          {Object.keys(groupedByDate).length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="calendar-outline" size={48} color={colors.gray[300]} />
              <Text style={styles.emptyTitle}>No bookings yet</Text>
              <Text style={styles.emptySubtitle}>
                Add flights, hotels, and activities to your trip
              </Text>
            </View>
          ) : (
            Object.entries(groupedByDate).map(([date, dateBookings]) => (
              <View key={date} style={styles.dateGroup}>
                <View style={styles.dateHeader}>
                  <Text style={styles.dateText}>{formatDateLong(date)}</Text>
                  <Text style={styles.bookingsCount}>
                    {dateBookings.length} {dateBookings.length === 1 ? 'booking' : 'bookings'}
                  </Text>
                </View>
                {dateBookings.map((booking) => (
                  <View key={booking.id} style={styles.bookingWrapper}>
                    {renderBookingCard(booking)}
                  </View>
                ))}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// Helper functions
const formatTime = (time?: string) => {
  if (!time) return '--:--';
  try {
    const [hours, minutes] = time.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
  } catch {
    return time;
  }
};

const formatDate = (date?: string) => {
  if (!date) return '';
  try {
    return format(parseISO(date), 'MMM d');
  } catch {
    return date;
  }
};

const formatDateLong = (date: string) => {
  try {
    return format(parseISO(date), 'EEEE, MMMM d');
  } catch {
    return date;
  }
};

const calculateNights = (start?: string, end?: string) => {
  if (!start || !end) return 1;
  try {
    const startDate = parseISO(start);
    const endDate = parseISO(end);
    return Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  } catch {
    return 1;
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'onTime':
    case 'on_time':
      return colors.success[500];
    case 'delayed':
      return colors.warning[500];
    case 'cancelled':
      return colors.danger[500];
    case 'inFlight':
    case 'in_flight':
      return colors.primary[500];
    case 'landed':
      return colors.success[600];
    default:
      return colors.gray[400];
  }
};

const getStatusLabel = (status: string) => {
  switch (status) {
    case 'onTime':
    case 'on_time':
      return 'On Time';
    case 'delayed':
      return 'Delayed';
    case 'cancelled':
      return 'Cancelled';
    case 'inFlight':
    case 'in_flight':
      return 'In Flight';
    case 'landed':
      return 'Landed';
    default:
      return 'Scheduled';
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  header: {
    padding: spacing[6],
    paddingTop: spacing[8],
    paddingBottom: spacing[8],
  },
  tripName: {
    ...typography.styles.title1,
    color: 'white',
    marginBottom: spacing[1],
  },
  tripDates: {
    ...typography.styles.headline,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: spacing[3],
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginTop: spacing[2],
  },
  locationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1.5],
    borderRadius: borderRadius.full,
  },
  locationBadgeText: {
    ...typography.styles.subheadline,
    color: 'white',
    marginLeft: spacing[1],
  },
  shareLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1.5],
    borderRadius: borderRadius.full,
    gap: spacing[1.5],
  },
  shareLocationButtonActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
  },
  shareLocationButtonText: {
    ...typography.styles.caption1,
    color: 'white',
    fontWeight: '600',
  },
  shareLocationButtonTextActive: {
    color: colors.success[600],
  },
  bookingsContainer: {
    padding: spacing[5],
  },
  dateGroup: {
    marginBottom: spacing[6],
  },
  dateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[3],
  },
  dateText: {
    ...typography.styles.headline,
    color: colors.text.primary,
  },
  bookingsCount: {
    ...typography.styles.caption1,
    color: colors.text.tertiary,
  },
  bookingWrapper: {
    marginBottom: spacing[3],
  },
  bookingCard: {
    backgroundColor: 'white',
    borderRadius: borderRadius.xl,
    padding: spacing[4],
    ...shadows.md,
  },
  flightCard: {
    borderLeftWidth: 4,
    borderLeftColor: colors.primary[500],
  },
  hotelCard: {
    borderLeftWidth: 4,
    borderLeftColor: colors.accent[500],
  },
  trainCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#7c3aed',
  },
  carCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#db2777',
  },
  activityCard: {
    borderLeftWidth: 4,
    borderLeftColor: colors.success[500],
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing[3],
  },
  bookingTypeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary[50],
    paddingHorizontal: spacing[2.5],
    paddingVertical: spacing[1],
    borderRadius: borderRadius.full,
  },
  bookingTypeEmoji: {
    fontSize: 12,
    marginRight: spacing[1],
  },
  bookingTypeText: {
    ...typography.styles.caption1,
    fontWeight: '600',
    color: colors.primary[700],
  },
  statusBadge: {
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[0.5],
    borderRadius: borderRadius.full,
  },
  statusText: {
    ...typography.styles.caption2,
    color: 'white',
    fontWeight: '600',
  },
  bookingTitle: {
    ...typography.styles.headline,
    color: colors.text.primary,
    marginBottom: spacing[3],
  },
  flightRoute: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing[4],
  },
  flightEndpoint: {
    alignItems: 'flex-start',
  },
  arrivalEndpoint: {
    alignItems: 'flex-end',
  },
  airportCode: {
    ...typography.styles.title2,
    color: colors.text.primary,
  },
  flightTime: {
    ...typography.styles.headline,
    color: colors.primary[600],
    marginTop: spacing[0.5],
  },
  cityName: {
    ...typography.styles.caption1,
    color: colors.text.tertiary,
    marginTop: spacing[0.5],
  },
  flightPath: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[3],
  },
  flightLine: {
    flex: 1,
    height: 2,
    backgroundColor: colors.gray[200],
  },
  flightDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[3],
  },
  flightDetail: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flightDetailText: {
    ...typography.styles.caption1,
    color: colors.text.secondary,
    marginLeft: spacing[1],
  },
  inFlightIndicator: {
    marginTop: spacing[4],
    paddingTop: spacing[3],
    borderTopWidth: 1,
    borderTopColor: colors.gray[100],
  },
  progressBar: {
    height: 4,
    backgroundColor: colors.gray[100],
    borderRadius: borderRadius.full,
    overflow: 'hidden',
    marginBottom: spacing[2],
  },
  progressFill: {
    height: '100%',
    borderRadius: borderRadius.full,
  },
  progressText: {
    ...typography.styles.caption1,
    color: colors.primary[600],
    textAlign: 'center',
  },
  hotelDates: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing[3],
  },
  hotelDate: {
    flex: 1,
  },
  hotelDateRight: {
    alignItems: 'flex-end',
  },
  hotelDateLabel: {
    ...typography.styles.caption1,
    color: colors.text.tertiary,
    marginBottom: spacing[0.5],
  },
  hotelDateValue: {
    ...typography.styles.headline,
    color: colors.text.primary,
  },
  hotelTime: {
    ...typography.styles.caption1,
    color: colors.accent[600],
    marginTop: spacing[0.5],
  },
  hotelDateDivider: {
    alignItems: 'center',
    paddingHorizontal: spacing[3],
  },
  nightsText: {
    ...typography.styles.caption2,
    color: colors.text.tertiary,
    marginTop: spacing[1],
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing[2],
  },
  locationText: {
    ...typography.styles.caption1,
    color: colors.text.secondary,
    marginLeft: spacing[1],
    flex: 1,
  },
  confirmationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing[3],
    borderTopWidth: 1,
    borderTopColor: colors.gray[100],
  },
  confirmationLabel: {
    ...typography.styles.caption1,
    color: colors.text.tertiary,
    marginRight: spacing[1],
  },
  confirmationValue: {
    ...typography.styles.caption1,
    color: colors.primary[600],
    fontWeight: '600',
  },
  trainRoute: {
    marginBottom: spacing[3],
  },
  trainStation: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[2],
  },
  stationDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.gray[400],
    marginRight: spacing[3],
  },
  stationName: {
    ...typography.styles.subheadline,
    color: colors.text.primary,
    flex: 1,
  },
  stationTime: {
    ...typography.styles.headline,
    color: '#7c3aed',
  },
  trainLine: {
    width: 2,
    height: 20,
    backgroundColor: colors.gray[200],
    marginLeft: 4,
  },
  carDates: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing[3],
  },
  carDateBlock: {
    flex: 1,
  },
  carDateRight: {
    alignItems: 'flex-end',
  },
  carDateLabel: {
    ...typography.styles.caption1,
    color: colors.text.tertiary,
    marginBottom: spacing[0.5],
  },
  carDateValue: {
    ...typography.styles.headline,
    color: colors.text.primary,
  },
  carTime: {
    ...typography.styles.caption1,
    color: '#db2777',
    marginTop: spacing[0.5],
  },
  carLocation: {
    ...typography.styles.caption2,
    color: colors.text.tertiary,
    marginTop: spacing[1],
  },
  activityDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[3],
    marginBottom: spacing[3],
  },
  activityDetail: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activityDetailText: {
    ...typography.styles.caption1,
    color: colors.text.secondary,
    marginLeft: spacing[1],
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing[16],
  },
  emptyTitle: {
    ...typography.styles.title3,
    color: colors.text.secondary,
    marginTop: spacing[4],
  },
  emptySubtitle: {
    ...typography.styles.subheadline,
    color: colors.text.tertiary,
    marginTop: spacing[2],
    textAlign: 'center',
  },
});
