import { User, Settings, MapPin, Heart, Calendar, Edit, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";

export default function Profile() {
  const [isEditing, setIsEditing] = useState(false);
  const [profileData, setProfileData] = useState({
    name: "Travel Explorer",
    email: "user@example.com",
    currency: "USD",
    language: "English",
    interests: ["Culture", "Food", "Adventure"]
  });

  const travelStats = [
    { label: "Countries Visited", value: "12", icon: MapPin },
    { label: "Cities Explored", value: "45", icon: MapPin },
    { label: "Trips Planned", value: "8", icon: Calendar },
    { label: "Saved Places", value: "127", icon: Heart }
  ];

  const recentTrips = [
    {
      destination: "Tokyo, Japan",
      dates: "Mar 15-22, 2024",
      image: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=300",
      status: "Completed"
    },
    {
      destination: "Paris, France",
      dates: "Jun 10-17, 2024",
      image: "https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=300",
      status: "Planned"
    }
  ];

  const handleSave = () => {
    setIsEditing(false);
    // API call would go here
  };

  return (
    <div className="min-h-screen text-white px-6 py-8">
      <div className="max-w-6xl mx-auto">
        {/* Profile Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              My Profile
            </h1>
            <Button
              onClick={() => isEditing ? handleSave() : setIsEditing(true)}
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
            >
              {isEditing ? (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  Save Changes
                </>
              ) : (
                <>
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Profile
                </>
              )}
            </Button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Profile Information */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-white/5 border-white/10">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5 text-blue-400" />
                  Personal Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center gap-6">
                  <div className="w-20 h-20 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center">
                    <User className="w-10 h-10 text-white" />
                  </div>
                  <div className="flex-1">
                    {isEditing ? (
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="name">Full Name</Label>
                          <Input
                            id="name"
                            value={profileData.name}
                            onChange={(e) => setProfileData(prev => ({ ...prev, name: e.target.value }))}
                            className="bg-white/5 border-white/20 text-white"
                          />
                        </div>
                        <div>
                          <Label htmlFor="email">Email</Label>
                          <Input
                            id="email"
                            type="email"
                            value={profileData.email}
                            onChange={(e) => setProfileData(prev => ({ ...prev, email: e.target.value }))}
                            className="bg-white/5 border-white/20 text-white"
                          />
                        </div>
                      </div>
                    ) : (
                      <div>
                        <h2 className="text-2xl font-bold mb-2">{profileData.name}</h2>
                        <p className="text-gray-400">{profileData.email}</p>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/5 border-white/10">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="w-5 h-5 text-purple-400" />
                  Preferences
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="currency">Preferred Currency</Label>
                    {isEditing ? (
                      <Select value={profileData.currency} onValueChange={(value) => setProfileData(prev => ({ ...prev, currency: value }))}>
                        <SelectTrigger className="bg-white/5 border-white/20 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="USD">USD ($)</SelectItem>
                          <SelectItem value="EUR">EUR (€)</SelectItem>
                          <SelectItem value="GBP">GBP (£)</SelectItem>
                          <SelectItem value="JPY">JPY (¥)</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <p className="text-gray-300 mt-2">{profileData.currency}</p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="language">Language</Label>
                    {isEditing ? (
                      <Select value={profileData.language} onValueChange={(value) => setProfileData(prev => ({ ...prev, language: value }))}>
                        <SelectTrigger className="bg-white/5 border-white/20 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="English">English</SelectItem>
                          <SelectItem value="Spanish">Spanish</SelectItem>
                          <SelectItem value="French">French</SelectItem>
                          <SelectItem value="German">German</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <p className="text-gray-300 mt-2">{profileData.language}</p>
                    )}
                  </div>
                </div>

                <div>
                  <Label>Travel Interests</Label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {profileData.interests.map((interest, index) => (
                      <span key={index} className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-sm">
                        {interest}
                      </span>
                    ))}
                    {isEditing && (
                      <Button variant="outline" size="sm" className="border-dashed border-white/30 text-gray-400">
                        Add Interest
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recent Trips */}
            <Card className="bg-white/5 border-white/10">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-emerald-400" />
                  Recent Trips
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {recentTrips.map((trip, index) => (
                    <div key={index} className="flex gap-4 p-4 rounded-lg bg-white/5 hover:bg-white/10 transition-all duration-300">
                      <img 
                        src={trip.image} 
                        alt={trip.destination}
                        className="w-16 h-16 rounded-lg object-cover"
                      />
                      <div className="flex-1">
                        <h3 className="font-semibold">{trip.destination}</h3>
                        <p className="text-gray-400 text-sm">{trip.dates}</p>
                        <span className={`inline-block px-2 py-1 text-xs rounded-full mt-1 ${
                          trip.status === 'Completed' 
                            ? 'bg-emerald-500/20 text-emerald-400' 
                            : 'bg-blue-500/20 text-blue-400'
                        }`}>
                          {trip.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Travel Statistics */}
          <div className="space-y-6">
            <Card className="bg-white/5 border-white/10">
              <CardHeader>
                <CardTitle>Travel Statistics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {travelStats.map((stat, index) => {
                    const IconComponent = stat.icon;
                    return (
                      <div key={index} className="flex items-center gap-3">
                        <div className="bg-blue-500/20 p-2 rounded-lg">
                          <IconComponent className="w-5 h-5 text-blue-400" />
                        </div>
                        <div>
                          <p className="font-semibold text-lg">{stat.value}</p>
                          <p className="text-gray-400 text-sm">{stat.label}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Booking Partners */}
            <Card className="bg-white/5 border-white/10">
              <CardHeader>
                <CardTitle>Plan Your Next Adventure</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <a 
                  href="https://www.skyscanner.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="block w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 px-4 py-3 rounded-lg font-semibold text-center transition-all duration-300 hover:shadow-lg"
                >
                  Search Skyscanner
                </a>
                <a 
                  href="https://www.kiwi.com" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="block w-full bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 px-4 py-3 rounded-lg font-semibold text-center transition-all duration-300 hover:shadow-lg"
                >
                  Search Kiwi.com
                </a>
                <p className="text-xs text-gray-400 text-center">
                  Affiliate partnerships support Purvice development
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}