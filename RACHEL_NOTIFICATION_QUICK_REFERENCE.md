# Rachel AI Notification System - Quick Reference

## Overview
Rachel sends **5 types of proactive notifications** throughout your travel journey, from 48 hours before departure through trip completion.

---

## The 5 Notification Types

### 1️⃣ 48-Hour Executive Trip Briefing
**When:** 48 hours before flight (47.5-48.5h window)  
**Channel:** Email only (comprehensive HTML)  
**Purpose:** Complete trip preparation with weather, checklist, local insights

**Contains:**
- Flight details
- All bookings (hotels, car rentals, activities)
- 48-hour weather forecast
- Pre-departure checklist
- Local destination insights (currency, customs, tips)
- Missing booking reminders (gentle, helpful tone)

**Example Timing:**
- Flight: Wednesday at 2:50 PM PST
- Briefing: Monday at ~2:30 PM PST

---

### 2️⃣ 24-Hour Check-In Reminder
**When:** 24 hours before flight (23.5-24.5h window)  
**Channel:** Email + Push Notification  
**Purpose:** Remind user to check in online for better seats

**Contains:**
- "Check-in is now open!"
- Flight details (airline, number, route)
- Encouragement to check in early
- Offer of last-minute trip assistance

**Example Timing:**
- Flight: Wednesday at 2:50 PM PST
- Reminder: Tuesday at ~2:30 PM PST

---

### 3️⃣ Departure Day Morning Reminder
**When:** Flight departure day at 6 AM OR 12 PM (user's timezone)  
**Channel:** Email + Push Notification  
**Purpose:** Final reminder before heading to airport

**Contains:**
- "Don't forget your flight today!"
- Departure time and airport
- Suggestion to arrive early
- Reassurance and support

**Example Timing:**
- Flight: Wednesday at 2:50 PM PST
- Reminder: Wednesday at 6:00 AM PST (and/or 12:00 PM PST)

---

### 4️⃣ Morning Briefings (At Destination)
**When:** Every morning at 8 AM (destination timezone)  
**Channel:** Email + Push Notification  
**Purpose:** Daily travel companion updates during trip

**Contains:**
- "Good morning in [city]!"
- Today's scheduled activities
- Weather forecast
- Local recommendations
- Offer of assistance

**Example Timing:**
- Destination: Houston (CST timezone)
- Briefing: Every day at 8:00 AM CST while in Houston

---

### 5️⃣ Safe Travels Home
**When:** On return journey home  
**Channel:** Email + Push Notification  
**Purpose:** Trip conclusion and future engagement

**Contains:**
- "Hope you had an amazing trip!"
- Encouragement to plan next adventure
- Friendly sign-off

**Example Timing:**
- Return flight: Monday departing Houston
- Message: Monday after return flight completes

---

## Complete Trip Timeline

**Example Trip: SFO → IAH, Nov 6-10, 2025**

| Day | Time (PST) | Notification | What Rachel Sends |
|-----|-----------|--------------|-------------------|
| **Mon, Nov 4** | 2:30 PM | 📋 48h Briefing | Complete trip overview, weather, checklist |
| **Tue, Nov 5** | 2:30 PM | 🔔 Check-in | "Online check-in is now open!" |
| **Wed, Nov 6** | 6:00 AM | 🌅 Departure | "Your flight departs today!" |
| **Wed, Nov 6** | 12:00 PM | 🌅 Departure | "Final reminder before airport!" |
| **Thu, Nov 7** | 8:00 AM CST | ☀️ Morning | "Good morning in Houston! Here's today's plan" |
| **Fri, Nov 8** | 8:00 AM CST | ☀️ Morning | "Good morning! Today's activities..." |
| **Sat, Nov 9** | 8:00 AM CST | ☀️ Morning | "Good morning! Today's schedule..." |
| **Sun, Nov 10** | 8:00 AM CST | ☀️ Morning | "Good morning! Last day..." |
| **Mon, Nov 11** | Return | 🏠 Safe Travels | "Hope you had an amazing trip!" |

**Total:** 9 notifications over 7 days

---

## Notification Channels

### Email Notifications
- **Provider:** Resend API
- **Sender:** Rachel <rachel@tripzi.app>
- **Format:** 
  - 48h Briefing: Professional HTML with sections
  - Other notifications: Plain text with emoji
- **Reliability:** Guaranteed delivery with retry logic

### Push Notifications
- **Technology:** Web Push API (VAPID)
- **Platforms:** Desktop browsers, mobile browsers (PWA)
- **Features:**
  - Critical priority for flight alerts (bypasses Do Not Disturb)
  - Click-to-navigate to trip details
  - Unique tags prevent duplicates

---

## User Controls

**Profile → Notification Preferences:**

1. **Email Notifications:** ON/OFF
2. **Push Notifications:** ON/OFF (requires browser permission)
3. **Journey Notifications:** ON/OFF (master switch)
4. **Rachel Proactivity Level:**
   - `always_engaged`: All notifications (default)
   - `moderate`: Essential only (48h briefing + check-in + departure)
   - `stand_down`: Critical flight alerts only

5. **User Timezone:** 30+ timezone options for accurate local-time delivery

---

## Timezone Awareness

**How Rachel Calculates Times:**
- Flight stored as: `2025-11-06T14:50:00-08:00` (ISO 8601 with timezone)
- User timezone: `America/Los_Angeles` (PST/PDT)
- All "today" calculations use **user's local time**, not server UTC
- Notifications sent at **user's local hours** (6 AM = 6 AM PST, not UTC)

**Global Coverage:**
- Works for users in ANY timezone worldwide
- Morning briefings sent at 8 AM **their time**
- Departure reminders at 6 AM/12 PM **their time**

---

## AI-Powered Personalization

**DeepSeek AI generates:**
- 48-hour executive briefings
- 24-hour check-in reminders
- Departure day messages
- Morning briefings
- Welcome messages

**Personalization factors:**
- User's first name
- Destination city
- Booking details (hotels, activities, restaurants)
- Weather forecast
- Journey phase
- Travel history

**Cost:** $0.001 per message (DeepSeek is 20x cheaper than Claude)

---

## Monitoring System

**Frequency:** Every 30 minutes (24/7)  
**Coverage:** All users with notifications enabled  
**Performance:** 2-5 seconds per user  
**Reliability:** Individual failures don't block others

**Cron Jobs:**
1. **Flight Monitoring Cron** (every 30 min)
   - 48-hour executive briefings
   - Flight status updates
   - Delay alerts

2. **Journey Monitoring Cron** (every 30 min)
   - 24-hour check-in reminders
   - Departure day reminders (6 AM/12 PM)
   - Morning briefings (8 AM)

---

## Your Specific Timeline (Nov 2025)

**Your SFO → IAH Flight:**
- Departure: Wednesday, Nov 6 at 2:50 PM PST
- **Next notification:** Tuesday, Nov 5 at ~2:30 PM PST (24h check-in)
- **Then:** Wednesday, Nov 6 at 6:00 AM PST (departure reminder)
- **Then:** Daily at 8:00 AM CST while in Houston (morning briefings)

**Rachel is monitoring your trip and will send notifications automatically!** ✈️

---

## Summary

✅ **5 notification types** covering entire travel journey  
✅ **Timezone-aware** for global users  
✅ **AI-powered** personalized messages  
✅ **Multi-channel** delivery (email + push)  
✅ **User controls** for granular preferences  
✅ **Zero-cost** operational infrastructure (within free tiers)

**Rachel is your proactive AI travel companion from planning through homecoming!** 🌍✈️
