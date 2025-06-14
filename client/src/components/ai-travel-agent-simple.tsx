import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { 
  Send, 
  Globe, 
  MessageSquare, 
  RefreshCw,
  Home,
  Download,
  MapPin,
  Radio,
  ChevronDown,
  ArrowLeft,
  Menu,
  User
} from "lucide-react";
import { Link } from "wouter";
import PurviceLogo from "@/components/purvice-logo";
import { apiRequest } from "@/lib/queryClient";
import { useTranslation } from "@/hooks/use-translation";

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export default function AITravelAgent() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState("English");
  const { t } = useTranslation();
  const { user, isAuthenticated } = useAuth();

  const [autoScroll, setAutoScroll] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContentRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  const userInitials = user?.firstName && user?.lastName 
    ? `${user.firstName[0]}${user.lastName[0]}`
    : user?.email ? user.email[0].toUpperCase()
    : 'U';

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

      // Colorful gradient header
      pdf.setFillColor(59, 130, 246); // Bright blue
      pdf.rect(0, 0, pageWidth, 25, 'F');
      pdf.setFillColor(147, 51, 234); // Purple gradient
      pdf.rect(0, 25, pageWidth, 25, 'F');
      
      // Add decorative elements
      pdf.setFillColor(34, 197, 94); // Green accent
      pdf.circle(pageWidth - 30, 15, 8, 'F');
      pdf.setFillColor(251, 191, 36); // Yellow accent
      pdf.circle(pageWidth - 50, 35, 6, 'F');
      pdf.setFillColor(239, 68, 68); // Red accent
      pdf.circle(pageWidth - 15, 35, 5, 'F');
      
      // Purvice logo placeholder (simplified version)
      pdf.setFillColor(220, 38, 38); // Red circle
      pdf.circle(margin + 15, 25, 12, 'F');
      // Simplified compass design with lines
      pdf.setDrawColor(255, 255, 255);
      pdf.setLineWidth(3);
      pdf.line(margin + 15, 15, margin + 15, 35); // Vertical line
      pdf.line(margin + 5, 25, margin + 25, 25); // Horizontal line
      pdf.setFillColor(255, 255, 255);
      pdf.circle(margin + 15, 25, 3, 'F');
      
      // Main title with shadow effect
      pdf.setFontSize(28);
      pdf.setTextColor(50, 50, 50); // Shadow
      pdf.text('PURVICE TRAVEL ITINERARY', margin + 35, 26);
      pdf.setTextColor(255, 255, 255); // White text
      pdf.text('PURVICE TRAVEL ITINERARY', margin + 34, 25);
      
      // Subtitle with gradient effect simulation
      pdf.setFontSize(14);
      pdf.setTextColor(255, 255, 255);
      pdf.text('Your Personalized Adventure Awaits', margin + 35, 40);
      
      // Date with colorful background
      pdf.setFillColor(34, 197, 94); // Green background
      pdf.roundedRect(pageWidth - margin - 55, 30, 50, 12, 3, 3, 'F');
      pdf.setFontSize(10);
      pdf.setTextColor(255, 255, 255);
      pdf.text(`${new Date().toLocaleDateString()}`, pageWidth - margin - 50, 38);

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
            // Colorful section header with background
            const headerColors = [
              [255, 99, 132],  // Pink/Red
              [54, 162, 235],  // Blue  
              [255, 205, 86],  // Yellow
              [75, 192, 192],  // Teal
              [153, 102, 255], // Purple
              [255, 159, 64]   // Orange
            ];
            const colorIndex = index % headerColors.length;
            const [r, g, b] = headerColors[colorIndex];
            
            // Colorful background rectangle
            pdf.setFillColor(r, g, b);
            pdf.roundedRect(margin - 5, yPosition - 8, contentWidth + 10, 18, 5, 5, 'F');
            
            // Add emoji-style icons
            pdf.setFillColor(255, 255, 255);
            if (firstLine.toLowerCase().includes('day')) {
              // Sun icon
              pdf.circle(margin + 5, yPosition, 4, 'F');
              pdf.setFillColor(r, g, b);
              pdf.circle(margin + 5, yPosition, 2, 'F');
            } else if (firstLine.toLowerCase().includes('recommendation')) {
              // Star icon (simplified with circles)
              pdf.setFillColor(255, 215, 0); // Gold
              pdf.circle(margin + 5, yPosition, 4, 'F');
              pdf.setFillColor(255, 255, 255);
              pdf.circle(margin + 5, yPosition, 2, 'F');
            }
            
            pdf.setFontSize(18);
            pdf.setTextColor(255, 255, 255); // White text
            pdf.text(firstLine.toUpperCase(), margin + 15, yPosition + 2);
            yPosition += 20;
            
            // Decorative zigzag line
            pdf.setDrawColor(r, g, b);
            pdf.setLineWidth(2);
            for (let x = margin; x < margin + 100; x += 8) {
              pdf.line(x, yPosition - 3, x + 4, yPosition - 1);
              pdf.line(x + 4, yPosition - 1, x + 8, yPosition - 3);
            }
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
              
              // Highlight important items with varied colors
              if (line.includes('•') || line.includes('-')) {
                const bulletColors = [
                  [34, 197, 94],   // Green
                  [59, 130, 246],  // Blue
                  [168, 85, 247],  // Purple
                  [245, 101, 101], // Red
                  [251, 191, 36],  // Yellow
                  [6, 182, 212]    // Cyan
                ];
                const colorIndex = Math.floor(Math.random() * bulletColors.length);
                const [r, g, b] = bulletColors[colorIndex];
                pdf.setTextColor(r, g, b);
              } else if (line.includes('$') || line.includes('€') || line.includes('£')) {
                pdf.setTextColor(34, 197, 94); // Green for prices
              } else if (line.includes('time') || line.includes('hour') || line.includes('am') || line.includes('pm')) {
                pdf.setTextColor(59, 130, 246); // Blue for time references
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

      // Colorful modern footer
      const totalPages = pdf.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);
        
        // Colorful footer background
        pdf.setFillColor(248, 250, 252); // Light gray background
        pdf.rect(0, pageHeight - 25, pageWidth, 25, 'F');
        
        // Decorative footer elements
        pdf.setFillColor(59, 130, 246); // Blue
        pdf.circle(margin + 10, pageHeight - 12, 3, 'F');
        pdf.setFillColor(34, 197, 94); // Green
        pdf.circle(margin + 20, pageHeight - 12, 2, 'F');
        pdf.setFillColor(251, 191, 36); // Yellow
        pdf.circle(margin + 28, pageHeight - 12, 2, 'F');
        
        // Footer gradient line
        pdf.setDrawColor(59, 130, 246);
        pdf.setLineWidth(2);
        pdf.line(margin, pageHeight - 20, pageWidth - margin, pageHeight - 20);
        
        // Footer text with colors
        pdf.setFontSize(10);
        pdf.setTextColor(59, 130, 246); // Blue
        pdf.text('PURVICE', margin + 35, pageHeight - 10);
        pdf.setTextColor(107, 114, 128); // Gray
        pdf.text('Travel Planning', margin + 70, pageHeight - 10);
        
        // Page number with colorful background
        pdf.setFillColor(34, 197, 94); // Green background
        pdf.roundedRect(pageWidth - margin - 35, pageHeight - 18, 30, 10, 2, 2, 'F');
        pdf.setFontSize(9);
        pdf.setTextColor(255, 255, 255); // White text
        pdf.text(`${i}/${totalPages}`, pageWidth - margin - 30, pageHeight - 11);
        
        // Adventure quote on last page
        if (i === totalPages) {
          pdf.setFontSize(8);
          pdf.setTextColor(168, 85, 247); // Purple
          pdf.text('✈ Adventure Awaits - Happy Travels! ✈', pageWidth/2 - 40, pageHeight - 5);
        }
      }

      pdf.save('travel-itinerary.pdf');
    } catch (error) {
      console.error('Error generating PDF:', error);
    }
  };



  return (
    <div className="min-h-screen bg-netflix-black">
      {/* Navigation Header */}
      <nav className="bg-netflix-gray/90 backdrop-blur-sm border-b border-gray-800">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <PurviceLogo size="sm" />
              <span className="text-xl font-bold text-red-600">Purvice</span>
            </div>
            <div className="flex items-center space-x-2">
              <Link href="/" className="text-xs sm:text-sm px-2 py-1 rounded text-text-secondary hover:text-white hover:bg-gray-700 transition-colors">
                Home
              </Link>
              <Link href="/explore" className="text-xs sm:text-sm px-2 py-1 rounded text-text-secondary hover:text-white hover:bg-gray-700 transition-colors">
                Explore
              </Link>
              <Link href="/ai-travel-agent" className="text-xs sm:text-sm px-2 py-1 rounded bg-green-600 text-white">
                AI
              </Link>
              <Link href="/monetization" className="text-xs sm:text-sm px-2 py-1 rounded text-green-400 hover:text-green-300 hover:bg-gray-700 transition-colors">
                Book
              </Link>
              {isAuthenticated && user ? (
                <div className="flex items-center space-x-2 ml-4">
                  <Link href="/profile" className="flex items-center space-x-2 text-gray-300 hover:text-white transition-colors">
                    <Avatar className="h-6 w-6">
                      <AvatarImage src={user.profileImageUrl || ''} />
                      <AvatarFallback className="bg-blue-600 text-white text-xs">
                        {userInitials}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden sm:inline text-xs">{user.firstName || 'Profile'}</span>
                  </Link>
                </div>
              ) : (
                <Button 
                  size="sm"
                  onClick={() => window.location.href = '/api/login'}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
                >
                  Sign In
                </Button>
              )}
            </div>
          </div>
        </div>
      </nav>

      <div className="container mx-auto px-2 sm:px-4 py-2 sm:py-6 h-[calc(100vh-80px)]">
        <div className="max-w-5xl mx-auto h-full">
          <Card className="bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden h-full flex flex-col">
            <CardHeader className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 py-3 flex-shrink-0 sticky top-0 z-20">
              <div className="flex flex-col space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                    <CardTitle className="text-lg font-medium text-gray-800 dark:text-gray-100">{t('travelPlanningConsultant')}</CardTitle>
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
                      <span className="hidden sm:inline sm:ml-1">{t('downloadPdf')}</span>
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
                        {t('reset')}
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
                        <MapPin className="h-4 w-4 text-purple-500" />
                        <span>Real-time recommendations</span>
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