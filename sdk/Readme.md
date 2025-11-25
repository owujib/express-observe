## Express Observe

<strong>A framework-agnostic observability SDK for Node.js/Express apps that:</strong>

<ul>
  <li>Captures requests, responses, and errors automatically.</li>
  <li>Stores logs via user-provided adapters (Mongo, Prisma, Sequelize, TypeORM, or REST).</li>
  <li>Provides a server-side rendered dashboard using Express Handlebars.</li>
  <li>Completely DB-agnostic: the host app manages models and connections.</li>
</ul>

### Features

<ul>
  <li>Automatic request logging (method, URL, status, duration, request/response bodies).<li>
  <li>Automatic error logging (stack trace, message, URL).</li>
  <li>Middleware and error handler for Express apps.</li>
  <li>Storage adapters for:
    <ul>
      <li>Mongo (Mongoose)</li>
      <li>Sequelize</li>
      <li>TypeORM</li>
      <li>Prisma</li>
      <li>Remote REST endpoint</li>
    </ul>
  </li>
  <li>SSR dashboard.</li>
  <li>API endpoint to fetch logs<li>
  <li>Mask sensitive headers (Authorization, Cookie,etc.) automatically COMING SOON</li>
</ul>

```bash
# in your project
npm install @observability/sdk express express-handlebars
# plus your ORM packages
npm install mongoose sequelize typeorm @prisma/client

```

```typescript
import express from 'express';
import { ObservabilitySDK } from '@owujib/express-observe';
import { mountObservabilityDashboard } from '@owujib/express-observe/sdk/dist/dashboard';
import { PrismaAdapter } from '@owujib/sdk/dist/adapters/prisma';
import { PrismaClient } from '@prisma/client';

const app = express();
app.use(express.json());

// Create DB client (host manages connection)
const prisma = new PrismaClient();

// Create adapter
const adapter = new PrismaAdapter(prisma);

// Create SDK instance
const sdk = new ObservabilitySDK({
 appName: 'my-app',
 adapter,
 ignoreRoutes: ['/health'],
});

// Mount middleware
app.use(sdk.middleware());
app.use(sdk.errorHandler());

// Mount Handlebars dashboard
mountObservabilityDashboard(app, adapter);

// Normal app routes
app.get('/', (req, res) => res.send('Hello World'));
app.get('/error', () => {
 throw new Error('Test Error');
});

app.listen(3000, () => console.log('Server running on http://localhost:3000'));
```
