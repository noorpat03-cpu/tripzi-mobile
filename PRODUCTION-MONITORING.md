# Tripzi Production Monitoring & Reliability Guide

## 🎯 Overview

This document outlines the comprehensive monitoring and alerting system for ensuring 24/7 commercial reliability of Tripzi.

---

## 📊 Health Check Endpoints

### 1. Full Health Check
```
GET https://tripzi.app/api/health
```

**Returns:**
- Overall system status (`healthy`, `degraded`, `down`)
- Individual service health (database, APIs, auth, etc.)
- Response times for each service
- Timestamp and uptime

**Use for:** External monitoring (UptimeRobot), status pages

---

### 2. Liveness Probe
```
GET https://tripzi.app/api/health/live
```

**Returns:** Simple OK status to verify the server is running

**Use for:** Kubernetes/Docker liveness checks, basic uptime monitoring

---

### 3. Readiness Probe
```
GET https://tripzi.app/api/health/ready
```

**Returns:** Whether critical services (database, auth) are ready

**Use for:** Load balancer health checks, deployment readiness

---

### 4. System Metrics
```
GET https://tripzi.app/api/system/health
```

**Returns:** Detailed performance metrics
- CPU and memory usage
- Response times
- Error rates
- API health
- Active alerts

**Use for:** Performance monitoring dashboards

---

## 🔔 Automated Alerting System

### How It Works

1. **Continuous Monitoring**: Health checks run every 5 minutes
2. **Failure Tracking**: Consecutive failures are counted
3. **Smart Alerting**: Emails sent after 3 consecutive failures
4. **Cooldown Period**: 15-minute cooldown prevents alert spam
5. **Priority Levels**: Critical (service down) vs. Warning (degraded performance)

### Alert Thresholds

| Metric | Warning | Critical |
|--------|---------|----------|
| Database response time | >500ms | >2000ms |
| API response time | >2000ms | >5000ms |
| Error rate | >5% | >10% |
| Consecutive failures | - | 3+ failures |

### Configured Alerts

**You will receive email alerts for:**
- Database connection failures
- API service outages (OpenRouter, Amadeus, Firebase, etc.)
- High response times (>2s for database, >5s for APIs)
- Frozen Error crashes (the bug we just fixed)
- WebSocket connection issues
- High memory usage (>500MB warning, >1GB critical)
- Elevated error rates

**Alert Email Example:**
```
Subject: 🚨 CRITICAL: Tripzi Service Failure (🔴 PRODUCTION)

🚨 Critical Issues:
- database: DOWN (3 consecutive failures)
  Details: PostgreSQL connection timeout after 5000ms

Action Required:
- Check https://tripzi.app/api/health
- View https://tripzi.app/api/system/health
```

---

## 🚀 External Monitoring Setup (UptimeRobot)

### Step 1: Sign Up
Visit: https://uptimerobot.com (free, no credit card required)

### Step 2: Add Monitors

#### Monitor 1: Main Website
- **Name:** Tripzi Main Website
- **Type:** HTTPS
- **URL:** `https://tripzi.app`
- **Interval:** 5 minutes
- **Alert Contacts:** Your email + SMS

#### Monitor 2: Health Check
- **Name:** Tripzi Health API
- **Type:** Keyword
- **URL:** `https://tripzi.app/api/health`
- **Keyword to Monitor:** `"status":"healthy"`
- **Interval:** 5 minutes
- **Alert when:** Keyword not found

#### Monitor 3: Database Health
- **Name:** Tripzi Database Readiness
- **Type:** HTTP Status Code
- **URL:** `https://tripzi.app/api/health/ready`
- **Expected Code:** 200
- **Interval:** 5 minutes
- **Alert when:** Status ≠ 200

#### Monitor 4: API Response Time
- **Name:** Tripzi API Performance
- **Type:** HTTP Status Code + Response Time
- **URL:** `https://tripzi.app/api/cities`
- **Expected Code:** 200
- **Alert when:** Response time >2000ms

#### Monitor 5: Rachel AI Health
- **Name:** Tripzi Rachel AI
- **Type:** Keyword
- **URL:** `https://tripzi.app/api/rachel/health`
- **Keyword:** `"operational"`
- **Interval:** 10 minutes

### Step 3: Configure Notifications

1. **Email Alerts:** Add your email (instant)
2. **SMS Alerts:** Add phone number (for critical issues only)
3. **Slack/Discord:** Optional webhook integration
4. **Status Page:** Create public status page (optional)

---

## 🔧 Database Reliability (Production Fix)

### The Issue We Fixed

**Problem:** Neon database WebSocket connections were causing "frozen Error" crashes in production, resulting in 500 errors on all endpoints.

**Root Cause:** Replit deployments don't set `NODE_ENV='production'`, so the original production detection failed. WebSockets timeout in Replit's production environment, causing catastrophic crashes.

**Solution:**
```typescript
// server/db.ts
const isProduction = process.env.REPLIT_CONTEXT === 'prod';

if (!isProduction) {
  // Development: Use WebSockets for fast performance
  neonConfig.webSocketConstructor = ws;
} else {
  // Production: Use HTTP fetch to prevent crashes
  neonConfig.fetchConnectionCache = true;
  neonConfig.pipelineConnect = 'password';
}
```

### What's Monitored

✅ Connection pool statistics (total, idle, waiting connections)  
✅ Query performance (response time tracking)  
✅ Frozen Error detection (catches the crash we fixed)  
✅ WebSocket vs HTTP connection mode  
✅ Database size and table count  

### Alert Triggers

- Query response >500ms: **WARNING**
- Query response >2s: **CRITICAL**
- Connection failure: **CRITICAL (immediate alert)**
- Frozen Error detected: **CRITICAL (immediate alert)**

---

## 📝 Production Error Logging

### Current Implementation

All errors are logged with:
- Timestamp
- Service name
- Error severity (info, warning, critical)
- Error message and stack trace
- Request context (when applicable)

### Error Categories

| Level | Examples | Action |
|-------|----------|--------|
| **INFO** | Successful operations, cache hits | Log only |
| **WARNING** | Slow responses, API rate limits | Log + monitor |
| **CRITICAL** | Service down, database errors, crashes | Log + immediate alert |

### Viewing Logs

**Development:**
```bash
# View recent logs
tail -f /tmp/logs/Start_application_*.log

# Search for errors
grep "ERROR\|CRITICAL" /tmp/logs/*.log
```

**Production (Replit dashboard):**
1. Click "Logs" tab in Replit workspace
2. Filter by "Error" or "Warning"
3. Export logs for analysis

---

## 🎯 Monitoring Checklist

### Daily (Automated - No Action Needed)
- ✅ Health checks every 5 minutes
- ✅ Automatic email alerts on failures
- ✅ System metrics collection

### Weekly (Manual Review - 10 Minutes)
- [ ] Review UptimeRobot dashboard
- [ ] Check average response times
- [ ] Review error rate trends
- [ ] Verify all monitors are green

### Monthly (Performance Review - 30 Minutes)
- [ ] Analyze uptime percentage (target: >99.5%)
- [ ] Review alert history (any patterns?)
- [ ] Check database performance trends
- [ ] Update alert thresholds if needed

---

## 🚨 Alert Response Procedures

### Critical Alert: Database Down

1. **Immediate (0-5 minutes):**
   - Check https://tripzi.app/api/health
   - Verify Neon database status at https://neon.tech/status
   - Check server logs for error details

2. **Diagnosis (5-15 minutes):**
   - Check connection pool stats
   - Look for "frozen Error" or WebSocket messages
   - Verify REPLIT_CONTEXT is set to 'prod'

3. **Resolution:**
   - **If frozen Error**: Database config issue - redeploy with correct config
   - **If timeout**: Temporary Neon issue - wait 5-10 minutes, verify recovery
   - **If connection pool exhausted**: Server restart may be needed

### Warning Alert: Slow Performance

1. **Monitor:** Check if performance recovers within 15 minutes
2. **Investigate:** Review recent deployments or traffic spikes
3. **Action:** If sustained >30 minutes, consider scaling database

### Critical Alert: Service Down (API failures)

1. **Check service status pages:**
   - OpenRouter: https://status.openrouter.ai
   - Firebase: https://status.firebase.google.com
   - Amadeus: Check email for notifications

2. **Temporary workaround:** Some features may degrade gracefully
3. **Communication:** Update users via status page if extended outage

---

## 📊 Monitoring Dashboard Access

### Health Status Dashboard
**URL:** https://tripzi.app/api/health  
**Public:** Yes (no sensitive data exposed)  
**Refresh:** Every 5 minutes

**Shows:**
- Service-by-service health
- Response times
- Uptime statistics
- Last check timestamps

### System Metrics Dashboard
**URL:** https://tripzi.app/api/system/health  
**Public:** No (contains internal metrics)  
**Refresh:** Real-time

**Shows:**
- CPU and memory usage
- Error rates
- API performance
- Active alerts

---

## 🔐 Security & Privacy

### What's Monitored
✅ System health and performance  
✅ API availability  
✅ Response times  
✅ Error rates  

### What's NOT Logged
❌ User data or PII  
❌ API keys or secrets  
❌ Authentication tokens  
❌ User activity or behavior  

### Alert Emails
- Sent only to configured admin email
- Contains system metrics only
- No user-identifiable information
- Rate-limited to prevent spam

---

## 💡 Best Practices

### 1. Monitor What Matters
Focus on metrics that impact user experience:
- Can users access the site? (Uptime)
- Is it fast enough? (Response time <2s)
- Are bookings saving? (Database health)

### 2. Set Realistic Thresholds
- **Don't alert on every blip:** 3 consecutive failures prevents false positives
- **Tune over time:** Adjust thresholds based on actual usage patterns
- **Prioritize critical services:** Database > Auth > External APIs

### 3. Respond Quickly
- **Critical alerts:** Respond within 15 minutes
- **Warnings:** Investigate within 1 hour
- **Trends:** Review weekly for patterns

### 4. Keep It Simple
- External monitoring (UptimeRobot): Set it and forget it
- Email alerts: Actionable, not noisy
- Status checks: Quick at-a-glance health

---

## 📈 Success Metrics

### Target SLAs (Service Level Agreements)

| Metric | Target | Current |
|--------|--------|---------|
| **Uptime** | >99.5% | Monitor via UptimeRobot |
| **Response Time** | <2s (p95) | Check /api/system/health |
| **Database Availability** | >99.9% | Enhanced health check |
| **Alert Response** | <15min | Manual tracking |

### Monthly Review Questions

1. What was our uptime percentage?
2. How many alerts were triggered?
3. Were any alerts false positives?
4. What was average response time?
5. Any patterns in failures?

---

## 🛠️ Troubleshooting

### Health Check Returns "degraded"

**Likely cause:** One service has slow response times

**Steps:**
1. Check which service is slow in /api/health response
2. If database: Check Neon dashboard
3. If API: Check external service status page
4. If persistent: May need to optimize queries or upgrade tier

### No Alerts Received (But Service Is Down)

**Likely cause:** Email configuration issue

**Steps:**
1. Verify RESEND_API_KEY is set
2. Check ADMIN_EMAIL environment variable
3. Test alert manually: POST to /api/test-alert (create this endpoint)
4. Check Resend dashboard for delivery status

### False Positive Alerts

**Likely cause:** Threshold too sensitive or temporary network blip

**Steps:**
1. Increase consecutive failure threshold (currently 3)
2. Increase alert cooldown (currently 15 minutes)
3. Review and adjust response time thresholds

---

## 📞 Support & Escalation

### For Immediate Issues

1. **Check Health Dashboard:** https://tripzi.app/api/health
2. **Review Logs:** Replit workspace > Logs tab
3. **External Services:** Check status pages (Neon, Firebase, OpenRouter)

### For Non-Urgent Issues

1. Review this documentation
2. Check monthly metrics trends
3. Adjust monitoring thresholds as needed

---

## ✅ Quick Start Checklist

**Today (15 minutes):**
- [ ] Sign up for UptimeRobot (free)
- [ ] Add 5 monitors (see Section 3 above)
- [ ] Configure email alerts
- [ ] Test by accessing https://tripzi.app/api/health

**This Week:**
- [ ] Set up admin email for alerts
- [ ] Create public status page (optional)
- [ ] Add phone number for SMS critical alerts

**Ongoing:**
- [ ] Check UptimeRobot dashboard weekly
- [ ] Respond to alerts within 15 minutes
- [ ] Review monthly uptime reports

---

**Last Updated:** November 15, 2025  
**Version:** 1.0  
**Contact:** admin@tripzi.app
