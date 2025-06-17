# Firebase Configuration for Purvice Travel

## Web API Key (Received)
AIzaSyC9ft15gKu4kS7t_hfuiU-ZMwvF02hobFA

## Still Needed:
1. **Project ID** - Usually looks like "purvice-travel" or similar
2. **App ID** - Starts with "1:" followed by numbers and "web:"

## Where to Find These:
Firebase Console → Project Settings (gear icon) → Your apps section → Click on your web app

## Configuration Object Should Look Like:
```javascript
const firebaseConfig = {
  apiKey: "AIzaSyC9ft15gKu4kS7t_hfuiU-ZMwvF02hobFA",
  authDomain: "your-project-id.firebaseapp.com",
  projectId: "your-project-id",     // <- Need this
  storageBucket: "your-project-id.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef..."  // <- Need this
};
```

Once I have the Project ID and App ID, I'll configure all three as environment secrets and activate the authentication system.