import { uptimeRobotHandler } from '../uptime-robot-handler';

async function testSelfHealing() {
  console.log('🧪 Testing Tripzi Self-Healing System\n');
  
  // Test 1: Parse alert from subject line
  console.log('Test 1: Alert Parsing');
  console.log('─'.repeat(60));
  
  const testSubjects = [
    'TEST: Monitor is DOWN: tripzi.app/api/health',
    'Monitor is UP: tripzi.app/api/rachel/health (status code: 200)',
    'TEST: Monitor is DOWN: tripzi.app/api/cities'
  ];
  
  for (const subject of testSubjects) {
    const alert = uptimeRobotHandler.parseAlert(subject, 'alert@uptimerobot.com');
    if (alert) {
      console.log(`✅ Parsed: ${subject}`);
      console.log(`   → Service: ${alert.monitorName}`);
      console.log(`   → Status: ${alert.status.toUpperCase()}`);
      console.log(`   → URL: ${alert.monitorUrl}\n`);
    } else {
      console.log(`❌ Failed to parse: ${subject}\n`);
    }
  }
  
  // Test 2: Simulate a DOWN alert and recovery
  console.log('\nTest 2: Simulated Service Down & Recovery');
  console.log('─'.repeat(60));
  
  const downAlert = uptimeRobotHandler.parseAlert(
    'TEST: Monitor is DOWN: tripzi.app/api/health',
    'alert@uptimerobot.com'
  );
  
  if (downAlert) {
    console.log('🚨 Processing DOWN alert...');
    await uptimeRobotHandler.handleAlert(downAlert);
    
    console.log('\n⏳ Waiting 2 seconds before simulating recovery...\n');
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const upAlert = uptimeRobotHandler.parseAlert(
      'TEST: Monitor is UP: tripzi.app/api/health',
      'alert@uptimerobot.com'
    );
    
    if (upAlert) {
      console.log('✅ Processing UP alert...');
      await uptimeRobotHandler.handleAlert(upAlert);
    }
  }
  
  console.log('\n✅ Test complete!');
  console.log('📧 Check noorpat01@gmail.com for recovery notification emails');
}

testSelfHealing().then(() => {
  console.log('\n✅ Self-healing system test completed successfully');
  process.exit(0);
}).catch((error) => {
  console.error('\n❌ Test failed:', error);
  process.exit(1);
});
