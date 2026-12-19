# Deploy independently with Vercel CLI

Web and API are independent projects. When a project's Root Directory in Vercel is a repository subfolder, deploy from the repository root and specify the project name. You can still manage environment variables from a linked subfolder. Use the current project name if you rename one.

The API is linked to GitHub with Root Directory **server**. From the NeoMemory repository root, deploy only that project with the following command.

```powershell
vercel deploy --prod --project neomemory-api
```

If you connect a website project to the repository with Root Directory **web**, use the same command with that project's name instead. The folder-level deploy commands below apply only to standalone projects with no Root Directory override. For Git deployments, commit all required source files and migrations before pushing.

## Website

```powershell
Set-Location C:\Users\vkirt\Desktop\NeoMemory\web
vercel link
vercel --prod
```

The landing page can deploy before the API is available. Sign-in and sync require the API rewrite. When the backend has its stable production URL, run the following from `web`. You can also do this after linking and before the first deployment.

```powershell
vercel env add API_ORIGIN --environment production
vercel --prod
```

At the prompt, enter the backend HTTPS origin without a path or trailing slash. Use the production domain listed in the API project's **Settings → Domains**. Browser requests use `/api` on the website so the session cookie stays first-party. No database or storage credentials belong in this project.

## API settings

```powershell
Set-Location C:\Users\vkirt\Desktop\NeoMemory\server
vercel link
vercel project inspect
```

Check that this is the intended backend project before setting secrets. To use the current Neon database and private bucket, run this PowerShell command in `server`. It sends only the database and storage settings from the local `.env` to the linked backend project. For a separate production database, enter its credentials individually using `vercel env add` instead.

```powershell
Get-Content -LiteralPath .env | Where-Object { $_ -match '^(DATABASE_URL|AWS_ENDPOINT_URL_S3|AWS_REGION|AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|NEON_STORAGE_BUCKET)=' } | vercel env set --file - --environment production --type secret
```

Enter the final website HTTPS origin at the next prompt. Use the stable domain with no path or trailing slash. The API uses it for browser requests and Care Circle invitations. If deploying the API first, you can set WEB_ORIGIN later and redeploy before testing web sign-in or issuing invitations.

```powershell
vercel env add WEB_ORIGIN --environment production
```

The existing Neon database already has the migrations. For a fresh database, apply them separately with `npm run db:migrate` using the intended DATABASE_URL.

Deploy from the repository root as described above.

## After a rename

If the production domains stay the same, no configuration changes are needed. If a domain changes, update its value on the opposite project and redeploy that project.

- API address changed → from `web`, run `vercel env update API_ORIGIN --environment production` then redeploy from the appropriate directory. Also update Expo's EXPO_PUBLIC_API_URL and the Neo companion's NEOMEMORY_API_URL.
- Website address changed → from `server`, run `vercel env update WEB_ORIGIN --environment production` then redeploy from the appropriate directory. Share fresh invitation links.

Verify `/api/health` on both domains and refresh `/auth` and `/dashboard` on the website. Production variables apply only to production deployments. Configure separate test origins and credentials if using previews.

The default function request limit is 4.5 MB. The web app resizes large onboarding photos. Keep mobile photo uploads under 4 MB. For production scaling, use a shared rate limit across API instances.
