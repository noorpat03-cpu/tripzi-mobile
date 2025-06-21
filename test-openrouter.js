// Quick test of OpenRouter API connectivity
import fetch from 'node-fetch';

async function testOpenRouter() {
  const apiKey = process.env.OPENROUTER_API_KEY;
  
  console.log('Testing OpenRouter API...');
  console.log('Key exists:', !!apiKey);
  console.log('Key length:', apiKey?.length);
  console.log('Key prefix:', apiKey?.substring(0, 15) + '...');
  
  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://purvice.com',
        'X-Title': 'Purvice Travel Platform'
      },
      body: JSON.stringify({
        model: 'deepseek/deepseek-chat',
        messages: [
          {
            role: 'user',
            content: 'Test - respond with just OK'
          }
        ],
        max_tokens: 10
      })
    });
    
    const data = await response.json();
    console.log('Response status:', response.status);
    console.log('Response:', JSON.stringify(data, null, 2));
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testOpenRouter();