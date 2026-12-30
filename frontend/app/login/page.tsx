"use client";

import { useState } from "react";
import { isAxiosError } from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserRound } from "lucide-react";
import { AuthLayout } from "../../components/auth/AuthLayout";
import { AuthCard } from "../../components/auth/AuthCard";
import { InputField } from "../../components/auth/InputField";
import { PasswordField } from "../../components/auth/PasswordField";
import { PrimaryButton } from "../../components/auth/PrimaryButton";
import { useAuth } from "../../hooks/useAuth";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess(false);

    if (!identifier || !password) {
      setError("Please enter your email/username and password.");
      return;
    }

    setLoading(true);

    try {
      const signedInUser = await login({ identifier, password });
      setSuccess(true);
      setTimeout(() => {
        router.replace(signedInUser.mustChangePassword ? "/change-password" : "/profile");
      }, 500);
    } catch (err: unknown) {
      const message = isAxiosError<{ error?: string; message?: string }>(err)
        ? err.response?.data?.error ??
          err.response?.data?.message ??
          (err.response
            ? `Login request failed (HTTP ${err.response.status}).`
            : "Cannot reach the backend. Check that it is running and its port is configured correctly.")
        : "Invalid email/username or password.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <AuthCard
        title="Welcome Back"
        subtitle={
          <>
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-semibold text-blue-600 hover:text-blue-500 transition-colors">
              Register
            </Link>
          </>
        }
      >
        {error && (
          <div className="mb-6 bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg animate-fade-in">
            <p className="text-sm font-medium text-red-700">{error}</p>
          </div>
        )}
        
        {success && (
          <div className="mb-6 bg-green-50 border-l-4 border-green-500 p-4 rounded-r-lg animate-fade-in">
            <p className="text-sm font-medium text-green-700">Successfully logged in! Redirecting...</p>
          </div>
        )}

        <form className="space-y-6" onSubmit={handleSubmit}>
          <InputField
            label="Email or Username"
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="john@example.com or admin"
            icon={<UserRound className="h-5 w-5" />}
          />

          <PasswordField
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />

          <div className="flex items-center justify-between mt-4">
            <div className="flex items-center">
              <input
                id="remember-me"
                name="remember-me"
                type="checkbox"
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
              />
              <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-700 cursor-pointer">
                Remember me
              </label>
            </div>

            <div className="text-sm">
              <a href="#" className="font-semibold text-blue-600 hover:text-blue-500 transition-colors">
                Forgot password?
              </a>
            </div>
          </div>

          <div className="pt-2">
            <PrimaryButton type="submit" isLoading={loading}>
              Login to Fieldline Sports
            </PrimaryButton>
          </div>
        </form>
      </AuthCard>
    </AuthLayout>
  );
}
