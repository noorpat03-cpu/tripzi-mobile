import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Mail, Eye, EyeOff, LogIn, UserPlus } from "lucide-react";
import PurviceLogo from "@/components/purvice-logo";
import { DomainHelper } from "@/components/DomainHelper";
import { 
  signInWithGoogle, 
  signInWithApple, 
  handleRedirectResult,
  signInWithEmail,
  createAccountWithEmail,
  resetPassword
} from "@/lib/firebase";

export default function AuthPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const { toast } = useToast();

  // Handle redirect result when user returns from Google/Apple sign-in
  useEffect(() => {
    handleRedirectResult();
  }, []);

  const handleGoogleSignIn = async () => {
    console.log('Google sign-in button clicked');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (error: any) {
      console.error('Google sign-in error:', error);
      toast({
        title: "Google Sign-In Unavailable",
        description: error.message || "Please use email authentication instead.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAppleSignIn = () => {
    console.log('Apple sign-in button clicked');
    setLoading(true);
    try {
      signInWithApple();
    } catch (error) {
      console.error('Error calling signInWithApple:', error);
      setLoading(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('=== EMAIL SIGN IN ATTEMPT ===');
    console.log('Email:', email);
    console.log('Password length:', password.length);
    
    if (!email || !password) {
      toast({
        title: "Missing credentials",
        description: "Please enter both email and password.",
        variant: "destructive",
      });
      return;
    }
    
    setLoading(true);
    try {
      console.log('Calling signInWithEmail...');
      const result = await signInWithEmail(email, password);
      console.log('Sign-in successful:', result.user.email);
      
      toast({
        title: "Success!",
        description: "Successfully signed in.",
      });
      
      // Don't force redirect, let auth state change handle it
      console.log('Auth state should change automatically');
    } catch (error: any) {
      console.error('Email sign-in error:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      
      let errorMessage = error.message;
      if (error.code === 'auth/user-not-found') {
        errorMessage = "No account found with this email address.";
      } else if (error.code === 'auth/wrong-password') {
        errorMessage = "Incorrect password.";
      } else if (error.code === 'auth/invalid-credential') {
        errorMessage = "Invalid email or password. Please check your credentials.";
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = "Invalid email address.";
      } else if (error.code === 'auth/too-many-requests') {
        errorMessage = "Too many failed attempts. Please try again later.";
      }
      
      toast({
        title: "Sign-in failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast({
        title: "Email required",
        description: "Please enter your email address.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      await resetPassword(email);
      toast({
        title: "Password reset sent",
        description: "Check your email for password reset instructions.",
      });
      setShowForgotPassword(false);
    } catch (error: any) {
      console.error('Password reset error:', error);
      let errorMessage = error.message;
      if (error.code === 'auth/user-not-found') {
        errorMessage = "No account found with this email address.";
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = "Invalid email address.";
      }
      
      toast({
        title: "Password reset failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!resetEmail) {
      toast({
        title: "Email required",
        description: "Please enter your email address.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      await resetPassword(resetEmail);
      toast({
        title: "Password reset sent",
        description: "Check your email for password reset instructions.",
      });
      setResetEmail("");
    } catch (error: any) {
      console.error('Password reset error:', error);
      let errorMessage = error.message;
      if (error.code === 'auth/user-not-found') {
        errorMessage = "No account found with this email address.";
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = "Invalid email address.";
      }
      
      toast({
        title: "Password reset failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('=== CREATE ACCOUNT ATTEMPT ===');
    console.log('Email:', email);
    console.log('Password length:', password.length);
    console.log('Confirm password length:', confirmPassword.length);
    
    if (password !== confirmPassword) {
      toast({
        title: "Passwords don't match",
        description: "Please make sure your passwords match.",
        variant: "destructive",
      });
      return;
    }
    
    if (password.length < 6) {
      toast({
        title: "Password too short",
        description: "Password must be at least 6 characters long.",
        variant: "destructive",
      });
      return;
    }
    
    setLoading(true);
    try {
      console.log('Calling createAccountWithEmail...');
      const result = await createAccountWithEmail(email, password);
      console.log('Account creation successful:', result.user.email);
      
      toast({
        title: "Success!",
        description: "Account created successfully.",
      });
      
      // Don't force redirect, let auth state change handle it
      console.log('Auth state should change automatically');
    } catch (error: any) {
      console.error('Account creation error:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      
      let errorMessage = error.message;
      if (error.code === 'auth/email-already-in-use') {
        errorMessage = "An account with this email already exists.";
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = "Invalid email address.";
      } else if (error.code === 'auth/weak-password') {
        errorMessage = "Password is too weak. Use at least 6 characters.";
      }
      
      toast({
        title: "Account creation failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-netflix-black via-gray-900 to-netflix-gray flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Domain Helper */}
        <DomainHelper />
        
        {/* Logo and Title */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center space-x-3 mb-4">
            <PurviceLogo variant={5} size="md" />
            <h1 className="text-3xl font-bold text-red-600">Purvice</h1>
          </div>
          <p className="text-slate-300 text-lg">Your Premium Travel Companion</p>
        </div>

        <Card className="bg-slate-900/80 border-slate-700 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-center text-white">Welcome to Purvice</CardTitle>
            <p className="text-center text-slate-300">
              Sign in to access your personalized travel experience
            </p>
          </CardHeader>
          <CardContent>
            {/* Quick Test Account */}
            <div className="p-4 bg-red-900/30 border border-red-500/30 rounded-lg mb-6">
              <h3 className="text-sm font-medium text-red-300 mb-2">Firebase Domain Authorization Required</h3>
              <p className="text-xs text-red-200 mb-3">
                Current domain needs authorization for password reset and Google OAuth:
              </p>
              <div className="bg-red-800/30 p-2 rounded text-xs text-red-200 mb-3">
                <strong>Domain to add:</strong> {window.location.hostname}
              </div>
              <div className="space-y-2 text-xs text-red-200">
                <p>1. Go to Firebase console → Authentication → Settings</p>
                <p>2. Scroll to "Authorized domains"</p>
                <p>3. Click "Add domain" and paste the domain above</p>
                <p>4. Save changes and try password reset again</p>
              </div>
              <div className="flex gap-2 mt-3">
                <Button
                  onClick={() => navigator.clipboard.writeText(window.location.hostname)}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-xs"
                >
                  Copy Domain
                </Button>
                <Button
                  onClick={() => window.open('https://console.firebase.google.com/project/purvice-travel/authentication/settings', '_blank')}
                  className="flex-1 bg-red-700 hover:bg-red-800 text-xs"
                >
                  Open Firebase
                </Button>
              </div>
            </div>

            <div className="p-4 bg-green-900/30 border border-green-500/30 rounded-lg mb-6">
              <h3 className="text-sm font-medium text-green-300 mb-2">Password Reset (After Domain Authorization)</h3>
              <p className="text-xs text-green-200 mb-3">
                Reset password for your original account:
              </p>
              <div className="flex gap-2">
                <Input
                  type="email"
                  placeholder="Enter your email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="flex-1"
                />
                <Button
                  onClick={handlePasswordReset}
                  disabled={loading || !resetEmail}
                  className="bg-green-600 hover:bg-green-700"
                >
                  Reset
                </Button>
              </div>
            </div>
            
            <div className="p-4 bg-purple-900/30 border border-purple-500/30 rounded-lg mb-6">
              <h3 className="text-sm font-medium text-purple-300 mb-2">Create New Personal Account</h3>
              <p className="text-xs text-purple-200 mb-3">
                Alternative: Create a fresh account with a known password
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  onClick={async () => {
                    setLoading(true);
                    try {
                      const newEmail = 'noor.personal@purvice.travel';
                      await createAccountWithEmail(newEmail, 'NewPassword2025!');
                      setEmail(newEmail);
                      setPassword('NewPassword2025!');
                      toast({
                        title: "Personal account created",
                        description: "Account ready to use with known credentials",
                      });
                    } catch (error: any) {
                      if (error.code === 'auth/email-already-in-use') {
                        setEmail('noor.personal@purvice.travel');
                        setPassword('NewPassword2025!');
                        toast({
                          title: "Account exists",
                          description: "Use existing credentials to sign in",
                        });
                      } else {
                        toast({
                          title: "Error",
                          description: error.message,
                          variant: "destructive",
                        });
                      }
                    } finally {
                      setLoading(false);
                    }
                  }}
                  className="bg-purple-600 hover:bg-purple-700 text-xs"
                  disabled={loading}
                >
                  Create Personal Account
                </Button>
                <Button
                  onClick={() => {
                    setEmail('noor.personal@purvice.travel');
                    setPassword('NewPassword2025!');
                  }}
                  variant="outline"
                  className="text-xs"
                >
                  Fill Form
                </Button>
              </div>
            </div>

            <div className="p-4 bg-blue-900/30 border border-blue-500/30 rounded-lg mb-6">
              <h3 className="text-sm font-medium text-blue-300 mb-2">Demo Access</h3>
              <p className="text-xs text-blue-200 mb-3">
                Use demo credentials for testing:
              </p>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-blue-300">Email:</span>
                  <code className="text-blue-100 bg-blue-900/50 px-2 py-1 rounded">demo@purvice.travel</code>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-blue-300">Password:</span>
                  <code className="text-blue-100 bg-blue-900/50 px-2 py-1 rounded">demo123456</code>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="border-blue-500 text-blue-300 hover:bg-blue-900/50"
                  onClick={() => {
                    setEmail('demo@purvice.travel');
                    setPassword('demo123456');
                  }}
                >
                  Fill Demo
                </Button>
                <Button
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                  onClick={async () => {
                    console.log('Creating demo account...');
                    setLoading(true);
                    try {
                      await createAccountWithEmail('demo@purvice.travel', 'demo123456');
                      toast({
                        title: "Demo account created!",
                        description: "You can now sign in with the demo credentials.",
                      });
                    } catch (error: any) {
                      if (error.code === 'auth/email-already-in-use') {
                        toast({
                          title: "Demo account ready!",
                          description: "Demo account already exists. Use 'Fill Demo' and sign in.",
                        });
                      } else {
                        console.error('Demo account creation error:', error);
                      }
                    } finally {
                      setLoading(false);
                    }
                  }}
                  disabled={loading}
                >
                  Create Demo
                </Button>
              </div>
            </div>
            <Tabs defaultValue="signin" className="space-y-4">
              <TabsList className="grid w-full grid-cols-2 bg-slate-800">
                <TabsTrigger value="signin" className="text-slate-300 data-[state=active]:text-white">Sign In</TabsTrigger>
                <TabsTrigger value="signup" className="text-slate-300 data-[state=active]:text-white">Create Account</TabsTrigger>
              </TabsList>

              {/* OAuth Unavailable Notice */}
              <div className="bg-amber-900/30 border border-amber-500/30 rounded-lg p-4 mb-4">
                <div className="flex items-start space-x-3">
                  <svg className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.882 16.5c-.77.833.192 2.5 1.732 2.5z"></path>
                  </svg>
                  <div>
                    <p className="text-amber-300 text-sm font-medium">OAuth Temporarily Unavailable</p>
                    <p className="text-amber-200 text-sm mt-1">Google and Apple sign-in are disabled due to dynamic domain changes. Use email authentication below.</p>
                  </div>
                </div>
              </div>

              {/* Disabled Social Buttons */}
              <div className="space-y-3 opacity-50">
                <Button
                  disabled={true}
                  className="w-full bg-gray-600 text-gray-400 cursor-not-allowed"
                >
                  <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24">
                    <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  Google Sign-In (Unavailable)
                </Button>

                <Button
                  disabled={true}
                  className="w-full bg-gray-600 text-gray-400 cursor-not-allowed"
                >
                  <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
                  </svg>
                  Apple Sign-In (Unavailable)
                </Button>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-slate-600" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-slate-900 px-2 text-slate-400">Or</span>
                </div>
              </div>

              {/* Email Sign In */}
              <TabsContent value="signin" className="space-y-4">
                <form onSubmit={handleEmailSignIn} className="space-y-4">
                  <div>
                    <Label htmlFor="email" className="text-slate-300">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email"
                      className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-400"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="password" className="text-slate-300">Password</Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-400 pr-10"
                        required
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent text-slate-400"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full bg-red-600 hover:bg-red-700" disabled={loading}>
                    <LogIn className="h-4 w-4 mr-2" />
                    Sign In
                  </Button>
                  
                  {/* Forgot Password Link */}
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => setShowForgotPassword(!showForgotPassword)}
                      className="text-sm text-slate-400 hover:text-slate-300 underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  
                  {/* Password Reset Form */}
                  {showForgotPassword && (
                    <div className="bg-slate-800 border border-slate-600 rounded-lg p-4">
                      <form onSubmit={handleForgotPassword} className="space-y-3">
                        <div>
                          <Label className="text-slate-300 text-sm">Reset Password</Label>
                          <p className="text-xs text-slate-400 mb-2">Enter your email to receive reset instructions</p>
                          <Input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Your email address"
                            className="bg-slate-700 border-slate-500 text-white placeholder:text-slate-400"
                            required
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button
                            type="submit"
                            size="sm"
                            className="bg-blue-600 hover:bg-blue-700"
                            disabled={loading}
                          >
                            Send Reset Email
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="border-slate-500 text-slate-300"
                            onClick={() => setShowForgotPassword(false)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    </div>
                  )}
                </form>
              </TabsContent>

              {/* Email Sign Up */}
              <TabsContent value="signup" className="space-y-4">
                <form onSubmit={handleCreateAccount} className="space-y-4">
                  <div>
                    <Label htmlFor="signup-email" className="text-slate-300">Email</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email"
                      className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-400"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="signup-password" className="text-slate-300">Password</Label>
                    <div className="relative">
                      <Input
                        id="signup-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create a password"
                        className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-400 pr-10"
                        required
                        minLength={6}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent text-slate-400"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="confirm-password" className="text-slate-300">Confirm Password</Label>
                    <Input
                      id="confirm-password"
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm your password"
                      className="bg-slate-800 border-slate-600 text-white placeholder:text-slate-400"
                      required
                      minLength={6}
                    />
                  </div>
                  <Button type="submit" className="w-full bg-red-600 hover:bg-red-700" disabled={loading}>
                    <UserPlus className="h-4 w-4 mr-2" />
                    Create Account
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            {/* Info Panel */}
            <div className="mt-6 p-4 bg-green-900/20 rounded-lg border border-green-800/30">
              <h3 className="text-sm font-medium text-green-400 mb-2">Ready to Sign In</h3>
              <p className="text-xs text-slate-400">
                Choose your preferred sign-in method above. Google sign-in includes Drive and Photos access for enhanced travel planning.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Features Preview */}
        <div className="mt-8 text-center">
          <p className="text-slate-400 text-sm mb-4">What you'll get with Purvice:</p>
          <div className="grid grid-cols-2 gap-4 text-xs text-slate-300">
            <div>✓ AI Travel Planning</div>
            <div>✓ Real-time Recommendations</div>
            <div>✓ Trip Management</div>
            <div>✓ Google Drive Integration</div>
          </div>
        </div>
      </div>
    </div>
  );
}