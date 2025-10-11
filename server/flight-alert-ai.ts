const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_DEEPSEEKBACKUP_KEY;
const BASE_URL = 'https://openrouter.ai/api/v1';
const MODEL = 'deepseek/deepseek-chat';

export async function generateFlightAlertSummary(
  airline: string,
  flightNumber: string,
  alertType: string,
  alertData: any
): Promise<string | null> {
  if (!OPENROUTER_API_KEY) {
    console.warn('⚠️ OpenRouter API key not configured - skipping AI summary generation');
    return null;
  }

  try {
    const prompt = buildAlertPrompt(airline, flightNumber, alertType, alertData);
    
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://tripzi.app',
        'X-Title': 'Tripzi Flight Tracking'
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: 'system',
            content: 'You are Rachel, Tripzi\'s AI travel companion. Generate concise, helpful, and empathetic flight alert messages. Keep messages under 3 sentences. Be informative but reassuring.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 200
      })
    });

    if (!response.ok) {
      console.error('❌ OpenRouter API error:', response.statusText);
      return null;
    }

    const data = await response.json();
    const summary = data.choices?.[0]?.message?.content;
    
    if (summary) {
      console.log(`✅ Generated AI summary for ${airline}${flightNumber} ${alertType} alert`);
      return summary.trim();
    }
    
    return null;
  } catch (error) {
    console.error('❌ Error generating flight alert summary:', error);
    return null;
  }
}

function buildAlertPrompt(
  airline: string,
  flightNumber: string,
  alertType: string,
  alertData: any
): string {
  const flightId = `${airline}${flightNumber}`;
  
  switch (alertType) {
    case 'delay':
      return `Flight ${flightId} is delayed by ${alertData.delayMinutes} minutes. Original departure: ${new Date(alertData.originalDeparture).toLocaleString()}. New estimated departure: ${alertData.estimatedDeparture ? new Date(alertData.estimatedDeparture).toLocaleString() : 'TBA'}. Generate a brief, reassuring message for the traveler.`;
    
    case 'emergency':
      return `URGENT: Flight ${flightId} has declared an emergency (squawk ${alertData.squawk}). Emergency type: ${alertData.emergencyType}. Current position: ${alertData.position.latitude}, ${alertData.position.longitude}, altitude ${Math.round(alertData.position.altitude)}m. Generate a brief, clear alert message.`;
    
    case 'cancellation':
      return `Flight ${flightId} has been cancelled. ${alertData.reason ? `Reason: ${alertData.reason}.` : ''} Generate a helpful message with next steps for the traveler.`;
    
    case 'gate_change':
      return `Gate change for flight ${flightId}. Original gate: ${alertData.oldGate}, New gate: ${alertData.newGate}. ${alertData.terminal ? `Terminal: ${alertData.terminal}.` : ''} Generate a brief, clear notification.`;
    
    case 'boarding':
      return `Flight ${flightId} is now boarding. Gate: ${alertData.gate || 'TBA'}. ${alertData.terminal ? `Terminal: ${alertData.terminal}.` : ''} Generate a friendly boarding reminder.`;
    
    case 'departed':
      return `Flight ${flightId} has departed. Departure time: ${new Date(alertData.departureTime).toLocaleString()}. Estimated arrival: ${new Date(alertData.estimatedArrival).toLocaleString()}. Generate a brief in-flight message.`;
    
    case 'landed':
      return `Flight ${flightId} has landed. Arrival time: ${new Date(alertData.arrivalTime).toLocaleString()}. ${alertData.gate ? `Gate: ${alertData.gate}.` : ''} Generate a brief welcome message.`;
    
    case 'check_in_reminder':
      return `Flight ${flightId} departs in 24 hours. Departure: ${new Date(alertData.departureTime).toLocaleString()}. Gate ${alertData.gate || 'TBA'}. Generate a helpful check-in reminder.`;
    
    default:
      return `Flight ${flightId} status update: ${alertType}. Generate a brief notification message.`;
  }
}

export async function generateEmergencyAlertSummary(
  airline: string,
  flightNumber: string,
  squawk: string,
  emergencyType: string,
  position: { latitude: number; longitude: number; altitude: number }
): Promise<string | null> {
  return generateFlightAlertSummary(airline, flightNumber, 'emergency', {
    squawk,
    emergencyType,
    position
  });
}

export async function generateDelayAlertSummary(
  airline: string,
  flightNumber: string,
  delayMinutes: number,
  originalDeparture: Date,
  estimatedDeparture: Date | null
): Promise<string | null> {
  return generateFlightAlertSummary(airline, flightNumber, 'delay', {
    delayMinutes,
    originalDeparture,
    estimatedDeparture
  });
}
