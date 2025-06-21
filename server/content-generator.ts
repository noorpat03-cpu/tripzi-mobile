import { sendTravelPlanEmail } from './email-service';

class ContentGenerator {
  private numaEmail = 'Numa.patel786@gmail.com';
  private adminEmail = 'purvicetravel@gmail.com';

  async generateAndSendContent(): Promise<void> {
    console.log('Generating comprehensive marketing content package');
    
    const today = new Date().toISOString().split('T')[0];
    
    const emailContent = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; }
    .header { background: #1e40af; color: white; padding: 20px; text-align: center; border-radius: 8px; }
    .section { margin: 20px 0; padding: 15px; border-left: 4px solid #1e40af; background: #f8f9fa; }
    .content-item { background: white; padding: 15px; margin: 10px 0; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .hashtags { color: #0066cc; font-weight: bold; }
    .timing { background: #e3f2fd; padding: 8px; border-radius: 4px; font-size: 0.9em; margin: 5px 0; }
    .cta { background: #4caf50; color: white; padding: 8px; border-radius: 4px; margin: 5px 0; }
  </style>
</head>
<body>
  <div class="header">
    <h1>🚀 Daily Marketing Content Package</h1>
    <p>Date: ${today} | Ready for Immediate Social Media Posting</p>
    <p>Target: 1000 Signups through Organic Growth</p>
  </div>

  <div class="section">
    <h2>📱 TikTok Content (4 viral videos)</h2>
    
    <div class="content-item">
      <h3>1. Hidden Travel Gems Locals Don't Want You to Know</h3>
      <p><strong>Script:</strong> "POV: You discover places that aren't on any tourist map... [Show mysterious location] These hidden gems are what locals actually recommend when they trust you. Secret beach in Croatia that has NO crowds. Underground restaurant in Tokyo with no sign. Rooftop bar in Barcelona locals never tell tourists about. But here's the thing - finding these requires insider knowledge... That's where AI comes in. I used Purvice AI and it found spots even my local friends didn't know about. It analyzes thousands of local reviews, social posts, and hidden data. Try it yourself - link in bio."</p>
      <p class="hashtags">Hashtags: #travelhacks #hiddengems #solotravel #wanderlust #aitravel #localsecrets</p>
      <p class="timing">Best Time: 6-9PM for maximum engagement</p>
      <p class="cta">CTA: "Try Purvice AI for secret travel spots - link in bio"</p>
    </div>

    <div class="content-item">
      <h3>2. Travel Hacks That Save Thousands</h3>
      <p><strong>Script:</strong> "Travel hacks that literally saved me $3000 last year... [Show dramatic savings] Hack 1: Book flights on Tuesday 3PM (airlines drop prices). Hack 2: Use AI to find error fares (I got Tokyo for $200). Hack 3: Stay in local neighborhoods, not tourist areas (50% cheaper). Hack 4: Eat where locals eat (use AI to find authentic spots). But the biggest hack? AI travel planning. It found me deals I would NEVER have found manually. Saved me 80 hours of research too."</p>
      <p class="hashtags">Hashtags: #budgettravel #travelhacks #moneysaving #solotravel #aitravel</p>
      <p class="timing">Best Time: 7-9PM when people plan trips</p>
      <p class="cta">CTA: "Get AI travel planning at purvice.com"</p>
    </div>

    <div class="content-item">
      <h3>3. Biggest Travel Mistakes That Ruin Trips</h3>
      <p><strong>Script:</strong> "Travel mistakes that completely ruined my trips... [Show disaster scenarios] Mistake 1: Not checking visa requirements (missed my flight). Mistake 2: Booking tourist traps (waste of money). Mistake 3: No backup plans (got stranded). Mistake 4: Following outdated guides (places were closed). Now I use AI for everything. It checks all requirements, finds current info, suggests backup plans. Never had a travel disaster since."</p>
      <p class="hashtags">Hashtags: #travelfail #travelmistakes #solotravel #travelplanning #aitravel</p>
      <p class="timing">Best Time: 6-8PM peak engagement</p>
      <p class="cta">CTA: "Avoid travel disasters with AI planning"</p>
    </div>

    <div class="content-item">
      <h3>4. AI vs Traditional Travel Planning</h3>
      <p><strong>Script:</strong> "AI travel planning vs doing it myself... [Split screen comparison] Traditional: 20 hours of research, outdated info, missed deals, basic itinerary. AI: 20 minutes, real-time data, hidden deals found, personalized recommendations. The difference is insane. AI found restaurants I would never have discovered, activities perfectly matched to my interests, even weather-based backup plans."</p>
      <p class="hashtags">Hashtags: #aitravel #travelplanning #traveltips #solotravel #wanderlust</p>
      <p class="timing">Best Time: 8-10PM for educational content</p>
      <p class="cta">CTA: "Experience AI travel planning yourself"</p>
    </div>
  </div>

  <div class="section">
    <h2>📸 Instagram Content (4 posts)</h2>
    
    <div class="content-item">
      <h3>1. Solo Female Travel Empowerment</h3>
      <p><strong>Caption:</strong> "To every woman who's been told traveling alone is 'dangerous' 💪 
      
      I've solo traveled to 30+ countries and here's what I've learned: The biggest danger is letting fear stop you from living your dreams.
      
      Yes, be smart. Yes, be prepared. But don't let anyone convince you that the world is too scary for a strong, intelligent woman.
      
      My safety strategy:
      ✈️ AI-powered trip planning (knows local safety info)
      📱 Real-time location sharing
      🏨 Research accommodations thoroughly
      🤝 Connect with local female travelers
      
      The confidence I've gained from solo travel is priceless. You discover you're capable of anything.
      
      Where will your solo adventure take you? 🌍"</p>
      <p class="hashtags">Hashtags: #solotravel #solofemaletravel #wanderlust #travelgram #girlswhotravel #empowerment #brave #adventure #aitravel</p>
      <p class="timing">Best Time: 11AM or 5PM for optimal reach</p>
      <p class="cta">CTA: Link in bio for AI travel planning</p>
    </div>

    <div class="content-item">
      <h3>2. Budget Travel Destinations 2025</h3>
      <p><strong>Caption:</strong> "2025's most underrated budget destinations that feel like luxury 🏝️
      
      Swipe to see places where your money goes 3x further:
      
      🇲🇽 Mexico City - World-class food, art, culture. $30/day
      🇹🇭 Chiang Mai - Digital nomad paradise. $25/day  
      🇵🇹 Porto - European charm without the price. $45/day
      🇬🇹 Guatemala - Ancient ruins, perfect weather. $20/day
      🇲🇾 Penang - Food capital of Asia. $30/day
      
      Pro tip: Use AI to find the hidden gems in each city. It analyzes thousands of local reviews to find authentic experiences locals actually love.
      
      Which destination is calling your name? 💭"</p>
      <p class="hashtags">Hashtags: #budgettravel #backpacking #digitalnomad #wanderlust #cheaptravel #travel2025 #aitravel</p>
      <p class="timing">Best Time: 5PM weekdays for trip planning</p>
      <p class="cta">CTA: Get personalized budget recommendations</p>
    </div>

    <div class="content-item">
      <h3>3. AI-Powered Itinerary Showcase</h3>
      <p><strong>Caption:</strong> "What happens when AI plans your perfect day in Tokyo 🤖✨
      
      I gave AI my preferences: loves food, hates crowds, wants authentic experiences.
      
      The result? The most incredible day I've ever had in Tokyo:
      
      🌅 6AM: Sunrise at Meiji Shrine (empty, magical)
      ☕ 8AM: Hidden coffee shop in Shimokitazawa
      🍜 11AM: Ramen lesson with local chef (found through AI)
      🎨 2PM: Underground art gallery in Harajuku
      🌸 4PM: Secret cherry blossom spot locals use
      🍣 7PM: Omakase dinner (AI found authentic one)
      🌃 9PM: Rooftop bar with perfect city views
      
      Every location was perfectly timed, connected by efficient routes, and matched my personality perfectly.
      
      Traditional guidebooks could never create this experience. This is the future of travel planning 🚀"</p>
      <p class="hashtags">Hashtags: #tokyo #aitravel #travelplanning #japan #wanderlust #hiddengems #authentic #solotravel</p>
      <p class="timing">Best Time: 11AM for inspiration content</p>
      <p class="cta">CTA: Create your perfect AI itinerary</p>
    </div>

    <div class="content-item">
      <h3>4. Travel Photography Secrets</h3>
      <p><strong>Caption:</strong> "Photography spots that make your feed stand out 📸
      
      Tired of the same touristy shots everyone has? Here's how I find unique angles:
      
      💡 Use AI to analyze local photographer posts
      🌅 Ask for sunrise/sunset timing recommendations  
      📍 Find viewpoints tourists don't know about
      🎨 Discover local art installations
      ⏰ Get crowd-free timing suggestions
      
      The difference? Your photos tell a story that's uniquely yours.
      
      Last month in Santorini, while everyone fought for the same sunset shot, I was at a hidden viewpoint AI recommended. Zero crowds, incredible light.
      
      Stop following the crowds. Start creating your own path 🌟"</p>
      <p class="hashtags">Hashtags: #travelphotography #hiddengems #photographytips #wanderlust #santorini #aitravel #unique</p>
      <p class="timing">Best Time: 11AM for creative inspiration</p>
      <p class="cta">CTA: Find your unique photo spots with AI</p>
    </div>
  </div>

  <div class="section">
    <h2>🐦 Twitter Content (4 threads)</h2>
    
    <div class="content-item">
      <h3>1. Travel Industry AI Disruption</h3>
      <p><strong>Thread:</strong>
      "The travel industry is about to be completely disrupted by AI, and most people don't realize it yet. 🧵

      1/ Traditional travel planning:
      - Hours of research
      - Outdated guidebooks  
      - Generic recommendations
      - One-size-fits-all itineraries
      - Miss hidden gems

      2/ AI-powered travel planning:
      - Analyzes millions of data points
      - Real-time information
      - Personalized to your exact preferences  
      - Discovers experiences you'd never find
      - Optimizes for efficiency and joy

      3/ The change is already happening:
      - Smart travelers save 90% of planning time
      - Discover authentic local experiences
      - Avoid tourist traps automatically
      - Get real-time safety and weather updates
      - Find deals humans would miss

      4/ This isn't just convenience - it's transformation.
      Travel planning becomes creative, not tedious.
      Every trip becomes perfectly personalized.
      Hidden gems become accessible to everyone.

      5/ The early adopters are already experiencing trips that feel impossibly well-planned.
      The rest will catch up eventually.
      But why wait?

      What's your biggest travel planning frustration? AI probably already solved it."</p>
      <p class="hashtags">Hashtags: #TravelTech #AI #TravelPlanning #Innovation #DigitalNomad</p>
      <p class="timing">Best Time: 9AM or 1PM EST</p>
      <p class="cta">CTA: Experience the future of travel planning</p>
    </div>
  </div>

  <div class="section">
    <h2>📱 Reddit Content (4 posts)</h2>
    
    <div class="content-item">
      <h3>1. r/solotravel - Complete Solo Travel Safety Guide</h3>
      <p><strong>Post:</strong> "Complete safety guide for solo travel (from someone who's done 30+ countries alone)

      After traveling solo to 30+ countries over 5 years, here's everything I wish I knew starting out:

      BEFORE YOU GO:
      - Research common scams in your destination
      - Share detailed itinerary with trusted contacts
      - Get comprehensive travel insurance  
      - Register with your embassy if going somewhere risky
      - Download offline maps and translation apps

      ACCOMMODATION SAFETY:
      - Read reviews carefully (look for solo female traveler reviews)
      - Choose places in safe neighborhoods
      - Book first 2 nights in advance, rest as you go
      - Trust your instincts - leave if something feels off

      DAILY SAFETY:
      - Don't flash expensive items
      - Keep copies of documents separate from originals
      - Have backup payment methods
      - Stay alert in crowds and transport hubs
      - Learn basic phrases in local language

      EMERGENCY PREP:
      - Know embassy contact info
      - Have emergency cash hidden separately
      - Keep phone charged with portable battery
      - Know how to call police/ambulance locally

      TRUSTING YOUR GUT:
      - If situation feels wrong, leave immediately
      - Don't worry about being 'rude'
      - Avoid people who approach you unsolicited
      - Be extra cautious when drinking

      I've used AI planning tools recently which actually help with safety by providing real-time local info, but the fundamentals above never change.

      Solo travel is incredibly rewarding when done safely. You've got this!"</p>
      <p class="timing">Best Time: 8AM-10AM or 7PM-9PM EST</p>
      <p class="cta">Helpful advice with subtle AI mention only if relevant</p>
    </div>
  </div>

  <div class="section">
    <h2>🎥 YouTube Content (2 videos)</h2>
    
    <div class="content-item">
      <h3>1. Ultimate Tokyo Travel Guide 2025</h3>
      <p><strong>Video Outline:</strong>
      Title: "TOKYO 2025: Complete Guide to Japan's Capital (Hidden Gems + Local Secrets)"
      
      Intro (0-2 min):
      - Hook: "Most Tokyo guides are outdated - here's what locals actually recommend"
      - What makes this guide different
      - Promise: Authentic experiences beyond tourist traps
      
      Neighborhoods (2-5 min):
      - Shibuya: More than the crossing
      - Harajuku: Beyond the crowds  
      - Shimokitazawa: Tokyo's Brooklyn
      - Daikanyama: Upscale local favorite
      
      Food Scene (5-8 min):
      - Ramen: Best authentic spots
      - Sushi: Where locals go
      - Izakayas: Hidden neighborhood gems
      - Street food: Morning markets
      
      Culture & Activities (8-11 min):
      - Temples without tour groups
      - Modern art scenes
      - Local festivals and events
      - Cherry blossom secret spots
      
      Practical Tips (11-13 min):
      - Transportation hacks
      - Language basics
      - Cultural etiquette
      - Budget strategies
      
      AI Planning Demo (13-15 min):
      - Show how AI finds hidden gems
      - Real-time personalized recommendations
      - Efficiency vs traditional planning
      
      Conclusion: Your Tokyo adventure starts here</p>
      <p class="timing">Upload Tuesdays 2PM EST for optimal discovery</p>
      <p class="cta">Subscribe for more AI-powered travel guides</p>
    </div>
  </div>

  <div class="section">
    <h2>📧 Email Campaign Sample</h2>
    
    <div class="content-item">
      <h3>Weekly Travel Inspiration: Hidden Gems Edition</h3>
      <p><strong>Subject:</strong> The secret spots locals don't want tourists to know about</p>
      <p><strong>Content:</strong>
      "Hi [Name],

      Last week, I discovered something incredible in Prague that changed how I think about travel planning.

      I was walking through the old town (touristy, I know) when I remembered AI had suggested a specific coffee shop in a hidden courtyard. 

      I almost skipped it. Looked like nothing from the street.

      But when I found the entrance... WOW.

      Local artists, incredible coffee, no tourists. The owner told me it's been a local secret for 20 years.

      This is why I'm obsessed with AI travel planning now. It doesn't just find places - it finds the RIGHT places. Places with stories. Places locals actually love.

      Here are 3 hidden gems AI discovered for me recently:

      🏖️ Secret beach in Croatia (10 minutes from Dubrovnik, zero crowds)
      🍜 Underground ramen shop in Tokyo (no sign, incredible food)  
      🌅 Sunrise viewpoint in Santorini (better than Oia, tourists don't know it)

      Want to find hidden gems in your next destination? Try our AI travel companion - it's like having a local friend in every city.

      Happy travels,
      The Purvice Team

      P.S. Reply and tell me about the best hidden gem you've discovered. I love hearing these stories!"</p>
      <p class="timing">Send Wednesdays 10AM EST for optimal open rates</p>
    </div>
  </div>

  <div class="section">
    <h2>📊 Content Calendar & Strategy</h2>
    <ul>
      <li><strong>TikTok:</strong> Post 3 videos daily (6-9PM peak engagement times)</li>
      <li><strong>Instagram:</strong> 1 main post + 3-5 stories daily (11AM or 5PM optimal)</li>
      <li><strong>Twitter:</strong> 1 thread daily (9AM or 1PM EST for maximum reach)</li>
      <li><strong>Reddit:</strong> 1 valuable community post daily (8AM-10AM or 7PM-9PM EST)</li>
      <li><strong>YouTube:</strong> 2 comprehensive videos weekly (Tuesdays & Fridays 2PM EST)</li>
      <li><strong>Email:</strong> Weekly newsletter Wednesdays 10AM EST</li>
    </ul>
  </div>

  <div class="section">
    <h2>🎯 Success Metrics</h2>
    <ul>
      <li><strong>Week 1-2 Goals:</strong> 500+ daily website visitors, 100+ social followers across platforms</li>
      <li><strong>Month 1 Goals:</strong> 1000+ daily visitors, 2000+ total followers, 500+ email subscribers</li>
      <li><strong>Month 3 Target:</strong> 1000 total signups achieved through organic growth</li>
    </ul>
  </div>

  <p style="text-align: center; color: #666; margin-top: 30px; padding: 20px; background: #f0f0f0; border-radius: 8px;">
    <strong>📧 This content package will be delivered daily to your inbox</strong><br>
    Next delivery: Tomorrow at 8:00 AM UTC<br>
    Questions? Reply to this email anytime.
  </p>
</body>
</html>
    `;

    try {
      // Send to Numa
      await sendTravelPlanEmail(
        this.numaEmail,
        emailContent,
        `🚀 Daily Marketing Content Package - ${today}`
      );

      // Send copy to admin
      await sendTravelPlanEmail(
        this.adminEmail,
        emailContent,
        `Daily Marketing Content Package - ${today} [ADMIN COPY]`
      );

      console.log('✅ Content package sent successfully');
      console.log(`📧 Sent to: ${this.numaEmail}`);
      console.log(`📧 CC: ${this.adminEmail}`);

    } catch (error) {
      console.error('Failed to send content package:', error);
    }
  }
}

export const contentGenerator = new ContentGenerator();