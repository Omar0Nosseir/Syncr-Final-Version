# Syncr — interactive front-end

Open `index.html` in a modern browser.

## Included
- TikTok-style full-screen vertical FYP with snap scrolling/swiping
- Functional opportunity search across the opportunity library + filters
- Opportunity images, details, saving and real application form
- Application tracking with submitted status and timeline
- Editable talent profile saved in localStorage
- AI opportunity assistant with typed chat
- Browser voice chat using Web Speech API when supported
- Light theme by default + purple dark theme toggle
- Responsive desktop/tablet/mobile layout
- Data persistence with localStorage

## Important
This is a browser-only prototype. The application workflow, AI answers and opportunity library are simulated locally. To make it production-real, connect the same UI to your .NET API/SQL database and a real AI/voice provider. Browser voice input depends on the user's browser permissions/support.

Opportunity artwork uses remote Unsplash image URLs, so an internet connection is needed for those images to load.


## Login and one-time codes
- Test account: `demo` or `demo@syncr.com`, password `Demo@1234` (not created when `NODE_ENV=production`).
- Opening `index.html` alone runs a demo: accounts stay in that browser and the code is shown on screen, not emailed.
- For real emails (Node 18+): `npm install`, then `SMTP_USER=you@gmail.com SMTP_PASS=your-app-password npm start` and open http://localhost:3000. On Windows PowerShell set `$env:SMTP_USER` and `$env:SMTP_PASS` first.
- Without SMTP settings the server prints the code in the terminal.
- Before going live: use HTTPS, set `NODE_ENV=production`, and move from `users.json` to a real database.


## Profile and community features (added)
- The profile starts with the supplied profile photo and a customizable cover banner.
- Use **Change profile photo** and **Change banner** on the profile page to upload replacements.
- **Create post** publishes a text/photo post into the Discover feed and FYP.
- Your own posts and reposts can be edited or removed from the profile.
- Repost any feed item to your profile/FYP, and add comments from feed or FYP cards.
- These new profile images, posts, reposts and comments are stored in this browser's local storage for this prototype. They are not yet synced between different users/devices; shared comments and a global public feed require server-side post/comment storage and account ownership.
