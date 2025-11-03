# Tripzi Monitoring & Uptime Setup Guide

## Overview

This guide explains the comprehensive monitoring system for Tripzi, covering website uptime, API health, and AI service monitoring.

## 1. Internal Health Check Endpoints

Tripzi now has built-in health check endpoints that monitor all critical services:

### Available Endpoints

| Endpoint | Purpose | Response |
|----------|---------|----------|
| `/api/health` | Full health check of all services | JSON with detailed service status |
| `/api/health/live` | Liveness probe (is server running?) | `200 OK` if alive |
| `/api/health/ready` | Readiness probe (ready for traffic?) | `200 OK` if ready, `503` if not |

### Health Status Indicators

- **healthy** = Service operating normally (< 100ms DB, < 2s API)
- **degraded** = Service slow but functional
- **down** = Service unavailable

### Services Monitored

1. **Database** (PostgreSQL)
   - Connection health
   - Query response time
   
2. **OpenRouter AI** (DeepSeek/Rachel)
   - API availability
   - Response time
   
3. **Amadeus Flights API**
   - Credentials configured
   
4. **Firebase Authentication**
   - Admin SDK status
   
5. **Google Cloud TTS**
   - Voice service availability
   
6. **Stripe Payments**
   - Payment processing readiness

### Example Response

```json
{
  "status": "healthy",
  "timestamp": "2025-10-18T00:22:00.000Z",
  "uptime": 3600,
  "services": [
    {
      "name": "database",
      "status": "healthy",
      "responseTime": 45,
      "details": "PostgreSQL connection healthy",
      "lastChecked": "2025-10-18T00:22:00.000Z"
    },
    {
      "name": "openrouter_ai",
      "status": "healthy",
      "responseTime": 823,
      "details": "DeepSeek AI available via OpenRouter",
      "lastChecked": "2025-10-18T00:22:00.000Z"
    }
  ],
  "version": "1.0.0"
}
```

---

## 2. External Uptime Monitoring with UptimeRobot

### Why UptimeRobot?

- **FREE tier**: 50 monitors, 5-minute checks
- **Reliable**: Industry standard with 99.99% uptime
- **Simple**: No coding required
- **Scalable**: Upgrade as you grow
- **Alerts**: Email, SMS, Slack, webhooks

### Setup Steps

#### Step 1: Create UptimeRobot Account
1. Go to https://uptimerobot.com/
2. Sign up for free account
3. Verify email

#### Step 2: Add Website Monitor
**Monitor #1: Main Website**
- **Monitor Type**: HTTP(s)
- **Friendly Name**: Tripzi - Main Site
- **URL**: `https://yourdomain.com/` (or your Replit URL)
- **Monitoring Interval**: 5 minutes
- **Monitor Timeout**: 30 seconds
- **Alert Contacts**: Your email

#### Step 3: Add Health Check Monitor
**Monitor #2: API Health**
- **Monitor Type**: HTTP(s)
- **Friendly Name**: Tripzi - Health Check
- **URL**: `https://yourdomain.com/api/health`
- **Monitoring Interval**: 5 minutes
- **Monitor Timeout**: 30 seconds
- **Keyword Monitoring**: Enable
  - **Keyword Type**: Exists
  - **Keyword Value**: `"healthy"`
- **Alert Contacts**: Your email

#### Step 4: Add AI Service Monitor
**Monitor #3: Rachel AI (Travel Companion)**
- **Monitor Type**: HTTP(s)
- **Friendly Name**: Tripzi - Rachel AI
- **URL**: `https://yourdomain.com/api/health`
- **Monitoring Interval**: 5 minutes
- **Monitor Timeout**: 30 seconds
- **Keyword Monitoring**: Enable
  - **Keyword Type**: Exists
  - **Keyword Value**: `"openrouter_ai"`
- **Alert Contacts**: Your email

#### Step 5: Add Database Monitor
**Monitor #4: Database**
- **Monitor Type**: HTTP(s)
- **Friendly Name**: Tripzi - Database
- **URL**: `https://yourdomain.com/api/health/ready`
- **Monitoring Interval**: 5 minutes
- **Monitor Timeout**: 30 seconds
- **Expected Status Code**: 200
- **Alert Contacts**: Your email

#### Step 6: Configure Alert Contacts
1. Go to **My Settings** → **Alert Contacts**
2. Add your email (already added by default)
3. **Optional**: Add more notification methods:
   - SMS (requires premium)
   - Webhook for Slack/Discord
   - Mobile app notifications

#### Step 7: Set Up Status Page (Optional)
1. Go to **Status Pages**
2. Click **Add Status Page**
3. **Page Type**: Public
4. **Page Name**: Tripzi System Status
5. **Select Monitors**: Choose all 4 monitors
6. **URL Slug**: tripzi-status
7. **Custom Domain**: Optional
8. Click **Create Status Page**

Your status page will be: `https://stats.uptimerobot.com/your-slug`

---

## 3. AI Provider Status Monitoring

### Official Status Pages to Subscribe To

#### OpenRouter / DeepSeek
- **Status Page**: https://status.openrouter.ai/ (if available)
- **Alternative**: Monitor via `/api/health` endpoint

#### Amadeus (Flight Data)
- **Developer Portal**: https://developers.amadeus.com/
- **Status**: Check API limits in `/api/health` response

#### Google Cloud (TTS, Auth)
- **Status Page**: https://status.cloud.google.com/
- **Subscribe**: RSS feed available

#### Firebase (Authentication)
- **Status Page**: https://status.firebase.google.com/
- **Subscribe**: RSS feed available

#### Stripe (Payments)
- **Status Page**: https://status.stripe.com/
- **Subscribe**: RSS feed available

### Automated Status Aggregation

UptimeRobot Free Tier Monitors (50 total available):

#### Core Services (4 monitors - see above)
1. Main website
2. API health
3. Rachel AI
4. Database

#### Additional Monitoring Ideas (46 monitors remaining):

**Critical API Endpoints** (15 monitors):
- `/api/flights/search` - Flight search
- `/api/hotels/search` - Hotel search
- `/api/cars/search` - Car rental search
- `/api/activities/search` - Activities search
- `/api/travel-guru/chat` - Rachel AI chat
- `/api/cities` - City data
- `/api/bookings` - Booking management
- `/api/trips` - Trip management
- `/api/user/preferences` - User preferences
- `/api/subscriptions/status` - Subscription status
- `/api/google-cloud/tts` - Text-to-speech
- `/api/search/airports` - Airport search
- `/api/visa/check` - Visa requirements
- `/api/ticketmaster/events` - Events search
- `/api/kiwi/search` - Flight affiliate

**Regional Checks** (5 monitors):
- Main site from US location
- Main site from EU location
- Main site from Asia location
- Main site from Australia location
- Main site from South America location

**Performance Benchmarks** (3 monitors):
- Homepage load time
- Search page load time
- Booking page load time

---

## 4. Alert Configuration

### Recommended Alert Rules

**Immediate Alerts** (notify immediately):
- Main website down
- Database unreachable
- Multiple services degraded

**Escalation Alerts** (notify after 3 failures):
- Single API endpoint slow
- Non-critical service degraded

**Recovery Alerts** (always notify):
- Service back online
- Health check passing again

### Alert Channels

**Free Tier**:
- Email (unlimited)
- Webhook (unlimited)
- Mobile app push (via UptimeRobot app)

**Paid Tier** ($7/month):
- SMS notifications
- Phone calls
- Faster check intervals (1 min instead of 5 min)
- More monitors

---

## 5. Monitoring Dashboard

### UptimeRobot Dashboard
- Login at https://uptimerobot.com/dashboard
- View all monitors at a glance
- Check uptime percentages
- Review incident history

### Internal Health Dashboard

You can also build a simple status page by hitting `/api/health` from your frontend:

```typescript
// Example React component
async function fetchHealth() {
  const response = await fetch('/api/health');
  const data = await response.json();
  return data;
}
```

---

## 6. Incident Response

### When a Monitor Fails

1. **Check health endpoint**: Visit `/api/health` directly
2. **Review logs**: Check Replit console logs
3. **Identify service**: Which service is down?
4. **Take action**:
   - Database: Check connection, restart if needed
   - AI API: Check API keys, quotas, provider status
   - External APIs: Check provider status pages
5. **Monitor recovery**: Wait for service to restore
6. **Document incident**: Note what happened and resolution

---

## 7. Maintenance Windows

### Scheduled Maintenance
When performing planned maintenance:

1. **Create maintenance window** in UptimeRobot
   - Go to monitor settings
   - Set maintenance schedule
   - Alerts will be suppressed during window

2. **Notify users** (optional)
   - Update status page with maintenance notice
   - Send email notification

---

## 8. Metrics to Track

### Key Performance Indicators

- **Uptime %**: Target 99.9% (8.76 hours downtime/year)
- **Response Time**: Target < 500ms for API calls
- **Error Rate**: Target < 0.1% failed requests
- **AI Response Time**: Target < 5 seconds

### Monthly Review Checklist

- [ ] Review uptime percentage
- [ ] Check alert history
- [ ] Analyze slow endpoints
- [ ] Verify AI service health
- [ ] Update monitoring as needed

---

## 9. Cost Summary

### Development (Current)
- **UptimeRobot**: FREE (50 monitors, 5-min checks)
- **Internal health checks**: FREE (built into app)
- **Total**: $0/month

### Production (Future)
- **UptimeRobot Pro**: $7/month (faster checks, SMS alerts)
- **StatusCake** (alternative): FREE tier available
- **Better Stack** (advanced): $21/month (incident management)

---

## 10. Quick Start Checklist

For immediate setup (5 minutes):

- [ ] Sign up for UptimeRobot
- [ ] Add main website monitor
- [ ] Add `/api/health` monitor
- [ ] Configure email alerts
- [ ] Test by visiting monitors page

For complete setup (15 minutes):

- [ ] Add all 4 core monitors
- [ ] Set up public status page
- [ ] Subscribe to provider status pages
- [ ] Add additional API endpoint monitors
- [ ] Configure webhook for Slack/Discord (optional)
- [ ] Test alerts by manually pausing a monitor

---

## 11. Troubleshooting

### Health Endpoint Returns Error
- Check if server is running
- Verify database connection
- Review server logs for errors

### UptimeRobot Shows False Positives
- Increase timeout to 60 seconds
- Change monitoring interval to reduce load
- Check if keyword exists in response

### AI Service Shows as Down
- Verify API keys are configured
- Check provider status page
- Test endpoint manually: `/api/travel-guru/chat`

---

## Support & Resources

- **UptimeRobot Docs**: https://uptimerobot.com/help
- **Status Page Examples**: https://uptimerobot.com/examples
- **API Documentation**: https://uptimerobot.com/api
- **Community**: https://uptimerobot.com/community

---

## Next Steps for Production

When ready to launch:

1. **Upgrade UptimeRobot** to Pro ($7/month) for 1-minute checks
2. **Add geographic monitors** to check from multiple locations
3. **Set up SMS alerts** for critical failures
4. **Integrate with Slack** for team notifications
5. **Enable auto-recovery** scripts for common issues
6. **Set up on-call rotation** for 24/7 coverage

---

**Last Updated**: October 18, 2025  
**Version**: 1.0.0  
**Maintained by**: Tripzi Engineering Team
