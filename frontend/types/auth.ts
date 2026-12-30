export type Role = "ADMIN" | "USER";

export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface SignupRequest {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface User {
  id: string;
  username: string;
  fullName?: string;
  email: string;
  role: Role;
  mustChangePassword?: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
}
