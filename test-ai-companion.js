// Test the AI Travel Companion endpoint directly
import fetch from 'node-fetch';

async function testAICompanion() {
  try {
    const response = await fetch('http://localhost:5000/api/travel-guru/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message: 'Hello, test message',
        context: {
          location: { city: 'Tokyo', country: 'Japan' }
        }
      })
    });

    console.log('Response status:', response.status);
    console.log('Response headers:', response.headers.raw());
    
    const text = await response.text();
    console.log('Response body:', text);
    
    if (!response.ok) {
      console.error('API Error:', response.status, text);
    } else {
      const data = JSON.parse(text);
      console.log('Success:', data);
    }
  } catch (error) {
    console.error('Test error:', error.message);
  }
}

testAICompanion();