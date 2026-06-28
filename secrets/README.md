# secrets/ (gitignored — never commit anything here)

Drop your Firebase **service-account JSON** here and rename it exactly:

```
secrets/firebase-service-account.json
```

Both services reference it via `GOOGLE_APPLICATION_CREDENTIALS=../../secrets/firebase-service-account.json`.

This whole folder is ignored by git (see root `.gitignore`). Do not commit the JSON or any key files.
