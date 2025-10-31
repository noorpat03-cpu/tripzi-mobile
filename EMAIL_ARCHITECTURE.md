# Tripzi Email Receiving Architecture

## Overview

Tripzi receives booking confirmations forwarded to `trip@tripzi.app` using a **dual-system architecture** for maximum reliability:

1. **Primary: Google Cloud Pub/Sub** - Real-time push notifications (instant)
2. **Backup: Polling System** - Scheduled checks every 5 minutes

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                   User Forwards Booking Email                    │
│                    (to trip@tripzi.app)                          │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Gmail Inbox (OAuth)                          │
│              (Authorized via Google Cloud OAuth)                 │
└────────────┬─────────────────────────────────┬──────────────────┘
             │                                 │
             │ PRIMARY PATH                    │ BACKUP PATH
             │ (Real-time)                     │ (Every 5 min)
             ▼                                 ▼
┌────────────────────────────┐  ┌─────────────────────────────────┐
│  Google Cloud Pub/Sub      │  │   Gmail Polling Cron            │
│  Push Notification         │  │   (node-cron)                   │
│  (Instant)                 │  │                                 │
└──────────┬─────────────────┘  └────────────┬────────────────────┘
           │                                  │
           ▼                                  ▼
┌──────────────────────────────────────────────────────────────────┐
│               Tripzi Backend Webhook Endpoints                    │
│  - /api/gmail/webhook                                            │
│  - /api/gmail/pubsub/webhook                                     │
│  - /api/gmail/check (manual trigger)                             │
└──────────┬───────────────────────────────────────────────────────┘
           │
           ▼
┌──────────────────────────────────────────────────────────────────┐
│               Gmail Import Service                                │
│  - Fetch email metadata and attachments                          │
│  - Validate sender is registered user                            │
│  - Extract .ics/.txt attachments only                            │
└──────────┬───────────────────────────────────────────────────────┘
           │
           ▼
┌──────────────────────────────────────────────────────────────────┐
│               Email Import Handler                                │
│  - Parse TripIt .ics/.txt format                                 │
│  - Extract booking details (flights, hotels, etc.)               │
└──────────┬───────────────────────────────────────────────────────┘
           │
           ▼
┌──────────────────────────────────────────────────────────────────┐
│               TripIt Import Service                               │
│  - Create trips and bookings in database                         │
│  - Smart auto-detection (attach to correct trip)                 │
│  - Duplicate detection                                           │
└──────────┬───────────────────────────────────────────────────────┘
           │
           ▼
┌──────────────────────────────────────────────────────────────────┐
│                   PostgreSQL Database                             │
│  - trips, bookings, journeys                                     │
└──────────────────────────────────────────────────────────────────┘
```

---

## Components

### 1. Gmail OAuth Integration

**File:** `server/google-cloud-oauth.ts`

**Purpose:** Manages Google OAuth 2.0 authentication for Gmail API access.

**Features:**
- OAuth 2.0 flow with refresh token storage
- Automatic token refresh when expired
- Scopes: `gmail.readonly`, `gmail.modify`

**Secrets Required:**
- `GOOGLE_CLOUD_CLIENT_ID`
- `GOOGLE_CLOUD_CLIENT_SECRET`
- `GOOGLE_CLOUD_REFRESH_TOKEN`
- `GOOGLE_CLOUD_REDIRECT_URI`

---

### 2. Gmail Watch Service (Primary)

**File:** `server/gmail-watch-service.ts`

**Purpose:** Sets up real-time push notifications via Google Cloud Pub/Sub.

**How It Works:**
1. Calls Gmail API `users.watch()` to subscribe to inbox changes
2. Gmail sends push notifications to Pub/Sub topic when new emails arrive
3. Pub/Sub forwards to Tripzi webhook endpoint
4. Watch expires every 7 days, auto-renewed every 3 days

**Secrets Required:**
- `GOOGLE_CLOUD_PUBSUB_TOPIC` (format: `projects/PROJECT_ID/topics/TOPIC_NAME`)

**Endpoints:**
- `POST /api/gmail/watch/setup` - Manually setup watch
- `POST /api/gmail/webhook` - Primary Pub/Sub webhook
- `POST /api/gmail/pubsub/webhook` - Alternative Pub/Sub webhook

---

### 3. Gmail Polling Service (Backup)

**File:** `server/gmail-polling-cron.ts`

**Purpose:** Periodic polling as fallback when Pub/Sub is unavailable.

**How It Works:**
1. Runs every 5 minutes via node-cron
2. Queries Gmail API for unread emails
3. Processes any new emails found
4. Marks processed emails as read

**Configuration:**
- Interval: 5 minutes
- Cron pattern: `*/5 * * * *`

**Endpoints:**
- `POST /api/gmail/check` - Manual trigger

---

### 4. Gmail Import Service

**File:** `server/gmail-import-service.ts`

**Purpose:** Fetches and processes emails from Gmail.

**Features:**
- Tracks last check time and processed message IDs
- Extracts email metadata (from, subject)
- Downloads .ics/.txt attachments
- Validates sender is registered user
- Marks processed emails as read

**Processing Flow:**
1. Query unread emails
2. For each email:
   - Verify sender is registered user
   - Extract attachments (.ics/.txt only)
   - Pass to Email Import Handler
   - Mark as read

---

### 5. Email Import Handler

**File:** `server/email-import-handler.ts`

**Purpose:** Parses email attachments and extracts booking data.

**Supported Formats:**
- TripIt .ics (iCalendar format)
- TripIt .txt (plain text export)

**Features:**
- Multi-format parsing
- Extracts: flights, hotels, trains, cars, activities
- Passes to TripIt Import Service for database insertion

---

### 6. TripIt Import Service

**File:** `server/tripit-import-service.ts`

**Purpose:** Creates trips and bookings in the database.

**Features:**
- Smart auto-detection (attach bookings to correct trip by city/date)
- Duplicate detection (skip existing bookings)
- Creates trips if none exist
- Intelligent city matching (IATA codes, city names)

---

## Email Flow Example

### Scenario: User forwards United flight confirmation

1. **User Action:**
   - Exports from TripIt as .ics file
   - Forwards to trip@tripzi.app

2. **Gmail Receipt:**
   - Email arrives in trip@tripzi.app inbox
   - Gmail triggers Pub/Sub notification

3. **Pub/Sub Notification:**
   - Pub/Sub sends POST to `https://tripzi.app/api/gmail/webhook`
   - Payload contains historyId

4. **Tripzi Processing:**
   - Webhook receives notification
   - Gmail Watch Service fetches new emails since historyId
   - Gmail Import Service downloads .ics attachment
   - Email Import Handler parses flight details:
     - Flight: UA 2466
     - Route: SFO → LAX
     - Date: Dec 18, 2025
     - Confirmation: ABC123

5. **Database Insertion:**
   - TripIt Import Service creates/updates trip
   - Booking added to trip
   - User sees booking in Tripzi app

6. **Backup Check:**
   - 5 minutes later, Polling Cron runs
   - Finds email already processed (marked as read)
   - Skips duplicate processing

---

## Reliability Features

### 1. Dual-System Architecture
- **Primary:** Real-time Pub/Sub (instant, <1 second)
- **Backup:** Polling every 5 minutes (catches failures)

### 2. Automatic Recovery
- Watch auto-renews every 3 days (expires after 7 days)
- Token auto-refresh when expired
- Polling continues even if Pub/Sub fails

### 3. Duplicate Prevention
- Processed message IDs tracked in memory
- Emails marked as read after processing
- Database duplicate detection (skip existing bookings)

### 4. Error Handling
- Webhook returns 200 OK immediately (Pub/Sub requirement)
- Async processing prevents timeout
- Errors logged but don't crash system

---

## Monitoring & Debugging

### Manual Triggers

```bash
# Manually check Gmail for new emails
curl -X POST https://tripzi.app/api/gmail/check

# Setup Gmail watch
curl -X POST https://tripzi.app/api/gmail/watch/setup

# Debug OAuth configuration
curl https://tripzi.app/api/gmail/oauth/debug
```

### Log Messages

**Successful Processing:**
```
📧 Gmail Webhook: Notification received
📧 [Gmail Import] Processing email from: user@example.com
📎 [Gmail Import] Processing attachment: booking.ics
✅ [Gmail Import] Successfully processed booking.ics
```

**Polling Backup:**
```
🔄 [Gmail Cron] Starting scheduled Gmail check...
📧 [Gmail Import] Found 1 new email(s)
✅ [Gmail Cron] Completed Gmail check
```

**Watch Renewal:**
```
🔄 Gmail Watch: Renewing watch...
✅ Gmail Watch: Successfully set up push notifications
📅 Expiration: Fri Dec 08 2025 10:30:00
```

---

## Security

### 1. OAuth Scopes (Minimal Access)
- `gmail.readonly` - Read emails and attachments
- `gmail.modify` - Mark emails as read (no delete/send)

### 2. User Validation
- Only processes emails from registered users
- Sender email must match user.email in database

### 3. Attachment Filtering
- Only processes .ics and .txt files
- Ignores all other attachment types
- No executable files processed

### 4. Pub/Sub Authentication
- Optional: Service account authentication
- IP allowlisting in production
- HTTPS only (TLS 1.2+)

---

## Cost Analysis

### Google Cloud Costs

**Pub/Sub (Free Tier):**
- First 10 GB/month: **FREE**
- ~1 KB per email notification
- 10,000 emails/month = ~10 MB
- **Monthly Cost: $0.00**

**Gmail API:**
- **FREE** (no quota limits for OAuth apps)
- Unlimited email reads
- No per-request charges

**Total Monthly Cost: $0.00**

---

## Limitations

### Current Limitations

1. **Email Format:**
   - Only supports TripIt .ics/.txt exports
   - Does NOT parse raw airline/hotel confirmation emails
   - Future: Add AI-powered email parsing

2. **Sender Validation:**
   - Sender must be registered user
   - No forwarding from unknown addresses
   - Security measure to prevent spam

3. **Attachment Types:**
   - Only .ics and .txt files
   - PDFs not currently parsed
   - Future: Add PDF parsing with AI

### Workarounds

**For raw booking emails:**
1. Forward to TripIt (forward@tripit.com)
2. Export from TripIt as .ics
3. Forward .ics to trip@tripzi.app

**Alternative: Manual entry**
- Use Tripzi's booking import dialogs
- Paste email text, upload PDF, add link

---

## Future Enhancements

1. **AI Email Parsing:**
   - Use Claude/GPT-4 to parse raw booking emails
   - Extract booking details from any email format
   - No TripIt dependency

2. **Direct Airline Integration:**
   - Gmail filter rules to detect airline emails
   - Parse HTML emails directly
   - Support all major airlines

3. **PDF Parsing:**
   - Extract booking data from PDF attachments
   - OCR for scanned PDFs
   - Support e-tickets

4. **Smart Categorization:**
   - Auto-categorize by email sender
   - Detect booking type from email subject
   - Learn user preferences

---

## Troubleshooting

### "No emails being received"

**Check:**
1. OAuth configured? (`GOOGLE_CLOUD_REFRESH_TOKEN` set)
2. Pub/Sub topic configured? (`GOOGLE_CLOUD_PUBSUB_TOPIC` set)
3. Watch active? Check logs for "Gmail Watch: Successfully set up"
4. Polling active? Check logs for "Gmail Polling: Backup polling system active"

**Test:**
```bash
# Manual trigger
curl -X POST https://tripzi.app/api/gmail/check
```

---

### "Email processed but no booking created"

**Possible causes:**
1. Sender not registered user → Check user.email in database
2. Attachment not .ics/.txt → Only these formats supported
3. Invalid TripIt format → Check attachment content
4. Duplicate booking → Already exists in database

**Debug:**
Check server logs for:
- "Email from [sender] - sender not registered"
- "No .ics/.txt attachments found"
- "Skipped duplicate booking"

---

### "Watch expired"

**Symptom:** No real-time notifications, only polling works

**Solution:** Watch auto-renews every 3 days, but if it fails:
```bash
curl -X POST https://tripzi.app/api/gmail/watch/setup
```

Or restart the application (watch setup runs on startup).

---

## Summary

✅ **Dual-system architecture** (Pub/Sub + Polling)  
✅ **Real-time notifications** (<1 second with Pub/Sub)  
✅ **Backup polling** (every 5 minutes)  
✅ **Auto-recovery** (watch renewal, token refresh)  
✅ **Zero cost** (Google Cloud free tier)  
✅ **Production-ready** with comprehensive error handling  

The email receiving system is designed for maximum reliability with zero ongoing costs.
