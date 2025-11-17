import { googleCloudOAuth } from '../google-cloud-oauth';

async function checkUptimeRobotEmails() {
  try {
    console.log('📧 Fetching UptimeRobot emails from Gmail...\n');
    
    const gmail = await googleCloudOAuth.getGmailClient();
    
    // Search for UptimeRobot emails
    const listResponse = await gmail.users.messages.list({
      userId: 'me',
      q: 'from:alert@uptimerobot.com is:unread',
      maxResults: 10,
    });

    const messages = listResponse.data.messages || [];
    
    if (messages.length === 0) {
      console.log('⚠️  No unread UptimeRobot emails found');
      console.log('Searching for ANY UptimeRobot emails (including read)...\n');
      
      const allResponse = await gmail.users.messages.list({
        userId: 'me',
        q: 'from:alert@uptimerobot.com',
        maxResults: 10,
      });
      
      const allMessages = allResponse.data.messages || [];
      if (allMessages.length === 0) {
        console.log('❌ No UptimeRobot emails found at all');
        return;
      }
      
      console.log(`Found ${allMessages.length} UptimeRobot email(s) (read)\n`);
      
      // Process the most recent one
      for (const message of allMessages.slice(0, 5)) {
        await displayEmail(gmail, message.id!);
      }
      return;
    }

    console.log(`✅ Found ${messages.length} unread UptimeRobot email(s)\n`);

    // Display each email
    for (const message of messages) {
      if (message.id) {
        await displayEmail(gmail, message.id);
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

async function displayEmail(gmail: any, messageId: string) {
  const messageResponse = await gmail.users.messages.get({
    userId: 'me',
    id: messageId,
    format: 'full',
  });

  const message = messageResponse.data;
  const headers = message.payload?.headers || [];
  
  const subjectHeader = headers.find((h: any) => h.name.toLowerCase() === 'subject');
  const fromHeader = headers.find((h: any) => h.name.toLowerCase() === 'from');
  const dateHeader = headers.find((h: any) => h.name.toLowerCase() === 'date');
  
  console.log('─'.repeat(80));
  console.log(`📧 From: ${fromHeader?.value}`);
  console.log(`📅 Date: ${dateHeader?.value}`);
  console.log(`📌 Subject: ${subjectHeader?.value}`);
  console.log('─'.repeat(80));
  
  // Extract email body
  let body = '';
  
  function extractBody(part: any): void {
    if (part.mimeType === 'text/plain' && part.body?.data) {
      body += Buffer.from(part.body.data, 'base64').toString('utf-8');
    }
    
    if (part.parts && Array.isArray(part.parts)) {
      for (const subPart of part.parts) {
        extractBody(subPart);
      }
    }
  }
  
  extractBody(message.payload);
  
  console.log('Email Body:');
  console.log(body.slice(0, 1000)); // First 1000 chars
  console.log('\n');
}

checkUptimeRobotEmails().then(() => {
  console.log('✅ Done');
  process.exit(0);
}).catch((error) => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});
