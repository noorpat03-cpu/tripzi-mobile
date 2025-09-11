# Purvice Mobile App - Build & Deployment Instructions

## Prerequisites

1. **Expo CLI & EAS CLI Installation**
   ```bash
   npm install -g expo-cli @expo/eas-cli
   ```

2. **Expo Account Setup**
   ```bash
   eas login
   ```

3. **Project Configuration**
   - Ensure all configurations in `app.json` and `eas.json` are properly set
   - Verify bundle identifiers match your Apple Developer and Google Play accounts

## Build Process

### Development Builds
```bash
# Build for development/testing
eas build --profile development

# Platform-specific development builds
eas build --profile development --platform ios
eas build --profile development --platform android
```

### Preview Builds (Internal Testing)
```bash
# Build preview versions for internal testing
eas build --profile preview

# Platform-specific preview builds
eas build --profile preview --platform ios
eas build --profile preview --platform android
```

### Production Builds (App Store Submission)
```bash
# Build production versions for app store submission
eas build --profile production

# Platform-specific production builds
eas build --profile production --platform ios
eas build --profile production --platform android
```

## Environment Variables

Ensure the following environment variables are set in your build profile:

- `API_BASE_URL`: https://purvice.com
- `ENVIRONMENT`: production
- Any Firebase configuration variables if needed

## Pre-Submission Checklist

### iOS App Store
- [ ] Bundle identifier: `com.purvice.app`
- [ ] App icons: 1024x1024 for App Store, various sizes for app
- [ ] Splash screen configured
- [ ] Privacy policy URL set
- [ ] Support URL configured
- [ ] App description and keywords optimized
- [ ] Screenshots prepared (6.5", 5.5", 12.9" iPad)
- [ ] Test build on real iOS devices

### Google Play Store
- [ ] Package name: `com.purvice.app`
- [ ] Adaptive icon configured
- [ ] Feature graphic (1024x500)
- [ ] App description optimized
- [ ] Screenshots for phone and tablet
- [ ] Privacy policy link added
- [ ] Content rating completed
- [ ] Test build on real Android devices

## Submission Commands

### iOS App Store
```bash
# Submit to App Store Connect
eas submit --platform ios

# Or submit specific build
eas submit --platform ios --latest
```

### Google Play Store
```bash
# Submit to Google Play Console
eas submit --platform android

# Submit to internal testing track first
eas submit --platform android --track internal
```

## Post-Submission Steps

1. **App Store Connect (iOS)**
   - Complete app information in App Store Connect
   - Add app description, keywords, and categories
   - Upload screenshots and app preview videos
   - Set pricing and availability
   - Submit for review

2. **Google Play Console (Android)**
   - Complete store listing information
   - Upload feature graphic and screenshots
   - Set content rating and target audience
   - Configure pricing and distribution
   - Release to production or testing tracks

## Update Process

For app updates:
```bash
# Update version in app.json
# Build new version
eas build --profile production

# Submit update
eas submit --platform all
```

## Troubleshooting

### Common Build Issues
- **Bundle ID conflicts**: Ensure unique bundle identifiers
- **Certificate issues**: Check Apple Developer account setup
- **Android signing**: Verify keystore configuration
- **Dependencies**: Run `expo doctor` to check for issues

### API Connection Issues
- Verify `API_BASE_URL` is correctly set
- Test API endpoints are accessible from mobile
- Check CORS configuration on backend
- Ensure SSL certificates are valid

### Testing
- Test on both iOS and Android devices
- Verify authentication flow works correctly
- Test offline functionality if applicable
- Validate all API endpoints respond correctly