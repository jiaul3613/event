
import { pool } from "../../config/db";
import { passwordHelper } from "../../utils/passwordHelper";
import { Iuser } from "./auth.interface";
import config from "../../config/env"
import jwt from 'jsonwebtoken';

const signup = async (payload: Iuser) => {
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
  
const login = async (email: string, password: string) => {
  // 1. Find user by email
  const isExist = await pool.query(
    `SELECT * FROM users WHERE email = $1`,
    [email]
  );

  const user = isExist.rows[0];

  if (!user) {
    const error = new Error("User not found with this email") as Error & {
      statusCode?: number;
    };
    error.statusCode = 404;
    throw error;
  }

  // 2. Verify password against the hashed password in DB
  const isPasswordMatched = await passwordHelper.compareHash(
    password,
    user.password
  );

  if (!isPasswordMatched) {
    const error = new Error("invalid email or password") as Error & {
      statusCode?: number;
    };
    error.statusCode = 401;
    throw error;
  }

  // 3. Generate JWT token
  const jwtPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
  };
  //console.log(jwtPayload);
  
  const token = jwt.sign(
    jwtPayload,config.jwt_secret as string,
    { expiresIn: "1d" }
  );

  //console.log(accessToken);

  // 4. Return token and safe user info (without password)
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },

  };

};


export const authService = {
  signup,
  login,
};