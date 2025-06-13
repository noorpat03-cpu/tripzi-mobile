import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Error handling for debugging deployment issues
window.addEventListener('error', (event) => {
  console.error('Global error:', event.error);
  console.error('Error details:', {
    message: event.message,
    filename: event.filename,
    lineno: event.lineno,
    colno: event.colno
  });
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('Unhandled promise rejection:', event.reason);
});

console.log('Main.tsx loaded, attempting to render...');

const root = document.getElementById("root");
if (root) {
  console.log('Root element found, creating React root...');
  try {
    createRoot(root).render(<App />);
    console.log('React app rendered successfully');
  } catch (error) {
    console.error('Error rendering React app:', error);
    // Fallback rendering
    root.innerHTML = `
      <div style="padding: 20px; font-family: Arial, sans-serif;">
        <h1>Purvice - AI Travel Companion</h1>
        <p>Loading issue detected. Please:</p>
        <ul>
          <li>Clear browser cache (Ctrl+F5)</li>
          <li>Try incognito mode</li>
          <li>Check browser console for errors</li>
        </ul>
        <p>Error: ${error instanceof Error ? error.message : String(error)}</p>
      </div>
    `;
  }
} else {
  console.error('Root element not found');
  document.body.innerHTML = `
    <div style="padding: 20px; font-family: Arial, sans-serif;">
      <h1>Purvice - AI Travel Companion</h1>
      <p>Critical loading error: Root element not found</p>
      <p>Please contact support or try refreshing the page.</p>
    </div>
  `;
}