#!/usr/bin/env node

const { Command } = require("commander");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const program = new Command();

program
  .name("devstarter")
  .description("One command full-stack project setup tool")
  .version("1.0.0");

program
  .command("create <project-name>")
  .description("Create a new full-stack project")
  .action((projectName) => {
    const projectPath = path.resolve(projectName);

    if (fs.existsSync(projectPath)) {
      console.log("Project folder already exists!");
      return;
    }

    try {
      // Create main project folder
      fs.mkdirSync(projectPath, { recursive: true });

      const backendPath = path.join(projectPath, "backend");

      fs.mkdirSync(backendPath);

      // Setup frontend
      console.log("\nSetting up Next.js frontend...");

      execSync(
        'npx create-next-app@latest frontend --yes --typescript --tailwind --eslint --app --src-dir --use-npm --import-alias "@/*"',
        {
          cwd: projectPath,
          stdio: "inherit",
        },
      );

      // Setup backend
      console.log("\nSetting up Express backend...");

      execSync("npm init -y", {
        cwd: backendPath,
        stdio: "inherit",
      });

      // Install backend packages
      execSync(
        "npm install express cors dotenv bcrypt jsonwebtoken @prisma/client@6 zod helmet",
        {
          cwd: backendPath,
          stdio: "inherit",
        },
      );

      execSync("npm install -D prisma@6 nodemon", {
        cwd: backendPath,
        stdio: "inherit",
      });

      // Initialize Prisma
      execSync("npx prisma init --datasource-provider postgresql", {
        cwd: backendPath,
        stdio: "inherit",
      });

      // Create backend folders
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

      console.log("Backend folder structure created!");

      // Create Express server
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
    message: "DevStarter backend is running!"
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

      // Add backend scripts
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

      // Create backend environment example
      fs.writeFileSync(
        path.join(backendPath, ".env.example"),
        `PORT=5000
CLIENT_URL=http://localhost:3000
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
JWT_SECRET=your_secret_key
`,
      );

      // Create frontend API configuration
      fs.writeFileSync(
        path.join(projectPath, "frontend", ".env.local"),
        "NEXT_PUBLIC_API_URL=http://localhost:5000/api\n",
      );

      // Create root package.json
      console.log("\nSetting up root project...");

      execSync("npm init -y", {
        cwd: projectPath,
        stdio: "inherit",
      });

      // Install concurrently
      execSync("npm install -D concurrently", {
        cwd: projectPath,
        stdio: "inherit",
      });

      // Add root scripts
      const rootPackagePath = path.join(projectPath, "package.json");

      const rootPackage = JSON.parse(fs.readFileSync(rootPackagePath, "utf8"));

      rootPackage.scripts = {
        ...rootPackage.scripts,
        dev: 'concurrently -k "npm run dev --prefix frontend" "npm run dev --prefix backend"',
      };

      fs.writeFileSync(rootPackagePath, JSON.stringify(rootPackage, null, 2));

      // Create root gitignore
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

      // Create root README
      fs.writeFileSync(
        path.join(projectPath, "README.md"),
        `# ${projectName}

Full-stack project created using DevStarter.

## Frontend
cd frontend
npm run dev

## Backend
cd backend
npm run dev

## Run both together
npm run dev

## Database
Configure your PostgreSQL DATABASE_URL in backend/.env
`,
      );

      console.log("\n================================");
      console.log("DevStarter setup completed!");
      console.log("Frontend and Backend are ready!");
      console.log("================================");

      console.log("\nNext steps:");
      console.log("1. Configure backend/.env");
      console.log("2. Run: cd " + projectName);
      console.log("3. Run: npm run dev");
    } catch (error) {
      console.error("\nSetup failed:", error.message);
      console.error("Check the error above and try again.");
      process.exitCode = 1;
    }
  });

program.parse();
