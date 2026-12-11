# Example

A plain page that starts Nabd, subscribes the browser and logs in a user.

```bash
npm run build                 # from the package folder (makes dist/)
python3 -m http.server 8080   # from the package folder
```

Open http://localhost:8080/example/, paste your App ID, press **Start**, then **Allow notifications**. Then send a push from the dashboard or with the API (see the main README). `localhost` counts as a secure page, so web push works there without HTTPS.
