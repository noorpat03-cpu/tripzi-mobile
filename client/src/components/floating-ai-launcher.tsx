import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { 
  MessageCircle, 
  X, 
  Send, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX,
  Bot,
  ExternalLink
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export default function FloatingAILauncher() {
  const [location, navigate] = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speechEnabled, setSpeechEnabled] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Voice recognition setup
  useEffect(() => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      return;
    }

    const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      setIsListening(false);
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    const startListening = () => {
      if (!isListening) {
        recognition.start();
        setIsListening(true);
      }
    };

    const stopListening = () => {
      if (isListening) {
        recognition.stop();
        setIsListening(false);
      }
    };

    if (isListening) {
      startListening();
    }

    return () => {
      recognition.stop();
    };
  }, [isListening]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Don't render on AI Travel Agent page
  if (location === '/ai-travel-agent') {
    return null;
  }

  // Chat mutation
  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const response = await fetch('/api/travel-guru/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ message })
      });
      
      if (!response.ok) {
        throw new Error('Failed to send message');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      if (data.response) {
        const newMessage: Message = {
          role: 'assistant',
          content: data.response,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, newMessage]);
        
        // Speech synthesis
        if (speechEnabled && 'speechSynthesis' in window) {
          const utterance = new SpeechSynthesisUtterance(data.response);
          utterance.rate = 0.9;
          utterance.pitch = 1;
          window.speechSynthesis.speak(utterance);
        }
      }
    },
    onError: (error) => {
      console.error('Chat error:', error);
      const errorMessage: Message = {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    }
  });

  const handleSendMessage = () => {
    if (!input.trim() || chatMutation.isPending) return;

    const userMessage: Message = {
      role: 'user',
      content: input.trim(),
      timestamp: new Date()
    };
    
    setMessages(prev => [...prev, userMessage]);
    chatMutation.mutate(input.trim());
    setInput("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleCloseToAIGuide = () => {
    navigate('/ai-travel-agent');
  };


  return (
    <>
      {/* Floating Launch Button */}
      {!isOpen && (
        <Button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-20 right-4 z-40 h-14 w-14 rounded-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 shadow-lg border-2 border-white/20 transition-all duration-300 hover:scale-110"
          data-testid="button-floating-ai-launcher"
        >
          <div className="relative">
            <Bot className="w-7 h-7 text-white" />
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border border-white animate-pulse"></div>
          </div>
        </Button>
      )}

      {/* Floating Chat Interface */}
      {isOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
            onClick={() => setIsOpen(false)}
            data-testid="floating-ai-backdrop"
          />
          
          {/* Chat Window */}
          <div className="fixed bottom-4 right-4 z-50 w-80 h-96 bg-netflix-black rounded-2xl border border-gray-700 shadow-2xl flex flex-col overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Avatar className="w-8 h-8 border-2 border-white">
                  <AvatarFallback className="bg-yellow-500 text-white text-xs">🧭</AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="text-sm font-bold">AI Travel Companion</h3>
                  <p className="text-xs opacity-90">Quick assistance</p>
                </div>
              </div>
              <div className="flex items-center space-x-1">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleCloseToAIGuide}
                  className="text-white hover:bg-white/20 h-7 w-7 p-0"
                  title="Open full AI Guide"
                  data-testid="button-open-full-ai-guide"
                >
                  <ExternalLink className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setIsOpen(false)}
                  className="text-white hover:bg-white/20 h-7 w-7 p-0"
                  data-testid="button-close-floating-ai"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0" style={{ touchAction: 'pan-y' }}>
              {messages.length === 0 && (
                <div className="text-center py-4">
                  <Bot className="w-8 h-8 text-purple-400 mx-auto mb-2" />
                  <p className="text-xs text-gray-400 mb-2">
                    Quick travel questions? I'm here to help!
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCloseToAIGuide}
                    className="text-xs h-8 px-3 border-purple-600 text-purple-400 hover:bg-purple-600 hover:text-white"
                  >
                    Full AI Guide →
                  </Button>
                </div>
              )}
              
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] p-2 rounded-lg text-xs ${
                      message.role === 'user'
                        ? 'bg-purple-600 text-white'
                        : 'bg-netflix-gray text-white border border-gray-600'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{message.content}</div>
                    <div className={`text-xs mt-1 opacity-70 ${
                      message.role === 'user' ? 'text-purple-100' : 'text-gray-400'
                    }`}>
                      {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              ))}
              
              {chatMutation.isPending && (
                <div className="flex justify-start">
                  <div className="bg-netflix-gray text-white p-2 rounded-lg border border-gray-600">
                    <div className="flex space-x-1">
                      <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></div>
                      <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Voice Controls */}
            {(speechEnabled || isListening) && (
              <div className="px-3 py-1.5 bg-netflix-gray/20 border-t border-gray-700">
                <div className="flex justify-center space-x-1.5">
                  <Button
                    size="sm"
                    variant={isListening ? "default" : "outline"}
                    onClick={() => setIsListening(!isListening)}
                    disabled={chatMutation.isPending}
                    className={`h-6 px-2 text-xs ${isListening ? 'bg-red-500 hover:bg-red-600' : 'border-gray-600 text-gray-300'}`}
                    data-testid="button-floating-voice-listen"
                  >
                    {isListening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                  </Button>
                  
                  <Button
                    size="sm"
                    variant={speechEnabled ? "default" : "outline"}
                    onClick={() => setSpeechEnabled(!speechEnabled)}
                    className={`h-6 px-2 text-xs ${
                      speechEnabled 
                        ? 'bg-green-500 hover:bg-green-600' 
                        : 'border-gray-600 text-gray-300'
                    }`}
                    data-testid="button-floating-voice-toggle"
                  >
                    {speechEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                  </Button>
                </div>
              </div>
            )}

            {/* Input */}
            <div className="p-3 border-t border-gray-700 bg-netflix-black">
              <div className="flex space-x-2 items-center">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder={isListening ? "Listening..." : "Ask me anything..."}
                  className="bg-netflix-gray border-gray-600 text-white placeholder-gray-400 h-8 text-xs rounded-lg flex-1"
                  disabled={chatMutation.isPending || isListening}
                  data-testid="input-floating-chat-message"
                />
                <Button
                  onClick={handleSendMessage}
                  disabled={!input.trim() || chatMutation.isPending || isListening}
                  className="bg-purple-600 hover:bg-purple-700 h-8 w-8 rounded-lg flex-shrink-0"
                  data-testid="button-send-floating-message"
                >
                  <Send className="w-3 h-3" />
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}