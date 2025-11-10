# External Cron Setup Guide - Timezone-Aware Daily Briefings

## Overview

This guide will help you set up a **FREE** external cron service to ensure Rachel's daily briefings are sent at 8 AM in each user's local timezone, even when the Replit server hibernates.

## Why External Cron?

- **Replit Free Tier** hibernates after ~1 hour of inactivity
- **Internal cron jobs** only run when server is awake
- **External cron** wakes the server and triggers timezone-aware briefings
- **ZERO COST** using free services

---

## Step 1: Generate and Add CRON_SECRET to Replit Secrets

### Generate Secure Secret

Run this command in your terminal to generate a cryptographically secure secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

This will output something like:
```
a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2
```

**IMPORTANT**: 
- ⚠️ **DO NOT** commit this secret to your repository
- ⚠️ **DO NOT** share this secret publicly
- ⚠️ **COPY** the generated value - you'll need it in the next steps

### Add to Replit Secrets

1. Open your Replit project
2. Click "Tools" → "Secrets" (or the lock icon 🔒)
3. Click "+ New Secret"
4. **Key**: `CRON_SECRET`
5. **Value**: Paste the secret you generated above
6. Click "Add Secret"

### Restart the Workflow

The server will automatically restart and load the new secret.

---

## Step 2: Set Up Cron-Job.org (FREE)

### A. Create Account
1. Go to https://cron-job.org
2. Click "Sign up for free"
3. Create account (100% free, no credit card)

### B. Create Cron Job

1. **Click "+ CREATE CRONJOB"**

2. **Fill in Details**:
   - **Title**: `Tripzi - Morning Briefings (Timezone-Aware)`
   - **URL**: `https://[YOUR-PRODUCTION-URL]/api/cron/morning-briefings`
     - ⚠️ **IMPORTANT**: Use your **PRODUCTION** deployment URL, NOT development URL
     - **How to find it**: In Replit, go to "Publishing" tab → "Overview" → copy the "Domain" URL
     - Example: `https://tripzi-production.replit.app/api/cron/morning-briefings`
     - **Why production?** Development workspaces hibernate frequently (causing 503 errors), but production deployments stay awake

3. **Schedule** - Choose ONE of these options:

   **Option A: Hourly Coverage (Recommended)** ⭐
   - Covers all timezones worldwide
   - **Schedule**: Every hour
   - **Pattern**: `0 * * * *`
   - **Timezone**: UTC
   - **Why**: Ensures server checks every hour. Internal logic only sends if it's 8 AM in user's timezone.

   **Option B: Targeted US Timezones** (Cost-optimized)
   - **Schedule**: Custom - Multiple times per day
   - **Times (UTC)**: 
     - `14:00` (8 AM Central Time - Houston)
     - `15:00` (8 AM Mountain Time)
     - `16:00` (8 AM Pacific Time)
     - `13:00` (8 AM Eastern Time)
   - **Pattern**: `0 13,14,15,16 * * *`
   - **Why**: Minimal API calls, covers all US timezones

4. **HTTP Method**: `POST`

5. **Authentication** (CRITICAL):
   - Click "Headers" tab
   - Add custom header:
     - **Name**: `Authorization`
     - **Value**: `Bearer [YOUR_CRON_SECRET]`
     - Replace `[YOUR_CRON_SECRET]` with the secret you generated in Step 1
     - Example format: `Bearer a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6...`
   
6. **Advanced Settings**:
   - **Timeout**: 60 seconds
   - **Retry on failure**: Yes (3 attempts)
   - **Save responses**: Yes (for debugging)

7. **Click "CREATE"**

---

## Step 3: Verify Setup

### Test the Webhook Manually

Run this command to test the webhook:

```bash
curl -X POST https://[YOUR-REPLIT-URL]/api/cron/morning-briefings \
  -H "Authorization: Bearer [YOUR_CRON_SECRET]"
```

Replace:
- `[YOUR-REPLIT-URL]` with your actual Replit URL
- `[YOUR_CRON_SECRET]` with the secret you generated in Step 1

Expected response:
```json
{
  "success": true,
  "message": "Morning briefings check completed",
  "timestamp": "2025-11-09T17:00:00.000Z"
}
```

### Check Cron-Job.org Execution History

1. Go to your cron-job.org dashboard
2. Click on your job
3. View "Execution history"
4. Should see successful runs (green checkmarks)
5. Click on individual runs to see response logs

---

## How It Works (Timezone-Aware Intelligence)

### The Magic: Multi-Layer Timezone Intelligence

1. **External Cron** (cron-job.org):
   - Runs every hour (or at specific UTC times)
   - Wakes up your Replit server
   - Calls `/api/cron/morning-briefings` webhook

2. **Webhook Endpoint** (`/api/cron/morning-briefings`):
   - Authenticates using CRON_SECRET
   - Calls `sendMorningBriefings()` function

3. **Internal Logic** (`sendMorningBriefings()`):
   - **FOR EACH USER**:
     - Gets user's effective timezone (home or destination)
     - Checks: "Is it 8:00-8:29 AM in THIS user's timezone?"
     - If YES and not already sent today → Generate & send briefing
     - If NO → Skip (not the right time for this user)

### Example: How 3 Users Get Briefings

**Scenario**: External cron triggers at 14:00 UTC

| User | Location | Timezone | Local Time | Action |
|------|----------|----------|------------|--------|
| User A | San Francisco | Pacific | 6:00 AM | ❌ Skip (not 8 AM yet) |
| User B | Houston | Central | **8:00 AM** | ✅ **Send briefing!** |
| User C | Tokyo | JST | 11:00 PM | ❌ Skip (nighttime) |

**Result**: Only User B receives briefing because it's 8 AM in their timezone.

### Deduplication Protection

- Each briefing is tracked in `rachel_alerts` table
- **UNIQUE constraint** on `(user_id, alert_key)`
- Alert key format: `daily_briefing_YYYY-MM-DD_userXXX`
- If cron runs twice during 8 AM window → Only ONE email sent
- Prevents race conditions and duplicate emails

---

## Monitoring & Debugging

### Check if Briefing Was Sent

```sql
SELECT 
  created_at AT TIME ZONE 'America/Chicago' as sent_time_central,
  alert_key,
  title,
  email_sent,
  push_sent
FROM rachel_alerts 
WHERE user_id = 'YOUR_USER_ID'
  AND alert_type = 'daily_briefing'
ORDER BY created_at DESC 
LIMIT 5;
```

### View Server Logs

In Replit console, look for:
```
[Cron Webhook] ✅ Authenticated - triggering morning briefings check...
[Journey Monitoring] Checking for morning briefings (timezone-aware)...
[Journey Monitoring] ✅ Sent email briefing: Good morning! Houston awaits 🌆
[Journey Monitoring] Sent 1 morning briefings.
```

### Common Issues

**Issue**: Webhook returns 401 Unauthorized
- **Fix**: Check CRON_SECRET matches in both Replit Secrets and cron-job.org header

**Issue**: Webhook returns 500 Error
- **Fix**: Check server logs for error details

**Issue**: Briefing not sent even though webhook succeeded
- **Fix**: Check if it's actually 8:00-8:29 AM in user's timezone
- **Fix**: Verify user has `email_notifications_enabled = true`
- **Fix**: Check if briefing already sent today (deduplication)

---

## Cost Analysis

### ZERO Operational Cost ✅

| Service | Plan | Cost | Usage |
|---------|------|------|-------|
| cron-job.org | Free | $0/month | Unlimited cron jobs |
| Replit Server | Free Tier | $0/month | Hibernates when idle |
| Resend Email | Free Tier | $0/month | 3,000 emails/month |
| Database | Neon Free | $0/month | PostgreSQL |

**Total**: $0/month for unlimited users worldwide

### Optional Upgrades (If Needed Later)

- **Replit Always On**: $7/month (24/7 server, no external cron needed)
- **cron-job.org Pro**: $4.50/month (more features, unnecessary for this use case)

---

## Production Checklist

Before going live:

- [ ] CRON_SECRET added to Replit Secrets
- [ ] Cron job created on cron-job.org
- [ ] Authorization header configured correctly
- [ ] Test webhook manually (successful response)
- [ ] Check cron-job.org execution history (green checkmarks)
- [ ] Verify first morning briefing sent at 8 AM
- [ ] Monitor rachel_alerts table for deduplication
- [ ] Server logs showing timezone-aware checks

---

## Scaling to Multiple Timezones

### Current Setup (US Timezones)

The hourly cron (Option A) already supports ALL timezones worldwide because:
- External cron runs every hour
- Internal logic checks EACH user's timezone
- Only sends if 8:00-8:29 AM in their specific timezone

### Adding International Users

**No changes needed!** The system automatically handles:
- Europe: 8 AM CET, GMT, etc.
- Asia: 8 AM JST, SGT, HKT, etc.
- Australia: 8 AM AEST, AWST, etc.

The `EffectiveTimezoneService` determines:
1. User's home timezone (from profile)
2. Destination timezone (if traveling)
3. Automatically uses the appropriate one

---

## Summary

✅ **External cron** wakes server hourly (FREE)  
✅ **Internal logic** is timezone-aware (checks each user)  
✅ **Deduplication** prevents duplicate emails  
✅ **ZERO cost** for unlimited users worldwide  
✅ **Production-ready** with proper authentication  

**Your daily briefings will now be delivered reliably at 8 AM local time, every day, automatically!** 🎉
