# SPARR v2 — Setup Guide
## Jak spustit celý web za 30 minut

---

## 📁 Struktura souborů

```
sparr-v2/
├── index.html              ← hlavní landing page
├── css/
│   └── sparr.css           ← globální styly
├── js/
│   ├── firebase-config.js  ← ⚠️  SEM DÁŠ SVŮJ API KLÍČ
│   ├── sparr-utils.js      ← všechny databázové funkce
│   └── sparr-runtime.js    ← auth state, cursor, toasty
└── pages/
    ├── profiles.html        ← seznam všech fighterů
    ├── profile.html         ← veřejný profil fightera (?uid=...)
    ├── my-profile.html      ← editace vlastního profilu
    └── messages.html        ← real-time chat
```

---

## KROK 1 — Firebase (databáze, login, fotky)

### 1.1 Vytvoř projekt
1. Jdi na https://console.firebase.google.com
2. Klikni **Add project** → pojmenuj ho `sparr-app`
3. Vypni Google Analytics (není potřeba) → **Create project**

### 1.2 Přidej Web App
1. Na stránce projektu klikni na ikonu `</>` (Web)
2. App nickname: `SPARR Web`
3. Zaškrtni **Firebase Hosting** (volitelné)
4. Klikni **Register app**
5. 🔑 **Zkopíruj config objekt** — vypadá takto:
```js
const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "sparr-app-xxxxx.firebaseapp.com",
  projectId: "sparr-app-xxxxx",
  storageBucket: "sparr-app-xxxxx.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};
```

### 1.3 Vlož config do firebase-config.js
Otevři `js/firebase-config.js` a nahraď hodnoty v `FIREBASE_CONFIG`:
```js
const FIREBASE_CONFIG = {
  apiKey:            "AIzaSy...",           // ← tvůj klíč
  authDomain:        "sparr-app.firebaseapp.com",
  projectId:         "sparr-app",
  storageBucket:     "sparr-app.appspot.com",
  messagingSenderId: "123456789",
  appId:             "1:123456789:web:abcdef"
};
```

### 1.4 Zapni Authentication
1. V Firebase Console → **Build → Authentication**
2. Klikni **Get started**
3. Pod **Sign-in method** zapni **Email/Password**
4. Ulož

### 1.5 Zapni Firestore Database
1. **Build → Firestore Database**
2. **Create database** → vyber **Start in test mode** (na vývoj)
3. Vyber lokaci nejblíž tobě (např. `europe-west3`)
4. **Done**

Po spuštění nastav Security Rules (pro produkci):
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Fighterské profily - číst může kdokoli, psát jen vlastník
    match /fighters/{uid} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == uid;
    }
    // Wall posts - číst kdokoli, psát jen přihlášení
    match /wallPosts/{postId} {
      allow read: if true;
      allow create: if request.auth != null;
      allow delete: if request.auth != null && request.auth.uid == resource.data.uid;
    }
    // Sparring requests
    match /sparringRequests/{reqId} {
      allow read: if request.auth != null &&
        (request.auth.uid == resource.data.fromUid ||
         request.auth.uid == resource.data.toUid);
      allow create: if request.auth != null;
      allow update: if request.auth != null && request.auth.uid == resource.data.toUid;
    }
    // Chaty
    match /chats/{chatId} {
      allow read, write: if request.auth != null &&
        request.auth.uid in resource.data.participants;
      match /messages/{msgId} {
        allow read, write: if request.auth != null;
      }
    }
  }
}
```

### 1.6 Zapni Storage (pro profilové fotky)
1. **Build → Storage**
2. **Get started** → test mode
3. Nastav rules:
```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /avatars/{uid} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == uid
                   && request.resource.size < 5 * 1024 * 1024
                   && request.resource.contentType.matches('image/.*');
    }
  }
}
```

---

## KROK 2 — EmailJS (automatické emaily)

### 2.1 Vytvoř účet
1. Jdi na https://emailjs.com
2. Zaregistruj se zdarma (200 emailů/měsíc)

### 2.2 Propoj email service
1. **Email Services → Add New Service**
2. Vyber **Gmail** nebo **Outlook**
3. Propoj svůj email
4. 📋 Zapiš si **Service ID** (např. `service_abc123`)

### 2.3 Vytvoř email templates

**Template 1: Vítací email** (`template_welcome`)
- Subject: `Vítej na SPARR, {{to_name}}! 🥊`
- Body:
```
Ahoj {{to_name}},

vítej na SPARR — české síti bojových sportů!

Tvůj profil byl úspěšně vytvořen. Teď můžeš:
→ Najít sparring partnery na Wallu
→ Dostat se na leaderboard
→ Zkontaktovat kouče a campy

Přejít na SPARR: {{app_url}}

Bojuj dál! 🥊
Team SPARR
```

**Template 2: Sparring request** (`template_sparring`)
- Subject: `{{from_name}} tě zve na sparring — SPARR`
- Body:
```
Ahoj {{to_name}},

{{from_name}} ti poslal/a žádost o sparring na SPARR!

Zpráva: {{message}}

Přijmout / odmítnout na: {{app_url}}

Team SPARR
```

**Template 3: Nová zpráva** (`template_message`)
- Subject: `Nová zpráva od {{from_name}} — SPARR`
- Body:
```
Ahoj {{to_name}},

{{from_name}} ti poslal/a zprávu:

"{{preview}}"

Odpovědět: {{app_url}}/pages/messages.html

Team SPARR
```

**Template 4: Follow** (`template_follow`)
- Subject: `{{from_name}} tě sleduje na SPARR!`

### 2.4 Vlož klíče do firebase-config.js
```js
const EMAILJS_CONFIG = {
  publicKey:  "user_xxxxxxxxxxxxxxxx",  // Settings → API Keys
  serviceId:  "service_abc123",
  templates: {
    welcome:   "template_welcome",
    sparring:  "template_sparring",
    message:   "template_message",
    follow:    "template_follow"
  }
};
```

### 2.5 Přidej EmailJS SDK
Do každého HTML souboru před `</body>` přidej:
```html
<script src="https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js"></script>
<script>emailjs.init("tvůj_public_key");</script>
```

---

## KROK 3 — Hosting (jak web dostat online)

### Možnost A: Firebase Hosting (doporučeno, zdarma)
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
# Public directory: . (nebo složka s index.html)
firebase deploy
```

### Možnost B: Netlify (drag & drop)
1. Jdi na https://netlify.com
2. Přetáhni celou složku `sparr-v2/` na stránku
3. Za 30 sekund máš URL

### Možnost C: GitHub Pages
1. Nahraj do GitHub repo
2. Settings → Pages → Deploy from branch

---

## KROK 4 — Aktualizuj APP_URL
Po deploymentu v `firebase-config.js` změň:
```js
const APP_URL = "https://tvoje-sparr-domena.web.app";
```

---

## ✅ Checklist před spuštěním

- [ ] Firebase projekt vytvořen
- [ ] `firebase-config.js` vyplněn správnými klíči
- [ ] Authentication (Email/Password) zapnuta
- [ ] Firestore v test mode
- [ ] Storage v test mode
- [ ] EmailJS účet vytvořen a Service propojeno
- [ ] 4 email templates vytvořeny
- [ ] EmailJS klíče vloženy do config
- [ ] EmailJS SDK přidáno do HTML souborů
- [ ] Web hostován (Firebase / Netlify)
- [ ] APP_URL aktualizována

---

## 🔧 Rychlý test

1. Otevři `index.html`
2. Klikni **Join SPARR**
3. Zaregistruj se svým emailem
4. Zkontroluj email — měl/a bys dostat uvítací zprávu
5. Po registraci budeš přesměrován/a na `my-profile.html`
6. Uprav profil, nahraj fotku
7. Zkus odeslat zprávu jinému fighterovi

---

## ❓ Časté otázky

**Q: Proč nechodí emaily?**
A: Zkontroluj že EmailJS SDK je načteno a `emailjs.init()` je voláno.
Také ověř Service ID a Template IDs v configu.

**Q: Proč nefunguje upload fotky?**
A: Zkontroluj Firebase Storage rules a že je Storage zapnuta.

**Q: Firestore permission denied?**
A: V test mode by mělo vše fungovat. Pro produkci nastav rules výše.

**Q: Jak přidat nového uživatele jako admina?**
A: V Firebase Console → Authentication → Users vidíš všechny uživatele.
Pro admin roli přidej `Firestore` dokument `admins/{uid}` s `{isAdmin: true}`.
```
