interface N8nVoiceConfig {
  webhookUrl?: string;
  apiKey?: string;
  workflowId?: string;
}

interface VoiceInteractionRequest {
  audioData: string;
  language: string;
  sessionId: string;
  conversationContext?: string;
}

interface VoiceInteractionResponse {
  transcription: string;
  response: string;
  audioResponse?: string;
  confidence: number;
  language: string;
}

export class N8nVoiceService {
  private config: N8nVoiceConfig;

  constructor(config: N8nVoiceConfig) {
    this.config = config;
  }

  async processVoiceInteraction(request: VoiceInteractionRequest): Promise<VoiceInteractionResponse> {
    if (!this.config.webhookUrl) {
      throw new Error("N8n webhook URL is required for voice processing");
    }

    try {
      const response = await fetch(this.config.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` })
        },
        body: JSON.stringify({
          action: 'voice_interaction',
          data: {
            audioData: request.audioData,
            language: request.language,
            sessionId: request.sessionId,
            context: request.conversationContext,
            workflow: 'travel_agent_voice'
          }
        })
      });

      if (!response.ok) {
        throw new Error(`N8n API request failed: ${response.status}`);
      }

      const result = await response.json();
      
      return {
        transcription: result.transcription || '',
        response: result.response || '',
        audioResponse: result.audioResponse,
        confidence: result.confidence || 0.8,
        language: result.language || request.language
      };
    } catch (error) {
      console.error('N8n voice service error:', error);
      throw new Error('Voice processing failed');
    }
  }

  async createVoiceWorkflow(): Promise<string> {
    const workflowDefinition = {
      name: "Travel Agent Voice Interaction",
      nodes: [
        {
          parameters: {
            httpMethod: "POST",
            path: "voice-travel-agent",
            responseMode: "responseNode",
            options: {}
          },
          id: "webhook-trigger",
          name: "Voice Input Webhook",
          type: "n8n-nodes-base.webhook",
          typeVersion: 1,
          position: [240, 300]
        },
        {
          parameters: {
            service: "speechToText",
            operation: "transcribe",
            audioData: "={{$json.data.audioData}}",
            language: "={{$json.data.language}}"
          },
          id: "speech-to-text",
          name: "Speech to Text",
          type: "n8n-nodes-base.googleCloud",
          typeVersion: 1,
          position: [460, 300]
        },
        {
          parameters: {
            model: "claude-3-sonnet",
            prompt: `You are a professional travel planning expert. Based on the user's voice input: "{{$json.transcription}}" and conversation context: "{{$json.data.context}}", provide helpful travel advice and recommendations. Keep responses conversational and under 200 words for voice delivery.`,
            maxTokens: 500
          },
          id: "ai-response",
          name: "AI Travel Expert",
          type: "n8n-nodes-base.anthropic",
          typeVersion: 1,
          position: [680, 300]
        },
        {
          parameters: {
            service: "textToSpeech",
            operation: "synthesize",
            text: "={{$json.response}}",
            voice: "neural",
            language: "={{$json.data.language}}"
          },
          id: "text-to-speech",
          name: "Text to Speech",
          type: "n8n-nodes-base.googleCloud",
          typeVersion: 1,
          position: [900, 300]
        },
        {
          parameters: {
            respondWith: "json",
            responseBody: {
              transcription: "={{$node['Speech to Text'].json.transcription}}",
              response: "={{$node['AI Travel Expert'].json.response}}",
              audioResponse: "={{$node['Text to Speech'].json.audioData}}",
              confidence: "={{$node['Speech to Text'].json.confidence}}",
              language: "={{$json.data.language}}"
            }
          },
          id: "response",
          name: "Response",
          type: "n8n-nodes-base.respondToWebhook",
          typeVersion: 1,
          position: [1120, 300]
        }
      ],
      connections: {
        "Voice Input Webhook": {
          main: [
            [
              {
                node: "Speech to Text",
                type: "main",
                index: 0
              }
            ]
          ]
        },
        "Speech to Text": {
          main: [
            [
              {
                node: "AI Travel Expert",
                type: "main",
                index: 0
              }
            ]
          ]
        },
        "AI Travel Expert": {
          main: [
            [
              {
                node: "Text to Speech",
                type: "main",
                index: 0
              }
            ]
          ]
        },
        "Text to Speech": {
          main: [
            [
              {
                node: "Response",
                type: "main",
                index: 0
              }
            ]
          ]
        }
      }
    };

    if (!this.config.apiKey) {
      throw new Error("N8n API key is required to create workflows");
    }

    try {
      const response = await fetch(`${this.config.webhookUrl.replace('/webhook/', '/api/v1/workflows')}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.config.apiKey}`
        },
        body: JSON.stringify(workflowDefinition)
      });

      if (!response.ok) {
        throw new Error(`Failed to create N8n workflow: ${response.status}`);
      }

      const result = await response.json();
      return result.id;
    } catch (error) {
      console.error('Error creating N8n workflow:', error);
      throw error;
    }
  }

  async activateWorkflow(workflowId: string): Promise<boolean> {
    if (!this.config.apiKey) {
      throw new Error("N8n API key is required to activate workflows");
    }

    try {
      const response = await fetch(`${this.config.webhookUrl.replace('/webhook/', '/api/v1/workflows')}/${workflowId}/activate`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`
        }
      });

      return response.ok;
    } catch (error) {
      console.error('Error activating N8n workflow:', error);
      return false;
    }
  }
}

export const createN8nVoiceService = (config: N8nVoiceConfig) => {
  return new N8nVoiceService(config);
};