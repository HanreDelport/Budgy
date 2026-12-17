import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { useGenerateDue } from "../hooks/useRecurring";

export default function ProtectedRoute() {
  const { user, isLoading } = useAuth();
  useGenerateDue(user !== null);
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted">
        Loading...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}