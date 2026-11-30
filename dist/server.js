
      import { createRequire } from 'module';
      const require = createRequire(import.meta.url);
    

// src/app.ts
import express from "express";
import cors from "cors";

// src/modules/auth/auth.route.ts
import { Router } from "express";

// src/config/db.ts
import { Pool } from "pg";

// src/config/evn.ts
import dotenv from "dotenv";
import path from "path";
dotenv.config({
  path: path.join(process.cwd(), ".env")
});
var config = {
  prot: process.env.PORT,
  node_env: process.env.NODE_ENV,
  connection_string: process.env.DATABASE_URL,
  jwt_secret: process.env.JWT_SECRET
};
var evn_default = config;

// src/config/db.ts
var pool = new Pool({
  connectionString: evn_default.connection_string
});

// src/utils/passwordHelper.ts
import bcrypt from "bcrypt";
var hashPasword = async (password) => {
  return await bcrypt.hash(password, 10);
};
var compareHash = async (password, hashpasword) => {
  return await bcrypt.compare(password, hashpasword);
};
var passwordHelper = {
  hashPasword,
  compareHash
};

// src/modules/auth/auth.service.ts
import jwt from "jsonwebtoken";
var signup = async (payload) => {
  const { name, email, password, role } = payload;
  const hashedPassword = await passwordHelper.hashPasword(password);
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role`,
    [name, email, hashedPassword, role || "attendee"]
  );
  return result.rows[0];
};
var login = async (email, password) => {
  const isExist = await pool.query(
    `SELECT * FROM users WHERE email = $1`,
    [email]
  );
  const user = isExist.rows[0];
  if (!user) {
    const error = new Error("User not found with this email");
    error.statusCode = 404;
    throw error;
  }
  const isPasswordMatched = await passwordHelper.compareHash(
    password,
    user.password
  );
  if (!isPasswordMatched) {
    const error = new Error("invalid email or password");
    error.statusCode = 401;
    throw error;
  }
  const jwtPayload = {
    id: user.id,
    email: user.email,
    role: user.role
  };
  const token = jwt.sign(
    jwtPayload,
    evn_default.jwt_secret,
    { expiresIn: "1d" }
  );
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  };
};
var authService = {
  signup,
  login
};

// src/modules/auth/auth.controller.ts
var signup2 = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({
        success: false,
        message: "Name, email, and password are required"
      });
      return;
    }
    const result = await authService.signup(req.body);
    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: result
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      res.status(409).json({
        success: false,
        message: "Email already registered"
      });
      return;
    }
    {
      res.status(400).json({
        success: false,
        message: "invalid email or password"
      });
      return;
    }
    next(error);
  }
};
var login2 = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
      return;
    }
    const { user, token } = await authService.login(email, password);
    res.status(200).json({
      success: true,
      message: "Login successfull",
      data: { token, user }
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      message: error instanceof Error ? error.message : "invalid email or password"
    });
  }
};
var authController = {
  signup: signup2,
  login: login2
};

// src/modules/auth/auth.route.ts
var router = Router();
router.post("/signup", authController.signup);
router.post("/login", authController.login);
var auth_route_default = router;

// src/modules/event/event.route.ts
import { Router as Router2 } from "express";

// src/middleware/auth.middleware.ts
import jwt2 from "jsonwebtoken";

// src/utils/AppError.ts
var AppError = class extends Error {
  statusCode;
  isOperational;
  errors;
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
};

// src/middleware/auth.middleware.ts
var extractToken = (authHeader) => {
  if (!authHeader) {
    return null;
  }
  const trimmed = authHeader.trim();
  if (!trimmed) {
    return null;
  }
  const parts = trimmed.split(/\s+/);
  const [first, second] = parts;
  if (parts.length === 2 && first?.toLowerCase() === "bearer") {
    return second ?? null;
  }
  if (parts.length === 1) {
    return first ?? null;
  }
  return null;
};
var authenticate = (req, _res, next) => {
  try {
    const token = extractToken(req.headers.authorization);
    if (!token) {
      throw new AppError(401, "Unauthorized: Missing authentication token");
    }
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error("JWT_SECRET environment variable is not configured");
    }
    const decoded = jwt2.verify(token, secret);
    if (typeof decoded !== "object" || decoded === null || typeof decoded.id !== "number" || decoded.role !== "attendee" && decoded.role !== "organizer") {
      throw new AppError(401, "Unauthorized: Invalid token payload");
    }
    const user = {
      id: decoded.id,
      role: decoded.role
    };
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    if (error instanceof jwt2.JsonWebTokenError || error instanceof jwt2.TokenExpiredError || error instanceof jwt2.NotBeforeError) {
      next(new AppError(401, "Unauthorized: Invalid or expired token"));
      return;
    }
    next(error);
  }
};
var authorizeRoles = (...allowedRoles) => {
  return (req, _res, next) => {
    try {
      if (!req.user) {
        throw new AppError(401, "Unauthorized");
      }
      if (!allowedRoles.includes(req.user.role)) {
        throw new AppError(403, "Forbidden: Insufficient permissions");
      }
      next();
    } catch (error) {
      next(error);
    }
  };
};

// src/modules/event/event.service.ts
var createEventInDB = async (payload, organizerId) => {
  const { title, description, category, date, location, total_seats, price } = payload;
  const query = `
    INSERT INTO events (
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING
      id,
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizer_id,
      created_at,
      updated_at;
  `;
  const values = [
    title,
    description,
    category,
    date,
    location,
    total_seats,
    total_seats,
    // initialized equal to total_seats
    price,
    organizerId
  ];
  const result = await pool.query(query, values);
  return result.rows[0];
};

// src/modules/event/event.controller.ts
var createEvent = async (req, res, next) => {
  try {
    if (!req.user) {
      throw new AppError(401, "Unauthorized");
    }
    const event = await createEventInDB(req.body, req.user.id);
    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event
    });
  } catch (error) {
    next(error);
  }
};

// src/modules/event/event.route.ts
var router2 = Router2();
router2.post("/events", authenticate, authorizeRoles("organizer"), createEvent);
var event_route_default = router2;

// src/app.ts
var app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.get("/", (req, res) => {
  res.status(200).json({ success: true, message: "Server is running" });
});
app.use("/api/v1/auth", auth_route_default);
app.use("/api/v1", event_route_default);
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`
  });
});
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal Server Error"
  });
});
var app_default = app;

// src/server.ts
var main = async () => {
  try {
    const time = await pool.query(`SELECT NOW()`);
    console.log("Database connected successfully on :", time.rows[0].now);
    app_default.listen(evn_default.prot, () => {
      console.log(`App listening on port : ${evn_default.prot}`);
    });
  } catch (error) {
    console.error("Failed to start server", error);
  }
};
main();
//# sourceMappingURL=server.js.map