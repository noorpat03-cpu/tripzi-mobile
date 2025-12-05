# Tripzi iOS App - Build Setup

## Prerequisites Complete ✅
- Apple Developer Account: J5N2WPSRF5
- Bundle ID registered: app.tripzi.mobile
- App Store Connect API Key: YC9U296452
- Push Notifications enabled

## Quick Start (3 Simple Steps)

### Step 1: Create Expo Account (one-time)
Go to https://expo.dev/signup and create a free account.

### Step 2: Login & Initialize (run on your computer)
Open Terminal and run these commands:

```bash
# Install EAS CLI globally
npm install -g eas-cli

# Navigate to mobile folder
cd /path/to/tripzi/mobile

# Login to Expo (opens browser)
eas login

# Initialize project (first time only)
eas init --id tripzi-mobile-app
```

### Step 3: Build for TestFlight
```bash
eas build --platform ios --profile preview
```

The build runs in Expo's cloud (~15-20 minutes).
When complete, submit to TestFlight:
```bash
eas submit --platform ios --latest
```

## Build Profiles

| Profile | Use Case |
|---------|----------|
| `preview` | TestFlight testing |
| `production` | App Store release |
| `development` | Local development |

## Troubleshooting

**"Not logged in"**: Run `eas login` again
**"Project not found"**: Run `eas init` again
**Build errors**: Check https://expo.dev/accounts/[username]/builds
