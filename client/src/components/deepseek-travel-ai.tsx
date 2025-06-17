import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Send, Loader2, Brain, Globe, MapPin } from "lucide-react";

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export default function DeepSeekTravelAI() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Hello! I\'m DeepSeek AI, your advanced travel intelligence assistant. I can help with:\n\n• Complex itinerary optimization\n• Cultural insights and local customs\n• Advanced travel logistics\n• Multi-destination trip planning\n• Real-time travel analysis\n\nWhat would you like to explore today?',
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/deepseek-travel-guru', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: input,
          context: {
            currentPage: 'ai-travel-agent',
            conversationHistory: messages.slice(-5) // Send last 5 messages for context
          }
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get response from DeepSeek AI');
      }

      const data = await response.json();
      
      const assistantMessage: Message = {
        role: 'assistant',
        content: data.message || 'I apologize, but I encountered an issue processing your request. Please try again.',
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('DeepSeek AI error:', error);
      const errorMessage: Message = {
        role: 'assistant',
        content: 'I apologize, but I\'m currently experiencing technical difficulties. Please try again in a moment.',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="h-full flex flex-col bg-gradient-to-br from-purple-900/20 to-blue-900/20">
      {/* Header */}
      <div className="flex items-center justify-between p-6 border-b border-purple-500/20">
        <div className="flex items-center space-x-3">
          <div className="relative">
            <Brain className="h-8 w-8 text-purple-400" />
            <Sparkles className="h-4 w-4 text-yellow-400 absolute -top-1 -right-1" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">DeepSeek Travel AI</h2>
            <p className="text-sm text-purple-300">Advanced Travel Intelligence</p>
          </div>
        </div>
        <div className="flex space-x-2">
          <Badge variant="outline" className="border-purple-500/50 text-purple-300">
            <Globe className="h-3 w-3 mr-1" />
            Global Insights
          </Badge>
          <Badge variant="outline" className="border-blue-500/50 text-blue-300">
            <MapPin className="h-3 w-3 mr-1" />
            Smart Planning
          </Badge>
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <Card className={`max-w-[80%] ${
              message.role === 'user' 
                ? 'bg-purple-600/20 border-purple-500/30' 
                : 'bg-slate-800/50 border-slate-600/30'
            }`}>
              <CardContent className="p-4">
                <div className="flex items-start space-x-3">
                  {message.role === 'assistant' && (
                    <div className="flex-shrink-0 mt-1">
                      <Brain className="h-5 w-5 text-purple-400" />
                    </div>
                  )}
                  <div className="flex-1">
                    <p className="text-sm text-slate-200 whitespace-pre-wrap">
                      {message.content}
                    </p>
                    <p className="text-xs text-slate-400 mt-2">
                      {message.timestamp.toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        ))}
        
        {isLoading && (
          <div className="flex justify-start">
            <Card className="bg-slate-800/50 border-slate-600/30">
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <Brain className="h-5 w-5 text-purple-400" />
                  <div className="flex items-center space-x-2">
                    <Loader2 className="h-4 w-4 animate-spin text-purple-400" />
                    <span className="text-sm text-slate-300">DeepSeek is thinking...</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-6 border-t border-purple-500/20">
        <div className="flex space-x-4">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask DeepSeek AI about complex travel planning, cultural insights, or advanced logistics..."
            className="flex-1 min-h-[60px] bg-slate-800/50 border-purple-500/30 text-white placeholder-slate-400 resize-none"
            disabled={isLoading}
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="bg-purple-600 hover:bg-purple-700 text-white self-end"
            size="lg"
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        </div>
        <div className="flex justify-between items-center mt-3">
          <p className="text-xs text-slate-400">
            Press Enter to send • Shift+Enter for new line
          </p>
          <div className="flex space-x-2">
            <Badge variant="outline" className="text-xs border-purple-500/30 text-purple-300">
              Advanced AI
            </Badge>
            <Badge variant="outline" className="text-xs border-green-500/30 text-green-300">
              Real-time
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}