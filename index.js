#!/usr/bin/env node

const { Command } = require("commander");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawnSync } = require("child_process");

const program = new Command();

// Platform-independent npm runner
const npmCache = path.join(os.tmpdir(), "devgo-npm-cache");

fs.mkdirSync(npmCache, { recursive: true });

const npmEnv = {
  ...process.env,
  npm_config_cache: npmCache,
  npm_config_update_notifier: "false",
};

function runNpm(args, cwd) {
  let result;

  if (process.env.npm_execpath) {
    result = spawnSync(process.execPath, [process.env.npm_execpath, ...args], {
      cwd,
      stdio: "inherit",
      env: npmEnv,
    });
  } else {
    const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";

    result = spawnSync(npmCommand, args, {
      cwd,
      stdio: "inherit",
      env: npmEnv,
      shell: process.platform === "win32",
    });
  }

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(`npm command failed: ${args.join(" ")}`);
  }
}

program
  .name("devgo")
  .description("One command full-stack project setup tool")
  .version("1.0.2");

program
  .command("create <project-name>")
  .description("Create a new full-stack project")
  .action((projectName) => {
    // Validate project name
    if (!/^[a-zA-Z0-9_-]+$/.test(projectName)) {
      console.error("Invalid project name!");
      console.error("Use only letters, numbers, hyphens and underscores.");
      process.exitCode = 1;
      return;
    }

    const projectPath = path.resolve(projectName);

    if (fs.existsSync(projectPath)) {
      console.error("Project folder already exists!");
      process.exitCode = 1;
      return;
    }

    try {
      console.log("\nWelcome to DevGo!");
      console.log("Creating your full-stack project...\n");

      fs.mkdirSync(projectPath, { recursive: true });

      const backendPath = path.join(projectPath, "backend");

      fs.mkdirSync(backendPath);

      // Frontend setup
      console.log("\nSetting up Next.js frontend...\n");

      runNpm(
        [
          "create",
          "next-app@latest",
          "frontend",
          "--",
          "--yes",
          "--typescript",
          "--tailwind",
          "--eslint",
          "--app",
          "--src-dir",
          "--use-npm",
          "--import-alias",
          "@/*",
        ],
        projectPath,
      );

      // Backend setup
      console.log("\nSetting up Express backend...\n");

      runNpm(["init", "-y"], backendPath);

      runNpm(
        [
          "install",
          "express",
          "cors",
          "dotenv",
          "bcrypt",
          "jsonwebtoken",
          "@prisma/client@6",
          "zod",
          "helmet",
        ],
        backendPath,
      );

      runNpm(["install", "-D", "prisma@6", "nodemon"], backendPath);

      // Initialize Prisma
      console.log("\nInitializing Prisma...\n");

      runNpm(
        ["exec", "--", "prisma", "init", "--datasource-provider", "postgresql"],
        backendPath,
      );

      // Backend folder structure
      const folders = [
        "src",
        "src/routes",
        "src/controllers",
        "src/middleware",
        "src/config",
      ];

      folders.forEach((folder) => {
        fs.mkdirSync(path.join(backendPath, folder), {
          recursive: true,
        });
      });

      // Express server
      const serverCode = `
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
require("dotenv").config();

const app = express();

app.use(helmet());

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:3000"
}));

app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "DevGo backend is running!"
  });
});

app.use((err, req, res, next) => {
  console.error(err.stack);

  res.status(500).json({
    success: false,
    message: "Internal server error"
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log("Backend running on port " + PORT);
});
`;

      fs.writeFileSync(path.join(backendPath, "server.js"), serverCode);

      // Backend package.json
      const backendPackagePath = path.join(backendPath, "package.json");

      const backendPackage = JSON.parse(
        fs.readFileSync(backendPackagePath, "utf8"),
      );

      backendPackage.scripts = {
        ...backendPackage.scripts,
        start: "node server.js",
        dev: "nodemon server.js",
      };

      fs.writeFileSync(
        backendPackagePath,
        JSON.stringify(backendPackage, null, 2),
      );

      // Environment example
      fs.writeFileSync(
        path.join(backendPath, ".env.example"),
        `PORT=5000
CLIENT_URL=http://localhost:3000
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
JWT_SECRET=your_secret_key
`,
      );

      // Frontend environment
      fs.writeFileSync(
        path.join(projectPath, "frontend", ".env.local"),
        "NEXT_PUBLIC_API_URL=http://localhost:5000/api\n",
      );

      // Root setup
      console.log("\nSetting up root project...\n");

      runNpm(["init", "-y"], projectPath);

      runNpm(["install", "-D", "concurrently"], projectPath);

      // Root package.json
      const rootPackagePath = path.join(projectPath, "package.json");

      const rootPackage = JSON.parse(fs.readFileSync(rootPackagePath, "utf8"));

      rootPackage.scripts = {
        ...rootPackage.scripts,
        dev: 'concurrently -k "npm run dev --prefix frontend" "npm run dev --prefix backend"',
      };

      fs.writeFileSync(rootPackagePath, JSON.stringify(rootPackage, null, 2));

      // Gitignore
      fs.writeFileSync(
        path.join(projectPath, ".gitignore"),
        `node_modules/
.next/
.env
.env.local
.env.*.local
dist/
build/
`,
      );

      // README
      fs.writeFileSync(
        path.join(projectPath, "README.md"),
        `# ${projectName}

Full-stack project created using DevGo.

## Frontend
cd frontend
npm run dev

## Backend
cd backend
npm run dev

## Run both together
npm run dev

## Database
Configure backend/.env using backend/.env.example.
`,
      );

      console.log("\n================================");
      console.log("DevGo setup completed!");
      console.log("Frontend and Backend are ready!");
      console.log("================================");

      console.log("\nNext steps:");
      console.log(`1. cd ${projectName}`);
      console.log("2. Configure backend/.env");
      console.log("3. Run: npm run dev");
    } catch (error) {
      console.error("\nDevGo setup failed!");
      console.error(error.message);
      console.error("\nCheck Node.js, npm and internet connection.");

      process.exitCode = 1;
    }
  });

program.parse();
