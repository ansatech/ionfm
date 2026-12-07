# IonFM Mobile App — Mandatory Web Build Sync Rule

Whenever ANY code change is made inside the IonFM mobile app (`c:\Users\saf_f\ionfm\mobileapp` or `/var/www/ionfm/mobileapp`):

1. **Sync Source to Production Server (`104.248.174.45`):**
   - Upload the updated `mobileapp/src` (and `App.tsx` / `package.json` if changed) to `/var/www/ionfm/mobileapp/`.
2. **Type-Check & Generate Fresh Mobile Web Build:**
   - Always run on `104.248.174.45` (never run local Windows `npm install`):
     ```bash
     cd /var/www/ionfm/mobileapp && npx tsc --noEmit && NODE_OPTIONS=--max-old-space-size=1024 npm run build
     ```
   - This exports a fresh Expo Web bundle and replaces `/var/www/ionfm/mobileappwebversion` cleanly.
3. **Verify Live Deployment:**
   - Confirm `https://ionfm-mobile.ansatech.uk/` returns `HTTP 200` and loads the newly generated `/_expo/static/js/web/index-*.js` bundle.
4. **Never finish a mobile app task without regenerating `/var/www/ionfm/mobileappwebversion`.**
