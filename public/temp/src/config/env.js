import dotenv from "dotenv";
import { resolve } from "node:path";

// Load the backend environment file before application modules read process.env.
dotenv.config({ path: resolve(process.cwd(), "public/temp/.env") });
