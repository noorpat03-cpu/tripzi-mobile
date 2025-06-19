import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Send, Bot, Download, Mail, RotateCcw, Sparkles, User, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import jsPDF from "jspdf";
import type { City } from "@shared/schema";

interface TravelPlanRequest {
  destination: string;
  duration: string;
  interests: string[];
  budget: string;
  groupSize: number;
  startDate: string;
  specialRequests?: string;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export default function AITravelExpert() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<string>("");
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [emailAddress, setEmailAddress] = useState("");
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  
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
    // Initialize with welcome message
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

  const planMutation = useMutation({
    mutationFn: async (planRequest: TravelPlanRequest) => {
      const response = await fetch("/api/travel-agent/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(planRequest)
      });
      
      if (!response.ok) {
        throw new Error('Failed to generate travel plan');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      setCurrentPlan(data.plan || data.message);
      setIsGeneratingPlan(false);
      setShowPlanForm(false);
      
      const planMessage: Message = {
        role: 'assistant',
        content: `Here's your personalized travel plan:\n\n${data.plan || data.message}`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, planMessage]);
      
      toast({
        title: "Travel Plan Generated",
        description: "Your custom itinerary is ready!",
      });
    },
    onError: () => {
      setIsGeneratingPlan(false);
      toast({
        title: "Generation Failed",
        description: "Unable to generate travel plan. Please try again.",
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
      setIsSendingEmail(false);
      setShowEmailDialog(false);
      setEmailAddress("");
      
      toast({
        title: "Email Sent",
        description: "Your travel plan has been sent successfully!",
      });
    },
    onError: () => {
      setIsSendingEmail(false);
      
      toast({
        title: "Email Failed",
        description: "Unable to send email. Please try again later.",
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

  const handleGeneratePlan = (planData: TravelPlanRequest) => {
    setIsGeneratingPlan(true);
    planMutation.mutate(planData);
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

    // Add text with automatic page breaks
    const addTextWithPageBreaks = (text: string, fontSize: number = 11) => {
      doc.setFontSize(fontSize);
      const splitText = doc.splitTextToSize(text, maxWidth);
      
      for (let i = 0; i < splitText.length; i++) {
        addNewPageIfNeeded();
        doc.text(splitText[i], margin, yPosition);
        yPosition += fontSize === 11 ? 7 : 9;
      }
    };

    // Professional header
    doc.setFillColor(220, 38, 38); // Red header
    doc.rect(0, 0, pageWidth, 25, 'F');
    
    doc.setFontSize(24);
    doc.setTextColor(255, 255, 255);
    doc.text("PURVICE TRAVEL PLAN", margin, 18);
    
    yPosition = 40;
    
    // Date and metadata
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, margin, yPosition);
    yPosition += 20;

    // Parse and format content intelligently
    const sections = currentPlan.split(/(?=^(?:Day \d+|Itinerary|Recommendations|Budget|Tips|Overview|Activities|Transportation|Accommodation|Food|Shopping|Safety|Weather|Packing|Emergency))/im);
    
    sections.forEach((section, index) => {
      if (!section.trim()) return;
      
      const lines = section.trim().split('\n');
      const firstLine = lines[0];
      
      // Check if this is a section header
      if (firstLine.match(/^(Day \d+|Itinerary|Recommendations|Budget|Tips|Overview|Activities|Transportation|Accommodation|Food|Shopping|Safety|Weather|Packing|Emergency)/i)) {
        // Ensure space for header
        addNewPageIfNeeded(40);
        
        // Section header styling
        doc.setFillColor(240, 240, 240);
        doc.rect(margin - 5, yPosition - 5, maxWidth + 10, 15, 'F');
        
        doc.setFontSize(16);
        doc.setTextColor(220, 38, 38);
        doc.text(firstLine.toUpperCase(), margin, yPosition + 5);
        yPosition += 25;
        
        // Section content
        const content = lines.slice(1).join('\n').trim();
        if (content) {
          doc.setTextColor(60, 60, 60);
          addTextWithPageBreaks(content, 11);
        }
        yPosition += 10;
        
      } else {
        // Regular content
        doc.setTextColor(60, 60, 60);
        addTextWithPageBreaks(section, 11);
        yPosition += 8;
      }
    });

    // Add footer to all pages
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text(`Page ${i} of ${totalPages} | Created with Purvice - AI Travel Platform`, margin, pageHeight - 10);
    }

    doc.save("travel-plan.pdf");
    
    toast({
      title: "PDF Downloaded",
      description: "Your complete travel plan has been saved as PDF",
    });
  };

  const handleSendEmail = () => {
    if (!emailAddress || !currentPlan) return;
    
    setIsSendingEmail(true);
    emailMutation.mutate({
      email: emailAddress,
      content: currentPlan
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
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowPlanForm(true)}
            className="border-blue-600 text-blue-400 hover:bg-blue-900/20"
          >
            Create Plan
          </Button>
          
          {currentPlan && (
            <>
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

      {/* Travel Plan Form Dialog */}
      <Dialog open={showPlanForm} onOpenChange={setShowPlanForm}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <Bot className="h-5 w-5 text-blue-400" />
              <span>Create Custom Travel Plan</span>
            </DialogTitle>
          </DialogHeader>
          
          <TravelPlanForm
            onSubmit={handleGeneratePlan}
            isLoading={isGeneratingPlan}
            cities={cities}
          />
        </DialogContent>
      </Dialog>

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
                disabled={!emailAddress || isSendingEmail}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {isSendingEmail ? "Sending..." : "Send Email"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TravelPlanForm({ 
  onSubmit, 
  isLoading, 
  cities 
}: { 
  onSubmit: (data: TravelPlanRequest) => void;
  isLoading: boolean;
  cities: City[];
}) {
  const [formData, setFormData] = useState<TravelPlanRequest>({
    destination: "",
    duration: "3",
    interests: [],
    budget: "medium",
    groupSize: 2,
    startDate: "",
    specialRequests: ""
  });

  const interestOptions = [
    "culture", "food", "adventure", "relaxation", "nightlife", 
    "history", "nature", "shopping", "art", "music"
  ];

  const handleInterestToggle = (interest: string) => {
    setFormData(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest]
    }));
  };

  const handleSubmit = () => {
    if (!formData.destination || !formData.startDate) return;
    onSubmit(formData);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium text-slate-300">Destination</label>
          <Select value={formData.destination} onValueChange={(value) => setFormData(prev => ({ ...prev, destination: value }))}>
            <SelectTrigger className="mt-1 bg-slate-800 border-slate-600 text-white">
              <SelectValue placeholder="Select destination" />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-600">
              {cities.map((city) => (
                <SelectItem key={city.id} value={city.name} className="text-white focus:bg-slate-700">
                  {city.name}, {city.country}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-sm font-medium text-slate-300">Duration (days)</label>
          <Select value={formData.duration} onValueChange={(value) => setFormData(prev => ({ ...prev, duration: value }))}>
            <SelectTrigger className="mt-1 bg-slate-800 border-slate-600 text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-600">
              {[1, 2, 3, 4, 5, 6, 7, 10, 14].map((days) => (
                <SelectItem key={days} value={days.toString()} className="text-white focus:bg-slate-700">
                  {days} {days === 1 ? 'day' : 'days'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-sm font-medium text-slate-300">Start Date</label>
          <Input
            type="date"
            value={formData.startDate}
            onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
            className="mt-1 bg-slate-800 border-slate-600 text-white"
          />
        </div>

        <div>
          <label className="text-sm font-medium text-slate-300">Budget</label>
          <Select value={formData.budget} onValueChange={(value) => setFormData(prev => ({ ...prev, budget: value }))}>
            <SelectTrigger className="mt-1 bg-slate-800 border-slate-600 text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-600">
              <SelectItem value="budget" className="text-white focus:bg-slate-700">Budget-friendly</SelectItem>
              <SelectItem value="medium" className="text-white focus:bg-slate-700">Moderate</SelectItem>
              <SelectItem value="luxury" className="text-white focus:bg-slate-700">Luxury</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <label className="text-sm font-medium text-slate-300">Interests</label>
        <div className="mt-2 flex flex-wrap gap-2">
          {interestOptions.map((interest) => (
            <Button
              key={interest}
              variant={formData.interests.includes(interest) ? "default" : "outline"}
              size="sm"
              onClick={() => handleInterestToggle(interest)}
              className={formData.interests.includes(interest) 
                ? "bg-blue-600 hover:bg-blue-700" 
                : "border-slate-600 text-slate-300 hover:bg-slate-800"
              }
            >
              {interest}
            </Button>
          ))}
        </div>
      </div>

      <div>
        <label className="text-sm font-medium text-slate-300">Special Requests (optional)</label>
        <Input
          value={formData.specialRequests}
          onChange={(e) => setFormData(prev => ({ ...prev, specialRequests: e.target.value }))}
          placeholder="Any specific requirements or preferences..."
          className="mt-1 bg-slate-800 border-slate-600 text-white"
        />
      </div>

      <div className="flex justify-end space-x-2">
        <Button
          onClick={handleSubmit}
          disabled={!formData.destination || !formData.startDate || isLoading}
          className="bg-blue-600 hover:bg-blue-700"
        >
          {isLoading ? "Generating..." : "Generate Plan"}
        </Button>
      </div>
    </div>
  );
}