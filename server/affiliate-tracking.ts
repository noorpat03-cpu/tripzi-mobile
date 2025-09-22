import express from 'express';
import { z } from 'zod';

const router = express.Router();

// Affiliate click tracking schema
const affiliateClickSchema = z.object({
  program: z.enum(['booking', 'expedia', 'skyscanner', 'kiwi', 'rentalcars', 'worldnomads', 'wise', 'saily', 'tripadvisor', 'opentable']),
  cityName: z.string(),
  countryCode: z.string(),
  userId: z.string().optional(),
  sessionId: z.string(),
  clickType: z.enum(['hotel', 'flight', 'car', 'insurance', 'currency', 'data', 'restaurant', 'attraction', 'experience']),
  clickedAt: z.string().datetime()
});

// Revenue tracking schema
const revenueTrackingSchema = z.object({
  program: z.string(),
  affiliateId: z.string(),
  bookingValue: z.number(),
  commissionRate: z.number(),
  commissionAmount: z.number(),
  bookingDate: z.string().datetime(),
  conversionId: z.string()
});

// In-memory storage for demo (should use database in production)
let affiliateClicks: any[] = [];
let revenueData: any[] = [];

// Track affiliate clicks
router.post('/api/affiliate/track-click', (req, res) => {
  try {
    const clickData = affiliateClickSchema.parse(req.body);
    
    const clickRecord = {
      id: Date.now().toString(),
      ...clickData,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
      referrer: req.headers.referer
    };
    
    affiliateClicks.push(clickRecord);
    
    // Generate affiliate URL with tracking parameters
    const trackingParams = new URLSearchParams({
      source: 'purvice',
      campaign: `${clickData.cityName}_${clickData.clickType}`,
      medium: 'affiliate',
      content: clickData.program,
      click_id: clickRecord.id
    });
    
    // Check for required affiliate credentials
    const bookingAffiliateId = process.env.BOOKING_AFFILIATE_ID;
    const expediaAffiliateId = process.env.EXPEDIA_AFFILIATE_ID;
    
    // Generate appropriate URLs based on click type and program
    let affiliateUrl = '';
    
    switch (clickData.program) {
      case 'booking':
        affiliateUrl = bookingAffiliateId 
          ? `https://www.booking.com/searchresults.html?aid=${bookingAffiliateId}&ss=${encodeURIComponent(clickData.cityName)}&${trackingParams}`
          : `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(clickData.cityName)}&${trackingParams}`;
        break;
        
      case 'expedia':
        if (clickData.clickType === 'hotel') {
          affiliateUrl = `https://www.expedia.com/Hotel-Search?destination=${encodeURIComponent(clickData.cityName)}&${trackingParams}`;
        } else if (clickData.clickType === 'flight') {
          affiliateUrl = `https://www.expedia.com/Flights-Search?flight-type=on&starDate=&endDate=&mode=search&trip=oneway&leg1=from:,to:${encodeURIComponent(clickData.cityName)}&${trackingParams}`;
        } else if (clickData.clickType === 'car') {
          affiliateUrl = `https://www.expedia.com/Cars-Search?locn=${encodeURIComponent(clickData.cityName)}&${trackingParams}`;
        }
        break;
        
      case 'skyscanner':
        // Simple Skyscanner homepage with tracking - user can search from there
        affiliateUrl = `https://www.skyscanner.com/?${trackingParams}`;
        break;
        
      case 'kiwi':
        // Kiwi.com affiliate link with tracking
        affiliateUrl = `https://www.kiwi.com/?${trackingParams}`;
        break;
        
      case 'rentalcars':
        // Simple RentalCars homepage with tracking - user can search from there
        affiliateUrl = `https://www.rentalcars.com/?${trackingParams}`;
        break;
        
      case 'worldnomads':
        // WorldNomads travel insurance with destination info
        affiliateUrl = `https://www.worldnomads.com/travel-insurance?destination=${encodeURIComponent(clickData.cityName)}&${trackingParams}`;
        break;
        
      case 'wise':
        affiliateUrl = `https://wise.com/gb/send-money?${trackingParams}`;
        break;
        
      case 'saily':
        affiliateUrl = `https://saily.com/?${trackingParams}`;
        break;
        
      case 'tripadvisor':
        // TripAdvisor affiliate link for attractions and experiences (50-80% commission)
        if (clickData.clickType === 'attraction' || clickData.clickType === 'experience') {
          affiliateUrl = `https://www.tripadvisor.com/Attractions-g1-${encodeURIComponent(clickData.cityName)}-Activities.html?${trackingParams}`;
        } else if (clickData.clickType === 'restaurant') {
          affiliateUrl = `https://www.tripadvisor.com/Restaurants-g1-${encodeURIComponent(clickData.cityName)}.html?${trackingParams}`;
        } else if (clickData.clickType === 'hotel') {
          affiliateUrl = `https://www.tripadvisor.com/Hotels-g1-${encodeURIComponent(clickData.cityName)}-Hotels.html?${trackingParams}`;
        } else {
          // General TripAdvisor search for the city
          affiliateUrl = `https://www.tripadvisor.com/Tourism-g1-${encodeURIComponent(clickData.cityName)}-Vacations.html?${trackingParams}`;
        }
        break;
        
      case 'opentable':
        // OpenTable affiliate link for restaurant reservations (revenue-based commission)
        const openTableAffiliateId = process.env.OPENTABLE_AFFILIATE_ID;
        if (clickData.clickType === 'restaurant') {
          affiliateUrl = openTableAffiliateId 
            ? `https://www.opentable.com/s/${encodeURIComponent(clickData.cityName)}?corrid=${openTableAffiliateId}&${trackingParams}`
            : `https://www.opentable.com/s/${encodeURIComponent(clickData.cityName)}?${trackingParams}`;
        } else {
          // OpenTable city search fallback
          affiliateUrl = openTableAffiliateId 
            ? `https://www.opentable.com/s/${encodeURIComponent(clickData.cityName)}?corrid=${openTableAffiliateId}&${trackingParams}`
            : `https://www.opentable.com/s/${encodeURIComponent(clickData.cityName)}?${trackingParams}`;
        }
        break;
        
      default:
        return res.status(400).json({
          success: false,
          error: `Unknown affiliate program: ${clickData.program}`,
          clickId: clickRecord.id
        });
    }
    
    if (!affiliateUrl) {
      return res.status(400).json({
        success: false,
        error: `Affiliate program "${clickData.program}" requires setup. Please contact support to activate this booking partner.`,
        clickId: clickRecord.id,
        program: clickData.program
      });
    }
    
    res.json({
      success: true,
      clickId: clickRecord.id,
      redirectUrl: affiliateUrl,
      trackingParams: Object.fromEntries(trackingParams)
    });
  } catch (error) {
    res.status(400).json({ error: 'Invalid click tracking data' });
  }
});

// Record revenue from successful bookings
router.post('/api/affiliate/track-revenue', (req, res) => {
  try {
    const revenueRecord = revenueTrackingSchema.parse(req.body);
    
    const record = {
      id: Date.now().toString(),
      ...revenueRecord,
      recordedAt: new Date().toISOString()
    };
    
    revenueData.push(record);
    
    res.json({ success: true, revenueId: record.id });
  } catch (error) {
    res.status(400).json({ error: 'Invalid revenue tracking data' });
  }
});

// Get affiliate performance analytics
router.get('/api/affiliate/analytics', (req, res) => {
  const { startDate, endDate, program } = req.query;
  
  let filteredClicks = affiliateClicks;
  let filteredRevenue = revenueData;
  
  // Apply date filters
  if (startDate && endDate) {
    const start = new Date(startDate as string);
    const end = new Date(endDate as string);
    
    filteredClicks = affiliateClicks.filter(click => {
      const clickDate = new Date(click.clickedAt);
      return clickDate >= start && clickDate <= end;
    });
    
    filteredRevenue = revenueData.filter(revenue => {
      const revenueDate = new Date(revenue.bookingDate);
      return revenueDate >= start && revenueDate <= end;
    });
  }
  
  // Apply program filter
  if (program) {
    filteredClicks = filteredClicks.filter(click => click.program === program);
    filteredRevenue = filteredRevenue.filter(revenue => revenue.program === program);
  }
  
  // Calculate analytics
  const analytics = {
    totalClicks: filteredClicks.length,
    totalRevenue: filteredRevenue.reduce((sum, r) => sum + r.commissionAmount, 0),
    totalBookingValue: filteredRevenue.reduce((sum, r) => sum + r.bookingValue, 0),
    conversionRate: filteredClicks.length > 0 ? (filteredRevenue.length / filteredClicks.length) * 100 : 0,
    averageCommission: filteredRevenue.length > 0 ? filteredRevenue.reduce((sum, r) => sum + r.commissionAmount, 0) / filteredRevenue.length : 0,
    
    // Breakdown by program
    programBreakdown: Object.entries(
      filteredClicks.reduce((acc: any, click) => {
        acc[click.program] = (acc[click.program] || 0) + 1;
        return acc;
      }, {})
    ).map(([program, clicks]) => ({
      program,
      clicks,
      revenue: filteredRevenue.filter(r => r.program === program).reduce((sum, r) => sum + r.commissionAmount, 0)
    })),
    
    // Breakdown by destination
    destinationBreakdown: Object.entries(
      filteredClicks.reduce((acc: any, click) => {
        const destination = `${click.cityName}, ${click.countryCode}`;
        acc[destination] = (acc[destination] || 0) + 1;
        return acc;
      }, {})
    ).map(([destination, clicks]) => ({ destination, clicks })).slice(0, 10),
    
    // Monthly trend (last 12 months)
    monthlyTrend: Array.from({ length: 12 }, (_, i) => {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const monthKey = date.toISOString().substring(0, 7);
      
      const monthClicks = filteredClicks.filter(click => 
        click.clickedAt.startsWith(monthKey)
      ).length;
      
      const monthRevenue = filteredRevenue.filter(revenue =>
        revenue.bookingDate.startsWith(monthKey)
      ).reduce((sum, r) => sum + r.commissionAmount, 0);
      
      return {
        month: monthKey,
        clicks: monthClicks,
        revenue: monthRevenue
      };
    }).reverse()
  };
  
  res.json(analytics);
});

// Get revenue projections based on current performance
router.get('/api/affiliate/projections', (req, res) => {
  const last30DaysClicks = affiliateClicks.filter(click => {
    const clickDate = new Date(click.clickedAt);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return clickDate >= thirtyDaysAgo;
  }).length;
  
  const last30DaysRevenue = revenueData.filter(revenue => {
    const revenueDate = new Date(revenue.bookingDate);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return revenueDate >= thirtyDaysAgo;
  }).reduce((sum, r) => sum + r.commissionAmount, 0);
  
  const averageClicksPerDay = last30DaysClicks / 30;
  const averageRevenuePerDay = last30DaysRevenue / 30;
  
  const projections = {
    daily: {
      clicks: Math.round(averageClicksPerDay),
      revenue: averageRevenuePerDay
    },
    monthly: {
      clicks: Math.round(averageClicksPerDay * 30),
      revenue: averageRevenuePerDay * 30
    },
    quarterly: {
      clicks: Math.round(averageClicksPerDay * 90),
      revenue: averageRevenuePerDay * 90
    },
    yearly: {
      clicks: Math.round(averageClicksPerDay * 365),
      revenue: averageRevenuePerDay * 365
    },
    
    // Growth scenarios
    scenarios: [
      {
        name: 'Conservative (10% monthly growth)',
        monthlyRevenue: averageRevenuePerDay * 30 * 1.1,
        yearlyRevenue: averageRevenuePerDay * 365 * 1.1
      },
      {
        name: 'Moderate (25% monthly growth)',
        monthlyRevenue: averageRevenuePerDay * 30 * 1.25,
        yearlyRevenue: averageRevenuePerDay * 365 * 1.25
      },
      {
        name: 'Aggressive (50% monthly growth)',
        monthlyRevenue: averageRevenuePerDay * 30 * 1.5,
        yearlyRevenue: averageRevenuePerDay * 365 * 1.5
      }
    ],
    
    // Top performing programs
    topPrograms: Object.entries(
      revenueData.reduce((acc: any, revenue) => {
        acc[revenue.program] = (acc[revenue.program] || 0) + revenue.commissionAmount;
        return acc;
      }, {})
    ).sort(([,a], [,b]) => (b as number) - (a as number)).slice(0, 5).map(([program, revenue]) => ({
      program,
      revenue
    }))
  };
  
  res.json(projections);
});

// Get real-time performance dashboard data
router.get('/api/affiliate/dashboard', (req, res) => {
  const today = new Date().toISOString().substring(0, 10);
  const thisMonth = new Date().toISOString().substring(0, 7);
  
  const todayClicks = affiliateClicks.filter(click => click.clickedAt.startsWith(today)).length;
  const monthlyClicks = affiliateClicks.filter(click => click.clickedAt.startsWith(thisMonth)).length;
  
  const todayRevenue = revenueData.filter(revenue => revenue.bookingDate.startsWith(today))
    .reduce((sum, r) => sum + r.commissionAmount, 0);
  const monthlyRevenue = revenueData.filter(revenue => revenue.bookingDate.startsWith(thisMonth))
    .reduce((sum, r) => sum + r.commissionAmount, 0);
  
  const dashboard = {
    today: {
      clicks: todayClicks,
      revenue: todayRevenue,
      conversions: revenueData.filter(revenue => revenue.bookingDate.startsWith(today)).length
    },
    thisMonth: {
      clicks: monthlyClicks,
      revenue: monthlyRevenue,
      conversions: revenueData.filter(revenue => revenue.bookingDate.startsWith(thisMonth)).length
    },
    allTime: {
      clicks: affiliateClicks.length,
      revenue: revenueData.reduce((sum, r) => sum + r.commissionAmount, 0),
      conversions: revenueData.length
    },
    
    // Recent activity
    recentClicks: affiliateClicks.slice(-10).reverse(),
    recentConversions: revenueData.slice(-5).reverse(),
    
    // Performance by program
    programPerformance: Object.values(
      affiliateClicks.reduce((acc: any, click) => {
        if (!acc[click.program]) {
          acc[click.program] = {
            program: click.program,
            clicks: 0,
            revenue: 0,
            conversions: 0
          };
        }
        acc[click.program].clicks++;
        return acc;
      }, {})
    ).map((program: any) => {
      const programRevenue = revenueData.filter(r => r.program === program.program);
      program.revenue = programRevenue.reduce((sum, r) => sum + r.commissionAmount, 0);
      program.conversions = programRevenue.length;
      program.conversionRate = program.clicks > 0 ? (program.conversions / program.clicks) * 100 : 0;
      return program;
    })
  };
  
  res.json(dashboard);
});

export default router;