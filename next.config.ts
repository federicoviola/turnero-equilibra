import type { NextConfig } from "next";

const allowedDevOrigins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://192.168.0.20:3000"
];

const nextConfig: NextConfig = {
  allowedDevOrigins
};

export default nextConfig;
