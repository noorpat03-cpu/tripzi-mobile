import { sendTravelPlanEmail } from './email-service';
import { deepSeekTravelGuru } from './deepseek-travel-guru';

interface MarketingContentPackage {
  date: string;
  platforms: {
    tiktok: ContentItem[];
    instagram: ContentItem[];
    twitter: ContentItem[];
    reddit: ContentItem[];
    youtube: ContentItem[];
    facebook: ContentItem[];
    linkedin: ContentItem[];
  };
  seoContent: SEOContentItem[];
  emailCampaigns: EmailCampaignItem[];
  leadMagnets: LeadMagnetItem[];
}

interface ContentItem {
  title: string;
  content: string;
  hashtags?: string[];
  timing: string;
  audience: string;
  callToAction: string;
}

interface SEOContentItem {
  title: string;
  keyword: string;
  location: string;
  content: string;
  metaDescription: string;
  targetURL: string;
}

interface EmailCampaignItem {
  subject: string;
  content: string;
  audience: string;
  timing: string;
}

interface LeadMagnetItem {
  title: string;
  description: string;
  content: string;
  downloadFormat: string;
}

class MarketingContentDelivery {
  private numaEmail = 'Numa.patel786@gmail.com';
  private adminEmail = 'purvicetravel@gmail.com';

  async generateDailyContentPackage(): Promise<MarketingContentPackage> {
    const today = new Date().toISOString().split('T')[0];
    
    console.log('📦 Generating daily marketing content package');

    const contentPackage: MarketingContentPackage = {
      date: today,
      platforms: {
        tiktok: await this.generateTikTokContent(),
        instagram: await this.generateInstagramContent(),
        twitter: await this.generateTwitterContent(),
        reddit: await this.generateRedditContent(),
        youtube: await this.generateYouTubeContent(),
        facebook: await this.generateFacebookContent(),
        linkedin: await this.generateLinkedInContent()
      },
      seoContent: await this.generateSEOContent(),
      emailCampaigns: await this.generateEmailCampaigns(),
      leadMagnets: await this.generateLeadMagnets()
    };

    return contentPackage;
  }

  private async generateTikTokContent(): Promise<ContentItem[]> {
    const topics = [
      'Hidden travel gems locals don\'t want you to know',
      'Travel hacks that save thousands of dollars',
      'Biggest travel mistakes that ruin trips',
      'AI travel planning vs traditional methods'
    ];

    const content: ContentItem[] = [];
    
    for (const topic of topics) {
      const response = await deepSeekTravelGuru.chat({
        message: `Create viral TikTok script for "${topic}". Include:
          - Hook in first 3 seconds
          - Visual demonstration ideas
          - Trending elements
          - Call-to-action for Purvice
          Keep under 60 seconds, make it shareable.`,
        context: { userProfile: { interests: ['viral-content', 'tiktok'] } }
      });

      content.push({
        title: topic,
        content: response.message,
        hashtags: ['#travelhacks', '#wanderlust', '#solotravel', '#budgettravel', '#aitravel'],
        timing: 'Post at 6PM-9PM for maximum engagement',
        audience: 'Travel enthusiasts aged 18-35',
        callToAction: 'Try Purvice AI for personalized travel planning'
      });
    }

    return content;
  }

  private async generateInstagramContent(): Promise<ContentItem[]> {
    const themes = [
      'Solo female travel empowerment',
      'Budget travel destinations 2025',
      'AI-powered itinerary showcase',
      'Travel photography secrets'
    ];

    const content: ContentItem[] = [];
    
    for (const theme of themes) {
      const response = await deepSeekTravelGuru.chat({
        message: `Create Instagram post about "${theme}". Include:
          - Engaging caption with storytelling
          - Story sequence ideas
          - User engagement hooks
          - Visual content suggestions
          Focus on community building and shareability.`,
        context: { userProfile: { interests: ['instagram', 'visual-storytelling'] } }
      });

      content.push({
        title: theme,
        content: response.message,
        hashtags: ['#travel', '#wanderlust', '#instatravel', '#solotravel', '#travelgram'],
        timing: 'Post at 11AM or 5PM for optimal reach',
        audience: 'Travel-loving millennials and Gen Z',
        callToAction: 'Link in bio for AI travel planning'
      });
    }

    return content;
  }

  private async generateTwitterContent(): Promise<ContentItem[]> {
    const threadTopics = [
      'Travel industry disruption by AI',
      'Post-pandemic travel trends',
      'Sustainable travel practices',
      'Digital nomad lifestyle insights'
    ];

    const content: ContentItem[] = [];
    
    for (const topic of threadTopics) {
      const response = await deepSeekTravelGuru.chat({
        message: `Create Twitter thread about "${topic}". Include:
          - Compelling opening tweet
          - 8-10 insightful follow-up tweets
          - Data and statistics
          - Engaging conclusion
          Make it informative and shareable.`,
        context: { userProfile: { interests: ['twitter', 'thought-leadership'] } }
      });

      content.push({
        title: topic,
        content: response.message,
        hashtags: ['#TravelTwitter', '#TravelTech', '#AI', '#DigitalNomad'],
        timing: 'Post threads at 9AM or 1PM EST',
        audience: 'Travel industry professionals and enthusiasts',
        callToAction: 'Discover AI travel planning at purvice.com'
      });
    }

    return content;
  }

  private async generateRedditContent(): Promise<ContentItem[]> {
    const communities = [
      { subreddit: 'r/travel', topic: 'Complete guide to safe solo travel' },
      { subreddit: 'r/solotravel', topic: 'How I planned 3 months in Europe with AI' },
      { subreddit: 'r/backpacking', topic: 'Budget travel optimization strategies' },
      { subreddit: 'r/digitalnomad', topic: 'Remote work travel planning essentials' }
    ];

    const content: ContentItem[] = [];
    
    for (const item of communities) {
      const response = await deepSeekTravelGuru.chat({
        message: `Create authentic Reddit post for ${item.subreddit} about "${item.topic}". Include:
          - Personal experience elements
          - Helpful, actionable advice
          - Community-appropriate tone
          - Natural, non-promotional language
          Focus on providing genuine value to the community.`,
        context: { userProfile: { interests: ['reddit', 'community-engagement'] } }
      });

      content.push({
        title: `${item.subreddit}: ${item.topic}`,
        content: response.message,
        timing: 'Post during peak hours: 8AM-10AM or 7PM-9PM EST',
        audience: `${item.subreddit} community members`,
        callToAction: 'Subtle mention of AI travel tools only if relevant'
      });
    }

    return content;
  }

  private async generateYouTubeContent(): Promise<ContentItem[]> {
    const videoTopics = [
      'Ultimate Tokyo Travel Guide 2025',
      'Paris Hidden Gems: Local Secrets Revealed',
      'Solo Female Travel: Complete Safety Guide',
      'AI vs Traditional Travel Planning: Full Comparison'
    ];

    const content: ContentItem[] = [];
    
    for (const topic of videoTopics) {
      const response = await deepSeekTravelGuru.chat({
        message: `Create YouTube video outline for "${topic}". Include:
          - SEO-optimized title and description
          - Detailed script with timestamps
          - Thumbnail ideas
          - Keyword optimization
          - Engagement hooks
          Target 10-15 minute videos for maximum retention.`,
        context: { userProfile: { interests: ['youtube', 'video-content'] } }
      });

      content.push({
        title: topic,
        content: response.message,
        timing: 'Upload Tuesdays and Fridays at 2PM EST',
        audience: 'Travel planners and destination researchers',
        callToAction: 'Subscribe and try Purvice for AI travel planning'
      });
    }

    return content;
  }

  private async generateFacebookContent(): Promise<ContentItem[]> {
    const groupTopics = [
      'Travel planning group discussion starters',
      'Family travel tips and insights',
      'Budget travel success stories',
      'Travel safety awareness posts'
    ];

    const content: ContentItem[] = [];
    
    for (const topic of groupTopics) {
      const response = await deepSeekTravelGuru.chat({
        message: `Create Facebook group content about "${topic}". Include:
          - Engaging discussion starters
          - Helpful tips and insights
          - Community building elements
          - Share-worthy content
          Focus on building relationships and trust.`,
        context: { userProfile: { interests: ['facebook', 'community-building'] } }
      });

      content.push({
        title: topic,
        content: response.message,
        timing: 'Post during peak engagement: 1PM-4PM',
        audience: 'Travel planning group members',
        callToAction: 'Build relationships first, mention tools naturally'
      });
    }

    return content;
  }

  private async generateLinkedInContent(): Promise<ContentItem[]> {
    const professionalTopics = [
      'Future of travel technology industry',
      'Remote work travel trends analysis',
      'AI disruption in travel sector',
      'Sustainable business travel practices'
    ];

    const content: ContentItem[] = [];
    
    for (const topic of professionalTopics) {
      const response = await deepSeekTravelGuru.chat({
        message: `Create LinkedIn thought leadership post about "${topic}". Include:
          - Professional insights and analysis
          - Industry data and trends
          - Business implications
          - Forward-looking perspective
          Position as industry expert commentary.`,
        context: { userProfile: { interests: ['linkedin', 'professional-content'] } }
      });

      content.push({
        title: topic,
        content: response.message,
        timing: 'Post Tuesday-Thursday 8AM-10AM',
        audience: 'Travel industry professionals',
        callToAction: 'Connect and discuss travel innovation'
      });
    }

    return content;
  }

  private async generateSEOContent(): Promise<SEOContentItem[]> {
    const seoTargets = [
      { keyword: 'Tokyo travel guide 2025', location: 'Tokyo' },
      { keyword: 'Paris hidden gems', location: 'Paris' },
      { keyword: 'Solo travel safety tips', location: 'Global' },
      { keyword: 'Budget travel Europe', location: 'Europe' }
    ];

    const content: SEOContentItem[] = [];
    
    for (const target of seoTargets) {
      const response = await deepSeekTravelGuru.chat({
        message: `Create SEO-optimized article for "${target.keyword}" in ${target.location}. Include:
          - SEO title under 60 characters
          - Meta description under 160 characters
          - H1, H2, H3 structure
          - 1500+ words comprehensive content
          - Natural keyword integration
          - Internal linking opportunities
          Focus on search intent and user value.`,
        context: { location: { city: target.location }, userProfile: { interests: ['seo', 'content-marketing'] } }
      });

      content.push({
        title: target.keyword,
        keyword: target.keyword,
        location: target.location,
        content: response.message,
        metaDescription: `Discover ${target.keyword} with expert insights and AI-powered recommendations`,
        targetURL: `/destinations/${target.location.toLowerCase()}`
      });
    }

    return content;
  }

  private async generateEmailCampaigns(): Promise<EmailCampaignItem[]> {
    const campaigns = [
      { subject: 'Weekly Travel Inspiration: Hidden Gems Edition', audience: 'All subscribers' },
      { subject: 'Travel Planning Made Easy: AI vs Traditional Methods', audience: 'New subscribers' },
      { subject: 'Exclusive: Solo Travel Safety Checklist', audience: 'Solo travelers' },
      { subject: 'Budget Travel Secrets: Save 70% on Your Next Trip', audience: 'Budget travelers' }
    ];

    const content: EmailCampaignItem[] = [];
    
    for (const campaign of campaigns) {
      const response = await deepSeekTravelGuru.chat({
        message: `Create email newsletter for "${campaign.subject}" targeting ${campaign.audience}. Include:
          - Engaging opening
          - Valuable travel content
          - Personal stories
          - Clear call-to-action
          - Professional email formatting
          Make it valuable enough to forward to friends.`,
        context: { userProfile: { interests: ['email-marketing', 'newsletter'] } }
      });

      content.push({
        subject: campaign.subject,
        content: response.message,
        audience: campaign.audience,
        timing: 'Send Wednesdays at 10AM EST for optimal open rates'
      });
    }

    return content;
  }

  private async generateLeadMagnets(): Promise<LeadMagnetItem[]> {
    const magnets = [
      'Ultimate Solo Travel Safety Guide',
      'Budget Travel Planning Checklist',
      'AI Travel Planning Masterclass',
      'Hidden Gems Guide: Top 20 Cities'
    ];

    const content: LeadMagnetItem[] = [];
    
    for (const magnet of magnets) {
      const response = await deepSeekTravelGuru.chat({
        message: `Create comprehensive lead magnet content for "${magnet}". Include:
          - PDF-ready formatting
          - Actionable checklists
          - Expert insights
          - Step-by-step instructions
          - Resource recommendations
          Make it valuable enough to exchange email for.`,
        context: { userProfile: { interests: ['lead-generation', 'downloadable-content'] } }
      });

      content.push({
        title: magnet,
        description: `Comprehensive guide to ${magnet.toLowerCase()} with expert insights`,
        content: response.message,
        downloadFormat: 'PDF with interactive elements'
      });
    }

    return content;
  }

  async sendDailyContentPackage(): Promise<void> {
    try {
      console.log('📧 Generating and sending daily content package');
      
      const contentPackage = await this.generateDailyContentPackage();
      const emailContent = this.formatContentPackageEmail(contentPackage);
      
      // Send to Numa with admin CC'd
      await sendTravelPlanEmail(
        this.numaEmail,
        emailContent,
        `Daily Marketing Content Package - ${contentPackage.date}`
      );

      // Send copy to admin
      await sendTravelPlanEmail(
        this.adminEmail,
        emailContent,
        `Daily Marketing Content Package - ${contentPackage.date} [COPY]`
      );

      console.log('✅ Daily content package sent successfully');
      console.log(`📮 Primary recipient: ${this.numaEmail}`);
      console.log(`📮 CC recipient: ${this.adminEmail}`);
      
    } catch (error) {
      console.error('❌ Failed to send daily content package:', error);
    }
  }

  private formatContentPackageEmail(pkg: MarketingContentPackage): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .header { background: #1e40af; color: white; padding: 20px; text-align: center; }
    .section { margin: 20px 0; padding: 15px; border-left: 4px solid #1e40af; }
    .platform { background: #f8f9fa; padding: 15px; margin: 10px 0; border-radius: 8px; }
    .content-item { background: white; padding: 10px; margin: 8px 0; border-radius: 5px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .hashtags { color: #0066cc; font-style: italic; }
    .timing { background: #e3f2fd; padding: 5px; border-radius: 3px; font-size: 0.9em; }
    .cta { background: #4caf50; color: white; padding: 8px; border-radius: 4px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>🚀 Daily Marketing Content Package</h1>
    <p>Date: ${pkg.date} | Ready for Social Media Posting</p>
  </div>

  <div class="section">
    <h2>📱 TikTok Content (${pkg.platforms.tiktok.length} videos)</h2>
    ${pkg.platforms.tiktok.map(item => `
      <div class="content-item">
        <h3>${item.title}</h3>
        <p><strong>Content:</strong> ${item.content}</p>
        <p class="hashtags"><strong>Hashtags:</strong> ${item.hashtags?.join(' ')}</p>
        <p class="timing"><strong>Best Timing:</strong> ${item.timing}</p>
        <p class="cta"><strong>CTA:</strong> ${item.callToAction}</p>
      </div>
    `).join('')}
  </div>

  <div class="section">
    <h2>📸 Instagram Content (${pkg.platforms.instagram.length} posts)</h2>
    ${pkg.platforms.instagram.map(item => `
      <div class="content-item">
        <h3>${item.title}</h3>
        <p><strong>Content:</strong> ${item.content}</p>
        <p class="hashtags"><strong>Hashtags:</strong> ${item.hashtags?.join(' ')}</p>
        <p class="timing"><strong>Best Timing:</strong> ${item.timing}</p>
        <p class="cta"><strong>CTA:</strong> ${item.callToAction}</p>
      </div>
    `).join('')}
  </div>

  <div class="section">
    <h2>🐦 Twitter Content (${pkg.platforms.twitter.length} threads)</h2>
    ${pkg.platforms.twitter.map(item => `
      <div class="content-item">
        <h3>${item.title}</h3>
        <p><strong>Thread Content:</strong> ${item.content}</p>
        <p class="hashtags"><strong>Hashtags:</strong> ${item.hashtags?.join(' ')}</p>
        <p class="timing"><strong>Best Timing:</strong> ${item.timing}</p>
        <p class="cta"><strong>CTA:</strong> ${item.callToAction}</p>
      </div>
    `).join('')}
  </div>

  <div class="section">
    <h2>📱 Reddit Content (${pkg.platforms.reddit.length} posts)</h2>
    ${pkg.platforms.reddit.map(item => `
      <div class="content-item">
        <h3>${item.title}</h3>
        <p><strong>Post Content:</strong> ${item.content}</p>
        <p class="timing"><strong>Best Timing:</strong> ${item.timing}</p>
        <p><strong>Audience:</strong> ${item.audience}</p>
      </div>
    `).join('')}
  </div>

  <div class="section">
    <h2>🎥 YouTube Content (${pkg.platforms.youtube.length} videos)</h2>
    ${pkg.platforms.youtube.map(item => `
      <div class="content-item">
        <h3>${item.title}</h3>
        <p><strong>Video Outline:</strong> ${item.content}</p>
        <p class="timing"><strong>Best Timing:</strong> ${item.timing}</p>
        <p class="cta"><strong>CTA:</strong> ${item.callToAction}</p>
      </div>
    `).join('')}
  </div>

  <div class="section">
    <h2>📧 Email Campaigns (${pkg.emailCampaigns.length} campaigns)</h2>
    ${pkg.emailCampaigns.map(item => `
      <div class="content-item">
        <h3>${item.subject}</h3>
        <p><strong>Content:</strong> ${item.content}</p>
        <p><strong>Target:</strong> ${item.audience}</p>
        <p class="timing"><strong>Send Time:</strong> ${item.timing}</p>
      </div>
    `).join('')}
  </div>

  <div class="section">
    <h2>🔍 SEO Content (${pkg.seoContent.length} articles)</h2>
    ${pkg.seoContent.map(item => `
      <div class="content-item">
        <h3>${item.title}</h3>
        <p><strong>Keyword:</strong> ${item.keyword}</p>
        <p><strong>Location:</strong> ${item.location}</p>
        <p><strong>Meta Description:</strong> ${item.metaDescription}</p>
        <p><strong>Target URL:</strong> ${item.targetURL}</p>
        <p><strong>Content:</strong> ${item.content.substring(0, 200)}...</p>
      </div>
    `).join('')}
  </div>

  <div class="section">
    <h2>🎁 Lead Magnets (${pkg.leadMagnets.length} resources)</h2>
    ${pkg.leadMagnets.map(item => `
      <div class="content-item">
        <h3>${item.title}</h3>
        <p><strong>Description:</strong> ${item.description}</p>
        <p><strong>Format:</strong> ${item.downloadFormat}</p>
        <p><strong>Content Preview:</strong> ${item.content.substring(0, 200)}...</p>
      </div>
    `).join('')}
  </div>

  <div class="section">
    <h2>📊 Posting Schedule Summary</h2>
    <ul>
      <li><strong>TikTok:</strong> 3 videos daily (6PM-9PM peak engagement)</li>
      <li><strong>Instagram:</strong> 1 post + 3-5 stories daily (11AM, 5PM optimal)</li>
      <li><strong>Twitter:</strong> 1 thread daily (9AM or 1PM EST)</li>
      <li><strong>Reddit:</strong> 1 community post daily (8AM-10AM, 7PM-9PM EST)</li>
      <li><strong>YouTube:</strong> 2 videos weekly (Tuesdays & Fridays 2PM EST)</li>
      <li><strong>Facebook:</strong> Group engagement (1PM-4PM)</li>
      <li><strong>LinkedIn:</strong> Professional content (Tue-Thu 8AM-10AM)</li>
    </ul>
  </div>

  <div class="section">
    <h2>🎯 Key Objectives</h2>
    <ul>
      <li>Build authentic community engagement across all platforms</li>
      <li>Drive organic traffic to purvice.com</li>
      <li>Generate email sign-ups through valuable content</li>
      <li>Establish thought leadership in travel technology</li>
      <li>Target: 1000 signups through organic growth</li>
    </ul>
  </div>

  <p style="text-align: center; color: #666; margin-top: 30px;">
    Generated by Purvice Autonomous Marketing Engine<br>
    Next package will be delivered tomorrow at the same time.
  </p>
</body>
</html>
    `;
  }

  // Schedule daily content delivery
  startDailyContentDelivery(): void {
    // Send immediately on startup
    setTimeout(() => {
      this.sendDailyContentPackage();
    }, 2000);

    // Then send daily at 8:00 AM UTC
    const now = new Date();
    const tomorrow8AM = new Date();
    tomorrow8AM.setUTCDate(now.getUTCDate() + 1);
    tomorrow8AM.setUTCHours(8, 0, 0, 0);

    const msUntilTomorrow8AM = tomorrow8AM.getTime() - now.getTime();

    setTimeout(() => {
      this.sendDailyContentPackage();
      // Then repeat every 24 hours
      setInterval(() => {
        this.sendDailyContentPackage();
      }, 24 * 60 * 60 * 1000);
    }, msUntilTomorrow8AM);

    console.log('📅 Daily content delivery scheduled for 8:00 AM UTC');
    console.log(`📮 Content will be sent to: ${this.numaEmail}`);
    console.log(`📮 Admin copy sent to: ${this.adminEmail}`);
  }
}

export const marketingContentDelivery = new MarketingContentDelivery();