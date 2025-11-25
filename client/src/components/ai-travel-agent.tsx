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
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState("English");
  const [isStarted, setIsStarted] = useState(false);
  const [currentTravelPlan, setCurrentTravelPlan] = useState<TravelPlan | null>(null);
  const [emailAddress, setEmailAddress] = useState("");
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
            // Handle audio processing here
          };
        })
        .catch(err => {
          console.log('Voice recording not available:', err);
        });
    }
  }, []);

  const chatMutation = useMutation({
    mutationFn: async (data: { message: string; language: string }) => {
      const response = await apiRequest('/api/travel-agent/chat', {
        method: 'POST',
        body: JSON.stringify(data)
      });
      return response;
    },
    onSuccess: (data) => {
      const aiMessage: Message = {
        role: 'assistant',
        content: data.response,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, aiMessage]);
      
      if (data.travelPlan) {
        setCurrentTravelPlan(data.travelPlan);
      }
    }
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('/api/travel-agent/reset', {
        method: 'POST'
      });
      return response;
    },
    onSuccess: () => {
      setMessages([]);
      setCurrentTravelPlan(null);
      setIsStarted(false);
      setAutoScroll(true);
    }
  });

  const emailMutation = useMutation({
    mutationFn: async (data: { email: string; content: string; subject: string }) => {
      const response = await apiRequest('/api/travel-agent/email', {
        method: 'POST',
        body: JSON.stringify(data)
      });
      return response;
    },
    onSuccess: () => {
      setShowEmailInput(false);
      setEmailAddress("");
    }
  });

  const handleSendMessage = () => {
    if (!input.trim()) return;
    
    if (!isStarted) {
      setIsStarted(true);
    }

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

  const toggleVoiceMode = () => {
    setIsVoiceMode(!isVoiceMode);
  };

  const startVoiceRecording = () => {
    if (mediaRecorder && mediaRecorder.state === 'inactive') {
      setAudioChunks([]);
      mediaRecorder.start();
      setIsRecording(true);
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  const generatePDF = async () => {
    if (messages.length === 0) return;

    const element = chatContentRef.current;
    if (!element) return;

    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff'
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth - 20;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      let position = 10;
      
      pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
      
      if (imgHeight > pageHeight - 20) {
        let remainingHeight = imgHeight;
        position = 10;
        
        while (remainingHeight > 0) {
          const pageContentHeight = Math.min(remainingHeight, pageHeight - 20);
          
          if (position > 10) {
            pdf.addPage();
            position = 10;
          }
          
          remainingHeight -= pageContentHeight;
          position += pageContentHeight;
        }
      }
      
      pdf.save('travel-plan.pdf');
    } catch (error) {
      console.error('Error generating PDF:', error);
    }
  };

  const handleEmailSend = () => {
    if (!emailAddress.trim() || messages.length === 0) return;

    const content = messages.map(msg => `${msg.role.toUpperCase()}: ${msg.content}`).join('\n\n');
    emailMutation.mutate({
      email: emailAddress,
      content: content,
      subject: "Your Travel Plan from AI Travel Expert"
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3">
        <nav className="flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <Globe className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              <span className="text-xl font-bold text-gray-900 dark:text-gray-100">Purvice</span>
            </div>
            <div className="hidden sm:flex items-center space-x-1 text-sm text-gray-600 dark:text-gray-400">
              <MessageSquare className="h-4 w-4" />
              <span>AI Travel Expert</span>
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
            <CardHeader className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 py-3 flex-shrink-0">
              <div className="flex flex-col space-y-3">
                <div className="flex items-center space-x-3">
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <CardTitle className="text-lg font-medium text-gray-800 dark:text-gray-100">Travel Planning Consultant</CardTitle>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-2 sm:space-y-0 gap-2">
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
                  <div className="flex items-center gap-2 flex-wrap">
                    {isStarted && (
                      <Button 
                        onClick={toggleVoiceMode}
                        variant="outline"
                        size="sm"
                        className={`h-10 w-10 sm:w-auto sm:px-3 border-2 flex-shrink-0 ${
                          isVoiceMode 
                            ? 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700' 
                            : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800'
                        }`}
                        title={isVoiceMode ? "Voice Mode Active" : "Enable Voice Mode"}
                      >
                        <Radio className="h-5 w-5" />
                        <span className="hidden sm:inline sm:ml-1">Voice</span>
                      </Button>
                    )}
                    <Button 
                      onClick={generatePDF}
                      variant="default"
                      size="sm"
                      className="h-10 w-10 sm:w-auto sm:px-3 bg-green-600 hover:bg-green-700 text-white border-2 border-green-600 flex-shrink-0"
                      disabled={messages.length === 0}
                      title="Download as PDF"
                    >
                      <Download className="h-5 w-5" />
                      <span className="hidden sm:inline sm:ml-1">PDF</span>
                    </Button>
                    <Button 
                      onClick={() => setShowEmailInput(true)}
                      variant="default"
                      size="sm"
                      className="h-10 w-10 sm:w-auto sm:px-3 bg-purple-600 hover:bg-purple-700 text-white border-2 border-purple-600 flex-shrink-0"
                      disabled={messages.length === 0}
                      title="Email Travel Plan"
                    >
                      <Mail className="h-5 w-5" />
                      <span className="hidden sm:inline sm:ml-1">Email</span>
                    </Button>
                    {isStarted && (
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
                    )}
                  </div>
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="p-0 flex-1 flex flex-col relative">
              <div className="flex-1 flex flex-col">
                {!isStarted && (
                  <div className="flex-1 flex items-center justify-center p-8">
                    <div className="text-center space-y-6 max-w-md">
                      <div className="space-y-2">
                        <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100">Your AI Travel Expert</h2>
                        <p className="text-gray-600 dark:text-gray-400">Get personalized travel recommendations, detailed itineraries, and expert advice for your next adventure.</p>
                      </div>
                      <div className="space-y-3">
                        <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                          <Globe className="h-4 w-4 text-blue-500" />
                          <span>Multilingual support in {selectedLanguage}</span>
                        </div>
                        <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                          <Download className="h-4 w-4 text-green-500" />
                          <span>Export plans as PDF</span>
                        </div>
                        <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                          <Mail className="h-4 w-4 text-purple-500" />
                          <span>Email travel plans</span>
                        </div>
                      </div>
                      <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                        <p className="text-sm text-blue-700 dark:text-blue-300 font-medium">
                          Type your message below to start planning your trip!
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {isStarted && (
                  <>
                  {/* Email Input Modal */}
                  {showEmailInput && (
                    <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md">
                        <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-gray-100">Email Travel Plan</h3>
                        <div className="space-y-4">
                          <Input
                            type="email"
                            placeholder="Enter your email address"
                            value={emailAddress}
                            onChange={(e) => setEmailAddress(e.target.value)}
                            className="bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-200"
                          />
                          <div className="flex space-x-2">
                            <Button 
                              onClick={handleEmailSend}
                              disabled={!emailAddress.trim() || emailMutation.isPending}
                              className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
                            >
                              {emailMutation.isPending ? 'Sending...' : 'Send Email'}
                            </Button>
                            <Button 
                              variant="outline" 
                              onClick={() => setShowEmailInput(false)}
                              className="border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200"
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Messages */}
                  <div 
                    ref={messagesContainerRef}
                    className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0 overscroll-contain"
                    onScroll={handleScroll}
                    style={{ 
                      WebkitOverflowScrolling: 'touch'
                    }}
                  >
                    {messages.map((message, index) => (
                      <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] rounded-lg px-4 py-3 ${
                          message.role === 'user' 
                            ? 'bg-blue-600 text-white' 
                            : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200'
                        }`}>
                          <div className="whitespace-pre-wrap text-sm" ref={chatContentRef}>
                            {message.content}
                          </div>
                          <div className="text-xs opacity-70 mt-1">
                            {message.timestamp.toLocaleTimeString()}
                          </div>
                        </div>
                      </div>
                    ))}
                    {chatMutation.isPending && (
                      <div className="flex justify-start">
                        <div className="bg-gray-100 dark:bg-gray-700 rounded-lg px-4 py-3 max-w-[80%]">
                          <div className="flex items-center space-x-2 text-gray-600 dark:text-gray-400">
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600 dark:border-gray-400"></div>
                            <span className="text-sm">AI is thinking...</span>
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
                  <div className="border-t border-gray-200 dark:border-gray-700 p-4 flex-shrink-0">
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
                </>
              )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}