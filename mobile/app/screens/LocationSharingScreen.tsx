import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Alert,
  Animated,
  Dimensions,
  Platform,
  ActivityIndicator,
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRoute, useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { format } from 'date-fns';
import { locationAPI } from '../../services/api';
import { useLocation } from '../../hooks/useLocation';
import { useAuth } from '../../hooks/useAuth';
import { colors, gradients, shadows, borderRadius, spacing, typography } from '../../theme/design-tokens';
import { triggerHaptic } from '../../theme/useTheme';

const { width, height } = Dimensions.get('window');
const ASPECT_RATIO = width / height;
const LATITUDE_DELTA = 0.02;
const LONGITUDE_DELTA = LATITUDE_DELTA * ASPECT_RATIO;

interface Participant {
  id: string;
  name: string;
  email: string;
  profileImageUrl?: string;
  location?: {
    latitude: number;
    longitude: number;
    accuracy?: number;
    timestamp: number;
    isStale?: boolean;
  };
  isOnline: boolean;
  batteryLevel?: number;
}

interface Session {
  id: string;
  name: string;
  createdBy: string;
  createdAt: string;
  expiresAt?: string;
  tripId?: number;
  participants: Participant[];
}

export default function LocationSharingScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { 
    location, 
    isSharing, 
    startSharing, 
    stopSharing, 
    hasBackgroundPermission,
    requestBackgroundPermission,
  } = useLocation();
  
  const { sessionId } = (route.params as { sessionId?: string }) || {};
  
  const mapRef = useRef<MapView>(null);
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);
  const bottomSheetAnim = useRef(new Animated.Value(0)).current;

  // Fetch session data with polling
  const { data: session, isLoading, error } = useQuery<Session>(
    ['locationSession', sessionId],
    () => locationAPI.getSession(sessionId!),
    {
      enabled: !!sessionId,
      refetchInterval: 5000, // Poll every 5 seconds
    }
  );

  // Fetch member locations with polling
  const { data: members = [] } = useQuery<Participant[]>(
    ['locationMembers', sessionId],
    () => locationAPI.getSessionMembers(sessionId!),
    {
      enabled: !!sessionId,
      refetchInterval: 3000, // Poll every 3 seconds for fresh locations
    }
  );

  // Start sharing mutation
  const startSharingMutation = useMutation(
    () => {
      if (!sessionId) throw new Error('No session ID');
      return startSharing(sessionId);
    },
    {
      onSuccess: () => {
        triggerHaptic('success');
        queryClient.invalidateQueries(['locationMembers', sessionId]);
      },
      onError: (err) => {
        triggerHaptic('error');
        Alert.alert('Error', 'Failed to start sharing your location');
      },
    }
  );

  // Stop sharing mutation
  const stopSharingMutation = useMutation(
    () => stopSharing(),
    {
      onSuccess: () => {
        triggerHaptic('medium');
        queryClient.invalidateQueries(['locationMembers', sessionId]);
      },
    }
  );

  // Send "I'm Here" alert
  const sendImHereMutation = useMutation(
    () => locationAPI.sendImHereAlert(sessionId!),
    {
      onSuccess: () => {
        triggerHaptic('success');
        Alert.alert('Sent!', 'Your "I\'m Here" alert has been sent to all participants.');
      },
    }
  );

  // Fit map to show all participants
  const fitToMarkers = useCallback(() => {
    if (!mapRef.current || members.length === 0) return;

    const coordinates = members
      .filter(m => m.location)
      .map(m => ({
        latitude: m.location!.latitude,
        longitude: m.location!.longitude,
      }));

    if (location) {
      coordinates.push({
        latitude: location.latitude,
        longitude: location.longitude,
      });
    }

    if (coordinates.length > 0) {
      mapRef.current.fitToCoordinates(coordinates, {
        edgePadding: { top: 100, right: 50, bottom: 200, left: 50 },
        animated: true,
      });
    }
  }, [members, location]);

  useEffect(() => {
    if (isMapReady && members.length > 0) {
      setTimeout(fitToMarkers, 500);
    }
  }, [isMapReady, members.length]);

  // Show participant details
  const showParticipantDetails = (participant: Participant) => {
    setSelectedParticipant(participant);
    triggerHaptic('light');
    Animated.spring(bottomSheetAnim, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  const hideParticipantDetails = () => {
    Animated.timing(bottomSheetAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setSelectedParticipant(null));
  };

  // Get marker color based on staleness
  const getMarkerColor = (participant: Participant) => {
    if (!participant.location) return colors.gray[400];
    if (participant.location.isStale) return colors.warning[500];
    return participant.id === user?.id ? colors.primary[500] : colors.accent[500];
  };

  // Format timestamp to relative time
  const formatLastSeen = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return format(new Date(timestamp), 'MMM d, h:mm a');
  };

  const handleToggleSharing = async () => {
    if (isSharing) {
      Alert.alert(
        'Stop Sharing?',
        'Others will no longer see your location.',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Stop Sharing', 
            style: 'destructive',
            onPress: () => stopSharingMutation.mutate(),
          },
        ]
      );
    } else {
      // Check for background permission first
      if (!hasBackgroundPermission) {
        const granted = await requestBackgroundPermission();
        if (!granted) {
          Alert.alert(
            'Background Location Required',
            'To share your location continuously, please allow "Always" location access in Settings.',
            [{ text: 'OK' }]
          );
          return;
        }
      }
      startSharingMutation.mutate();
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary[500]} />
        <Text style={styles.loadingText}>Loading session...</Text>
      </SafeAreaView>
    );
  }

  if (error || !session) {
    return (
      <SafeAreaView style={styles.errorContainer}>
        <Ionicons name="warning-outline" size={64} color={colors.danger[500]} />
        <Text style={styles.errorTitle}>Session Not Found</Text>
        <Text style={styles.errorSubtitle}>This location sharing session may have ended.</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Map */}
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_DEFAULT}
        showsUserLocation={true}
        showsMyLocationButton={false}
        onMapReady={() => setIsMapReady(true)}
        initialRegion={{
          latitude: location?.latitude || 37.7749,
          longitude: location?.longitude || -122.4194,
          latitudeDelta: LATITUDE_DELTA,
          longitudeDelta: LONGITUDE_DELTA,
        }}
      >
        {/* Participant markers */}
        {members.map((participant) => {
          if (!participant.location || participant.id === user?.id) return null;
          
          return (
            <Marker
              key={participant.id}
              coordinate={{
                latitude: participant.location.latitude,
                longitude: participant.location.longitude,
              }}
              onPress={() => showParticipantDetails(participant)}
            >
              <View style={[
                styles.markerContainer,
                { borderColor: getMarkerColor(participant) },
                participant.location.isStale && styles.staleMarker,
              ]}>
                <View style={[
                  styles.markerInner,
                  { backgroundColor: getMarkerColor(participant) },
                ]}>
                  <Text style={styles.markerInitial}>
                    {participant.name?.charAt(0).toUpperCase() || '?'}
                  </Text>
                </View>
                {participant.location.isStale && (
                  <View style={styles.staleBadge}>
                    <Ionicons name="time-outline" size={10} color="white" />
                  </View>
                )}
              </View>
            </Marker>
          );
        })}
      </MapView>

      {/* Header overlay */}
      <View style={styles.headerOverlay}>
        <TouchableOpacity
          style={styles.headerBackButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text.primary} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.sessionName} numberOfLines={1}>{session.name}</Text>
          <Text style={styles.participantCount}>
            {members.length} participant{members.length !== 1 ? 's' : ''}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.headerRefitButton}
          onPress={fitToMarkers}
        >
          <Ionicons name="scan-outline" size={24} color={colors.text.primary} />
        </TouchableOpacity>
      </View>

      {/* Bottom panel */}
      <View style={styles.bottomPanel}>
        {/* Participants list */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          style={styles.participantsList}
          contentContainerStyle={styles.participantsContent}
        >
          {members.map((participant) => (
            <TouchableOpacity
              key={participant.id}
              style={[
                styles.participantChip,
                participant.id === user?.id && styles.myParticipantChip,
              ]}
              onPress={() => showParticipantDetails(participant)}
            >
              <View style={[
                styles.participantAvatar,
                { backgroundColor: getMarkerColor(participant) },
              ]}>
                <Text style={styles.participantAvatarText}>
                  {participant.name?.charAt(0).toUpperCase() || '?'}
                </Text>
              </View>
              <View style={styles.participantInfo}>
                <Text style={styles.participantName} numberOfLines={1}>
                  {participant.id === user?.id ? 'You' : participant.name?.split(' ')[0]}
                </Text>
                <Text style={styles.participantStatus}>
                  {participant.location 
                    ? formatLastSeen(participant.location.timestamp)
                    : 'No location'
                  }
                </Text>
              </View>
              {participant.batteryLevel !== undefined && participant.batteryLevel < 20 && (
                <View style={styles.lowBatteryBadge}>
                  <Ionicons name="battery-dead" size={12} color={colors.danger[500]} />
                </View>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Action buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={[
              styles.shareButton,
              isSharing && styles.shareButtonActive,
            ]}
            onPress={handleToggleSharing}
          >
            <LinearGradient
              colors={isSharing ? [colors.success[500], colors.success[600]] : gradients.primary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.shareButtonGradient}
            >
              <Ionicons 
                name={isSharing ? 'location' : 'location-outline'} 
                size={20} 
                color="white" 
              />
              <Text style={styles.shareButtonText}>
                {isSharing ? 'Sharing On' : 'Share Location'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.imHereButton}
            onPress={() => sendImHereMutation.mutate()}
            disabled={sendImHereMutation.isLoading}
          >
            <Ionicons name="hand-left" size={20} color={colors.primary[600]} />
            <Text style={styles.imHereText}>I'm Here</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Participant detail sheet */}
      {selectedParticipant && (
        <Animated.View
          style={[
            styles.detailSheet,
            {
              transform: [{
                translateY: bottomSheetAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [300, 0],
                }),
              }],
            },
          ]}
        >
          <TouchableOpacity
            style={styles.detailSheetHandle}
            onPress={hideParticipantDetails}
          >
            <View style={styles.handleBar} />
          </TouchableOpacity>
          
          <View style={styles.detailContent}>
            <View style={[
              styles.detailAvatar,
              { backgroundColor: getMarkerColor(selectedParticipant) },
            ]}>
              <Text style={styles.detailAvatarText}>
                {selectedParticipant.name?.charAt(0).toUpperCase() || '?'}
              </Text>
            </View>
            
            <Text style={styles.detailName}>{selectedParticipant.name}</Text>
            <Text style={styles.detailEmail}>{selectedParticipant.email}</Text>
            
            {selectedParticipant.location && (
              <View style={styles.detailLocationInfo}>
                <View style={styles.detailLocationRow}>
                  <Ionicons name="time-outline" size={16} color={colors.text.secondary} />
                  <Text style={styles.detailLocationText}>
                    Last seen {formatLastSeen(selectedParticipant.location.timestamp)}
                  </Text>
                </View>
                {selectedParticipant.location.accuracy && (
                  <View style={styles.detailLocationRow}>
                    <Ionicons name="navigate-outline" size={16} color={colors.text.secondary} />
                    <Text style={styles.detailLocationText}>
                      Accuracy: ±{Math.round(selectedParticipant.location.accuracy)}m
                    </Text>
                  </View>
                )}
                {selectedParticipant.batteryLevel !== undefined && (
                  <View style={styles.detailLocationRow}>
                    <Ionicons 
                      name={selectedParticipant.batteryLevel > 20 ? 'battery-half' : 'battery-dead'} 
                      size={16} 
                      color={selectedParticipant.batteryLevel > 20 ? colors.text.secondary : colors.danger[500]} 
                    />
                    <Text style={styles.detailLocationText}>
                      Battery: {selectedParticipant.batteryLevel}%
                    </Text>
                  </View>
                )}
              </View>
            )}
            
            <TouchableOpacity
              style={styles.detailCenterButton}
              onPress={() => {
                if (selectedParticipant.location && mapRef.current) {
                  mapRef.current.animateToRegion({
                    latitude: selectedParticipant.location.latitude,
                    longitude: selectedParticipant.location.longitude,
                    latitudeDelta: 0.01,
                    longitudeDelta: 0.01 * ASPECT_RATIO,
                  });
                  hideParticipantDetails();
                }
              }}
            >
              <Ionicons name="locate" size={18} color={colors.primary[600]} />
              <Text style={styles.detailCenterText}>Center on Map</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.secondary,
  },
  loadingText: {
    ...typography.styles.body,
    color: colors.text.secondary,
    marginTop: spacing[4],
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.secondary,
    padding: spacing[6],
  },
  errorTitle: {
    ...typography.styles.title2,
    color: colors.text.primary,
    marginTop: spacing[4],
  },
  errorSubtitle: {
    ...typography.styles.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: spacing[2],
  },
  backButton: {
    marginTop: spacing[6],
    paddingHorizontal: spacing[6],
    paddingVertical: spacing[3],
    backgroundColor: colors.primary[500],
    borderRadius: borderRadius.full,
  },
  backButtonText: {
    ...typography.styles.headline,
    color: 'white',
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  headerOverlay: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 20,
    left: spacing[4],
    right: spacing[4],
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: borderRadius.xl,
    padding: spacing[3],
    ...shadows.lg,
  },
  headerBackButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.gray[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerContent: {
    flex: 1,
    marginHorizontal: spacing[3],
  },
  sessionName: {
    ...typography.styles.headline,
    color: colors.text.primary,
  },
  participantCount: {
    ...typography.styles.caption1,
    color: colors.text.tertiary,
  },
  headerRefitButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.gray[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomPanel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'white',
    borderTopLeftRadius: borderRadius['2xl'],
    borderTopRightRadius: borderRadius['2xl'],
    paddingTop: spacing[4],
    paddingBottom: Platform.OS === 'ios' ? 34 : spacing[4],
    ...shadows.xl,
  },
  participantsList: {
    maxHeight: 80,
  },
  participantsContent: {
    paddingHorizontal: spacing[4],
    gap: spacing[3],
  },
  participantChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gray[50],
    borderRadius: borderRadius.xl,
    padding: spacing[2],
    paddingRight: spacing[4],
    marginRight: spacing[3],
  },
  myParticipantChip: {
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[200],
  },
  participantAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  participantAvatarText: {
    ...typography.styles.headline,
    color: 'white',
  },
  participantInfo: {
    marginLeft: spacing[2],
  },
  participantName: {
    ...typography.styles.subheadline,
    fontWeight: '600',
    color: colors.text.primary,
  },
  participantStatus: {
    ...typography.styles.caption2,
    color: colors.text.tertiary,
  },
  lowBatteryBadge: {
    marginLeft: spacing[2],
  },
  actionButtons: {
    flexDirection: 'row',
    paddingHorizontal: spacing[4],
    paddingTop: spacing[4],
    gap: spacing[3],
  },
  shareButton: {
    flex: 1,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
  },
  shareButtonActive: {},
  shareButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing[4],
    gap: spacing[2],
  },
  shareButtonText: {
    ...typography.styles.headline,
    color: 'white',
  },
  imHereButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing[4],
    paddingHorizontal: spacing[5],
    backgroundColor: colors.primary[50],
    borderRadius: borderRadius.xl,
    gap: spacing[2],
  },
  imHereText: {
    ...typography.styles.headline,
    color: colors.primary[600],
  },
  markerContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    ...shadows.md,
  },
  staleMarker: {
    opacity: 0.8,
  },
  markerInner: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerInitial: {
    ...typography.styles.headline,
    color: 'white',
  },
  staleBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.warning[500],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  detailSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'white',
    borderTopLeftRadius: borderRadius['3xl'],
    borderTopRightRadius: borderRadius['3xl'],
    paddingBottom: Platform.OS === 'ios' ? 34 : spacing[4],
    ...shadows['2xl'],
  },
  detailSheetHandle: {
    alignItems: 'center',
    paddingVertical: spacing[3],
  },
  handleBar: {
    width: 40,
    height: 4,
    backgroundColor: colors.gray[300],
    borderRadius: 2,
  },
  detailContent: {
    alignItems: 'center',
    paddingHorizontal: spacing[6],
    paddingBottom: spacing[4],
  },
  detailAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[3],
  },
  detailAvatarText: {
    ...typography.styles.title1,
    color: 'white',
  },
  detailName: {
    ...typography.styles.title2,
    color: colors.text.primary,
  },
  detailEmail: {
    ...typography.styles.subheadline,
    color: colors.text.secondary,
    marginTop: spacing[1],
  },
  detailLocationInfo: {
    width: '100%',
    marginTop: spacing[4],
    padding: spacing[4],
    backgroundColor: colors.gray[50],
    borderRadius: borderRadius.xl,
    gap: spacing[2],
  },
  detailLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  detailLocationText: {
    ...typography.styles.subheadline,
    color: colors.text.secondary,
  },
  detailCenterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing[4],
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[5],
    backgroundColor: colors.primary[50],
    borderRadius: borderRadius.full,
    gap: spacing[2],
  },
  detailCenterText: {
    ...typography.styles.headline,
    color: colors.primary[600],
  },
});
