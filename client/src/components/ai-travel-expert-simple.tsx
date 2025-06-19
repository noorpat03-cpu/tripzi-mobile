import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Send, Bot, Download, Mail, RotateCcw, Sparkles, User, Printer } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import jsPDF from "jspdf";
import type { City } from "@shared/schema";

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export default function AITravelExpert() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<string>("");
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [emailAddress, setEmailAddress] = useState("");
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const { user, isAuthenticated } = useAuth();

  const { data: cities = [] } = useQuery<City[]>({
    queryKey: ["/api/cities"],
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (messages.length === 0) {
      const welcomeMessage: Message = {
        role: 'assistant',
        content: `Welcome to your AI Travel Expert! I'm here to help you create amazing travel experiences.

I can help you with:
🌍 Custom travel itineraries
✈️ Flight and accommodation recommendations  
🍽️ Restaurant and dining suggestions
🎯 Activities based on your interests
💰 Budget-friendly travel tips
📅 Multi-day trip planning

How can I assist with your travel planning today?`,
        timestamp: new Date()
      };
      setMessages([welcomeMessage]);
    }
  }, [messages.length]);

  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const response = await fetch("/api/travel-agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message })
      });
      
      if (!response.ok) {
        throw new Error('Failed to get response from travel expert');
      }
      
      return response.json();
    },
    onMutate: () => {
      setIsTyping(true);
    },
    onSuccess: (data) => {
      const assistantMessage: Message = {
        role: 'assistant',
        content: data.response || data.message,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, assistantMessage]);
      setIsTyping(false);
      
      // Store plan if it looks like a comprehensive travel plan
      if ((data.response || data.message).length > 500) {
        setCurrentPlan(data.response || data.message);
      }
    },
    onError: () => {
      const errorMessage: Message = {
        role: 'assistant',
        content: "I'm sorry, I'm having trouble connecting right now. Please try again in a moment.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
      setIsTyping(false);
      
      toast({
        title: "Connection Error",
        description: "Unable to reach the travel expert. Please try again.",
        variant: "destructive",
      });
    },
  });

  const emailMutation = useMutation({
    mutationFn: async ({ email, content }: { email: string; content: string }) => {
      const response = await fetch("/api/send-travel-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          content,
          subject: "Your Custom Travel Plan from Purvice"
        })
      });
      
      if (!response.ok) {
        throw new Error('Failed to send email');
      }
      
      return response.json();
    },
    onSuccess: () => {
      setShowEmailDialog(false);
      setEmailAddress("");
      
      toast({
        title: "Email Sent",
        description: "Your travel plan has been sent successfully!",
      });
    },
    onError: (error: any) => {
      setShowEmailDialog(false);
      setEmailAddress("");
      
      const errorMessage = error?.message || "Unable to send email. Please try again later.";
      const isVerificationError = errorMessage.includes("verified Sender Identity");
      
      toast({
        title: "Email Failed",
        description: isVerificationError 
          ? "Email service needs setup. Contact support for assistance."
          : errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleSendMessage = () => {
    if (!newMessage.trim()) return;

    const userMessage: Message = {
      role: 'user',
      content: newMessage,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    chatMutation.mutate(newMessage);
    setNewMessage("");
  };

  const handleDownloadPDF = () => {
    if (!currentPlan) return;

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const maxWidth = pageWidth - 2 * margin;
    let yPosition = 30;

    // Enhanced page break handler
    const addNewPageIfNeeded = (requiredSpace: number = 15) => {
      if (yPosition > pageHeight - requiredSpace) {
        doc.addPage();
        yPosition = margin;
        return true;
      }
      return false;
    };

    // Add text with automatic page breaks and formatting
    const addTextWithPageBreaks = (text: string, fontSize: number = 11, color: [number, number, number] = [60, 60, 60]) => {
      doc.setFontSize(fontSize);
      doc.setTextColor(color[0], color[1], color[2]);
      const splitText = doc.splitTextToSize(text, maxWidth);
      
      for (let i = 0; i < splitText.length; i++) {
        addNewPageIfNeeded();
        
        // Apply intelligent color coding
        const line = splitText[i];
        if (line.includes('•') || line.includes('-')) {
          doc.setTextColor(34, 197, 94); // Green for bullet points
        } else if (line.includes('$') || line.includes('€') || line.includes('£')) {
          doc.setTextColor(34, 197, 94); // Green for prices
        } else if (line.match(/\b(\d{1,2}:\d{2}|morning|afternoon|evening|night)\b/i)) {
          doc.setTextColor(59, 130, 246); // Blue for time references
        } else if (line.match(/\b(hotel|restaurant|attraction|museum|park|beach|market)\b/i)) {
          doc.setTextColor(168, 85, 247); // Purple for places
        } else {
          doc.setTextColor(color[0], color[1], color[2]); // Default color
        }
        
        doc.text(line, margin, yPosition);
        yPosition += fontSize === 11 ? 7 : 9;
      }
    };

    // Professional header with gradient effect
    doc.setFillColor(220, 38, 38); // Red header
    doc.rect(0, 0, pageWidth, 30, 'F');
    
    doc.setFontSize(24);
    doc.setTextColor(255, 255, 255);
    doc.text("PURVICE TRAVEL PLAN", margin, 20);
    
    yPosition = 45;
    
    // Date and metadata with styling
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, margin, yPosition);
    doc.text(`Total Length: ${Math.ceil(currentPlan.length / 1000)} pages estimated`, pageWidth - margin - 60, yPosition);
    yPosition += 25;

    // Parse content intelligently for better formatting
    const sections = currentPlan.split(/(?=^(?:Day \d+|Itinerary|Recommendations|Budget|Tips|Overview|Activities|Transportation|Accommodation|Food|Shopping|Safety|Weather|Packing|Emergency|Hotels?|Restaurants?|Attractions?))/im);
    
    sections.forEach((section, index) => {
      if (!section.trim()) return;
      
      const lines = section.trim().split('\n');
      const firstLine = lines[0];
      
      // Enhanced section header detection
      if (firstLine.match(/^(Day \d+|Itinerary|Recommendations|Budget|Tips|Overview|Activities|Transportation|Accommodation|Food|Shopping|Safety|Weather|Packing|Emergency|Hotels?|Restaurants?|Attractions?)/i)) {
        // Ensure adequate space for header and some content
        addNewPageIfNeeded(50);
        
        // Stylized section header
        const headerColors = [
          [220, 38, 38],   // Red
          [59, 130, 246],  // Blue  
          [34, 197, 94],   // Green
          [168, 85, 247],  // Purple
          [245, 101, 101], // Light red
          [251, 191, 36],  // Yellow
          [99, 102, 241],  // Indigo
          [236, 72, 153]   // Pink
        ];
        const colorIndex = index % headerColors.length;
        const [r, g, b] = headerColors[colorIndex];
        
        // Header background with rounded corners
        doc.setFillColor(r, g, b);
        doc.roundedRect(margin - 5, yPosition - 8, maxWidth + 10, 18, 3, 3, 'F');
        
        // Header text
        doc.setFontSize(16);
        doc.setTextColor(255, 255, 255);
        doc.text(firstLine.toUpperCase(), margin + 5, yPosition + 3);
        yPosition += 28;
        
        // Section content
        const content = lines.slice(1).join('\n').trim();
        if (content) {
          addTextWithPageBreaks(content, 11);
        }
        yPosition += 12;
        
      } else {
        // Regular content block
        addTextWithPageBreaks(section, 11);
        yPosition += 8;
      }
    });

    // Enhanced footer on all pages
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      
      // Footer background
      doc.setFillColor(248, 250, 252);
      doc.rect(0, pageHeight - 20, pageWidth, 20, 'F');
      
      // Footer content
      doc.setFontSize(8);
      doc.setTextColor(100, 100, 100);
      doc.text("Created with Purvice - AI Travel Platform", margin, pageHeight - 10);
      doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin - 30, pageHeight - 10);
      
      // Decorative footer line
      doc.setDrawColor(220, 38, 38);
      doc.setLineWidth(1);
      doc.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);
    }

    doc.save("travel-plan.pdf");
    
    toast({
      title: "PDF Downloaded",
      description: "Your complete travel plan has been saved as PDF",
    });
  };

  const handleSendEmail = () => {
    if (!emailAddress || !currentPlan) return;
    
    emailMutation.mutate({
      email: emailAddress,
      content: currentPlan
    });
  };

  const handlePrint = () => {
    if (!currentPlan) return;

    // Create a new window for printing
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    // Format the content for printing
    const formattedContent = currentPlan
      .replace(/\n/g, '<br>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>');

    const printHTML = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Your Travel Plan</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              margin: 40px;
              line-height: 1.6;
              color: #333;
            }
            .header {
              text-align: center;
              margin-bottom: 30px;
              border-bottom: 2px solid #dc2626;
              padding-bottom: 20px;
            }
            .header h1 {
              color: #dc2626;
              margin-bottom: 10px;
              font-size: 24px;
            }
            .header p {
              color: #666;
              margin: 5px 0;
            }
            .content {
              white-space: pre-wrap;
              font-size: 12px;
              line-height: 1.5;
            }
            .footer {
              margin-top: 40px;
              text-align: center;
              color: #888;
              font-size: 10px;
              border-top: 1px solid #ddd;
              padding-top: 20px;
            }
            @media print {
              body { margin: 20px; }
              .header h1 { font-size: 20px; }
              .content { font-size: 11px; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Your Travel Plan</h1>
            <p>Generated on: ${new Date().toLocaleDateString()}</p>
            <p>Powered by Purvice AI Travel Expert</p>
          </div>
          <div class="content">${formattedContent}</div>
          <div class="footer">
            Plan created with Purvice - The World's Most Advanced AI Travel Platform
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(printHTML);
    printWindow.document.close();
    
    // Wait for content to load, then print
    printWindow.onload = () => {
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 500);
    };
    
    toast({
      title: "Print Ready",
      description: "Your travel plan is ready to print",
    });
  };

  const handleReset = () => {
    setMessages([]);
    setCurrentPlan("");
    
    const welcomeMessage: Message = {
      role: 'assistant',
      content: `Welcome back! I'm ready to help you plan your next adventure. What destination are you thinking about?`,
      timestamp: new Date()
    };
    setMessages([welcomeMessage]);
    
    toast({
      title: "Conversation Reset",
      description: "Ready for a new travel planning session!",
    });
  };

  return (
    <div className="flex flex-col h-full bg-slate-900/50 rounded-lg">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-700">
        <div className="flex items-center space-x-3">
          <Bot className="h-6 w-6 text-blue-400" />
          <h2 className="text-xl font-bold text-white">AI Travel Expert</h2>
          <Sparkles className="h-5 w-5 text-yellow-400" />
        </div>
        
        <div className="flex items-center space-x-2">
          {currentPlan && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="border-orange-600 text-orange-400 hover:bg-orange-900/20"
              >
                <Printer className="h-4 w-4 mr-1" />
                Print
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadPDF}
                className="border-green-600 text-green-400 hover:bg-green-900/20"
              >
                <Download className="h-4 w-4 mr-1" />
                PDF
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowEmailDialog(true)}
                className="border-purple-600 text-purple-400 hover:bg-purple-900/20"
              >
                <Mail className="h-4 w-4 mr-1" />
                Email
              </Button>
            </>
          )}
          
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="text-slate-400 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-lg p-3 ${
                message.role === 'user'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800 text-slate-100 border border-slate-700'
              }`}
            >
              <div className="flex items-start space-x-2">
                {message.role === 'assistant' && (
                  <Bot className="h-5 w-5 text-blue-400 mt-0.5 flex-shrink-0" />
                )}
                {message.role === 'user' && (
                  <User className="h-5 w-5 text-blue-200 mt-0.5 flex-shrink-0" />
                )}
                <div className="flex-1">
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">
                    {message.content}
                  </div>
                  <div className="text-xs opacity-70 mt-2">
                    {message.timestamp.toLocaleTimeString()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
        
        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-slate-800 border border-slate-700 rounded-lg p-3 max-w-[80%]">
              <div className="flex items-center space-x-2">
                <Bot className="h-5 w-5 text-blue-400" />
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-slate-700">
        <div className="flex space-x-2">
          <Input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Ask me about travel plans, destinations, restaurants..."
            className="flex-1 bg-slate-800 border-slate-600 text-white placeholder-slate-400"
            onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
            disabled={isTyping}
          />
          <Button
            onClick={handleSendMessage}
            disabled={!newMessage.trim() || isTyping}
            className="bg-blue-600 hover:bg-blue-700"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Email Dialog */}
      <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle>Email Travel Plan</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-slate-300">Email Address</label>
              <Input
                type="email"
                value={emailAddress}
                onChange={(e) => setEmailAddress(e.target.value)}
                placeholder="Enter email address"
                className="mt-1 bg-slate-800 border-slate-600 text-white"
              />
            </div>
            
            <div className="flex justify-end space-x-2">
              <Button
                variant="outline"
                onClick={() => setShowEmailDialog(false)}
                className="border-slate-600 text-slate-300"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSendEmail}
                disabled={!emailAddress || emailMutation.isPending}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {emailMutation.isPending ? "Sending..." : "Send Email"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}