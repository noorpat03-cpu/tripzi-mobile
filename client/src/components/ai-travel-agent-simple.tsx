import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { 
  Send, 
  Globe, 
  MessageSquare, 
  RefreshCw,
  Home,
  Download,
  Mail,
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

export default function AITravelAgent() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState("English");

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

  const chatMutation = useMutation({
    mutationFn: async (data: { message: string; language: string }) => {
      const response = await fetch('/api/travel-agent/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
      });
      const result = await response.json();
      return result;
    },
    onSuccess: (data) => {
      const aiMessage: Message = {
        role: 'assistant',
        content: data.message || data.response || 'I received your message and I\'m here to help with your travel planning!',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, aiMessage]);
    }
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/travel-agent/reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      return response.json();
    },
    onSuccess: () => {
      setMessages([]);
      setAutoScroll(true);
    }
  });

  const emailMutation = useMutation({
    mutationFn: async (data: { email: string; content: string; subject: string }) => {
      const response = await fetch('/api/send-travel-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
      });
      return response.json();
    },
    onSuccess: () => {
      setShowEmailInput(false);
      setEmailAddress("");
    }
  });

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

  const generatePDF = async () => {
    if (messages.length === 0) return;

    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 25;
      const contentWidth = pageWidth - 2 * margin;
      let yPosition = 35;

      // Modern header with gradient effect simulation
      pdf.setFillColor(30, 41, 59); // Dark blue background
      pdf.rect(0, 0, pageWidth, 50, 'F');
      
      // Main title
      pdf.setFontSize(24);
      pdf.setTextColor(255, 255, 255); // White text
      pdf.text('TRAVEL ITINERARY', margin, 25);
      
      // Subtitle
      pdf.setFontSize(12);
      pdf.setTextColor(148, 163, 184); // Light gray
      pdf.text('Personalized by AI Travel Expert', margin, 35);
      
      // Date and location info
      pdf.setFontSize(10);
      pdf.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth - margin - 40, 35);

      yPosition = 65;

      // Extract only AI responses (travel plans)
      const travelPlanMessages = messages.filter(msg => msg.role === 'assistant');
      
      if (travelPlanMessages.length === 0) {
        pdf.setFontSize(14);
        pdf.setTextColor(107, 114, 128);
        pdf.text('No travel plan content available', margin, yPosition);
      } else {
        // Combine all AI responses into a cohesive travel plan
        const fullPlan = travelPlanMessages.map(msg => msg.content).join('\n\n');
        
        // Parse and format the travel plan with sections
        const sections = fullPlan.split(/(?=Day \d+|Itinerary|Recommendations|Budget|Tips)/i);
        
        sections.forEach((section, index) => {
          if (!section.trim()) return;
          
          // Check for new page
          if (yPosition > pageHeight - 60) {
            pdf.addPage();
            yPosition = 35;
          }

          // Section header detection and styling
          const lines = section.trim().split('\n');
          const firstLine = lines[0];
          
          if (firstLine.match(/^(Day \d+|Itinerary|Recommendations|Budget|Tips)/i)) {
            // Section header
            pdf.setFontSize(16);
            pdf.setTextColor(59, 130, 246); // Blue
            pdf.text(firstLine.toUpperCase(), margin, yPosition);
            yPosition += 12;
            
            // Decorative line
            pdf.setDrawColor(59, 130, 246);
            pdf.setLineWidth(0.5);
            pdf.line(margin, yPosition - 2, margin + 60, yPosition - 2);
            yPosition += 8;
            
            // Content
            const content = lines.slice(1).join('\n');
            pdf.setFontSize(11);
            pdf.setTextColor(31, 41, 55);
            
            const splitContent = pdf.splitTextToSize(content, contentWidth);
            splitContent.forEach((line: string) => {
              if (yPosition > pageHeight - 25) {
                pdf.addPage();
                yPosition = 35;
              }
              
              // Highlight important items
              if (line.includes('•') || line.includes('-')) {
                pdf.setTextColor(16, 185, 129); // Green for bullet points
              } else {
                pdf.setTextColor(31, 41, 55); // Dark gray for regular text
              }
              
              pdf.text(line, margin, yPosition);
              yPosition += 6;
            });
            yPosition += 8;
          } else {
            // Regular content
            pdf.setFontSize(11);
            pdf.setTextColor(31, 41, 55);
            
            const splitText = pdf.splitTextToSize(section, contentWidth);
            splitText.forEach((line: string) => {
              if (yPosition > pageHeight - 25) {
                pdf.addPage();
                yPosition = 35;
              }
              
              if (line.includes('•') || line.includes('-')) {
                pdf.setTextColor(16, 185, 129);
              } else {
                pdf.setTextColor(31, 41, 55);
              }
              
              pdf.text(line, margin, yPosition);
              yPosition += 6;
            });
            yPosition += 10;
          }
        });
      }

      // Modern footer
      const totalPages = pdf.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);
        
        // Footer line
        pdf.setDrawColor(229, 231, 235);
        pdf.setLineWidth(0.3);
        pdf.line(margin, pageHeight - 20, pageWidth - margin, pageHeight - 20);
        
        // Footer text
        pdf.setFontSize(8);
        pdf.setTextColor(107, 114, 128);
        pdf.text('Purvice Travel Planning', margin, pageHeight - 12);
        pdf.text(`Page ${i} of ${totalPages}`, pageWidth - margin - 20, pageHeight - 12);
      }

      pdf.save('travel-itinerary.pdf');
    } catch (error) {
      console.error('Error generating PDF:', error);
    }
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
          <Card className="bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden h-full flex flex-col">
            <CardHeader className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 py-3 flex-shrink-0 sticky top-0 z-20">
              <div className="flex flex-col space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                    <CardTitle className="text-lg font-medium text-gray-800 dark:text-gray-100">Travel Planning Consultant</CardTitle>
                  </div>
                  {/* Action Buttons - Always Visible */}
                  <div className="flex items-center gap-2">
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

                    {messages.length > 0 && (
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
                <div className="flex items-center">
                  <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                    <SelectTrigger className="w-32 h-8 text-sm border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {languages.map((lang) => (
                        <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="p-0 flex-1 flex flex-col relative">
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

              {/* Welcome Screen or Messages */}
              {messages.length === 0 ? (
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
              ) : (
                <div className="flex-1 flex flex-col">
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
                </div>
              )}

              {/* Input Area - Always Visible */}
              <div className="border-t border-gray-200 dark:border-gray-700 p-4 flex-shrink-0">
                <div className="flex space-x-2">
                  <Input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Ask me about travel destinations, plans, or advice..."
                    className="flex-1 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-200 focus:border-blue-500 focus:ring-blue-500"
                    disabled={chatMutation.isPending}
                  />
                  <Button 
                    onClick={handleSendMessage}
                    disabled={!input.trim() || chatMutation.isPending}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}