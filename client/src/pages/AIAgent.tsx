import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "wouter";
import { ArrowLeft, Send } from "lucide-react";
import Navigation from "@/components/Navigation";
import { apiRequest } from "@/lib/queryClient";

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export default function AIAgent() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Hello! I can help you with destination recommendations, travel planning, flight booking guidance, and local tips. What would you like to know about your next adventure?',
      timestamp: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState('');

  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const response = await fetch("/api/travel-agent/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message,
          language: 'English'
        }),
      });
      
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      return data.message;
    },
    onSuccess: (response) => {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: response,
        timestamp: new Date()
      }]);
    },
    onError: (error) => {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'I apologize, but I\'m having trouble connecting to the AI service right now. Please try again in a moment.',
        timestamp: new Date()
      }]);
    }
  });

  const handleSend = () => {
    const message = inputValue.trim();
    if (!message) return;

    // Add user message
    setMessages(prev => [...prev, {
      role: 'user',
      content: message,
      timestamp: new Date()
    }]);

    setInputValue('');
    chatMutation.mutate(message);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSend();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <Navigation />
      
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <Link href="/">
            <Button variant="outline" className="mb-8 border-white/20 text-white hover:bg-white/10">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </Link>
          
          <div className="text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
              <span className="bg-gradient-to-r from-yellow-400 to-red-400 bg-clip-text text-transparent">
                AI Travel Agent
              </span>
            </h1>
            <p className="text-xl text-gray-300 max-w-2xl mx-auto">
              Chat with our intelligent assistant for personalized travel recommendations
            </p>
          </div>
          
          <Card className="bg-white/10 border-white/20 backdrop-blur-lg">
            <CardContent className="p-8">
              <div className="border-b border-white/20 pb-4 mb-6">
                <h2 className="text-2xl font-bold text-yellow-400 mb-2">🤖 Travel Assistant</h2>
                <p className="text-gray-300">Ask me anything about travel planning, destinations, or booking advice!</p>
              </div>
              
              <div className="space-y-4 mb-6 max-h-96 overflow-y-auto">
                {messages.map((message, index) => (
                  <div key={index} className={`p-4 rounded-lg ${
                    message.role === 'assistant' 
                      ? 'bg-yellow-500/20 border-l-4 border-yellow-400' 
                      : 'bg-blue-500/20 border-l-4 border-blue-400 ml-8'
                  }`}>
                    <div className="flex justify-between items-start mb-2">
                      <strong className={message.role === 'assistant' ? 'text-yellow-400' : 'text-blue-400'}>
                        {message.role === 'assistant' ? 'AI Assistant' : 'You'}:
                      </strong>
                      <span className="text-xs text-gray-400">
                        {message.timestamp.toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-gray-200">{message.content}</p>
                  </div>
                ))}
                {chatMutation.isPending && (
                  <div className="bg-yellow-500/20 border-l-4 border-yellow-400 p-4 rounded-lg">
                    <strong className="text-yellow-400">AI Assistant:</strong>
                    <p className="text-gray-200">Thinking...</p>
                  </div>
                )}
              </div>
              
              <div className="flex gap-4">
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Ask me about travel destinations, planning tips, or booking advice..."
                  className="flex-1 bg-white/10 border-white/20 text-white placeholder-gray-400"
                  disabled={chatMutation.isPending}
                />
                <Button 
                  onClick={handleSend}
                  disabled={!inputValue.trim() || chatMutation.isPending}
                  className="bg-gradient-to-r from-yellow-600 to-orange-500 hover:from-yellow-700 hover:to-orange-600 text-white"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
              
              <div className="text-center mt-6 pt-6 border-t border-white/20">
                <p className="text-sm text-gray-400">
                  This connects to our AI travel agent service for personalized recommendations
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}