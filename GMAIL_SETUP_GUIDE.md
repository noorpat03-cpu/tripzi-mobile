# Gmail API Setup Guide - Tripzi Email Receiving System

## Overview

Tripzi uses **two systems** to receive booking emails forwarded to `trip@tripzi.app`:

1. **Primary: Google Cloud Pub/Sub** (Real-time push notifications) - Professional, instant
2. **Backup: Polling System** (Every 5 minutes) - Simple fallback

This guide walks you through setting up the Google Cloud OAuth + Pub/Sub system.

---

## Architecture

```
User forwards email → Gmail Inbox (trip@tripzi.app) 
                        ↓
                   Pub/Sub Topic (Real-time)
                        ↓
                   Tripzi Webhook Endpoint
                        ↓
                   Email Parser → Trip Database
```

**Backup:** Polling system checks Gmail every 5 minutes for any missed emails.

---

## Prerequisites

- Google Cloud Platform account (free tier works)
- Admin access to Tripzi Replit project (to add secrets)
- Gmail account for receiving emails (e.g., trip@tripzi.app or forward from it)

---

## Step 1: Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click **Select a project** → **New Project**
3. Project name: `Tripzi Email Service` (or your choice)
4. Click **Create**
5. Wait for project creation, then select it

---

## Step 2: Enable Gmail API

1. In Google Cloud Console, go to **APIs & Services** → **Library**
2. Search for **Gmail API**
3. Click **Gmail API** → **Enable**
4. Wait for activation (takes ~30 seconds)

---

## Step 3: Create OAuth 2.0 Credentials

### 3.1 Configure OAuth Consent Screen

1. Go to **APIs & Services** → **OAuth consent screen**
2. Select **External** (if you don't have a Google Workspace)
3. Click **Create**

**App Information:**
- App name: `Tripzi Email Receiver`
- User support email: Your email
- Developer contact: Your email

4. Click **Save and Continue**

**Scopes:**
5. Click **Add or Remove Scopes**
6. Add these scopes:
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/gmail.modify`
7. Click **Update** → **Save and Continue**

**Test Users:**
8. Click **Add Users**
9. Add the Gmail address that will receive emails (e.g., trip@tripzi.app)
10. Click **Save and Continue** → **Back to Dashboard**

### 3.2 Create OAuth Client ID

1. Go to **APIs & Services** → **Credentials**
2. Click **Create Credentials** → **OAuth client ID**
3. Application type: **Web application**
4. Name: `Tripzi Web Server`

**Authorized redirect URIs:**
5. Click **Add URI**
6. Add: `https://tripzi.app/api/gmail/oauth/callback`
7. (For local testing, also add: `http://localhost:5000/api/gmail/oauth/callback`)
8. Click **Create**

**Save Credentials:**
9. Copy **Client ID** → Save as `GOOGLE_CLOUD_CLIENT_ID`
10. Copy **Client Secret** → Save as `GOOGLE_CLOUD_CLIENT_SECRET`
11. Click **OK**

---

## Step 4: Create Pub/Sub Topic

### 4.1 Enable Pub/Sub API

1. Go to **APIs & Services** → **Library**
2. Search for **Cloud Pub/Sub API**
3. Click **Enable**

### 4.2 Create Topic

1. Go to **Pub/Sub** → **Topics**
2. Click **Create Topic**
3. Topic ID: `gmail-push-notifications`
4. **Don't check** "Add a default subscription"
5. Click **Create**

### 4.3 Grant Gmail Permission

1. In the topic details, click **Permissions** tab
2. Click **Add Principal**
3. Principal: `gmail-api-push@system.gserviceaccount.com`
4. Role: **Pub/Sub Publisher**
5. Click **Save**

### 4.4 Save Topic Name

Copy the full topic name (format: `projects/YOUR_PROJECT_ID/topics/gmail-push-notifications`)

Example: `projects/tripzi-email-service-123456/topics/gmail-push-notifications`

Save as: `GOOGLE_CLOUD_PUBSUB_TOPIC`

---

## Step 5: Create Pub/Sub Subscription (Webhook)

1. Still in **Pub/Sub** → **Subscriptions**
2. Click **Create Subscription**
3. Subscription ID: `tripzi-webhook-subscription`
4. Select topic: `gmail-push-notifications`
5. Delivery type: **Push**
6. Endpoint URL: `https://tripzi.app/api/gmail/pubsub/webhook`
7. **Enable authentication** (recommended):
   - Click **Enable authentication**
   - Service account: Create a new service account or use existing
   - Audience: `https://tripzi.app`
8. Click **Create**

---

## Step 6: Add Secrets to Replit

1. Open Tripzi Replit project
2. Click **Tools** → **Secrets**
3. Add these secrets:

| Secret Name | Value | Source |
|-------------|-------|--------|
| `GOOGLE_CLOUD_CLIENT_ID` | Your OAuth Client ID | Step 3.2 |
| `GOOGLE_CLOUD_CLIENT_SECRET` | Your OAuth Client Secret | Step 3.2 |
| `GOOGLE_CLOUD_PUBSUB_TOPIC` | Full topic name | Step 4.4 |
| `GOOGLE_CLOUD_REDIRECT_URI` | `https://tripzi.app/api/gmail/oauth/callback` | Manual |

4. Click **Save** for each

**Note:** `GOOGLE_CLOUD_REFRESH_TOKEN` will be generated in the next step.

---

## Step 7: Authorize Gmail Access

### 7.1 Start Authorization Flow

1. Open your browser
2. Go to: `https://tripzi.app/api/gmail/oauth/authorize`
3. You'll be redirected to Google sign-in

### 7.2 Sign In & Authorize

1. Sign in with the Gmail account (e.g., trip@tripzi.app)
2. Review permissions:
   - Read, compose, send, and modify email
   - Manage drafts and send email
3. Click **Continue** (or **Allow**)

### 7.3 Save Refresh Token

1. After authorization, you'll see a success page with:
   - Access token (temporary)
   - **Refresh token** (permanent)
   - Expiry date

2. **Copy the Refresh Token** (long string starting with `1//...`)
3. Go back to Replit → **Tools** → **Secrets**
4. Add new secret:
   - Name: `GOOGLE_CLOUD_REFRESH_TOKEN`
   - Value: Paste the refresh token
5. Click **Save**

---

## Step 8: Restart Application

1. In Replit, stop the current application (if running)
2. Click **Run** to restart
3. Check the console logs for:

```
✅ Google Cloud OAuth: Loaded stored credentials
📧 Gmail Watch: Setting up push notifications...
✅ Gmail Watch: Successfully set up push notifications
📅 Expiration: [date]
✅ Gmail Watch: Auto-renewal scheduled (every 3 days)
✅ Gmail Polling: Backup polling system active (every 5 minutes)
```

---

## Step 9: Test Email Receiving

### 9.1 Send Test Email

1. From any email account, send an email to: **trip@tripzi.app**
2. Attach a `.ics` or `.txt` file (TripIt export format)
3. Subject can be anything

### 9.2 Verify Processing

**Option A: Check Logs**
- Watch Replit console for:
```
📧 [Gmail Import] Processing email from: sender@example.com
📎 [Gmail Import] Processing attachment: booking.ics
✅ [Gmail Import] Successfully processed booking.ics
```

**Option B: Manual Trigger**
- Go to: `https://tripzi.app/api/gmail/check`
- Or use browser console:
```javascript
fetch('/api/gmail/check', { method: 'POST' })
  .then(r => r.json())
  .then(console.log)
```

**Option C: Check Trip**
- Open Tripzi web app
- Navigate to your trips
- Verify booking was added

---

## Troubleshooting

### Issue: "OAuth client not initialized"

**Solution:** Make sure these secrets are set:
- `GOOGLE_CLOUD_CLIENT_ID`
- `GOOGLE_CLOUD_CLIENT_SECRET`
- `GOOGLE_CLOUD_REFRESH_TOKEN`

Restart the application after adding secrets.

---

### Issue: "Gmail Watch: GOOGLE_CLOUD_PUBSUB_TOPIC not configured"

**Solution:** 
1. Copy the full topic name from Step 4.4
2. Format: `projects/YOUR_PROJECT_ID/topics/gmail-push-notifications`
3. Add as `GOOGLE_CLOUD_PUBSUB_TOPIC` secret
4. Restart application

---

### Issue: "Permission denied" when setting up watch

**Solution:**
1. Verify `gmail-api-push@system.gserviceaccount.com` has Pub/Sub Publisher role (Step 4.3)
2. Ensure Gmail API is enabled (Step 2)
3. Check OAuth scopes include `gmail.readonly` and `gmail.modify`

---

### Issue: Emails not being received in real-time

**Backup System:**
The polling system runs every 5 minutes as backup. Your emails will still be processed within 5 minutes even if Pub/Sub fails.

**Debug Steps:**
1. Check Pub/Sub subscription is active
2. Verify webhook endpoint is reachable: `https://tripzi.app/api/gmail/pubsub/webhook`
3. Check Pub/Sub logs in Google Cloud Console
4. Manually trigger: `POST https://tripzi.app/api/gmail/check`

---

### Issue: "Invalid refresh token"

**Solution:**
Re-authorize Gmail access:
1. Go to: `https://tripzi.app/api/gmail/oauth/authorize`
2. Complete authorization flow
3. Copy new refresh token
4. Update `GOOGLE_CLOUD_REFRESH_TOKEN` secret
5. Restart application

---

## Security Notes

1. **Never share** your Client Secret or Refresh Token
2. **Restrict** OAuth redirect URIs to only `tripzi.app` in production
3. **Monitor** Pub/Sub usage in Google Cloud Console (free tier: 10GB/month)
4. **Rotate** refresh token every 6 months for security

---

## Cost Estimate

**Google Cloud Pub/Sub Pricing:**
- First 10 GB/month: **FREE**
- After 10 GB: $0.40 per GB

**Typical Usage (Tripzi):**
- ~1 KB per email notification
- 1,000 emails/month = ~1 MB
- **Cost: $0.00** (well within free tier)

**Gmail API:**
- **FREE** (no quota limits for OAuth apps)

---

## Maintenance

### Watch Expiration
Gmail watch expires every 7 days. Tripzi automatically renews it every 3 days, so you don't need to do anything.

**Verification:**
Check logs for:
```
🔄 Gmail Watch: Renewing watch...
✅ Gmail Watch: Successfully set up push notifications
```

### Refresh Token
Refresh tokens don't expire unless:
- User revokes access
- Token unused for 6 months
- OAuth app is deleted

**If expired:**
Re-authorize at: `https://tripzi.app/api/gmail/oauth/authorize`

---

## Alternative: Simple Polling Only

If you prefer to skip Pub/Sub setup and use **polling only**:

1. Skip Steps 4-5 (Pub/Sub)
2. Only complete Steps 1-3 and 6-7 (OAuth only)
3. Set these secrets:
   - `GOOGLE_CLOUD_CLIENT_ID`
   - `GOOGLE_CLOUD_CLIENT_SECRET`
   - `GOOGLE_CLOUD_REFRESH_TOKEN`
4. Don't set `GOOGLE_CLOUD_PUBSUB_TOPIC`

The system will automatically use **polling only** (checks every 5 minutes).

---

## Support

**Need Help?**
1. Check Replit console logs for detailed error messages
2. Verify all secrets are set correctly
3. Test OAuth flow: `https://tripzi.app/api/gmail/oauth/authorize`
4. Manual check: `POST https://tripzi.app/api/gmail/check`

**Common Commands:**
```bash
# Check OAuth status
curl https://tripzi.app/api/gmail/oauth/debug

# Manual Gmail check
curl -X POST https://tripzi.app/api/gmail/check

# View server logs
# (In Replit console)
```

---

## Summary

✅ **Real-time email receiving** via Google Cloud Pub/Sub  
✅ **Backup polling system** (every 5 minutes)  
✅ **Automatic token refresh** (no manual intervention)  
✅ **Auto-renewal of watch** (every 3 days)  
✅ **Free tier compatible** (no ongoing costs)  
✅ **Production-ready** architecture  

Your Tripzi email system is now fully operational! 🎉
