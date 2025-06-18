# Purvice Deployment Checklist

## Pre-Deployment Preparation

### 1. Environment Variables Setup
- [ ] DATABASE_URL configured for production PostgreSQL
- [ ] VITE_FIREBASE_API_KEY set correctly
- [ ] VITE_FIREBASE_PROJECT_ID = "purvice-travel"
- [ ] VITE_FIREBASE_APP_ID configured
- [ ] SESSION_SECRET generated (secure random string)
- [ ] GOOGLE_PLACES_API_KEY configured
- [ ] OPENROUTER_API_KEY for AI features
- [ ] NODE_ENV=production

### 2. Firebase Console Configuration (Post-Deployment)
Once deployed with stable domain (e.g., purvice-travel.replit.app):

#### Firebase Authentication Settings
1. Go to: https://console.firebase.google.com/project/purvice-travel/authentication/settings
2. Navigate to: Authentication → Settings → Authorized domains
3. Add production domain: `purvice-travel.replit.app`
4. Remove development domains if desired

### 3. Google Cloud Console OAuth Setup
1. Go to: https://console.cloud.google.com/apis/credentials
2. Find OAuth 2.0 client ID: `1082398086378-r0kt56p3s267v38k2p6hqcfjcned7nr2.apps.googleusercontent.com`
3. Under "Authorized JavaScript origins", add: `https://purvice-travel.replit.app`
4. Save configuration

### 4. Application Features Verification
- [ ] Google OAuth authentication working
- [ ] Email authentication working
- [ ] Profile page functional
- [ ] AI Travel Companion operational
- [ ] Google Places API integration active
- [ ] Currency conversion working
- [ ] Weather data retrieval functional
- [ ] Itinerary management system working

### 5. Performance Optimization
- [ ] Database connection pooling configured
- [ ] Static assets optimized via Vite build
- [ ] Environment-specific configurations active

## Post-Deployment Tasks

### 1. Domain Configuration
- [ ] Verify stable `.replit.app` domain received
- [ ] Update Firebase authorized domains
- [ ] Update Google OAuth authorized origins
- [ ] Test OAuth flow with production domain

### 2. Feature Testing
- [ ] Test Google sign-in flow
- [ ] Test email authentication
- [ ] Verify profile page functionality
- [ ] Test AI features and API integrations
- [ ] Verify responsive design on mobile/desktop

### 3. Monitoring Setup
- [ ] Verify error logging functionality
- [ ] Monitor API rate limits and quotas
- [ ] Check database connection stability

## Benefits of Stable Domain
- ✅ One-time OAuth configuration
- ✅ No more manual domain updates in Firebase
- ✅ Professional user experience
- ✅ Consistent authentication flow
- ✅ Simplified development workflow

## Notes
- Current development domain requires manual updates on each restart
- Production deployment eliminates this overhead
- All authentication and OAuth features are fully prepared for stable domain