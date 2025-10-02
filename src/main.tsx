import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import '@/lib/analytics' // Initialize PostHog

createRoot(document.getElementById("root")!).render(<App />);
