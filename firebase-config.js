// ============================================================
//  SPARR — Firebase Configuration
//  TODO: Replace with YOUR Firebase project credentials
//  1. Go to https://console.firebase.google.com
//  2. Create a new project called "sparr-app"
//  3. Add a Web App and copy the config below
//  4. Enable: Authentication (Email/Password), Firestore, Storage
// ============================================================

const firebaseConfig = {
  apiKey: "AIzaSyAhU5DPvVC88jeuQyKrA1jdyRsx3ub8wBY",
  authDomain: "sparr-ae946.firebaseapp.com",
  projectId: "sparr-ae946",
  storageBucket: "sparr-ae946.firebasestorage.app",
  messagingSenderId: "463453691804",
  appId: "1:463453691804:web:66854c39094693669f7259",
  measurementId: "G-WJNC9HH45P"
};

// ============================================================
//  EmailJS Configuration
//  1. Go to https://emailjs.com — free up to 200 emails/month
//  2. Create an account and link your Gmail/Outlook
//  3. Create these Email Templates:
//     - template_welcome  (welcomes new fighter)
//     - template_sparring (sparring request notification)
//     - template_message  (new message notification)
//  4. Copy your Public Key and Service ID below
// ============================================================

const EMAILJS_CONFIG = {
  publicKey:  "HAijP0Nkt2ktswUcA",
  serviceId:  "service_ytrykjs",
  templates: {
    welcome:   "Welcome",
    sparring:  "Auto-Reply",
    message:   "template_message",
    follow:    "template_follow"
  }
};

// ============================================================
//  App Constants
// ============================================================
const APP_NAME    = "SPARR";
const APP_URL     = "https://your-sparr-domain.com"; // update after deploy
const SPORTS      = ["Boxing", "MMA", "BJJ", "Kickbox", "Wrestling", "Muay Thai"];
const LEVELS      = ["Beginner", "Intermediate", "Advanced", "Pro", "Champion"];
