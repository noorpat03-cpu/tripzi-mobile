import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { 
  Send, 
  Globe, 
  MessageSquare, 
  RefreshCw,
  ArrowLeft,
  Home,
  Download,
  Mail,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Radio,
  ChevronDown
} from "lucide-react";
import { Link } from "wouter";
import { apiRequest } from "@/lib/queryClient";

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface TravelPlan {
  overview: string;
  itinerary: Array<{
    day: number;
    title: string;
    activities: Array<{
      time: string;
      activity: string;
      location: string;
      cost: string;
      description: string;
    }>;
  }>;
  recommendations: {
    restaurants: string[];
    accommodations: string[];
    transportation: string[];
    budgetBreakdown: string;
  };
  localTips: string[];
}

export default function AITravelAgent() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("English");
  const [isStarted, setIsStarted] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [showEmailInput, setShowEmailInput] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const [autoScroll, setAutoScroll] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContentRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  const languages = [
    "English", "Spanish", "French", "German", "Italian", 
    "Portuguese", "Japanese", "Chinese", "Korean", "Arabic", "Hindi", "Russian"
  ];

  const scrollToBottom = () => {
    if (autoScroll && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const container = e.currentTarget;
    const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 50;
    setAutoScroll(isNearBottom);
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, autoScroll]);

  // Initialize voice recording
  useEffect(() => {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ audio: true })
        .then(stream => {
          const recorder = new MediaRecorder(stream);
          setMediaRecorder(recorder);
          
          recorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
              setAudioChunks(prev => [...prev, event.data]);
            }
          };
          
          recorder.onstop = () => {
            processVoiceInput();
          };
        })
        .catch(err => {
          console.log('Microphone access denied:', err);
        });
    }
  }, []);

  const startVoiceRecording = () => {
    if (mediaRecorder && mediaRecorder.state === 'inactive') {
      setAudioChunks([]);
      setIsRecording(true);
      mediaRecorder.start();
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      setIsRecording(false);
      mediaRecorder.stop();
    }
  };

  const processVoiceInput = async () => {
    if (audioChunks.length === 0) return;

    const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
    const reader = new FileReader();
    
    reader.onloadend = async () => {
      const base64Audio = reader.result as string;
      
      try {
        const response = await apiRequest("POST", "/api/n8n-voice", {
          audioData: base64Audio.split(',')[1], // Remove data:audio/webm;base64, prefix
          language: selectedLanguage,
          sessionId: `travel-${Date.now()}`,
          conversationContext: messages.slice(-3).map(m => `${m.role}: ${m.content}`).join('\n')
        });
        
        const result = await response.json();
        
        if (result.transcription) {
          // Add user message from transcription
          const userMessage: Message = {
            role: 'user',
            content: result.transcription,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, userMessage]);
          
          // Add AI response
          if (result.response) {
            const aiMessage: Message = {
              role: 'assistant',
              content: result.response,
              timestamp: new Date()
            };
            setMessages(prev => [...prev, aiMessage]);
            
            // Play audio response if available
            if (result.audioResponse && isVoiceMode) {
              playAudioResponse(result.audioResponse);
            }
          }
        }
      } catch (error) {
        console.error('Voice processing error:', error);
        // Fallback to regular text processing
        setInput("Voice processing unavailable - please type your message");
      }
    };
    
    reader.readAsDataURL(audioBlob);
    setAudioChunks([]);
  };

  const playAudioResponse = (audioData: string) => {
    try {
      const audio = new Audio(`data:audio/mp3;base64,${audioData}`);
      audio.play();
    } catch (error) {
      console.error('Audio playback error:', error);
    }
  };

  const toggleVoiceMode = () => {
    setIsVoiceMode(!isVoiceMode);
  };

  const startConversationMutation = useMutation({
    mutationFn: async (language: string) => {
      const response = await apiRequest("POST", "/api/travel-agent/start", { language });
      return response.json();
    },
    onSuccess: (data: any) => {
      const message = data.message || 'Hello! I\'m ready to help you plan your trip.';
      setMessages([{
        role: 'assistant',
        content: message,
        timestamp: new Date()
      }]);
      setIsStarted(true);
    },
    onError: () => {
      setMessages([{
        role: 'assistant',
        content: 'I apologize, but I need an Anthropic API key to assist with travel planning. Please configure the API key to enable AI-powered travel assistance.',
        timestamp: new Date()
      }]);
    }
  });

  const chatMutation = useMutation({
    mutationFn: async ({ message, language }: { message: string; language: string }) => {
      const response = await apiRequest("POST", "/api/travel-agent/chat", { message, language });
      return response.json();
    },
    onSuccess: (data: any) => {
      const message = data.message || 'I received your message and am processing it.';
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: message,
        timestamp: new Date()
      }]);
    },
    onError: () => {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'I apologize, but I encountered an error. Please try again or check if the API key is properly configured.',
        timestamp: new Date()
      }]);
    }
  });

  const resetMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/travel-agent/reset"),
    onSuccess: () => {
      setMessages([]);
      setIsStarted(false);
    }
  });

  const handleStartConversation = () => {
    startConversationMutation.mutate(selectedLanguage);
  };

  const handleSendMessage = () => {
    if (!input.trim()) return;

    const userMessage: Message = {
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    chatMutation.mutate({ message: input, language: selectedLanguage });
    setInput("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleReset = () => {
    resetMutation.mutate();
  };

  const formatMessage = (content: string) => {
    // Split into paragraphs and format naturally
    const paragraphs = content.split('\n\n');
    return paragraphs.map((paragraph, paragraphIndex) => {
      const lines = paragraph.split('\n');
      return (
        <div key={paragraphIndex} className={paragraphIndex > 0 ? "mt-4" : ""}>
          {lines.map((line, lineIndex) => {
            if (line.startsWith('**') && line.endsWith('**')) {
              return <div key={lineIndex} className="font-semibold text-gray-800 dark:text-gray-100 mb-2">{line.slice(2, -2)}</div>;
            }
            if (line.startsWith('- ') || line.startsWith('• ')) {
              return <div key={lineIndex} className="ml-4 text-gray-700 dark:text-gray-200 mb-1">• {line.slice(2)}</div>;
            }
            if (line.match(/^\d+\./)) {
              return <div key={lineIndex} className="ml-4 text-gray-700 dark:text-gray-200 mb-1">{line}</div>;
            }
            if (line.trim() === '') {
              return null;
            }
            return <div key={lineIndex} className="text-gray-700 dark:text-gray-200 leading-relaxed">{line}</div>;
          })}
        </div>
      );
    });
  };

  const generatePDF = async () => {
    if (!chatContentRef.current || messages.length === 0) return;

    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    
    // Add title
    pdf.setFontSize(20);
    pdf.text('Travel Plan', pageWidth / 2, 20, { align: 'center' });
    
    // Add generation date
    pdf.setFontSize(10);
    pdf.text(`Generated on: ${new Date().toLocaleDateString()}`, pageWidth / 2, 30, { align: 'center' });
    
    let yPosition = 50;
    
    // Add conversation content
    messages.forEach((message, index) => {
      if (yPosition > pageHeight - 30) {
        pdf.addPage();
        yPosition = 20;
      }
      
      pdf.setFontSize(12);
      pdf.setFont('helvetica', message.role === 'user' ? 'bold' : 'normal');
      
      const role = message.role === 'user' ? 'You:' : 'Travel Expert:';
      pdf.text(role, 20, yPosition);
      yPosition += 7;
      
      pdf.setFont('helvetica', 'normal');
      const content = message.content.replace(/\*\*/g, '').replace(/[•\-]/g, '');
      const lines = pdf.splitTextToSize(content, pageWidth - 40);
      
      lines.forEach((line: string) => {
        if (yPosition > pageHeight - 20) {
          pdf.addPage();
          yPosition = 20;
        }
        pdf.text(line, 20, yPosition);
        yPosition += 5;
      });
      
      yPosition += 5; // Space between messages
    });
    
    pdf.save('travel-plan.pdf');
  };

  const sendEmail = async () => {
    if (!userEmail || messages.length === 0) return;

    const conversationText = messages
      .map(msg => `${msg.role === 'user' ? 'You' : 'Travel Expert'}: ${msg.content}`)
      .join('\n\n');

    try {
      const response = await apiRequest("POST", "/api/send-travel-plan", {
        email: userEmail,
        content: conversationText,
        subject: "Your Travel Plan"
      });
      
      if (response.ok) {
        alert('Travel plan sent to your email successfully!');
        setShowEmailInput(false);
        setUserEmail("");
      } else {
        alert('Failed to send email. Please try again.');
      }
    } catch (error) {
      alert('Failed to send email. Please check your email address and try again.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Navigation Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <nav className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Link href="/">
              <Button variant="ghost" className="text-gray-700 dark:text-gray-200 hover:text-blue-600 dark:hover:text-blue-400">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
            </Link>
            <div className="flex items-center space-x-3">
              <MessageSquare className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Travel Planning Consultant</h1>
            </div>
          </div>
          <Link href="/">
            <Button variant="outline" className="border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800">
              <Home className="h-4 w-4 mr-2" />
              Home
            </Button>
          </Link>
        </nav>
      </header>

      <div className="container mx-auto px-2 sm:px-4 py-2 sm:py-6 h-[calc(100vh-80px)]">
        <div className="max-w-5xl mx-auto h-full">

          {/* Main Chat Interface */}
          <Card className="bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden h-full flex flex-col">
            <CardHeader className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 py-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-3 sm:space-y-0">
                <div className="flex items-center space-x-3">
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <CardTitle className="text-lg font-medium text-gray-800 dark:text-gray-100">Travel Planning Consultant</CardTitle>
                </div>
                <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-2 sm:space-y-0 sm:space-x-3">
                  <Select value={selectedLanguage} onValueChange={setSelectedLanguage} disabled={isStarted}>
                    <SelectTrigger className="w-32 h-8 text-sm border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {languages.map((lang) => (
                        <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {isStarted && (
                    <div className="flex items-center gap-1 sm:gap-2">
                      <Button 
                        onClick={toggleVoiceMode}
                        variant="outline"
                        size="sm"
                        className={`h-9 w-9 sm:w-auto sm:px-3 border-2 flex-shrink-0 ${
                          isVoiceMode 
                            ? 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700' 
                            : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'
                        }`}
                        title={isVoiceMode ? "Voice Mode Active" : "Enable Voice Mode"}
                      >
                        <Radio className="h-4 w-4" />
                        <span className="hidden sm:inline sm:ml-1">Voice</span>
                      </Button>
                      <Button 
                        onClick={generatePDF}
                        variant="outline"
                        size="sm"
                        className="h-9 w-9 sm:w-auto sm:px-3 border-2 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 flex-shrink-0"
                        disabled={messages.length === 0}
                        title="Download as PDF"
                      >
                        <Download className="h-4 w-4" />
                        <span className="hidden sm:inline sm:ml-1">PDF</span>
                      </Button>
                      <Button 
                        onClick={() => setShowEmailInput(true)}
                        variant="outline"
                        size="sm"
                        className="h-9 w-9 sm:w-auto sm:px-3 border-2 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 flex-shrink-0"
                        disabled={messages.length === 0}
                        title="Email Travel Plan"
                      >
                        <Mail className="h-4 w-4" />
                        <span className="hidden sm:inline sm:ml-1">Email</span>
                      </Button>
                      <Button 
                        onClick={handleReset}
                        variant="ghost"
                        size="sm"
                        className="text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 h-8"
                        disabled={resetMutation.isPending}
                      >
                        <RefreshCw className="h-4 w-4 mr-1" />
                        Reset
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="p-0 flex-1 flex flex-col">
              {!isStarted ? (
                <div className="flex-1 flex items-center justify-center p-8">
                  <div className="text-center max-w-md">
                    <h3 className="text-xl font-medium text-gray-800 dark:text-gray-100 mb-3">Travel Planning Expert</h3>
                    <p className="text-gray-600 dark:text-gray-300 mb-6 text-sm leading-relaxed">
                      Chat with our AI travel expert to get personalized recommendations, detailed itineraries, 
                      and insider tips for your perfect trip. Just start the conversation naturally.
                    </p>
                    <Button 
                      onClick={handleStartConversation}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2"
                      disabled={startConversationMutation.isPending}
                    >
                      {startConversationMutation.isPending ? (
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <MessageSquare className="h-4 w-4 mr-2" />
                      )}
                      Begin Consultation
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col" ref={chatContentRef}>
                  {/* Email Input Modal */}
                  {showEmailInput && (
                    <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                      <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-lg max-w-md w-full mx-4">
                        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4">Email Travel Plan</h3>
                        <Input
                          type="email"
                          placeholder="Enter your email address"
                          value={userEmail}
                          onChange={(e) => setUserEmail(e.target.value)}
                          className="mb-4"
                        />
                        <div className="flex space-x-3">
                          <Button 
                            onClick={sendEmail}
                            className="flex-1 bg-blue-600 hover:bg-blue-700"
                            disabled={!userEmail || !userEmail.includes('@')}
                          >
                            Send Email
                          </Button>
                          <Button 
                            onClick={() => {
                              setShowEmailInput(false);
                              setUserEmail("");
                            }}
                            variant="outline"
                            className="flex-1"
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Messages */}
                  <div 
                    ref={messagesContainerRef}
                    className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0"
                    onScroll={handleScroll}
                    style={{ 
                      WebkitOverflowScrolling: 'touch',
                      overscrollBehavior: 'contain'
                    }}
                  >
                    {messages.map((message, index) => (
                      <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] rounded-lg px-4 py-3 ${
                          message.role === 'user' 
                            ? 'bg-blue-600 text-white' 
                            : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200'
                        }`}>
                          <div className="text-sm leading-relaxed">
                            {message.role === 'assistant' ? formatMessage(message.content) : message.content}
                          </div>
                          <div className={`text-xs mt-2 ${
                            message.role === 'user' ? 'text-blue-100' : 'text-gray-500 dark:text-gray-400'
                          }`}>
                            {message.timestamp.toLocaleTimeString()}
                          </div>
                        </div>
                      </div>
                    ))}
                    
                    {(startConversationMutation.isPending || chatMutation.isPending) && (
                      <div className="flex justify-start">
                        <div className="bg-gray-100 dark:bg-gray-700 rounded-lg px-4 py-3">
                          <div className="flex items-center space-x-2">
                            <div className="flex space-x-1">
                              <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></div>
                              <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                              <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                            </div>
                            <span className="text-xs text-gray-500 dark:text-gray-400">Consultant is typing...</span>
                          </div>
                        </div>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Scroll to bottom button */}
                  {!autoScroll && (
                    <div className="absolute bottom-16 sm:bottom-20 right-2 sm:right-4 z-10">
                      <Button
                        onClick={() => {
                          setAutoScroll(true);
                          scrollToBottom();
                        }}
                        size="sm"
                        className="rounded-full shadow-lg bg-blue-600 hover:bg-blue-700 text-white h-10 w-10"
                      >
                        <ChevronDown className="h-4 w-4" />
                      </Button>
                    </div>
                  )}

                  {/* Input Area */}
                  <div className="border-t border-gray-200 dark:border-gray-700 p-4">
                    <div className="flex space-x-2">
                      <Input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder={isVoiceMode ? "Voice mode active - speak or type..." : "Type your message..."}
                        className="flex-1 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-200 focus:border-blue-500 focus:ring-blue-500"
                        disabled={chatMutation.isPending || isRecording}
                      />
                      
                      {/* Voice Recording Button */}
                      {isVoiceMode && mediaRecorder && (
                        <Button 
                          onClick={isRecording ? stopVoiceRecording : startVoiceRecording}
                          className={`px-4 ${isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'}`}
                          disabled={chatMutation.isPending}
                          title={isRecording ? "Stop Recording" : "Start Voice Recording"}
                        >
                          {isRecording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                        </Button>
                      )}
                      
                      <Button 
                        onClick={handleSendMessage}
                        disabled={!input.trim() || chatMutation.isPending || isRecording}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-4"
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                    
                    {/* Voice Status Indicator */}
                    {isVoiceMode && (
                      <div className="flex items-center justify-center mt-2">
                        <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-xs ${
                          isRecording ? 'bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300' : 
                          'bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300'
                        }`}>
                          <Radio className="h-3 w-3" />
                          <span>
                            {isRecording ? 'Recording...' : 'Voice mode active'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}