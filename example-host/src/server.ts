import express from "express";
import { ObservabilitySDK } from "../../sdk/dist";
import { MongoAdapter } from "../../sdk/dist/adapters/mongo.adapter";
import { SequelizeAdapter } from "../../sdk/dist/adapters/sequelize.adapter";
import { TypeORMAdapter } from "../../sdk/dist/adapters/typeorm.adapter";
import { PrismaAdapter } from "../../sdk/dist/adapters/prisma.adapter";
import { RestAdapter } from "../../sdk/dist/adapters/rest.adapter";
import { MemoryAdapter } from "../../sdk/dist/adapters/memory.adapter";
import {
  mountObservabilityDashboard,
  createDashboardLogin,
  readDashboardCredential,
} from "../../sdk/dist/dashboard";

/* DB imports - host app owns connections & models */
import { connectMongoose } from "./db/mongoose";
import { Log as MongooseLog } from "./model/mongoose.Log";
import { createSequelize } from "./db/sequelize";
import { defineLogModel } from "./model/sequelize.Log";
import { createTypeORMDataSource } from "./db/typeorm";
import { LogEntity } from "./model/typeorm.Log";
import { PrismaClient } from "@prisma/client";
import "dotenv/config";

const PORT = process.env.PORT || 5501;
const ADAPTER = process.env.OBS_ADAPTER || "memory"; // "memory" | "mongo" | "sequelize" | "typeorm" | "prisma" | "rest"

async function main() {
  const app = express();
  app.use(express.json());

  let adapter: any;

  if (ADAPTER === "memory") {
    adapter = new MemoryAdapter();
  } else if (ADAPTER === "mongo") {
    await connectMongoose(
      process.env.MONGO_URL || "mongodb://root:rootpassword@localhost:27019/admin",
    );
    adapter = new MongoAdapter(MongooseLog);
  } else if (ADAPTER === "sequelize") {
    const sequelize = createSequelize(
      process.env.MYSQL_URL || "mysql://app_user:app_password@localhost:3305/app_db",
    );
    const LogModel = defineLogModel(sequelize);
    // await sequelize.sync();
    adapter = new SequelizeAdapter(LogModel);
  } else if (ADAPTER === "typeorm") {
    const ds = await createTypeORMDataSource();
    adapter = new TypeORMAdapter(ds.getRepository(LogEntity));
  } else if (ADAPTER === "prisma") {
    const prisma = new PrismaClient();
    await prisma.$connect();
    adapter = new PrismaAdapter(prisma);
  } else if (ADAPTER === "rest") {
    // collector mode: ship events to a central service that runs the dashboard
    const endpoint = process.env.REST_ENDPOINT || "http://localhost:6000/observability";
    adapter = new RestAdapter(endpoint, { apiKey: process.env.REST_API_KEY });
    console.log("Using REST adapter ->", endpoint);
  } else {
    throw new Error("Unknown adapter: " + ADAPTER);
  }

  const sdk = new ObservabilitySDK({
    appName: process.env.APP_NAME || "example-host",
    adapter,
    ignoreRoutes: ["/health"],
    redactBodyFields: ["password", "token"],
    retentionDays: 14,
    onError: (err) => console.error("[observe]", err),
  });

  app.use(sdk.middleware());

  // Demonstrates the "bring your own login" path: your own route validates
  // credentials however you want, then hands off to createDashboardLogin to
  // carry a cookie to later requests (and redirect straight to the dashboard).
  // No signing/verification happens in the SDK — that's entirely on you.
  // This demo stores "role:username" directly in the cookie for illustration;
  // a real app should sign it (JWT, etc.) so it can't be forged by editing
  // the cookie by hand.
  const issueDashboardSession = createDashboardLogin({ redirectTo: "/observability" });

  app.post("/dashboard-login", express.json(), (req, res) => {
    const { username, password } = req.body ?? {};
    const isAdmin =
      username === (process.env.DASHBOARD_USER || "admin") &&
      password === (process.env.DASHBOARD_PASS || "change-me");
    if (!isAdmin) return res.status(401).json({ error: "invalid credentials" });
    issueDashboardSession(req, res, `admin:${username}`);
  });

  mountObservabilityDashboard(app, adapter, {
    users: [
      {
        username: process.env.DASHBOARD_USER || "admin",
        password: process.env.DASHBOARD_PASS || "change-me",
        role: "admin",
      },
      {
        username: process.env.OBSERVE_USER || "observer",
        password: process.env.OBSERVE_PASS || "observe-me",
        role: "viewer", // sees traffic & errors, never request/response payloads
      },
    ],
    // a shared secret alternative to users — Authorization: Basic <base64(:key)>:
    // adminKey: process.env.DASHBOARD_ADMIN_KEY,

    // reads the cookie POST /dashboard-login set above — no signing/verification
    // done here, this demo just trusts the cookie's contents as-is (again: a real
    // app should verify a signature here, not just read the raw value):
    auth: (req) => {
      const credential = readDashboardCredential(req);
      if (!credential) return false;
      const [role, username] = credential.split(":");
      return role === "admin" ? "admin" : false;
    },
    // runs only after an identity is resolved — a place for logging/further
    // restrictions based on who was actually let in:
    postAuthGuard: (req, res, next) => {
      console.log(`[dashboard] ${req.method} ${req.path} accessed by`, res.locals.observeUser);
      next();
    },
    ingestKey: process.env.REST_API_KEY,
  });

  app.get("/health", (_req, res) => res.json({ ok: true }));

  // sample app endpoints
  app.get("/", (req, res) => res.send("Hello from example host"));
  app.post("/login", (req, res) => res.json({ ok: true })); // body is captured with password redacted
  app.get("/error", () => {
    throw new Error("example error");
  });
  app.get("/slow", async (_req, res) => {
    await new Promise((r) => setTimeout(r, 300));
    res.json({ slow: true });
  });

  // a route that runs a tracked background job inside the request's trace
  app.get("/report", async (_req, res) => {
    const rows = await sdk.trackJob("build-report", async () => {
      await new Promise((r) => setTimeout(r, 120));
      return [1, 2, 3];
    });
    res.json({ rows });
  });

  // scheduled task: every run is recorded as a "schedule" event
  const cleanup = sdk.trackCron("*/1 * * * *", "demo-cleanup", async () => {
    await new Promise((r) => setTimeout(r, 50));
  });
  setInterval(() => void cleanup().catch(() => {}), 60_000).unref();

  app.use((req, res) =>
    res.status(404).json({ message: "Could not find route" }),
  );

  app.use(sdk.errorHandler());
  app.use((err: any, _req: any, res: any, _next: any) =>
    res.status(500).json({ message: err?.message ?? "Internal error" }),
  );

  const server = app.listen(PORT, () => {
    console.log(
      `Example host listening on http://localhost:${PORT} (adapter=${ADAPTER})`,
    );
    console.log(`Dashboard: http://localhost:${PORT}/observability`);
  });

  // flush buffered telemetry on shutdown
  process.on("SIGINT", async () => {
    await sdk.shutdown();
    server.close(() => process.exit(0));
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
