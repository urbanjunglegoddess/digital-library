const intakeFiles = [
  "./starters/intake/app/**/*",
  "./starters/intake/tests/*.mjs",
  "./starters/intake/*.json",
  "./starters/intake/README.md",
  "./starters/intake/setup.sh",
  "./starters/intake/.env.example",
  "./starters/intake/.gitignore",
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingIncludes: {
    "/api/projects/export": intakeFiles,
    "/api/projects/demo": [
      ...intakeFiles,
      "./demos/northstar/*.md",
      "./demos/northstar/*.png",
    ],
    "/api/templates/export": [
      "./styles/tokens.css",
      "./components/button/button.css",
    ],
  },
  reactStrictMode: true,
  // The design-token layer and Button component live in this repo's
  // component-library package and are consumed directly by the app.
  // Keep the transpile allowance so their .tsx/.css resolve cleanly.
  transpilePackages: [],
};

export default nextConfig;
