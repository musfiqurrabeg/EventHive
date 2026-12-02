import dotenv from "dotenv";
dotenv.config({ quiet: true });

function requireEnv(name: string): string {
  const value = process.env[name];
  if(!value){
    throw new Error(`${name} env var is missing`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: requireEnv("DATABASE_URL"),
  jwtSecret: requireEnv("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
};