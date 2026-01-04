# StrangeDB Web Dashboard

The web frontend for StrangeDB - a distributed key-value store.

## 🚀 Vercel Deployment

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/AuraReaper/strangedb-web)

### Environment Variables

Set these in your Vercel dashboard:

| Variable | Description | Example |
|----------|-------------|---------|
| `NEXT_PUBLIC_API_URL` | Backend API URL | `https://api.strangedb.example.com` |
| `NEXT_PUBLIC_DEMO_MODE` | Show demo data when no backend | `true` |

## 🛠️ Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## 📁 Project Structure

```
src/
├── app/
│   ├── page.tsx          # Landing page
│   ├── docs/             # Documentation
│   ├── try/              # Try StrangeDB (connect to cluster)
│   └── dashboard/        # Cluster management UI
│       ├── page.tsx      # Dashboard overview
│       ├── cluster/      # Node management
│       ├── keys/         # Key CRUD
│       └── benchmark/    # Performance metrics
└── lib/
    └── api.ts           # Backend API client
```

## 🔗 Related

- [StrangeDB Backend](https://github.com/AuraReaper/strangedb) - The distributed database
